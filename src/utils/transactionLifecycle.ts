import {
  ExpenseCategory,
  FinancialQuote,
  FinancialQuoteLineItem,
  LantennState,
  PropertyExpense,
  RentInvoice,
  RentPayment,
  VatTreatment,
} from '../types/lantenn';
import {
  buildExpenseJournalEntry,
  buildInvoiceJournalEntry,
  buildPaymentJournalEntry,
  createReversalJournalEntry,
} from './ledgerEngine';
import {
  calculateSouthAfricanVat,
  defaultVatTreatmentForExpense,
  fromCents,
  mapExpenseCategoryToAccountCode,
  toCents,
  validateTaxInvoiceCompliance,
} from './saAccountingEngine';
import {
  authorizeAction,
  checkIdempotency,
  createAuditEntry,
  generateTransactionRef,
  recordIdempotencyKey,
} from './securityCompliance';

export interface FintechMutationResult<T = unknown> {
  ok: boolean;
  nextState: LantennState;
  transactionRef?: string;
  duplicateBlocked?: boolean;
  error?: string;
  resource?: T;
}

// ============================================================================
// STAGE 1: QUOTE / ESTIMATE CREATION
// ============================================================================

export function createQuoteEstimate(
  state: LantennState,
  input: {
    tenantId: string;
    lineItems: Omit<FinancialQuoteLineItem, 'id'>[];
    validUntil: string;
    vatTreatment?: VatTreatment;
    idempotencyKey?: string;
  }
): FintechMutationResult<FinancialQuote> {
  const auth = authorizeAction(state.activeUser, 'create_invoices', {
    action: 'CREATE_QUOTE',
    entityType: 'quote',
    entityId: input.tenantId,
  });
  if (!auth.allowed) {
    return {
      ok: false,
      error: auth.error,
      nextState: { ...state, auditTrail: [auth.auditEntry, ...state.auditTrail] },
    };
  }

  const tenant = state.tenants.find((t) => t.id === input.tenantId);
  if (!tenant) {
    return { ok: false, error: 'Tenant not found.', nextState: state };
  }
  if (!input.lineItems || input.lineItems.length === 0) {
    return { ok: false, error: 'Quote requires at least one line item.', nextState: state };
  }

  const idempKey =
    input.idempotencyKey ??
    `quote:${tenant.id}:${input.validUntil}:${input.lineItems.map((l) => `${l.quantity}x${l.unitPriceCents}`).join(',')}`;

  const dup = checkIdempotency(state.processedIdempotencyKeys, idempKey);
  if (dup.duplicate) {
    return {
      ok: true,
      duplicateBlocked: true,
      transactionRef: dup.existing.transactionRef,
      nextState: {
        ...state,
        auditTrail: [
          createAuditEntry({
            actor: state.activeUser,
            action: 'CREATE_QUOTE',
            entityType: 'quote',
            entityId: dup.existing.resourceId,
            transactionRef: dup.existing.transactionRef,
            outcome: 'DUPLICATE_BLOCKED',
            reason: 'Idempotency key prevented duplicate quote creation.',
          }),
          ...state.auditTrail,
        ],
      },
    };
  }

  const vatEnabled = state.accountingConfig.vatRegistered;
  const vatRate = state.accountingConfig.vatRatePercent;
  const defaultTreatment: VatTreatment =
    input.vatTreatment ?? (vatEnabled ? 'vat_exclusive' : 'exempt');

  let netCents = 0;
  let vatCents = 0;
  let grossCents = 0;

  const normalizedLines: FinancialQuoteLineItem[] = input.lineItems.map((item, idx) => {
    const lineRawCents = Math.max(0, Math.round(item.quantity * item.unitPriceCents));
    const breakdown = calculateSouthAfricanVat(
      fromCents(lineRawCents),
      item.vatTreatment ?? defaultTreatment,
      vatEnabled,
      vatRate
    );
    netCents += breakdown.netCents;
    vatCents += breakdown.vatCents;
    grossCents += breakdown.grossCents;
    return {
      id: `qli-${Date.now()}-${idx + 1}`,
      description: item.description.trim(),
      quantity: item.quantity,
      unitPriceCents: Math.round(item.unitPriceCents),
      vatTreatment: item.vatTreatment ?? defaultTreatment,
    };
  });

  const seq = state.accountingConfig.nextQuoteSequence;
  const quoteNumber = `${state.accountingConfig.quotePrefix}-${String(seq).padStart(4, '0')}`;
  const transactionRef = generateTransactionRef();
  const quoteId = `qte-${seq}-${Date.now()}`;
  const nowIso = new Date().toISOString();

  const quote: FinancialQuote = {
    id: quoteId,
    quoteNumber,
    transactionRef,
    tenantId: tenant.id,
    propertyId: tenant.propertyId,
    unitLabel: tenant.unitLabel,
    issueDate: '08 Dec 2026',
    validUntil: input.validUntil,
    lineItems: normalizedLines,
    vatTreatment: defaultTreatment,
    netAmount: fromCents(netCents),
    vatAmount: fromCents(vatCents),
    grossAmount: fromCents(grossCents),
    status: 'Accepted',
    createdByUserId: state.activeUser.id,
  };

  return {
    ok: true,
    transactionRef,
    resource: quote,
    nextState: {
      ...state,
      accountingConfig: {
        ...state.accountingConfig,
        nextQuoteSequence: seq + 1,
      },
      quotes: [quote, ...state.quotes],
      processedIdempotencyKeys: recordIdempotencyKey(state.processedIdempotencyKeys, {
        key: idempKey,
        transactionRef,
        action: 'CREATE_QUOTE',
        resourceId: quote.id,
        processedAt: nowIso,
      }),
      auditTrail: [
        createAuditEntry({
          actor: state.activeUser,
          action: 'CREATE_QUOTE',
          entityType: 'quote',
          entityId: quote.id,
          transactionRef,
          outcome: 'ALLOWED',
          timestamp: nowIso,
        }),
        ...state.auditTrail,
      ],
    },
  };
}

