import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_LANTENN_STATE } from '../data/seedData';
import {
  calculateSouthAfricanVat,
  computeSarsVat201Summary,
  formatZARExact,
  fromCents,
  isValidSouthAfricanVatNumber,
  sanitizeCsvCell,
  toCents,
  validateTaxInvoiceCompliance,
} from './saAccountingEngine';
import {
  computeProfitAndLossFromLedger,
  computeTrialBalance,
  createBalancedJournalEntry,
} from './ledgerEngine';
import {
  anonymizeTenantForPopiaDeletion,
  authorizeAction,
  exportTenantPopiaPackage,
  generateTransactionRef,
  hasPermission,
  maskBankAccountNumber,
  maskEmailAddress,
  maskPhoneNumber,
  maskSaIdNumber,
} from './securityCompliance';
import {
  amendPropertyExpense,
  convertQuoteToTaxInvoice,
  createQuoteEstimate,
  issueTaxInvoice,
  postPropertyExpense,
  recordInvoicePayment,
  voidPropertyExpense,
  voidTaxInvoice,
} from './transactionLifecycle';
import { computePortfolioSummary } from './portfolioMath';

test('integer-cent ZAR arithmetic eliminates floating-point rounding drift and enforces 2-decimal precision', () => {
  const sumCents = toCents(0.1) + toCents(0.2);
  assert.equal(sumCents, 30);
  assert.equal(fromCents(sumCents), 0.3);
  assert.equal(formatZARExact(0.1 + 0.2), 'R0.30');
  assert.equal(formatZARExact(48500), 'R48,500.00');
  assert.equal(formatZARExact(-1620.5), '-R1,620.50');
  assert.equal(formatZARExact(2600.99, true), '+R2,600.99');
});

test('15% South African VAT engine supports VAT-inclusive, VAT-exclusive, zero-rated, exempt, and toggle-off modes', () => {
  const incl = calculateSouthAfricanVat(1150, 'vat_inclusive', true);
  assert.equal(incl.netAmount, 1000);
  assert.equal(incl.vatAmount, 150);
  assert.equal(incl.grossAmount, 1150);
  assert.equal(incl.netCents + incl.vatCents, incl.grossCents);

  const excl = calculateSouthAfricanVat(1000, 'vat_exclusive', true);
  assert.equal(excl.netAmount, 1000);
  assert.equal(excl.vatAmount, 150);
  assert.equal(excl.grossAmount, 1150);
  assert.equal(excl.netCents + excl.vatCents, excl.grossCents);

  // Odd cent rounding check (R100.00 inclusive -> VAT = R13.04, Net = R86.96)
  const odd = calculateSouthAfricanVat(100, 'vat_inclusive', true);
  assert.equal(odd.vatAmount, 13.04);
  assert.equal(odd.netAmount, 86.96);
  assert.equal(odd.netCents + odd.vatCents, odd.grossCents);

  const zero = calculateSouthAfricanVat(1500, 'zero_rated', true);
  assert.equal(zero.vatAmount, 0);
  assert.equal(zero.grossAmount, 1500);

  const toggledOff = calculateSouthAfricanVat(1150, 'vat_exclusive', false);
  assert.equal(toggledOff.vatAmount, 0);
  assert.equal(toggledOff.grossAmount, 1150);

  assert.equal(isValidSouthAfricanVatNumber('4190284751'), true);
  assert.equal(isValidSouthAfricanVatNumber('1234567890'), false);
});

test('SARS VAT201 summary computes output tax, input tax, and net Field 20 payable/refundable cleanly', () => {
  // Default residential portfolio (VAT toggle OFF -> exempt supplies, R0 VAT)
  const exempt201 = computeSarsVat201Summary(INITIAL_LANTENN_STATE);
  assert.equal(exempt201.vatRegistered, false);
  assert.equal(exempt201.totalOutputTax, 0);
  assert.equal(exempt201.totalInputTax, 0);
  assert.equal(exempt201.field20NetVatPayable, 0);
  assert.equal(exempt201.direction, 'Nil');

  // Toggle VAT ON (commercial/VAT-registered SME)
  const vatRegisteredState = {
    ...INITIAL_LANTENN_STATE,
    accountingConfig: {
      ...INITIAL_LANTENN_STATE.accountingConfig,
      vatRegistered: true,
    },
  };
  const vat201 = computeSarsVat201Summary(vatRegisteredState);
  assert.equal(vat201.vatRegistered, true);
  assert.ok(vat201.field1StandardRatedSupplies > 0);
  assert.ok(vat201.totalOutputTax > 0);
  assert.ok(vat201.totalInputTax > 0);
  assert.equal(
    vat201.field20NetVatPayableCents,
    vat201.totalOutputTaxCents - vat201.totalInputTaxCents
  );
  assert.equal(vat201.direction, 'Payable to SARS');
});

