import {
  AccountCode,
  AccountingConfig,
  LantennState,
  LedgerJournalEntry,
  LedgerLineItem,
  LedgerSourceType,
  PropertyExpense,
  RentInvoice,
  RentPayment,
  StaffUser,
  VatTreatment,
} from '../types/lantenn';
import {
  calculateSouthAfricanVat,
  defaultVatTreatmentForExpense,
  fromCents,
  mapExpenseCategoryToAccountCode,
  toCents,
} from './saAccountingEngine';

export interface AccountDefinition {
  code: AccountCode;
  name: string;
  type: 'Asset' | 'Liability' | 'Revenue' | 'Expense';
  normalSide: 'debit' | 'credit';
}

export const SA_CHART_OF_ACCOUNTS: Record<AccountCode, AccountDefinition> = {
  '1000': { code: '1000', name: 'Bank: Receiving Operating Account', type: 'Asset', normalSide: 'debit' },
  '1100': { code: '1100', name: 'Accounts Receivable (Tenants)', type: 'Asset', normalSide: 'debit' },
  '1200': { code: '1200', name: 'Tenant Deposits Held in Trust', type: 'Asset', normalSide: 'debit' },
  '2000': { code: '2000', name: 'Accounts Payable (Contractors)', type: 'Liability', normalSide: 'credit' },
  '2100': { code: '2100', name: 'Tenant Security Deposits Liability', type: 'Liability', normalSide: 'credit' },
  '2200': { code: '2200', name: 'SARS VAT Control Account', type: 'Liability', normalSide: 'credit' },
  '4000': { code: '4000', name: 'Rental Income', type: 'Revenue', normalSide: 'credit' },
  '4100': { code: '4100', name: 'Ancillary & Service Fee Income', type: 'Revenue', normalSide: 'credit' },
  '5000': { code: '5000', name: 'Repairs & Maintenance Expense', type: 'Expense', normalSide: 'debit' },
  '5100': { code: '5100', name: 'Municipal Rates & Levies Expense', type: 'Expense', normalSide: 'debit' },
  '5200': { code: '5200', name: 'Utilities Expense', type: 'Expense', normalSide: 'debit' },
  '5300': { code: '5300', name: 'Property Insurance Expense', type: 'Expense', normalSide: 'debit' },
  '5900': { code: '5900', name: 'General Operating Expense', type: 'Expense', normalSide: 'debit' },
};

export interface DraftLedgerPostingLine {
  accountCode: AccountCode;
  debitCents: number;
  creditCents: number;
  description: string;
}

export interface CreateJournalEntryInput {
  id: string;
  transactionRef: string;
  idempotencyKey?: string;
  timestamp: string;
  actor: Pick<StaffUser, 'id' | 'role'>;
  sourceType: LedgerSourceType;
  sourceId: string;
  description: string;
  lines: DraftLedgerPostingLine[];
  reversesEntryId?: string;
  voidReason?: string;
}

/**
 * Creates a strictly balanced, immutable double-entry LedgerJournalEntry.
 * Throws if Debits !== Credits or if posting amount is zero/negative.
 */
