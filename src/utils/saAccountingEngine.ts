import {
  AccountCode,
  AccountingConfig,
  ExpenseCategory,
  LantennState,
  VatTreatment,
} from '../types/lantenn';

export const SA_STANDARD_VAT_RATE = 15; // 15% South African statutory VAT rate

/**
 * Converts a Rand decimal value to exact integer cents to eliminate IEEE-754 floating-point drift.
 */
export function toCents(amountRands: number): number {
  if (!Number.isFinite(amountRands)) return 0;
  return Math.round((amountRands + Number.EPSILON) * 100);
}

/**
 * Converts exact integer cents back to a 2-decimal Rand number.
 */
export function fromCents(cents: number): number {
  if (!Number.isFinite(cents)) return 0;
  return Math.round(cents) / 100;
}

export function addCents(...values: number[]): number {
  return values.reduce((acc, v) => acc + Math.round(v), 0);
}

export function subCents(a: number, b: number): number {
  return Math.round(a) - Math.round(b);
}

/**
 * Strict 2-decimal South African Rand (ZAR / R) formatting derived from integer cents.
 * Prevents floating-point artifacts like R1,200.0000000001 or R17.249999999996.
 */
export function formatZARExact(amountRands: number, showPlus = false): string {
  const cents = toCents(amountRands);
  const isNeg = cents < 0;
  const absCents = Math.abs(cents);
  const whole = Math.floor(absCents / 100);
  const frac = String(absCents % 100).padStart(2, '0');
  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  if (isNeg) return `-R${wholeFormatted}.${frac}`;
  const prefix = showPlus && absCents > 0 ? '+' : '';
  return `${prefix}R${wholeFormatted}.${frac}`;
}

export interface VatBreakdown {
  treatment: VatTreatment;
  vatEnabled: boolean;
  vatRatePercent: number;
  netCents: number;
  vatCents: number;
  grossCents: number;
  netAmount: number;
  vatAmount: number;
  grossAmount: number;
}

/**
 * Toggleable South African 15% VAT calculation engine using pure integer-cent arithmetic.
 * Guarantees invariant: netCents + vatCents === grossCents for every treatment.
 */
export function calculateSouthAfricanVat(
  amountRands: number,
  treatment: VatTreatment,
  vatEnabled: boolean,
  vatRatePercent = SA_STANDARD_VAT_RATE
): VatBreakdown {
  const inputCents = Math.max(0, toCents(amountRands));

  if (!vatEnabled || treatment === 'zero_rated' || treatment === 'exempt' || vatRatePercent <= 0) {
    return {
      treatment: vatEnabled ? treatment : 'exempt',
      vatEnabled,
      vatRatePercent: 0,
      netCents: inputCents,
      vatCents: 0,
      grossCents: inputCents,
      netAmount: fromCents(inputCents),
      vatAmount: 0,
      grossAmount: fromCents(inputCents),
    };
  }

  if (treatment === 'vat_inclusive') {
    // Exact rational extraction: VAT = Gross * rate / (100 + rate)
    const vatCents = Math.round((inputCents * vatRatePercent) / (100 + vatRatePercent));
    const netCents = inputCents - vatCents;
    return {
      treatment,
      vatEnabled: true,
      vatRatePercent,
      netCents,
      vatCents,
      grossCents: inputCents,
      netAmount: fromCents(netCents),
      vatAmount: fromCents(vatCents),
      grossAmount: fromCents(inputCents),
    };
  }

  // vat_exclusive: VAT = Net * rate / 100; Gross = Net + VAT
  const vatCents = Math.round((inputCents * vatRatePercent) / 100);
  const grossCents = inputCents + vatCents;
  return {
    treatment,
    vatEnabled: true,
    vatRatePercent,
    netCents: inputCents,
    vatCents,
    grossCents,
    netAmount: fromCents(inputCents),
    vatAmount: fromCents(vatCents),
    grossAmount: fromCents(grossCents),
  };
}

/**
 * Validates South African SARS VAT vendor registration number (10 digits, always begins with '4').
 */
export function isValidSouthAfricanVatNumber(vatNumber: string): boolean {
  const digits = vatNumber.replace(/\s+/g, '');
  return /^4\d{9}$/.test(digits);
}

/**
 * Validates mandatory SARS Tax Invoice fields (VAT Act Section 20).
 */
export function validateTaxInvoiceCompliance(config: AccountingConfig): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!config.supplierLegalName.trim()) {
    errors.push('Supplier legal name is required for SA tax invoices.');
  }
  if (!config.supplierAddress.trim()) {
    errors.push('Supplier physical address is required for SA tax invoices.');
  }
  if (config.vatRegistered && !isValidSouthAfricanVatNumber(config.vatRegistrationNumber)) {
    errors.push('Valid 10-digit SARS VAT registration number (starting with 4) is required.');
  }
  return { valid: errors.length === 0, errors };
}

export function mapExpenseCategoryToAccountCode(category: ExpenseCategory): AccountCode {
  switch (category) {
    case 'Rates & Levies':
      return '5100';
    case 'Utilities':
      return '5200';
    case 'Insurance':
      return '5300';
    case 'Repairs':
      return '5000';
    default:
      return '5900';
  }
}

export function defaultVatTreatmentForExpense(category: ExpenseCategory): VatTreatment {
  // Municipal rates & sectional title levies are typically zero-rated / exempt in SA;
  // repairs, insurance, and general contractor services carry 15% VAT.
  if (category === 'Rates & Levies') return 'zero_rated';
  return 'vat_inclusive';
}