// ============================================================================
// STAGE 2: SEQUENTIAL TAX INVOICE GENERATION (DIRECT OR FROM QUOTE)
// ============================================================================

export function issueTaxInvoice(
  state: LantennState,
  input: {
    tenantId: string;
    amount: number;
    dueDate: string;
    vatTreatment?: VatTreatment;
    quoteId?: string;
    idempotencyKey?: string;
  }
): FintechMutationResult<RentInvoice> {
  const auth = authorizeAction(state.activeUser, 'create_invoices', {
    action: 'ISSUE_TAX_INVOICE',
    entityType: 'invoice',
    entityId: input.quoteId ?? input.tenantId,
  });
  if (!auth.allowed) {
    return {
      ok: false,
      error: auth.error,
      nextState: { ...state, auditTrail: [auth.auditEntry, ...state.auditTrail] },
    };
  }

  const compliance = validateTaxInvoiceCompliance(state.accountingConfig);
  if (!compliance.valid) {
    return { ok: false, error: compliance.errors.join(' '), nextState: state };
  }

  const tenant = state.tenants.find((t) => t.id === input.tenantId);
  if (!tenant) {
    return { ok: false, error: 'Tenant not found.', nextState: state };
  }

  const amountCents = toCents(input.amount);
  if (amountCents <= 0) {
    return { ok: false, error: 'Invoice amount must be greater than R0.00.', nextState: state };
  }

  const idempKey =
    input.idempotencyKey ??
    (input.quoteId
      ? `quote-convert:${input.quoteId}`
      : `inv:${tenant.id}:${state.currentMonthLabel}:${amountCents}:${input.dueDate}`);

  const dup = checkIdempotency(state.processedIdempotencyKeys, idempKey);
  if (dup.duplicate) {
    return {
      ok: true,
      duplicateBlocked: true,
      transactionRef: dup.existing.transactionRef,
      nextState: {
        ...state,
        auditTrail: [
          createAuditEntry({
            actor: state.activeUser,
            action: 'ISSUE_TAX_INVOICE',
            entityType: 'invoice',
            entityId: dup.existing.resourceId,
            transactionRef: dup.existing.transactionRef,
            outcome: 'DUPLICATE_BLOCKED',
            reason: 'Idempotency key blocked duplicate invoice issuance.',
          }),
          ...state.auditTrail,
        ],
      },
    };
  }

  const prop = state.properties.find((p) => p.id === tenant.propertyId);
  const refCode = `${(prop?.name ?? 'UNIT')
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 8)
    .toUpperCase()}-${tenant.unitLabel.replace(/\s+/g, '')}`;

  const seq = state.accountingConfig.nextInvoiceSequence;
  const invoiceNumber = `${state.accountingConfig.invoicePrefix}-${String(seq).padStart(4, '0')}`;
  const transactionRef = generateTransactionRef();
  const invoiceId = `inv-${seq}-${Date.now()}`;
  const nowIso = new Date().toISOString();

  const vatTreatment: VatTreatment =
    input.vatTreatment ?? (state.accountingConfig.vatRegistered ? 'vat_inclusive' : 'exempt');
  const vat = calculateSouthAfricanVat(
    fromCents(amountCents),
    vatTreatment,
    state.accountingConfig.vatRegistered,
    state.accountingConfig.vatRatePercent
  );

  const journalEntryId = `jrn-inv-${invoiceId}`;
  const invoice: RentInvoice = {
    id: invoiceId,
    invoiceNumber,
    transactionRef,
    quoteId: input.quoteId,
    tenantId: tenant.id,
    propertyId: tenant.propertyId,
    unitLabel: tenant.unitLabel,
    month: state.currentMonthLabel,
    dueDate: input.dueDate,
    amount: vat.grossAmount,
    amountPaid: 0,
    status: 'Unpaid',
    reference: refCode,
    vatTreatment,
    netAmount: vat.netAmount,
    vatAmount: vat.vatAmount,
    isTaxInvoice: state.accountingConfig.vatRegistered,
    supplierVatNumber: state.accountingConfig.vatRegistrationNumber,
    supplierLegalName: state.accountingConfig.supplierLegalName,
    journalEntryId,
  };

  const journalEntry = buildInvoiceJournalEntry({
    id: journalEntryId,
    transactionRef,
    idempotencyKey: idempKey,
    timestamp: nowIso,
    actor: state.activeUser,
    invoice,
    accountingConfig: state.accountingConfig,
  });

  const updatedQuotes = input.quoteId
    ? state.quotes.map((q) =>
        q.id === input.quoteId
          ? { ...q, status: 'Converted' as const, convertedInvoiceId: invoice.id }
          : q
      )
    : state.quotes;

  return {
    ok: true,
    transactionRef,
    resource: invoice,
    nextState: {
      ...state,
      accountingConfig: {
        ...state.accountingConfig,
        nextInvoiceSequence: seq + 1,
      },
      quotes: updatedQuotes,
      invoices: [invoice, ...state.invoices],
      ledgerEntries: [journalEntry, ...state.ledgerEntries],
      processedIdempotencyKeys: recordIdempotencyKey(state.processedIdempotencyKeys, {
        key: idempKey,
        transactionRef,
        action: 'ISSUE_TAX_INVOICE',
        resourceId: invoice.id,
        processedAt: nowIso,
      }),
      auditTrail: [
        createAuditEntry({
          actor: state.activeUser,
          action: 'ISSUE_TAX_INVOICE',
          entityType: 'invoice',
          entityId: invoice.id,
          transactionRef,
          outcome: 'ALLOWED',
          timestamp: nowIso,
          metadata: { invoiceNumber, grossAmount: invoice.amount, vatAmount: vat.vatAmount },
        }),
        ...state.auditTrail,
      ],
    },
  };
}