export function createBalancedJournalEntry(input: CreateJournalEntryInput): LedgerJournalEntry {
  if (!input.lines || input.lines.length < 2) {
    throw new Error('Double-entry posting requires at least 2 ledger lines.');
  }

  let totalDebitCents = 0;
  let totalCreditCents = 0;

  const lines: LedgerLineItem[] = input.lines.map((line, index) => {
    const debitCents = Math.round(line.debitCents);
    const creditCents = Math.round(line.creditCents);
    if (debitCents < 0 || creditCents < 0) {
      throw new Error('Ledger line amounts cannot be negative.');
    }
    if (debitCents > 0 && creditCents > 0) {
      throw new Error('A single ledger line cannot carry both Debit and Credit.');
    }
    if (debitCents === 0 && creditCents === 0) {
      throw new Error('Zero-value ledger lines are prohibited.');
    }

    totalDebitCents += debitCents;
    totalCreditCents += creditCents;

    const account = SA_CHART_OF_ACCOUNTS[line.accountCode];
    return {
      id: `${input.id}-ln-${index + 1}`,
      journalEntryId: input.id,
      accountCode: line.accountCode,
      accountName: account.name,
      debitCents,
      creditCents,
      debit: fromCents(debitCents),
      credit: fromCents(creditCents),
      timestamp: input.timestamp,
      userId: input.actor.id,
      reference: input.transactionRef,
      description: line.description,
    };
  });

  if (totalDebitCents <= 0 || totalDebitCents !== totalCreditCents) {
    throw new Error(
      `Unbalanced double-entry journal (${input.transactionRef}): DR ${totalDebitCents}c !== CR ${totalCreditCents}c.`
    );
  }

  return {
    id: input.id,
    transactionRef: input.transactionRef,
    idempotencyKey: input.idempotencyKey,
    timestamp: input.timestamp,
    userId: input.actor.id,
    userRole: input.actor.role,
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    description: input.description,
    lines,
    totalDebitCents,
    totalCreditCents,
    isVoided: false,
    reversesEntryId: input.reversesEntryId,
    voidReason: input.voidReason,
  };
}

/**
 * Builds the double-entry journal for issuing a Rent / Tax Invoice:
 *   DR 1100 Accounts Receivable (Gross)
 *   CR 4000 Rental Income (Net)
 *   CR 2200 SARS VAT Control (VAT, when applicable)
 */
export function buildInvoiceJournalEntry(params: {
  id: string;
  transactionRef: string;
  idempotencyKey?: string;
  timestamp: string;
  actor: Pick<StaffUser, 'id' | 'role'>;
  invoice: RentInvoice;
  accountingConfig: AccountingConfig;
}): LedgerJournalEntry {
  const treatment: VatTreatment =
    params.invoice.vatTreatment ?? (params.accountingConfig.vatRegistered ? 'vat_inclusive' : 'exempt');
  const vat = calculateSouthAfricanVat(
    params.invoice.amount,
    treatment,
    params.accountingConfig.vatRegistered,
    params.accountingConfig.vatRatePercent
  );

  const lines: DraftLedgerPostingLine[] = [
    {
      accountCode: '1100',
      debitCents: vat.grossCents,
      creditCents: 0,
      description: `Invoice ${params.invoice.invoiceNumber} (${params.invoice.reference})`,
    },
    {
      accountCode: '4000',
      debitCents: 0,
      creditCents: vat.netCents,
      description: `Rental revenue ${params.invoice.invoiceNumber}`,
    },
  ];

  if (vat.vatCents > 0) {
    lines.push({
      accountCode: '2200',
      debitCents: 0,
      creditCents: vat.vatCents,
      description: `Output VAT 15% on ${params.invoice.invoiceNumber}`,
    });
  }

  return createBalancedJournalEntry({
    id: params.id,
    transactionRef: params.transactionRef,
    idempotencyKey: params.idempotencyKey,
    timestamp: params.timestamp,
    actor: params.actor,
    sourceType: params.invoice.quoteId ? 'quote_conversion' : 'invoice',
    sourceId: params.invoice.id,
    description: `Issued invoice ${params.invoice.invoiceNumber} — ${params.invoice.unitLabel}`,
    lines,
  });
}

/**
 * Builds the double-entry journal for reconciling an incoming payment (Yoco / Ozow / EFT):
 *   DR 1000 Bank: Receiving Operating Account
 *   CR 1100 Accounts Receivable
 */