export interface SarsVat201Summary {
  taxPeriod: string;
  vatRegistered: boolean;
  vatRegistrationNumber: string;
  vatRatePercent: number;
  // Output Tax (Supplies)
  field1StandardRatedSuppliesCents: number;
  field1AOutputTaxCents: number;
  field2ZeroRatedSuppliesCents: number;
  field3ExemptSuppliesCents: number;
  totalOutputTaxCents: number;
  // Input Tax (Expenses & Repairs)
  field14CapitalGoodsInputTaxCents: number;
  field15OtherGoodsServicesInputTaxCents: number;
  totalInputTaxCents: number;
  // Net SARS Position (Field 20)
  field20NetVatPayableCents: number;
  // 2-decimal Rand values
  field1StandardRatedSupplies: number;
  field1AOutputTax: number;
  field2ZeroRatedSupplies: number;
  field3ExemptSupplies: number;
  totalOutputTax: number;
  totalInputTax: number;
  field20NetVatPayable: number;
  direction: 'Payable to SARS' | 'Refundable from SARS' | 'Nil';
}

/**
 * Computes a complete SARS VAT201 return summary for the current period in exact integer cents.
 * Excludes voided invoices and voided expenses.
 */
export function computeSarsVat201Summary(
  state: LantennState,
  periodLabel = state.currentMonthLabel
): SarsVat201Summary {
  const config = state.accountingConfig;
  const vatEnabled = Boolean(config?.vatRegistered);
  const vatRate = config?.vatRatePercent ?? SA_STANDARD_VAT_RATE;

  let field1StandardRatedSuppliesCents = 0;
  let field1AOutputTaxCents = 0;
  let field2ZeroRatedSuppliesCents = 0;
  let field3ExemptSuppliesCents = 0;
  let field15OtherGoodsServicesInputTaxCents = 0;

  const activeInvoices = state.invoices.filter(
    (inv) => inv.month === periodLabel && inv.status !== 'Voided'
  );

  for (const inv of activeInvoices) {
    // Residential rental is VAT-exempt by default unless explicitly flagged standard/zero-rated
    const treatment: VatTreatment = inv.vatTreatment ?? (vatEnabled ? 'vat_inclusive' : 'exempt');
    const breakdown = calculateSouthAfricanVat(inv.amount, treatment, vatEnabled, vatRate);

    if (!vatEnabled || treatment === 'exempt') {
      field3ExemptSuppliesCents += breakdown.grossCents;
    } else if (treatment === 'zero_rated') {
      field2ZeroRatedSuppliesCents += breakdown.grossCents;
    } else {
      field1StandardRatedSuppliesCents += breakdown.grossCents;
      field1AOutputTaxCents += breakdown.vatCents;
    }
  }

  const activeExpenses = (state.expenses ?? []).filter(
    (exp) => exp.month === periodLabel && exp.status !== 'Voided'
  );

  for (const exp of activeExpenses) {
    if (!exp.taxDeductible) continue;
    const treatment = exp.vatTreatment ?? defaultVatTreatmentForExpense(exp.category);
    const breakdown = calculateSouthAfricanVat(exp.amount, treatment, vatEnabled, vatRate);
    field15OtherGoodsServicesInputTaxCents += breakdown.vatCents;
  }

  const monthToken = periodLabel.trim().slice(0, 3).toLowerCase();
  const completedMaintenance = state.maintenanceRequests.filter(
    (req) =>
      req.stage === 'Completed' &&
      (req.quotedAmount ?? 0) > 0 &&
      req.reportedDate.toLowerCase().includes(monthToken)
  );

  for (const req of completedMaintenance) {
    const treatment = req.vatTreatment ?? 'vat_inclusive';
    const breakdown = calculateSouthAfricanVat(req.quotedAmount ?? 0, treatment, vatEnabled, vatRate);
    field15OtherGoodsServicesInputTaxCents += breakdown.vatCents;
  }

  const totalOutputTaxCents = field1AOutputTaxCents;
  const totalInputTaxCents = field15OtherGoodsServicesInputTaxCents;
  const field20NetVatPayableCents = totalOutputTaxCents - totalInputTaxCents;

  const direction: SarsVat201Summary['direction'] =
    field20NetVatPayableCents > 0
      ? 'Payable to SARS'
      : field20NetVatPayableCents < 0
        ? 'Refundable from SARS'
        : 'Nil';

  return {
    taxPeriod: periodLabel,
    vatRegistered: vatEnabled,
    vatRegistrationNumber: config?.vatRegistrationNumber ?? '',
    vatRatePercent: vatEnabled ? vatRate : 0,
    field1StandardRatedSuppliesCents,
    field1AOutputTaxCents,
    field2ZeroRatedSuppliesCents,
    field3ExemptSuppliesCents,
    totalOutputTaxCents,
    field14CapitalGoodsInputTaxCents: 0,
    field15OtherGoodsServicesInputTaxCents,
    totalInputTaxCents,
    field20NetVatPayableCents,
    field1StandardRatedSupplies: fromCents(field1StandardRatedSuppliesCents),
    field1AOutputTax: fromCents(field1AOutputTaxCents),
    field2ZeroRatedSupplies: fromCents(field2ZeroRatedSuppliesCents),
    field3ExemptSupplies: fromCents(field3ExemptSuppliesCents),
    totalOutputTax: fromCents(totalOutputTaxCents),
    totalInputTax: fromCents(totalInputTaxCents),
    field20NetVatPayable: fromCents(field20NetVatPayableCents),
    direction,
  };
}

/**
 * Neutralizes CSV formula injection (=, +, -, @, tab, CR) and safely quotes values for Xero/Sage export.
 */
export function sanitizeCsvCell(value: string | number): string {
  const str = String(value);
  const formulaRisk = /^[=+\-@\t\r]/.test(str);
  const safe = formulaRisk && !/^-?\d+(\.\d+)?$/.test(str) ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return /[",\n\r]/.test(escaped) ? `"${escaped}"` : escaped;
}