export function convertQuoteToTaxInvoice(
  state: LantennState,
  quoteId: string,
  dueDate = '01 Jan 2027'
): FintechMutationResult<RentInvoice> {
  const quote = state.quotes.find((q) => q.id === quoteId);
  if (!quote) {
    return { ok: false, error: 'Quote not found.', nextState: state };
  }
  if (quote.status === 'Converted' || quote.convertedInvoiceId) {
    return {
      ok: true,
      duplicateBlocked: true,
      transactionRef: quote.transactionRef,
      nextState: state,
    };
  }
  if (quote.status === 'Voided' || quote.status === 'Expired') {
    return {
      ok: false,
      error: `Cannot convert quote ${quote.quoteNumber} because its status is ${quote.status}.`,
      nextState: state,
    };
  }

  return issueTaxInvoice(state, {
    tenantId: quote.tenantId,
    amount: quote.vatTreatment === 'vat_exclusive' ? quote.netAmount : quote.grossAmount,
    dueDate,
    vatTreatment: quote.vatTreatment,
    quoteId: quote.id,
    idempotencyKey: `quote-convert:${quote.id}`,
  });
}

// ============================================================================
// STAGE 3: PAYMENT RECONCILIATION (YOCO / OZOW / PAYSTACK / EFT)
// ============================================================================