test('double-entry general ledger enforces Debit === Credit invariant and hydrates balanced seed Trial Balance', () => {
  const tb = computeTrialBalance(INITIAL_LANTENN_STATE.ledgerEntries);
  assert.equal(tb.isBalanced, true);
  assert.ok(tb.totalDebitCents > 0);
  assert.equal(tb.totalDebitCents, tb.totalCreditCents);

  const pnl = computeProfitAndLossFromLedger(INITIAL_LANTENN_STATE.ledgerEntries);
  assert.equal(pnl.trialBalanceBalanced, true);
  assert.equal(pnl.expenses, 7720);

  // Unbalanced entry must throw
  assert.throws(() => {
    createBalancedJournalEntry({
      id: 'jrn-bad',
      transactionRef: generateTransactionRef(),
      timestamp: new Date().toISOString(),
      actor: { id: 'usr-1', role: 'Owner' },
      sourceType: 'expense',
      sourceId: 'exp-bad',
      description: 'Broken journal',
      lines: [
        { accountCode: '5000', debitCents: 10000, creditCents: 0, description: 'DR' },
        { accountCode: '1000', debitCents: 0, creditCents: 9900, description: 'CR' },
      ],
    });
  }, /Unbalanced double-entry journal/);
});

test('strict lifecycle: Quote -> Sequential Tax Invoice (with SA VAT) -> Yoco Payment Reconciliation -> P&L Ledger', () => {
  const vatState = {
    ...INITIAL_LANTENN_STATE,
    accountingConfig: {
      ...INITIAL_LANTENN_STATE.accountingConfig,
      vatRegistered: true,
    },
  };

  assert.equal(validateTaxInvoiceCompliance(vatState.accountingConfig).valid, true);

  // 1. Create Quote
  const qRes = createQuoteEstimate(vatState, {
    tenantId: 'ten-1',
    validUntil: '20 Dec 2026',
    vatTreatment: 'vat_exclusive',
    lineItems: [
      {
        description: 'Commercial Parking Bay & Fibre Levy',
        quantity: 1,
        unitPriceCents: 100000, // R1,000.00 excl VAT -> R1,150.00 incl VAT
        vatTreatment: 'vat_exclusive',
      },
    ],
  });
  assert.equal(qRes.ok, true);
  assert.ok(qRes.resource);
  assert.match(qRes.resource.quoteNumber, /^QTE-2026-0301$/);
  assert.match(qRes.resource.transactionRef, /^TXN-ZA-\d{8}-[A-F0-9]{8}$/);
  assert.equal(qRes.resource.netAmount, 1000);
  assert.equal(qRes.resource.vatAmount, 150);
  assert.equal(qRes.resource.grossAmount, 1150);

  // 2. Convert Quote -> Sequential Tax Invoice
  const invRes = convertQuoteToTaxInvoice(qRes.nextState, qRes.resource.id, '01 Jan 2027');
  assert.equal(invRes.ok, true);
  assert.ok(invRes.resource);
  assert.equal(invRes.resource.invoiceNumber, 'INV-2026-1240');
  assert.equal(invRes.resource.isTaxInvoice, true);
  assert.equal(invRes.resource.supplierVatNumber, '4190284751');
  assert.equal(invRes.resource.amount, 1150);
  assert.equal(invRes.resource.vatAmount, 150);

  // Duplicate quote conversion must be blocked idempotently
  const dupConv = convertQuoteToTaxInvoice(invRes.nextState, qRes.resource.id, '01 Jan 2027');
  assert.equal(dupConv.duplicateBlocked, true);
  assert.equal(dupConv.nextState.invoices.length, invRes.nextState.invoices.length);

  // 3. Reconcile Yoco Payout against Tax Invoice
  const payRes = recordInvoicePayment(invRes.nextState, {
    invoiceId: invRes.resource.id,
    amount: 1150,
    method: 'Yoco Payout',
    reference: invRes.resource.reference,
    sourceType: 'reconciliation',
    idempotencyKey: 'yoco-payout-99102',
  });
  assert.equal(payRes.ok, true);
  assert.match(payRes.transactionRef ?? '', /^TXN-ZA-/);

  // Duplicate Yoco webhook / double-click must be blocked idempotently
  const dupPay = recordInvoicePayment(payRes.nextState, {
    invoiceId: invRes.resource.id,
    amount: 1150,
    method: 'Yoco Payout',
    reference: invRes.resource.reference,
    sourceType: 'reconciliation',
    idempotencyKey: 'yoco-payout-99102',
  });
  assert.equal(dupPay.duplicateBlocked, true);
  assert.equal(dupPay.nextState.payments.length, payRes.nextState.payments.length);

  // 4. Ledger remains strictly balanced
  const tb = computeTrialBalance(payRes.nextState.ledgerEntries);
  assert.equal(tb.isBalanced, true);
});

