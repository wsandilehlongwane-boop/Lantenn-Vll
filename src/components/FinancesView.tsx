import React, { useMemo, useState } from 'react';
import { Check, Download, Pencil, Plus, Trash2, Wrench, X } from 'lucide-react';
import { ExpenseCategory, LantennState, PropertyExpense } from '../types/lantenn';
import {
  computeBuildingProfitability,
  computeCompletedMaintenanceForMonth,
  computeExpenseBreakdown,
  computeMonthlyCashFlowSeries,
  formatZAR,
  PortfolioSummary,
} from '../utils/portfolioMath';
import {
  calculateSouthAfricanVat,
  defaultVatTreatmentForExpense,
  fromCents,
  mapExpenseCategoryToAccountCode,
  sanitizeCsvCell,
  toCents,
} from '../utils/saAccountingEngine';
import { hasPermission } from '../utils/securityCompliance';

interface FinancesViewProps {
  state: LantennState;
  summary: PortfolioSummary;
  onAddExpense: (data: {
    propertyId: string;
    category: ExpenseCategory;
    description: string;
    amount: number;
    date: string;
    taxDeductible: boolean;
  }) => void;
  onUpdateExpense: (expense: PropertyExpense) => void;
  onDeleteExpense: (expenseId: string) => void;
  onOpenMaintenance: () => void;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Rates & Levies',
  'Utilities',
  'Insurance',
  'Repairs',
  'Other',
];