export function recordInvoicePayment(
  state: LantennState,
  input: {
    invoiceId: string;
    amount?: number;
    method: RentPayment['method'];
    date?: string;
    reference?: string;
    sourceType?: 'payment' | 'reconciliation';
    idempotencyKey?: string;
  }
): FintechMutationResult<RentPayment> {
  const auth = authorizeAction(state.activeUser, 'process_payments', {
    action: 'RECORD_PAYMENT',
    entityType: 'payment',
    entityId: input.invoiceId,
  });
  if (!auth.allowed) {
    return {
      ok: false,
      error: auth.error,
      nextState: { ...state, auditTrail: [auth.auditEntry, ...state.auditTrail] },
    };
  }

  const target = state.invoices.find((i) => i.id === input.invoiceId);
  if (!target || target.status === 'Voided') {
    return { ok: false, error: 'Invoice not found or already voided.', nextState: state };
  }

  const remainingCents = Math.max(0, toCents(target.amount) - toCents(target.amountPaid));
  if (remainingCents <= 0) {
    return {
      ok: true,
      duplicateBlocked: true,
      nextState: state,
    };
  }

  const requestedCents = input.amount !== undefined ? toCents(input.amount) : remainingCents;
  const appliedCents = Math.min(remainingCents, Math.max(0, requestedCents));
  if (appliedCents <= 0) {
    return { ok: false, error: 'Payment amount must be greater than R0.00.', nextState: state };
  }

  const idempKey =
    input.idempotencyKey ?? `pay:${target.id}:${appliedCents}:${input.reference ?? target.reference}`;
  const dup = checkIdempotency(state.processedIdempotencyKeys, idempKey);
  if (dup.duplicate) {
    return {
      ok: true,
      duplicateBlocked: true,
      transactionRef: dup.existing.transactionRef,
      nextState: {
        ...state,
        auditTrail: [
          createAuditEntry({
            actor: state.activeUser,
            action: 'RECORD_PAYMENT',
            entityType: 'payment',
            entityId: dup.existing.resourceId,
            transactionRef: dup.existing.transactionRef,
            outcome: 'DUPLICATE_BLOCKED',
            reason: 'Idempotency guard prevented duplicate payment processing.',
          }),
          ...state.auditTrail,
        ],
      },
    };
  }

  const transactionRef = generateTransactionRef();
  const paymentId = `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const journalEntryId = `jrn-pay-${paymentId}`;
  const nowIso = new Date().toISOString();

  const payment: RentPayment = {
    id: paymentId,
    transactionRef,
    idempotencyKey: idempKey,
    invoiceId: target.id,
    tenantId: target.tenantId,
    propertyId: target.propertyId,
    date: input.date ?? '08 Dec 2026',
    amount: fromCents(appliedCents),
    method: input.method,
    reference: input.reference ?? target.reference,
    verified: true,
    journalEntryId,
    status: 'Settled',
  };

  const journalEntry = buildPaymentJournalEntry({
    id: journalEntryId,
    transactionRef,
    idempotencyKey: idempKey,
    timestamp: nowIso,
    actor: state.activeUser,
    payment,
    sourceType: input.sourceType ?? 'payment',
  });

  const newPaidCents = toCents(target.amountPaid) + appliedCents;
  const isFullyPaid = newPaidCents >= toCents(target.amount);

  return {
    ok: true,
    transactionRef,
    resource: payment,
    nextState: {
      ...state,
      invoices: state.invoices.map((inv) =>
        inv.id === target.id
          ? {
              ...inv,
              amountPaid: fromCents(Math.min(toCents(inv.amount), newPaidCents)),
              status: isFullyPaid ? 'Paid' : 'Partial',
            }
          : inv
      ),
      payments: [payment, ...state.payments],
      ledgerEntries: [journalEntry, ...state.ledgerEntries],
      processedIdempotencyKeys: recordIdempotencyKey(state.processedIdempotencyKeys, {
        key: idempKey,
        transactionRef,
        action: 'RECORD_PAYMENT',
        resourceId: payment.id,
        processedAt: nowIso,
      }),
      auditTrail: [
        createAuditEntry({
          actor: state.activeUser,
          action: 'RECORD_PAYMENT',
          entityType: 'payment',
          entityId: payment.id,
          transactionRef,
          outcome: 'ALLOWED',
          timestamp: nowIso,
          metadata: { invoiceId: target.id, amount: payment.amount, method: payment.method },
        }),
        ...state.auditTrail,
      ],
    },
  };
}

// ============================================================================
// STAGE 4: EXPENSES & IMMUTABLE VOID / REVERSAL (NO HARD DELETES!)
// ============================================================================

export function postPropertyExpense(
  state: LantennState,
  data: {
    propertyId: string;
    category: ExpenseCategory;
    description: string;
    amount: number;
    date: string;
    taxDeductible: boolean;
    vatTreatment?: VatTreatment;
    idempotencyKey?: string;
  }
): FintechMutationResult<PropertyExpense> {
  const auth = authorizeAction(state.activeUser, 'manage_expenses', {
    action: 'POST_EXPENSE',
    entityType: 'expense',
    entityId: data.propertyId,
  });
  if (!auth.allowed) {
    return {
      ok: false,
      error: auth.error,
      nextState: { ...state, auditTrail: [auth.auditEntry, ...state.auditTrail] },
    };
  }

  const amountCents = toCents(data.amount);
  if (!data.description.trim() || amountCents <= 0) {
    return { ok: false, error: 'Description and positive Rand amount required.', nextState: state };
  }

  const idempKey =
    data.idempotencyKey ??
    `exp:${data.propertyId}:${data.category}:${data.description.trim().toLowerCase()}:${amountCents}:${data.date}`;
  const dup = checkIdempotency(state.processedIdempotencyKeys, idempKey);
  if (dup.duplicate) {
    return {
      ok: true,
      duplicateBlocked: true,
      transactionRef: dup.existing.transactionRef,
      nextState: {
        ...state,
        auditTrail: [
          createAuditEntry({
            actor: state.activeUser,
            action: 'POST_EXPENSE',
            entityType: 'expense',
            entityId: dup.existing.resourceId,
            transactionRef: dup.existing.transactionRef,
            outcome: 'DUPLICATE_BLOCKED',
            reason: 'Idempotency guard prevented duplicate expense entry.',
          }),
          ...state.auditTrail,
        ],
      },
    };
  }

  const vatTreatment = data.vatTreatment ?? defaultVatTreatmentForExpense(data.category);
  const vat = calculateSouthAfricanVat(
    fromCents(amountCents),
    vatTreatment,
    state.accountingConfig.vatRegistered && data.taxDeductible,
    state.accountingConfig.vatRatePercent
  );

  const transactionRef = generateTransactionRef();
  const expenseId = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const journalEntryId = `jrn-exp-${expenseId}`;
  const nowIso = new Date().toISOString();

  const expense: PropertyExpense = {
    id: expenseId,
    propertyId: data.propertyId,
    category: data.category,
    description: data.description.trim(),
    amount: vat.grossAmount,
    date: data.date,
    month: state.currentMonthLabel,
    taxDeductible: data.taxDeductible,
    vatTreatment,
    netAmount: vat.netAmount,
    vatAmount: vat.vatAmount,
    accountCode: mapExpenseCategoryToAccountCode(data.category),
    transactionRef,
    journalEntryId,
    status: 'Posted',
  };

  const journalEntry = buildExpenseJournalEntry({
    id: journalEntryId,
    transactionRef,
    idempotencyKey: idempKey,
    timestamp: nowIso,
    actor: state.activeUser,
    expense,
    accountingConfig: state.accountingConfig,
  });

  return {
    ok: true,
    transactionRef,
    resource: expense,
    nextState: {
      ...state,
      expenses: [expense, ...(state.expenses ?? [])],
      ledgerEntries: [journalEntry, ...state.ledgerEntries],
      processedIdempotencyKeys: recordIdempotencyKey(state.processedIdempotencyKeys, {
        key: idempKey,
        transactionRef,
        action: 'POST_EXPENSE',
        resourceId: expense.id,
        processedAt: nowIso,
      }),
      auditTrail: [
        createAuditEntry({
          actor: state.activeUser,
          action: 'POST_EXPENSE',
          entityType: 'expense',
          entityId: expense.id,
          transactionRef,
          outcome: 'ALLOWED',
          timestamp: nowIso,
          metadata: { amount: expense.amount, accountCode: expense.accountCode ?? '5900' },
        }),
        ...state.auditTrail,
      ],
    },
  };
}

/**
 * Replaces hard-deletion of an expense with an immutable VOID + Double-Entry Reversal posting
 * and mandatory reason log. The expense record remains in state with status: 'Voided'.
 */
export function voidPropertyExpense(
  state: LantennState,
  expenseId: string,
  reason = 'Voided by user in Finances'
): FintechMutationResult<PropertyExpense> {
  const auth = authorizeAction(state.activeUser, 'void_financial_records', {
    action: 'VOID_EXPENSE',
    entityType: 'expense',
    entityId: expenseId,
  });
  if (!auth.allowed) {
    return {
      ok: false,
      error: auth.error,
      nextState: { ...state, auditTrail: [auth.auditEntry, ...state.auditTrail] },
    };
  }

  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    return {
      ok: false,
      error: 'A mandatory reason is required to void a financial expense.',
      nextState: state,
    };
  }

  const target = (state.expenses ?? []).find((e) => e.id === expenseId);
  if (!target) {
    return { ok: false, error: 'Expense record not found.', nextState: state };
  }
  if (target.status === 'Voided') {
    return { ok: true, duplicateBlocked: true, transactionRef: target.transactionRef, nextState: state };
  }

  const nowIso = new Date().toISOString();
  const transactionRef = generateTransactionRef();
  const reversalId = `jrn-rev-${expenseId}-${Date.now()}`;

  const originalEntry = state.ledgerEntries.find(
    (j) => (j.id === target.journalEntryId || (j.sourceType === 'expense' && j.sourceId === expenseId)) && !j.isVoided
  );

  let updatedLedgerEntries = state.ledgerEntries;
  if (originalEntry) {
    const { updatedOriginal, reversalEntry } = createReversalJournalEntry({
      originalEntry,
      reversalId,
      transactionRef,
      timestamp: nowIso,
      actor: state.activeUser,
      reason: trimmedReason,
    });
    updatedLedgerEntries = [
      reversalEntry,
      ...state.ledgerEntries.map((j) => (j.id === originalEntry.id ? updatedOriginal : j)),
    ];
  }

  const voidedExpense: PropertyExpense = {
    ...target,
    status: 'Voided',
    voidReason: trimmedReason,
    voidedAt: nowIso,
    voidedByUserId: state.activeUser.id,
    reversalJournalEntryId: originalEntry ? reversalId : undefined,
  };

  return {
    ok: true,
    transactionRef,
    resource: voidedExpense,
    nextState: {
      ...state,
      expenses: (state.expenses ?? []).map((e) => (e.id === expenseId ? voidedExpense : e)),
      ledgerEntries: updatedLedgerEntries,
      auditTrail: [
        createAuditEntry({
          actor: state.activeUser,
          action: 'VOID_EXPENSE',
          entityType: 'expense',
          entityId: expenseId,
          transactionRef,
          outcome: 'VOIDED',
          reason: trimmedReason,
          timestamp: nowIso,
          metadata: { reversedAmount: target.amount },
        }),
        ...state.auditTrail,
      ],
    },
  };
}

/**
 * Updates an expense immutably by posting a reversal journal for the previous amount/account
 * and a fresh balanced journal entry for the updated expense values.
 */
export function amendPropertyExpense(
  state: LantennState,
  updated: PropertyExpense,
  reason = 'Expense amended in Finances'
): FintechMutationResult<PropertyExpense> {
  const auth = authorizeAction(state.activeUser, 'manage_expenses', {
    action: 'AMEND_EXPENSE',
    entityType: 'expense',
    entityId: updated.id,
  });
  if (!auth.allowed) {
    return {
      ok: false,
      error: auth.error,
      nextState: { ...state, auditTrail: [auth.auditEntry, ...state.auditTrail] },
    };
  }

  const existing = (state.expenses ?? []).find((e) => e.id === updated.id);
  if (!existing || existing.status === 'Voided') {
    return { ok: false, error: 'Cannot amend a missing or voided expense.', nextState: state };
  }

  const nowIso = new Date().toISOString();
  const reversalRef = generateTransactionRef();
  const repostRef = generateTransactionRef();
  const amountCents = toCents(updated.amount);
  const vatTreatment = updated.vatTreatment ?? defaultVatTreatmentForExpense(updated.category);
  const vat = calculateSouthAfricanVat(
    fromCents(amountCents),
    vatTreatment,
    state.accountingConfig.vatRegistered && updated.taxDeductible,
    state.accountingConfig.vatRatePercent
  );

  const newJournalId = `jrn-exp-amend-${updated.id}-${Date.now()}`;
  const amendedExpense: PropertyExpense = {
    ...updated,
    amount: vat.grossAmount,
    vatTreatment,
    netAmount: vat.netAmount,
    vatAmount: vat.vatAmount,
    accountCode: mapExpenseCategoryToAccountCode(updated.category),
    transactionRef: repostRef,
    journalEntryId: newJournalId,
    status: 'Posted',
  };

  let ledgerEntries = state.ledgerEntries;
  const originalEntry = ledgerEntries.find(
    (j) => (j.id === existing.journalEntryId || (j.sourceType === 'expense' && j.sourceId === existing.id)) && !j.isVoided
  );
  if (originalEntry) {
    const { updatedOriginal, reversalEntry } = createReversalJournalEntry({
      originalEntry,
      reversalId: `jrn-rev-amend-${existing.id}-${Date.now()}`,
      transactionRef: reversalRef,
      timestamp: nowIso,
      actor: state.activeUser,
      reason,
    });
    ledgerEntries = [
      reversalEntry,
      ...ledgerEntries.map((j) => (j.id === originalEntry.id ? updatedOriginal : j)),
    ];
  }

  const repostJournal = buildExpenseJournalEntry({
    id: newJournalId,
    transactionRef: repostRef,
    timestamp: nowIso,
    actor: state.activeUser,
    expense: amendedExpense,
    accountingConfig: state.accountingConfig,
  });

  return {
    ok: true,
    transactionRef: repostRef,
    resource: amendedExpense,
    nextState: {
      ...state,
      expenses: (state.expenses ?? []).map((e) => (e.id === amendedExpense.id ? amendedExpense : e)),
      ledgerEntries: [repostJournal, ...ledgerEntries],
      auditTrail: [
        createAuditEntry({
          actor: state.activeUser,
          action: 'AMEND_EXPENSE',
          entityType: 'expense',
          entityId: amendedExpense.id,
          transactionRef: repostRef,
          outcome: 'ALLOWED',
          reason,
          timestamp: nowIso,
          metadata: { previousAmount: existing.amount, newAmount: amendedExpense.amount },
        }),
        ...state.auditTrail,
      ],
    },
  };
}

/**
 * Voids an unpaid invoice immutably by posting a full double-entry reversal (CR 1100 / DR 4000 / DR 2200)
 * instead of hard-deleting it.
 */
export function voidTaxInvoice(
  state: LantennState,
  invoiceId: string,
  reason: string
): FintechMutationResult<RentInvoice> {
  const auth = authorizeAction(state.activeUser, 'void_financial_records', {
    action: 'VOID_INVOICE',
    entityType: 'invoice',
    entityId: invoiceId,
  });
  if (!auth.allowed) {
    return {
      ok: false,
      error: auth.error,
      nextState: { ...state, auditTrail: [auth.auditEntry, ...state.auditTrail] },
    };
  }

  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    return { ok: false, error: 'A mandatory reason is required to void an invoice.', nextState: state };
  }

  const target = state.invoices.find((inv) => inv.id === invoiceId);
  if (!target) {
    return { ok: false, error: 'Invoice not found.', nextState: state };
  }
  if (target.status === 'Voided') {
    return { ok: true, duplicateBlocked: true, transactionRef: target.transactionRef, nextState: state };
  }
  if (toCents(target.amountPaid) > 0) {
    return {
      ok: false,
      error: 'Cannot void a paid invoice directly — reverse the settled payment first.',
      nextState: state,
    };
  }

  const nowIso = new Date().toISOString();
  const transactionRef = generateTransactionRef();
  const originalEntry = state.ledgerEntries.find(
    (j) =>
      (j.id === target.journalEntryId ||
        ((j.sourceType === 'invoice' || j.sourceType === 'quote_conversion') &&
          j.sourceId === invoiceId)) &&
      !j.isVoided
  );

  let ledgerEntries = state.ledgerEntries;
  if (originalEntry) {
    const { updatedOriginal, reversalEntry } = createReversalJournalEntry({
      originalEntry,
      reversalId: `jrn-rev-inv-${invoiceId}-${Date.now()}`,
      transactionRef,
      timestamp: nowIso,
      actor: state.activeUser,
      reason: trimmedReason,
    });
    ledgerEntries = [
      reversalEntry,
      ...ledgerEntries.map((j) => (j.id === originalEntry.id ? updatedOriginal : j)),
    ];
  }

  const voidedInvoice: RentInvoice = {
    ...target,
    status: 'Voided',
    voidReason: trimmedReason,
    voidedAt: nowIso,
  };

  return {
    ok: true,
    transactionRef,
    resource: voidedInvoice,
    nextState: {
      ...state,
      invoices: state.invoices.map((inv) => (inv.id === invoiceId ? voidedInvoice : inv)),
      ledgerEntries,
      auditTrail: [
        createAuditEntry({
          actor: state.activeUser,
          action: 'VOID_INVOICE',
          entityType: 'invoice',
          entityId: invoiceId,
          transactionRef,
          outcome: 'VOIDED',
          reason: trimmedReason,
          timestamp: nowIso,
        }),
        ...state.auditTrail,
      ],
    },
  };
}