test('never hard-delete financial records: voiding posts equal-and-opposite reversal entries with mandatory reason log', () => {
  const startCount = INITIAL_LANTENN_STATE.expenses.length;
  const startExpensesTotal = computePortfolioSummary(INITIAL_LANTENN_STATE).monthlyExpenses;

  // Post a new expense of R500.00
  const postRes = postPropertyExpense(INITIAL_LANTENN_STATE, {
    propertyId: 'prop-pebble',
    category: 'Utilities',
    description: 'Water meter calibration fee',
    amount: 500,
    date: '08 Dec 2026',
    taxDeductible: true,
  });
  assert.equal(postRes.ok, true);
  assert.ok(postRes.resource);
  assert.equal(computePortfolioSummary(postRes.nextState).monthlyExpenses, startExpensesTotal + 500);

  // Amend expense immutably (posts reversal + repost)
  const amendRes = amendPropertyExpense(
    postRes.nextState,
    { ...postRes.resource, amount: 650 },
    'Corrected municipal invoice amount'
  );
  assert.equal(amendRes.ok, true);
  assert.equal(computePortfolioSummary(amendRes.nextState).monthlyExpenses, startExpensesTotal + 650);
  assert.equal(computeTrialBalance(amendRes.nextState.ledgerEntries).isBalanced, true);

  // Voiding without a reason must fail
  const noReason = voidPropertyExpense(amendRes.nextState, postRes.resource.id, '   ');
  assert.equal(noReason.ok, false);

  // Voiding with mandatory reason retains the record as status: 'Voided' and posts a Reversal Journal Entry
  const voidRes = voidPropertyExpense(
    amendRes.nextState,
    postRes.resource.id,
    'Duplicate municipal billing'
  );
  assert.equal(voidRes.ok, true);
  assert.equal(voidRes.nextState.expenses.length, startCount + 1); // Never hard-deleted!
  const voidedRec = voidRes.nextState.expenses.find((e) => e.id === postRes.resource!.id);
  assert.equal(voidedRec?.status, 'Voided');
  assert.equal(voidedRec?.voidReason, 'Duplicate municipal billing');
  assert.ok(voidedRec?.reversalJournalEntryId);

  // Active summary excludes voided record; Trial Balance remains balanced
  assert.equal(computePortfolioSummary(voidRes.nextState).monthlyExpenses, startExpensesTotal);
  assert.equal(computeTrialBalance(voidRes.nextState.ledgerEntries).isBalanced, true);

  // Voiding an unpaid invoice posts reversal entry and marks status Voided
  const invVoid = voidTaxInvoice(voidRes.nextState, 'inv-7', 'Credit note issued');
  assert.equal(invVoid.ok, true);
  assert.equal(invVoid.nextState.invoices.find((i) => i.id === 'inv-7')?.status, 'Voided');
  assert.equal(computeTrialBalance(invVoid.nextState.ledgerEntries).isBalanced, true);
});