export function buildPaymentJournalEntry(params: {
  id: string;
  transactionRef: string;
  idempotencyKey?: string;
  timestamp: string;
  actor: Pick<StaffUser, 'id' | 'role'>;
  payment: RentPayment;
  sourceType?: 'payment' | 'reconciliation';
}): LedgerJournalEntry {
  const amountCents = toCents(params.payment.amount);
  return createBalancedJournalEntry({
    id: params.id,
    transactionRef: params.transactionRef,
    idempotencyKey: params.idempotencyKey,
    timestamp: params.timestamp,
    actor: params.actor,
    sourceType: params.sourceType ?? 'payment',
    sourceId: params.payment.id,
    description: `Payment received (${params.payment.method}) ref ${params.payment.reference}`,
    lines: [
      {
        accountCode: '1000',
        debitCents: amountCents,
        creditCents: 0,
        description: `${params.payment.method} settlement ${params.payment.reference}`,
      },
      {
        accountCode: '1100',
        debitCents: 0,
        creditCents: amountCents,
        description: `Clear receivable ${params.payment.invoiceId}`,
      },
    ],
  });
}

/**
 * Builds the double-entry journal for a property operating expense or completed repair:
 *   DR 5xxx Expense Account (Net)
 *   DR 2200 SARS VAT Control (Input VAT, when applicable)
 *   CR 1000 Bank: Receiving Operating Account (Gross)
 */
export function buildExpenseJournalEntry(params: {
  id: string;
  transactionRef: string;
  idempotencyKey?: string;
  timestamp: string;
  actor: Pick<StaffUser, 'id' | 'role'>;
  expense: PropertyExpense;
  accountingConfig: AccountingConfig;
}): LedgerJournalEntry {
  const accountCode =
    params.expense.accountCode ?? mapExpenseCategoryToAccountCode(params.expense.category);
  const treatment: VatTreatment =
    params.expense.vatTreatment ?? defaultVatTreatmentForExpense(params.expense.category);
  const vat = calculateSouthAfricanVat(
    params.expense.amount,
    treatment,
    params.accountingConfig.vatRegistered && params.expense.taxDeductible,
    params.accountingConfig.vatRatePercent
  );

  const lines: DraftLedgerPostingLine[] = [
    {
      accountCode,
      debitCents: vat.netCents,
      creditCents: 0,
      description: `${params.expense.category}: ${params.expense.description}`,
    },
  ];

  if (vat.vatCents > 0) {
    lines.push({
      accountCode: '2200',
      debitCents: vat.vatCents,
      creditCents: 0,
      description: `Input VAT 15% on ${params.expense.description}`,
    });
  }

  lines.push({
    accountCode: '1000',
    debitCents: 0,
    creditCents: vat.grossCents,
    description: `Cash disbursement: ${params.expense.description}`,
  });

  return createBalancedJournalEntry({
    id: params.id,
    transactionRef: params.transactionRef,
    idempotencyKey: params.idempotencyKey,
    timestamp: params.timestamp,
    actor: params.actor,
    sourceType: 'expense',
    sourceId: params.expense.id,
    description: `Expense posted: ${params.expense.description}`,
    lines,
  });
}

/**
 * Never hard-delete financial records!
 * Generates an equal-and-opposite Reversal Journal Entry (swapping Debit <-> Credit)
 * and marks the original entry as voided with a mandatory reason log.
 */
export function createReversalJournalEntry(params: {
  originalEntry: LedgerJournalEntry;
  reversalId: string;
  transactionRef: string;
  timestamp: string;
  actor: Pick<StaffUser, 'id' | 'role'>;
  reason: string;
}): {
  updatedOriginal: LedgerJournalEntry;
  reversalEntry: LedgerJournalEntry;
} {
  const trimmedReason = params.reason.trim();
  if (!trimmedReason) {
    throw new Error('A mandatory reason is required to void or reverse a ledger entry.');
  }
  if (params.originalEntry.isVoided) {
    throw new Error(`Journal entry ${params.originalEntry.id} has already been voided.`);
  }

  const reversedLines: DraftLedgerPostingLine[] = params.originalEntry.lines.map((line) => ({
    accountCode: line.accountCode,
    debitCents: line.creditCents,
    creditCents: line.debitCents,
    description: `REVERSAL (${trimmedReason}): ${line.description}`,
  }));

  const reversalEntry = createBalancedJournalEntry({
    id: params.reversalId,
    transactionRef: params.transactionRef,
    timestamp: params.timestamp,
    actor: params.actor,
    sourceType: 'void_reversal',
    sourceId: params.originalEntry.sourceId,
    description: `VOID REVERSAL of ${params.originalEntry.transactionRef}: ${trimmedReason}`,
    lines: reversedLines,
    reversesEntryId: params.originalEntry.id,
    voidReason: trimmedReason,
  });

  const updatedOriginal: LedgerJournalEntry = {
    ...params.originalEntry,
    isVoided: true,
    voidedByEntryId: reversalEntry.id,
    voidReason: trimmedReason,
  };

  return { updatedOriginal, reversalEntry };
}