export function FinancesView({
  state,
  summary,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onOpenMaintenance,
}: FinancesViewProps) {
  const [activeTab, setActiveTab] = useState<'cashflow' | 'breakdown' | 'expenses'>('cashflow');
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(5);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Clear Add Expense Modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newPropId, setNewPropId] = useState(state.properties[0]?.id ?? '');
  const [newCategory, setNewCategory] = useState<ExpenseCategory>('Rates & Levies');
  const [newDescription, setNewDescription] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newDate, setNewDate] = useState('08 Dec 2026');
  const [newTaxDeductible, setNewTaxDeductible] = useState(true);
  const [formError, setFormError] = useState('');

  // Inline Xero-style edit expense state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPropId, setEditPropId] = useState('');
  const [editCategory, setEditCategory] = useState<ExpenseCategory>('Rates & Levies');
  const [editDescription, setEditDescription] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTaxDeductible, setEditTaxDeductible] = useState(true);

  const propertyMap = useMemo(
    () => new Map(state.properties.map((p) => [p.id, p])),
    [state.properties]
  );

  const cashFlowSeries = useMemo(() => computeMonthlyCashFlowSeries(state), [state]);
  const expenseBreakdown = useMemo(() => computeExpenseBreakdown(state), [state]);
  const buildingProfitRows = useMemo(() => computeBuildingProfitability(state), [state]);

  const currentExpenses = useMemo(
    () =>
      (state.expenses ?? []).filter(
        (e) => e.month === state.currentMonthLabel && e.status !== 'Voided'
      ),
    [state.expenses, state.currentMonthLabel]
  );

  const completedMaintenanceThisMonth = useMemo(
    () =>
      computeCompletedMaintenanceForMonth(state.maintenanceRequests, state.currentMonthLabel),
    [state.maintenanceRequests, state.currentMonthLabel]
  );

  const activeMonthPoint =
    cashFlowSeries[Math.min(selectedMonthIdx, Math.max(0, cashFlowSeries.length - 1))] ??
    cashFlowSeries[cashFlowSeries.length - 1];

  const maxChartValue = Math.max(
    1,
    ...cashFlowSeries.map((pt) => Math.max(pt.income, pt.expenses))
  );

  const maxBuildingNet = Math.max(
    1,
    ...buildingProfitRows.map((b) => Math.max(0, b.netProfit))
  );

  const startEditing = (exp: PropertyExpense) => {
    setEditingId(exp.id);
    setEditPropId(exp.propertyId);
    setEditCategory(exp.category);
    setEditDescription(exp.description);
    setEditAmount(String(exp.amount));
    setEditDate(exp.date);
    setEditTaxDeductible(exp.taxDeductible);
    setFormError('');
  };

  const handleSaveEdit = (original: PropertyExpense) => {
    const parsedAmount = Number(editAmount);
    if (!editDescription.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Enter a description and valid Rand amount.');
      return;
    }
    onUpdateExpense({
      ...original,
      propertyId: editPropId,
      category: editCategory,
      description: editDescription.trim(),
      amount: fromCents(toCents(parsedAmount)),
      date: editDate.trim() || original.date,
      taxDeductible: editTaxDeductible,
    });
    setEditingId(null);
    setFormError('');
    setFeedback('Updated monthly expense and recalculated net profit.');
  };

  const handleCreateExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = Number(newAmount);
    if (!newDescription.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Enter a description and valid Rand amount.');
      return;
    }
    const exactAmount = fromCents(toCents(parsedAmount));
    onAddExpense({
      propertyId: newPropId || state.properties[0]?.id || '',
      category: newCategory,
      description: newDescription.trim(),
      amount: exactAmount,
      date: newDate.trim() || '08 Dec 2026',
      taxDeductible: newTaxDeductible,
    });
    setNewDescription('');
    setNewAmount('');
    setFormError('');
    setAddModalOpen(false);
    setActiveTab('expenses');
    setFeedback(`Added ${formatZAR(exactAmount)} expense for ${state.currentMonthLabel}.`);
  };

  const handleExportXeroCsv = () => {
    if (!hasPermission(state.activeUser.role, 'export_tax_vat201')) {
      setFeedback('Access restricted: only Owners or Accountants can export Xero & SARS tax files.');
      return;
    }

    const vatEnabled = Boolean(state.accountingConfig?.vatRegistered);
    const vatRate = state.accountingConfig?.vatRatePercent ?? 15;
    const currentInvoices = state.invoices.filter(
      (i) => i.month === state.currentMonthLabel && i.status !== 'Voided'
    );
    const tenantMap = new Map(state.tenants.map((t) => [t.id, t.fullName]));

    const rows: (string | number)[][] = [
      [
        'Type',
        'TransactionRef',
        'ContactName',
        'Category',
        'Date',
        'Description',
        'NetAmount',
        'VatAmount',
        'GrossAmount',
        'AccountCode',
        'TaxType',
      ],
      ...currentInvoices.map((inv) => {
        const treatment = inv.vatTreatment ?? (vatEnabled ? 'vat_inclusive' : 'exempt');
        const vat = calculateSouthAfricanVat(inv.amountPaid, treatment, vatEnabled, vatRate);
        return [
          'INCOME',
          inv.transactionRef ?? inv.invoiceNumber,
          tenantMap.get(inv.tenantId) ?? 'Tenant',
          'Rental Income',
          inv.dueDate,
          `Rent — ${propertyMap.get(inv.propertyId)?.name ?? 'Property'} ${inv.unitLabel}`,
          vat.netAmount.toFixed(2),
          vat.vatAmount.toFixed(2),
          vat.grossAmount.toFixed(2),
          '4000',
          vat.vatCents > 0 ? '15% Standard Rated' : treatment === 'zero_rated' ? 'Zero Rated' : 'Tax Exempt',
        ];
      }),
      ...currentExpenses.map((exp) => {
        const treatment = exp.vatTreatment ?? defaultVatTreatmentForExpense(exp.category);
        const vat = calculateSouthAfricanVat(
          exp.amount,
          treatment,
          vatEnabled && exp.taxDeductible,
          vatRate
        );
        return [
          'EXPENSE',
          exp.transactionRef ?? exp.id,
          propertyMap.get(exp.propertyId)?.name ?? 'Portfolio',
          exp.category,
          exp.date,
          exp.description,
          (-vat.netAmount).toFixed(2),
          (-vat.vatAmount).toFixed(2),
          (-vat.grossAmount).toFixed(2),
          exp.accountCode ?? mapExpenseCategoryToAccountCode(exp.category),
          vat.vatCents > 0
            ? '15% Input VAT'
            : exp.taxDeductible
              ? 'Zero Rated / Exempt'
              : 'Non-Deductible',
        ];
      }),
      ...completedMaintenanceThisMonth.map((req) => {
        const vat = calculateSouthAfricanVat(
          req.quotedAmount ?? 0,
          req.vatTreatment ?? 'vat_inclusive',
          vatEnabled,
          vatRate
        );
        return [
          'EXPENSE',
          req.id,
          propertyMap.get(req.propertyId)?.name ?? 'Property',
          'Maintenance',
          req.reportedDate,
          `${req.title} (${req.unitLabel})`,
          (-vat.netAmount).toFixed(2),
          (-vat.vatAmount).toFixed(2),
          (-vat.grossAmount).toFixed(2),
          '5000',
          vat.vatCents > 0 ? '15% Input VAT' : 'Tax Deductible',
        ];
      }),
    ];

    const csv = rows.map((r) => r.map((cell) => sanitizeCsvCell(cell)).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Lantenn-Xero-Finances-${state.currentMonthLabel.replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback(`Exported ${state.currentMonthLabel} Xero CSV (rent, expenses & repairs).`);
  };

  return (
    <div className="space-y-3">
      {/* Calm Page Header + 2 Clear Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-bold tracking-tight text-[#111827] leading-tight">
            Finances
          </h1>
          <p className="text-xs sm:text-sm text-[#5A6072] mt-0.5">
            {state.currentMonthLabel}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
          <button
            type="button"
            onClick={handleExportXeroCsv}
            className="inline-flex items-center justify-center gap-2 min-h-[38px] px-3.5 rounded-md border border-[#D4D0DE] bg-[#FFFFFF] hover:bg-[#F5F5F8] text-[#142B6F] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download strokeWidth={1.75} className="w-4 h-4 shrink-0" />
            <span>Xero CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFormError('');
              setAddModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[38px] px-3.5 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus strokeWidth={2} className="w-4 h-4 text-[#FFD601] shrink-0" />
            <span>Add expense</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="px-3.5 py-2.5 rounded-md bg-[#FFFBEB] border border-[#FFD601] text-sm font-medium text-[#111827] flex items-center justify-between gap-3"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-sm font-bold text-[#142B6F] underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Workday Compact Monthly Financial Totals Card */}
      <section
        aria-label="Monthly profit summary"
        className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] px-5 py-4 sm:px-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
          <div>
            <div className="text-[12px] font-medium text-[#5A6072]">Net profit</div>
            <div className="text-[28px] sm:text-[32px] font-extrabold tabular-nums tracking-tight text-[#111827] leading-tight">
              {formatZAR(summary.netCashFlow)}
            </div>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
            <div>
              <div className="text-[12px] font-medium text-[#5A6072]">Rent in</div>
              <div className="text-[19px] sm:text-[21px] font-bold tabular-nums text-[#142B6F] leading-tight">
                {formatZAR(summary.rentCollected)}
              </div>
            </div>
            <div>
              <div className="text-[12px] font-medium text-[#5A6072]">Expenses</div>
              <div className="text-[19px] sm:text-[21px] font-bold tabular-nums text-[#991B1B] leading-tight">
                -{formatZAR(summary.totalExpenses)}
              </div>
            </div>
            <div>
              <div className="text-[12px] font-medium text-[#5A6072]">Margin</div>
              <div className="text-[19px] sm:text-[21px] font-bold tabular-nums text-[#111827] leading-tight">
                {summary.profitMargin}%
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Workday Underline Tabs: Cash flow · Breakdown · Expenses */}
      <div
        role="tablist"
        aria-label="Finances views"
        className="border-b border-[#E1DEE6] flex items-center gap-6 overflow-x-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'cashflow'}
          onClick={() => setActiveTab('cashflow')}
          className={`pb-3 text-[14px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
            activeTab === 'cashflow'
              ? 'border-[#142B6F] text-[#142B6F] font-semibold'
              : 'border-transparent text-[#5A6072] hover:text-[#111827] font-medium'
          }`}
        >
          Cash flow
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'breakdown'}
          onClick={() => setActiveTab('breakdown')}
          className={`pb-3 text-[14px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
            activeTab === 'breakdown'
              ? 'border-[#142B6F] text-[#142B6F] font-semibold'
              : 'border-transparent text-[#5A6072] hover:text-[#111827] font-medium'
          }`}
        >
          Breakdown
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'expenses'}
          onClick={() => setActiveTab('expenses')}
          className={`pb-3 text-[14px] whitespace-nowrap border-b-2 inline-flex items-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'expenses'
              ? 'border-[#142B6F] text-[#142B6F] font-semibold'
              : 'border-transparent text-[#5A6072] hover:text-[#111827] font-medium'
          }`}
        >
          <span>Expenses</span>
          <span className="tabular-nums text-[12.5px] text-[#5A6072]">
            {currentExpenses.length + completedMaintenanceThisMonth.length}
          </span>
        </button>
      </div>

      {/* =====================================================================
          TAB 1: CASH FLOW — ONE SPACIOUS, EFFORTLESS 6-MONTH BAR CHART
         ===================================================================== */}
      {activeTab === 'cashflow' && (
        <section
          aria-labelledby="cashflow-chart-heading"
          className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h2 id="cashflow-chart-heading" className="text-base sm:text-lg font-bold text-[#111827]">
                6-month cash flow
              </h2>
              {activeMonthPoint && (
                <p className="text-sm text-[#5A6072] mt-0.5 tabular-nums flex flex-wrap items-center gap-x-2">
                  <span className="font-semibold text-[#111827]">{activeMonthPoint.month}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Rent{' '}
                    <strong className="font-bold text-[#142B6F]">
                      {formatZAR(activeMonthPoint.income)}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Expenses{' '}
                    <strong className="font-bold text-[#991B1B]">
                      -{formatZAR(activeMonthPoint.expenses)}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Profit{' '}
                    <strong className="font-bold text-[#111827]">
                      {formatZAR(activeMonthPoint.netProfit)}
                    </strong>
                  </span>
                </p>
              )}
            </div>

            <div className="flex items-center gap-4 text-xs sm:text-sm font-semibold text-[#5A6072] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#142B6F]" aria-hidden="true" />
                <span>Rent in</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#991B1B]" aria-hidden="true" />
                <span>Expenses</span>
              </span>
            </div>
          </div>

          {/* Compact, Airy 6-Month Bar Chart */}
          <div className="pt-1">
            <div
              className="grid grid-cols-6 gap-3 sm:gap-5 items-end h-[165px] sm:h-[175px] border-b border-[#EFEDF4] pb-2.5"
              role="group"
              aria-label="Monthly rent income and expenses bar chart"
            >
              {cashFlowSeries.map((pt, idx) => {
                const isSelected = idx === selectedMonthIdx;
                const incomePct = Math.max(8, Math.round((pt.income / maxChartValue) * 100));
                const expensePct = Math.max(6, Math.round((pt.expenses / maxChartValue) * 100));

                return (
                  <button
                    key={pt.month}
                    type="button"
                    onClick={() => setSelectedMonthIdx(idx)}
                    aria-label={`${pt.month}: Rent ${formatZAR(pt.income)}, Expenses ${formatZAR(pt.expenses)}, Net ${formatZAR(pt.netProfit)}`}
                    aria-pressed={isSelected}
                    className={`h-full flex flex-col justify-end items-center rounded-md px-2 pt-3 pb-1.5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#FFFBEB]/85' : 'hover:bg-[#F7F6FA]'
                    }`}
                  >
                    <div className="w-full flex-1 flex items-end justify-center gap-1.5 sm:gap-2">
                      <div
                        className={`w-4 sm:w-6 rounded-t-[4px] transition-all duration-300 ${
                          isSelected ? 'bg-[#142B6F]' : 'bg-[#142B6F]/75'
                        }`}
                        style={{ height: `${incomePct}%` }}
                      />
                      <div
                        className={`w-4 sm:w-6 rounded-t-[4px] transition-all duration-300 ${
                          isSelected ? 'bg-[#991B1B]' : 'bg-[#991B1B]/70'
                        }`}
                        style={{ height: `${expensePct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-6 gap-3 sm:gap-6 pt-3">
              {cashFlowSeries.map((pt, idx) => {
                const isSelected = idx === selectedMonthIdx;
                return (
                  <button
                    key={pt.shortLabel}
                    type="button"
                    onClick={() => setSelectedMonthIdx(idx)}
                    className={`text-center text-sm sm:text-[15px] cursor-pointer transition-colors ${
                      isSelected
                        ? 'font-bold text-[#142B6F]'
                        : 'font-medium text-[#5A6072] hover:text-[#111827]'
                    }`}
                  >
                    {pt.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          TAB 2: BREAKDOWN — SPACIOUS 2-COLUMN VIEW WITH ZERO TRUNCATION
         ===================================================================== */}
      {activeTab === 'breakdown' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {/* Expense Breakdown */}
          <section
            aria-labelledby="expense-breakdown-heading"
            className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h2 id="expense-breakdown-heading" className="text-base sm:text-lg font-bold text-[#111827]">
                  Where money went
                </h2>
                <span className="text-sm sm:text-base font-bold tabular-nums text-[#991B1B] shrink-0">
                  {formatZAR(summary.totalExpenses)}
                </span>
              </div>

              {expenseBreakdown.length === 0 ? (
                <p className="text-sm text-[#5A6072] py-4 text-center">
                  No expenses logged for {state.currentMonthLabel}.
                </p>
              ) : (
                <div className="space-y-3">
                  {expenseBreakdown.map((slice) => (
                    <div key={slice.category} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-semibold text-[#111827]">
                          {slice.category}
                        </span>
                        <span className="font-bold tabular-nums text-[#111827] shrink-0">
                          {formatZAR(slice.amount)}{' '}
                          <span className="text-xs font-medium text-[#5A6072]">
                            ({slice.sharePercent}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-[3px] bg-[#F0EEF5] overflow-hidden">
                        <div
                          className={`h-full rounded-[3px] transition-all duration-300 ${
                            slice.source === 'maintenance' ? 'bg-[#FFD601]' : 'bg-[#991B1B]'
                          }`}
                          style={{ width: `${Math.max(5, slice.sharePercent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#EFEDF4] flex items-center justify-between text-xs sm:text-sm gap-2">
              <span className="text-[#5A6072]">Includes completed repairs</span>
              <button
                type="button"
                onClick={() => setActiveTab('expenses')}
                className="font-bold text-[#142B6F] hover:underline cursor-pointer whitespace-nowrap"
              >
                Edit expenses
              </button>
            </div>
          </section>

          {/* Net Profit by Property */}
          <section
            aria-labelledby="building-profit-heading"
            className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-5 space-y-3"
          >
            <h2 id="building-profit-heading" className="text-base sm:text-lg font-bold text-[#111827]">
              Profit by property
            </h2>

            <div className="space-y-2.5">
              {buildingProfitRows.map((row) => {
                const barPct = Math.max(
                  6,
                  Math.round((Math.max(0, row.netProfit) / maxBuildingNet) * 100)
                );
                return (
                  <div key={row.propertyId} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-bold text-[#111827] truncate">
                        {row.propertyName}
                      </span>
                      <span className="text-sm font-extrabold tabular-nums text-[#142B6F] shrink-0">
                        {formatZAR(row.netProfit)}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-[3px] bg-[#F0EEF5] overflow-hidden">
                      <div
                        className="h-full rounded-[3px] bg-[#142B6F]"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 3: COMPACT 2-COLUMN MONTHLY EXPENSES + AUTO-TOTALLED MAINTENANCE
         ===================================================================== */}
      {activeTab === 'expenses' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Auto-Totalled Maintenance Expenses */}
          <section
            aria-labelledby="synced-maintenance-heading"
            className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-3 border-b border-[#EFEDF4] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-md bg-[#FFFBEB] text-[#142B6F] flex items-center justify-center shrink-0">
                  <Wrench strokeWidth={1.75} className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="synced-maintenance-heading"
                    className="text-base font-bold text-[#111827]"
                  >
                    Maintenance costs
                  </h2>
                  <p className="text-xs text-[#5A6072]">Auto-totalled from jobs</p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-base font-extrabold tabular-nums text-[#991B1B]">
                  -{formatZAR(summary.maintenanceSpend)}
                </div>
                <button
                  type="button"
                  onClick={onOpenMaintenance}
                  className="text-xs font-bold text-[#142B6F] hover:underline cursor-pointer"
                >
                  View jobs
                </button>
              </div>
            </div>

            {completedMaintenanceThisMonth.length === 0 ? (
              <div className="p-5 text-center text-sm text-[#5A6072]">
                No completed maintenance costs for {state.currentMonthLabel} yet.
              </div>
            ) : (
              <div className="divide-y divide-[#EFEDF4]">
                {completedMaintenanceThisMonth.map((job) => {
                  const prop = propertyMap.get(job.propertyId);
                  return (
                    <div
                      key={job.id}
                      className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#111827] truncate">
                          {job.title}
                        </div>
                        <div className="text-xs text-[#5A6072] truncate mt-0.5">
                          {prop?.name ?? 'Building'} · {job.unitLabel} · {job.reportedDate}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold tabular-nums text-[#991B1B]">
                          -{formatZAR(job.actualCost ?? job.approvedAmount ?? job.quotedAmount ?? 0)}
                        </div>
                        <div className="text-[11px] font-semibold text-[#142B6F]">Tax deductible</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Xero-Style Editable Monthly Property Expenses */}
          <section
            aria-labelledby="monthly-expenses-heading"
            className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-3 border-b border-[#EFEDF4] flex items-center justify-between gap-3">
              <h2
                id="monthly-expenses-heading"
                className="text-base font-bold text-[#111827]"
              >
                Monthly expenses ({currentExpenses.length})
              </h2>

              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setAddModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-md bg-[#FFD601] hover:bg-[#EBC400] text-[#142B6F] text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus strokeWidth={2.25} className="w-4 h-4" />
                <span>Add expense</span>
              </button>
            </div>

            {formError && !addModalOpen && (
              <div
                role="alert"
                className="mx-5 mt-4 px-4 py-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm font-semibold text-[#991B1B]"
              >
                {formError}
              </div>
            )}

            <div className="divide-y divide-[#EFEDF4]">
              {currentExpenses.length === 0 ? (
                <div className="p-6 text-center text-sm text-[#5A6072]">
                  No building expenses recorded for {state.currentMonthLabel} yet.
                </div>
              ) : (
                currentExpenses.map((exp) => {
                  const prop = propertyMap.get(exp.propertyId);
                  const isEditing = editingId === exp.id;

                  if (isEditing) {
                    return (
                      <div key={exp.id} className="p-5 bg-[#FFFBEB]/40 space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <select
                            aria-label="Edit building"
                            value={editPropId}
                            onChange={(e) => setEditPropId(e.target.value)}
                            className="h-10 px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] text-sm font-medium text-[#111827]"
                          >
                            {state.properties.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="Edit category"
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value as ExpenseCategory)}
                            className="h-10 px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] text-sm font-medium text-[#111827]"
                          >
                            {EXPENSE_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            aria-label="Edit description"
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            className="h-10 px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] text-sm text-[#111827]"
                          />
                          <input
                            type="number"
                            aria-label="Edit amount in Rand"
                            min={0.01}
                            step="0.01"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="h-10 px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] text-sm font-mono tabular-nums text-[#111827]"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#111827] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editTaxDeductible}
                              onChange={(e) => setEditTaxDeductible(e.target.checked)}
                              className="w-5 h-5 accent-[#142B6F]"
                            />
                            <span>Tax deductible</span>
                          </label>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-md border border-[#D4D0DE] bg-[#FFFFFF] text-sm font-semibold text-[#5A6072] cursor-pointer"
                            >
                              <X strokeWidth={1.75} className="w-4 h-4" />
                              <span>Cancel</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(exp)}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-4 rounded-md bg-[#142B6F] text-[#FFFFFF] text-sm font-bold cursor-pointer"
                            >
                              <Check strokeWidth={2} className="w-4 h-4 text-[#FFD601]" />
                              <span>Update</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={exp.id}
                      className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#111827] truncate">
                          {exp.description}
                        </div>
                        <div className="text-xs text-[#5A6072] truncate mt-0.5">
                          {prop?.name ?? 'Portfolio'} · {exp.category} · {exp.date}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <span className="text-sm font-bold tabular-nums text-[#991B1B]">
                          -{formatZAR(exp.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => startEditing(exp)}
                          aria-label={`Edit ${exp.description}`}
                          className="w-8 h-8 rounded-md bg-[#F0EEF5] hover:bg-[#FFD601] text-[#142B6F] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Pencil strokeWidth={1.75} className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteExpense(exp.id);
                            setFeedback(`Removed "${exp.description}" from monthly expenses.`);
                          }}
                          aria-label={`Delete ${exp.description}`}
                          className="w-8 h-8 rounded-md bg-[#FEF2F2] hover:bg-[#991B1B] text-[#991B1B] hover:text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 strokeWidth={1.75} className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-4 sm:px-5 py-3 bg-[#F9F8FB] border-t border-[#EFEDF4] flex items-center justify-between text-sm">
              <span className="font-semibold text-[#5A6072]">Total monthly expenses</span>
              <span className="font-extrabold tabular-nums text-[#991B1B]">
                -{formatZAR(summary.totalExpenses)}
              </span>
            </div>
          </section>
        </div>
      )}

      {/* Clear, Immediate Add Monthly Expense Modal */}
      {addModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add monthly expense"
          className="fixed inset-0 z-50 bg-[#111827]/55 backdrop-blur-[3px] flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => {
            setAddModalOpen(false);
            setFormError('');
          }}
        >
          <div
            className="w-full sm:max-w-[460px] bg-[#FFFFFF] rounded-t-xl sm:rounded-lg border border-[#DCD9E4] shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden w-10 h-1 bg-[#D6D2DF] rounded-full mx-auto mt-2.5" />

            <div className="px-6 pt-5 pb-4 border-b border-[#EFEDF4] flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#111827]">Add expense</h2>
                <p className="text-sm text-[#5A6072] mt-0.5">{state.currentMonthLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAddModalOpen(false);
                  setFormError('');
                }}
                aria-label="Close add expense dialog"
                className="w-9 h-9 rounded-md bg-[#F0EEF5] hover:bg-[#E4E1EC] flex items-center justify-center text-[#142B6F] shrink-0 cursor-pointer"
              >
                <X strokeWidth={1.75} className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExpense} className="p-6 space-y-4 overflow-y-auto">
              {formError && (
                <div
                  role="alert"
                  className="px-4 py-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm font-semibold text-[#991B1B]"
                >
                  {formError}
                </div>
              )}

              {/* Quick Category Selector */}
              <div>
                <div className="text-sm font-semibold text-[#5A6072] mb-2">Category</div>
                <div className="flex flex-wrap gap-2">
                  {EXPENSE_CATEGORIES.map((cat) => {
                    const selected = newCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setNewCategory(cat)}
                        className={`min-h-[36px] px-3 rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#142B6F] text-[#FFFFFF]'
                            : 'bg-[#F5F5F8] border border-[#DCD9E4] text-[#5A6072] hover:text-[#111827]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="fin-modal-prop" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                  Property
                </label>
                <select
                  id="fin-modal-prop"
                  value={newPropId}
                  onChange={(e) => setNewPropId(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-md bg-[#F5F5F8] border border-[#D4D0DE] focus:border-[#142B6F] focus:bg-[#FFFFFF] text-[15px] font-medium text-[#111827] outline-none"
                >
                  {state.properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fin-modal-desc" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                  Description
                </label>
                <input
                  id="fin-modal-desc"
                  type="text"
                  autoFocus
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="e.g. Monthly security & garden levy"
                  className="w-full h-11 px-3.5 rounded-md bg-[#F5F5F8] border border-[#D4D0DE] focus:border-[#142B6F] focus:bg-[#FFFFFF] text-[15px] text-[#111827] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fin-modal-amt" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                    Amount (R)
                  </label>
                  <input
                    id="fin-modal-amt"
                    type="number"
                    min={0.01}
                    step="0.01"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    placeholder="1450.00"
                    className="w-full h-11 px-3.5 rounded-md bg-[#F5F5F8] border border-[#D4D0DE] focus:border-[#142B6F] focus:bg-[#FFFFFF] text-[15px] font-mono tabular-nums text-[#111827] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="fin-modal-date" className="block text-sm font-semibold text-[#5A6072] mb-1.5">
                    Date
                  </label>
                  <input
                    id="fin-modal-date"
                    type="text"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-md bg-[#F5F5F8] border border-[#D4D0DE] focus:border-[#142B6F] focus:bg-[#FFFFFF] text-[15px] text-[#111827] outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-3 text-[15px] font-semibold text-[#111827] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newTaxDeductible}
                  onChange={(e) => setNewTaxDeductible(e.target.checked)}
                  className="w-5 h-5 accent-[#142B6F]"
                />
                <span>Tax-deductible expense</span>
              </label>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAddModalOpen(false);
                    setFormError('');
                  }}
                  className="min-h-[42px] rounded-md border border-[#D4D0DE] bg-[#FFFFFF] text-[14.5px] font-semibold text-[#5A6072] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] rounded-md bg-[#FFD601] hover:bg-[#EBC400] text-[#142B6F] text-[14.5px] font-bold cursor-pointer"
                >
                  Save expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