test('RBAC permission tiers separate Owner, Accountant, and Cashier capabilities with audit logging', () => {
  assert.equal(hasPermission('Owner', 'manage_bank_accounts'), true);
  assert.equal(hasPermission('Accountant', 'export_tax_vat201'), true);
  assert.equal(hasPermission('Accountant', 'manage_bank_accounts'), false);
  assert.equal(hasPermission('Cashier', 'process_payments'), true);
  assert.equal(hasPermission('Cashier', 'create_invoices'), true);
  assert.equal(hasPermission('Cashier', 'view_bank_settings'), false);
  assert.equal(hasPermission('Cashier', 'export_tax_vat201'), false);
  assert.equal(hasPermission('Cashier', 'view_audit_logs'), false);
  assert.equal(hasPermission('Cashier', 'void_financial_records'), false);

  const cashierUser = INITIAL_LANTENN_STATE.teamMembers.find((u) => u.role === 'Cashier')!;
  const cashierState = { ...INITIAL_LANTENN_STATE, activeUser: cashierUser };

  // Cashier CAN issue an invoice
  const cashierInv = issueTaxInvoice(cashierState, {
    tenantId: 'ten-1',
    amount: 450,
    dueDate: '15 Dec 2026',
  });
  assert.equal(cashierInv.ok, true);

  // Cashier CANNOT void an expense — denied & logged to auditTrail
  const deniedVoid = voidPropertyExpense(cashierState, 'exp-1', 'Unauthorized attempt');
  assert.equal(deniedVoid.ok, false);
  assert.equal(deniedVoid.nextState.auditTrail[0]?.outcome, 'DENIED');

  // Cashier CANNOT access bank settings
  const bankAuth = authorizeAction(cashierUser, 'view_bank_settings', {
    action: 'VIEW_BANK_SETTINGS',
    entityType: 'bank_account',
    entityId: 'bank-fnb-kzn',
  });
  assert.equal(bankAuth.allowed, false);
});

test('POPIA PII masking, DSAR export, Right-to-Erasure anonymization, and CSV injection protection work safely', () => {
  assert.equal(maskSaIdNumber('9001015800084'), '900101••••084');
  assert.equal(maskBankAccountNumber('6281 4902 4821'), '•••• •••• 4821');
  assert.equal(maskPhoneNumber('+27 83 512 4019'), '+27 •• ••• 4019');
  assert.equal(maskEmailAddress('naledi.khumalo@gmail.com'), 'na••••@gmail.com');

  // Owner can export POPIA DSAR package
  const dsar = exportTenantPopiaPackage(INITIAL_LANTENN_STATE, 'ten-1');
  assert.equal(dsar.ok, true);
  if (dsar.ok) {
    assert.equal(dsar.data.consent.consented, true);
    assert.equal(dsar.data.profile.phoneMasked, '+27 •• ••• 4019');
    assert.match(dsar.data.profile.saIdMasked, /^\d{6}••••\d{3}$/);
  }

  // Right to Erasure anonymizes tenant PII while preserving immutable SARS ledger entries
  const ledgerLenBefore = INITIAL_LANTENN_STATE.ledgerEntries.length;
  const erased = anonymizeTenantForPopiaDeletion(
    INITIAL_LANTENN_STATE,
    'ten-1',
    'Tenant POPIA Sec 24 erasure request'
  );
  assert.equal(erased.ok, true);
  const redactedTenant = erased.nextState.tenants.find((t) => t.id === 'ten-1')!;
  assert.equal(redactedTenant.phone, 'REDACTED');
  assert.equal(redactedTenant.saIdNumber, undefined);
  assert.ok(redactedTenant.popiaConsent?.anonymizedAt);
  assert.equal(erased.nextState.ledgerEntries.length, ledgerLenBefore);

  // CSV formula injection defense
  assert.equal(sanitizeCsvCell('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.equal(sanitizeCsvCell('+cmd|/C calc'), "'+cmd|/C calc");
  assert.equal(sanitizeCsvCell('-1620.00'), '-1620.00'); // Legitimate negative numbers preserved
});