export interface TrialBalanceAccountRow {
  accountCode: AccountCode;
  accountName: string;
  type: AccountDefinition['type'];
  totalDebitCents: number;
  totalCreditCents: number;
  netBalanceCents: number;
  netBalance: number;
}

export interface TrialBalanceReport {
  isBalanced: boolean;
  totalDebitCents: number;
  totalCreditCents: number;
  accounts: TrialBalanceAccountRow[];
}

/**
 * Derives a complete Trial Balance from the immutable double-entry ledger.
 */
export function computeTrialBalance(entries: LedgerJournalEntry[]): TrialBalanceReport {
  const totals = new Map<AccountCode, { dr: number; cr: number }>();

  let grandDebit = 0;
  let grandCredit = 0;

  for (const entry of entries) {
    for (const line of entry.lines) {
      const prev = totals.get(line.accountCode) ?? { dr: 0, cr: 0 };
      prev.dr += line.debitCents;
      prev.cr += line.creditCents;
      totals.set(line.accountCode, prev);
      grandDebit += line.debitCents;
      grandCredit += line.creditCents;
    }
  }

  const accounts: TrialBalanceAccountRow[] = (Object.keys(SA_CHART_OF_ACCOUNTS) as AccountCode[])
    .filter((code) => totals.has(code))
    .map((code) => {
      const def = SA_CHART_OF_ACCOUNTS[code];
      const t = totals.get(code)!;
      const netBalanceCents = def.normalSide === 'debit' ? t.dr - t.cr : t.cr - t.dr;
      return {
        accountCode: code,
        accountName: def.name,
        type: def.type,
        totalDebitCents: t.dr,
        totalCreditCents: t.cr,
        netBalanceCents,
        netBalance: fromCents(netBalanceCents),
      };
    });

  return {
    isBalanced: grandDebit === grandCredit,
    totalDebitCents: grandDebit,
    totalCreditCents: grandCredit,
    accounts,
  };
}

export interface LedgerProfitAndLoss {
  revenueCents: number;
  expensesCents: number;
  netProfitCents: number;
  cashBalanceCents: number;
  accountsReceivableCents: number;
  vatControlNetCents: number;
  revenue: number;
  expenses: number;
  netProfit: number;
  cashBalance: number;
  accountsReceivable: number;
  vatControlNet: number;
  trialBalanceBalanced: boolean;
}

/**
 * Derives real-time P&L and Cashflow position directly from the immutable double-entry ledger.
 */
export function computeProfitAndLossFromLedger(entries: LedgerJournalEntry[]): LedgerProfitAndLoss {
  const tb = computeTrialBalance(entries);
  let revenueCents = 0;
  let expensesCents = 0;
  let cashBalanceCents = 0;
  let accountsReceivableCents = 0;
  let vatControlNetCents = 0;

  for (const row of tb.accounts) {
    if (row.type === 'Revenue') revenueCents += row.netBalanceCents;
    if (row.type === 'Expense') expensesCents += row.netBalanceCents;
    if (row.accountCode === '1000') cashBalanceCents = row.netBalanceCents;
    if (row.accountCode === '1100') accountsReceivableCents = row.netBalanceCents;
    if (row.accountCode === '2200') vatControlNetCents = row.netBalanceCents;
  }

  const netProfitCents = revenueCents - expensesCents;

  return {
    revenueCents,
    expensesCents,
    netProfitCents,
    cashBalanceCents,
    accountsReceivableCents,
    vatControlNetCents,
    revenue: fromCents(revenueCents),
    expenses: fromCents(expensesCents),
    netProfit: fromCents(netProfitCents),
    cashBalance: fromCents(cashBalanceCents),
    accountsReceivable: fromCents(accountsReceivableCents),
    vatControlNet: fromCents(vatControlNetCents),
    trialBalanceBalanced: tb.isBalanced,
  };
}

/**
 * Hydrates a balanced double-entry general ledger from existing portfolio invoices, payments,
 * expenses, and completed maintenance jobs so the ledger is balanced from initial boot.
 */
export function buildSeedLedgerEntries(
  state: Pick<
    LantennState,
    'invoices' | 'payments' | 'expenses' | 'maintenanceRequests' | 'accountingConfig' | 'activeUser' | 'currentMonthLabel'
  >
): LedgerJournalEntry[] {
  const entries: LedgerJournalEntry[] = [];
  const actor = { id: state.activeUser.id, role: state.activeUser.role };
  const baseTs = '2026-12-08T08:00:00.000Z';

  state.invoices.forEach((inv, idx) => {
    if (inv.status === 'Voided') return;
    entries.push(
      buildInvoiceJournalEntry({
        id: `jrn-inv-${inv.id}`,
        transactionRef: inv.transactionRef ?? `TXN-ZA-20261201-INV${String(idx + 1).padStart(4, '0')}`,
        timestamp: baseTs,
        actor,
        invoice: inv,
        accountingConfig: state.accountingConfig,
      })
    );
  });

  state.payments.forEach((pay, idx) => {
    if (pay.status === 'Reversed') return;
    entries.push(
      buildPaymentJournalEntry({
        id: `jrn-pay-${pay.id}`,
        transactionRef: pay.transactionRef ?? `TXN-ZA-20261202-PAY${String(idx + 1).padStart(4, '0')}`,
        timestamp: baseTs,
        actor,
        payment: pay,
        sourceType: 'payment',
      })
    );
  });

  (state.expenses ?? []).forEach((exp, idx) => {
    if (exp.status === 'Voided') return;
    entries.push(
      buildExpenseJournalEntry({
        id: `jrn-exp-${exp.id}`,
        transactionRef: exp.transactionRef ?? `TXN-ZA-20261204-EXP${String(idx + 1).padStart(4, '0')}`,
        timestamp: baseTs,
        actor,
        expense: exp,
        accountingConfig: state.accountingConfig,
      })
    );
  });

  const monthToken = state.currentMonthLabel.trim().slice(0, 3).toLowerCase();
  state.maintenanceRequests
    .filter((req) => {
      const cost = req.actualCost ?? req.approvedAmount ?? req.quotedAmount ?? 0;
      return (
        (req.stage === 'Completed' || req.stage === 'Closed') &&
        cost > 0 &&
        req.reportedDate.toLowerCase().includes(monthToken)
      );
    })
    .forEach((req, idx) => {
      const amountCents = toCents(req.actualCost ?? req.approvedAmount ?? req.quotedAmount ?? 0);
      entries.push(
        createBalancedJournalEntry({
          id: `jrn-mnt-${req.id}`,
          transactionRef: `TXN-ZA-20261205-MNT${String(idx + 1).padStart(4, '0')}`,
          timestamp: baseTs,
          actor,
          sourceType: 'maintenance',
          sourceId: req.id,
          description: `Completed repair: ${req.title} (${req.unitLabel})`,
          lines: [
            {
              accountCode: '5000',
              debitCents: amountCents,
              creditCents: 0,
              description: `Contractor repair: ${req.title}`,
            },
            {
              accountCode: '1000',
              debitCents: 0,
              creditCents: amountCents,
              description: `Contractor disbursement: ${req.title}`,
            },
          ],
        })
      );
    });

  return entries;
}
