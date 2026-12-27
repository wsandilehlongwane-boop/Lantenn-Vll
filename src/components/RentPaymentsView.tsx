import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileSpreadsheet,
  Folder,
  Mail,
  MessageCircle,
  Search,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { SAMPLE_BANK_STATEMENT } from '../data/seedData';
import {
  AutomationSettings,
  BankStatementRow,
  LantennState,
  ProofOfPayment,
  RentTab,
} from '../types/lantenn';
import {
  computeReceiptTimingInsight,
  formatOrdinalDay,
  formatZAR,
  parseCsvStatement,
  PortfolioSummary,
  reconcileBankStatementRows,
} from '../utils/portfolioMath';
import { RemindButton } from './RemindButton';

const SETUP_REMINDER_DAYS = [1, 20, 24, 25, 26, 27, 28];

interface RentPaymentsViewProps {
  state: LantennState;
  summary: PortfolioSummary;
  activeTab: RentTab;
  onChangeTab: (tab: RentTab) => void;
  onVerifyInvoicePayment: (invoiceId: string) => void;
  onApproveProofOfPayment: (popId: string) => void;
  onDeclineProofOfPayment: (popId: string) => void;
  onSendReminder: (invoiceId: string) => void;
  onRemindAllUnpaid: () => number;
  onApplyReconciliation: (invoiceIds: string[], matchedTotal: number) => void;
  onOpenGenerateInvoice: () => void;
  onUpdateAutomationSettings: (patch: Partial<AutomationSettings>) => void;
}

export function RentPaymentsView({
  state,
  summary,
  activeTab,
  onChangeTab,
  onVerifyInvoicePayment,
  onApproveProofOfPayment,
  onDeclineProofOfPayment,
  onSendReminder,
  onRemindAllUnpaid,
  onApplyReconciliation,
  onOpenGenerateInvoice,
  onUpdateAutomationSettings,
}: RentPaymentsViewProps) {
  const normalizedTab: RentTab = activeTab === 'proofs' ? 'proofs' : 'roll';
  const [rollSegment, setRollSegment] = useState<'unpaid' | 'paid'>('unpaid');
  const activeView: 'unpaid' | 'receipts' | 'paid' =
    normalizedTab === 'proofs' ? 'receipts' : rollSegment;

  const [showReconciler, setShowReconciler] = useState(false);
  const [statementRows, setStatementRows] = useState<BankStatementRow[]>(SAMPLE_BANK_STATEMENT);
  const [csvInput, setCsvInput] = useState('');
  const [paidSearch, setPaidSearch] = useState('');
  const [expandedPaidPropertyId, setExpandedPaidPropertyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [inspectingReceipt, setInspectingReceipt] = useState<ProofOfPayment | null>(null);

  // One-time first-visit Rent Reminder Setup Modal state
  const auto = state.automationSettings;
  const showFirstTimeReminderModal = !auto.rentReminderSetupComplete && normalizedTab === 'roll';
  const [setupDay, setSetupDay] = useState<number>(auto.rentReminderDay);
  const [setupWhatsapp, setSetupWhatsapp] = useState<boolean>(auto.reminderChannels.whatsapp);
  const [setupEmail, setSetupEmail] = useState<boolean>(auto.reminderChannels.email);
  const [setupSms, setSetupSms] = useState<boolean>(auto.reminderChannels.sms);
  const [setupLateNudge, setSetupLateNudge] = useState<boolean>(auto.lateFollowUpEnabled);

  useEffect(() => {
    if (!inspectingReceipt && !showFirstTimeReminderModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (inspectingReceipt) {
        setInspectingReceipt(null);
      } else if (showFirstTimeReminderModal) {
        onUpdateAutomationSettings({ rentReminderSetupComplete: true });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectingReceipt, showFirstTimeReminderModal, onUpdateAutomationSettings]);

  const handleSaveReminderSetup = (e: React.FormEvent) => {
    e.preventDefault();
    const anyChannel = setupWhatsapp || setupEmail || setupSms;
    onUpdateAutomationSettings({
      rentReminderEnabled: true,
      rentReminderDay: setupDay,
      reminderChannels: {
        whatsapp: anyChannel ? setupWhatsapp : true,
        email: setupEmail,
        sms: setupSms,
      },
      lateFollowUpEnabled: setupLateNudge,
      rentReminderSetupComplete: true,
    });
    setFeedback(
      `Monthly rent reminders set for the ${formatOrdinalDay(setupDay)}. You can adjust them anytime in Settings.`
    );
  };

  const handleSkipReminderSetup = () => {
    onUpdateAutomationSettings({
      rentReminderSetupComplete: true,
    });
  };

  const tenantMap = useMemo(
    () => new Map(state.tenants.map((t) => [t.id, t])),
    [state.tenants]
  );
  const propertyMap = useMemo(
    () => new Map(state.properties.map((p) => [p.id, p])),
    [state.properties]
  );
  const bankMap = useMemo(
    () => new Map(state.bankAccounts.map((b) => [b.id, b])),
    [state.bankAccounts]
  );

  const currentInvoices = useMemo(
    () =>
      state.invoices.filter(
        (inv) => inv.month === state.currentMonthLabel && inv.status !== 'Voided'
      ),
    [state.invoices, state.currentMonthLabel]
  );

  const unpaidInvoices = useMemo(
    () => currentInvoices.filter((inv) => inv.amount - inv.amountPaid > 0),
    [currentInvoices]
  );

  const paidInvoices = useMemo(() => {
    const paid = currentInvoices.filter((inv) => inv.amount - inv.amountPaid <= 0);
    const q = paidSearch.trim().toLowerCase();
    if (!q) return paid;
    return paid.filter((inv) => {
      const tenant = tenantMap.get(inv.tenantId);
      const property = propertyMap.get(inv.propertyId);
      return (
        tenant?.fullName.toLowerCase().includes(q) ||
        property?.name.toLowerCase().includes(q) ||
        inv.unitLabel.toLowerCase().includes(q) ||
        inv.reference.toLowerCase().includes(q)
      );
    });
  }, [currentInvoices, paidSearch, tenantMap, propertyMap]);

  const pendingReceipts = useMemo(
    () => (state.proofsOfPayment ?? []).filter((p) => p.status === 'Pending Review'),
    [state.proofsOfPayment]
  );

  const reviewedReceipts = useMemo(
    () => (state.proofsOfPayment ?? []).filter((p) => p.status !== 'Pending Review'),
    [state.proofsOfPayment]
  );

  const totalPaidCount = currentInvoices.length - unpaidInvoices.length;

  const reconciliationMatches = reconcileBankStatementRows(
    statementRows,
    state.invoices,
    state.tenants,
    state.properties
  );
  const matchedEntries = reconciliationMatches.filter((m) => m.matchedInvoiceId);

  const handleLoadCsv = () => {
    const parsed = parseCsvStatement(csvInput);
    if (parsed.length === 0) {
      setFeedback('Could not read rows. Use format: Date, Description, Reference, Amount');
      return;
    }
    setStatementRows(parsed);
    setFeedback(`Loaded ${parsed.length} bank entries ready to match.`);
  };

  const handleApplyMatches = () => {
    const ids = matchedEntries
      .map((m) => m.matchedInvoiceId)
      .filter((id): id is string => Boolean(id));
    if (ids.length === 0) return;
    const total = matchedEntries.reduce((sum, m) => sum + m.row.amount, 0);
    onApplyReconciliation(ids, total);
    setShowReconciler(false);
    setFeedback(`Auto-matched ${ids.length} bank EFT payments totalling ${formatZAR(total)}.`);
  };

  const handleRemindAll = () => {
    const count = onRemindAllUnpaid();
    if (count > 0) {
      setFeedback(`Sent payment reminders to ${count} ${count === 1 ? 'tenant' : 'tenants'}.`);
    }
  };

  const handleApproveReceipt = (receipt: ProofOfPayment) => {
    const tenant = tenantMap.get(receipt.tenantId);
    onApproveProofOfPayment(receipt.id);
    setInspectingReceipt(null);
    setFeedback(
      `Confirmed ${formatZAR(receipt.amount)} from ${tenant?.fullName ?? 'tenant'} and marked rent paid.`
    );
  };

  const handleDeclineReceipt = (receipt: ProofOfPayment) => {
    const tenant = tenantMap.get(receipt.tenantId);
    onDeclineProofOfPayment(receipt.id);
    setInspectingReceipt(null);
    setFeedback(
      `Declined proof of payment from ${tenant?.fullName ?? 'tenant'}. Tenant can upload a fresh slip.`
    );
  };

  const paidByPropertyFolders = useMemo(() => {
    return state.properties
      .map((prop) => {
        const items = paidInvoices.filter((inv) => inv.propertyId === prop.id);
        const total = items.reduce((sum, inv) => sum + inv.amount, 0);
        return { property: prop, items, total };
      })
      .filter((group) => group.items.length > 0);
  }, [state.properties, paidInvoices]);

  return (
    <div className="space-y-4">
      {/* Calm Page Header + 2 Clear Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#111827] leading-tight">
            Rent
          </h1>
          <p className="text-sm sm:text-[15px] text-[#5A6072] mt-0.5">
            {state.currentMonthLabel}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setShowReconciler((prev) => !prev);
              setFeedback(null);
            }}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-md border border-[#D4D0DE] bg-[#FFFFFF] hover:bg-[#F5F5F8] hover:border-[#142B6F] text-[#142B6F] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>Match bank</span>
          </button>

          <button
            type="button"
            onClick={onOpenGenerateInvoice}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>New invoice</span>
          </button>
        </div>
      </div>

      {/* Status Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className="p-3.5 rounded-md bg-[#FFFBEB] border border-[#FFD601] text-sm font-medium text-[#111827] flex items-center justify-between gap-3"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-bold text-[#142B6F] underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 1-Click Bank EFT Auto-Matcher */}
      {showReconciler && (
        <section
          aria-label="Automatic bank EFT matcher"
          className="bg-[#FFFFFF] rounded-lg border-2 border-[#142B6F] p-5 space-y-4 shadow-sm"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#111827]">
                Match {state.currentMonthLabel} bank statement
              </h2>
              <p className="text-xs text-[#5A6072] mt-0.5">
                Lantenn matches tenant bank deposits directly to unpaid rent.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowReconciler(false)}
              className="text-xs font-semibold text-[#5A6072] hover:text-[#111827] cursor-pointer shrink-0"
            >
              Close
            </button>
          </div>

          <div className="divide-y divide-[#EFEDF4] border border-[#DCD9E4] rounded-md overflow-hidden">
            {reconciliationMatches.map((match) => (
              <div
                key={match.row.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#FFFFFF]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#111827] truncate">
                    {match.row.description}{' '}
                    <span className="font-mono text-xs text-[#5A6072]">({match.row.reference})</span>
                  </div>
                  <div className="text-xs text-[#5A6072]">
                    {match.tenantName
                      ? `${match.tenantName} · ${match.propertyName}`
                      : 'Not a rent deposit'}
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="font-mono tabular-nums font-bold text-sm text-[#111827]">
                    {formatZAR(match.row.amount)}
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      match.status === 'Exact Match' ? 'text-[#142B6F]' : 'text-[#5A6072]'
                    }`}
                  >
                    {match.status}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <details className="text-xs">
            <summary className="font-semibold text-[#142B6F] cursor-pointer">
              Paste custom bank CSV lines
            </summary>
            <div className="mt-2 space-y-2">
              <textarea
                rows={2}
                value={csvInput}
                onChange={(e) => setCsvInput(e.target.value)}
                placeholder="08 Dec 2026, FNB EFT S DLAMINI, ISLAND15-4B, 2600"
                className="w-full p-2.5 rounded-md border border-[#D4D0DE] bg-[#F6F6F6] font-mono text-xs"
              />
              <button
                type="button"
                onClick={handleLoadCsv}
                className="min-h-[34px] px-3.5 rounded-md border border-[#D4D0DE] text-xs font-semibold text-[#111827] cursor-pointer"
              >
                Scan lines
              </button>
            </div>
          </details>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#EFEDF4]">
            <span className="text-xs font-medium text-[#5A6072]">
              {matchedEntries.length === 0
                ? 'All unpaid invoices are already settled'
                : `${matchedEntries.length} ${matchedEntries.length === 1 ? 'deposit' : 'deposits'} ready to tick off`}
            </span>
            <button
              type="button"
              disabled={matchedEntries.length === 0}
              onClick={handleApplyMatches}
              className="min-h-[40px] px-5 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] disabled:opacity-40 text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              Mark matched as paid
            </button>
          </div>
        </section>
      )}

      {/* Workday Monthly Rent Totals Summary Card */}
      <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] px-5 py-4 sm:px-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
            <div>
              <div className="text-[12px] font-medium text-[#5A6072]">Collected</div>
              <div className="text-[28px] sm:text-[32px] font-extrabold tabular-nums tracking-tight text-[#111827] leading-tight">
                {formatZAR(summary.rentCollected)}
              </div>
            </div>
            <div>
              <div className="text-[12px] font-medium text-[#5A6072]">
                {unpaidInvoices.length === 0 ? 'Status' : 'Outstanding'}
              </div>
              <div
                className={`text-[20px] sm:text-[22px] font-bold tabular-nums leading-tight ${
                  unpaidInvoices.length === 0 ? 'text-[#142B6F]' : 'text-[#991B1B]'
                }`}
              >
                {unpaidInvoices.length === 0
                  ? 'All paid'
                  : formatZAR(summary.outstandingAmount)}
              </div>
            </div>
            <div>
              <div className="text-[12px] font-medium text-[#5A6072]">Collection rate</div>
              <div className="text-[20px] sm:text-[22px] font-bold tabular-nums text-[#142B6F] leading-tight">
                {summary.collectionRate}%
              </div>
            </div>
          </div>

          {pendingReceipts.length > 0 && activeView !== 'receipts' && (
            <button
              type="button"
              onClick={() => onChangeTab('proofs')}
              className="self-start sm:self-center px-4 py-2 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-[13px] font-semibold whitespace-nowrap cursor-pointer"
            >
              Review {pendingReceipts.length} {pendingReceipts.length === 1 ? 'proof' : 'proofs'}
            </button>
          )}
        </div>

        <div
          className="h-2 w-full rounded-[3px] bg-[#EFEFF4] overflow-hidden"
          role="progressbar"
          aria-valuenow={summary.collectionRate}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Monthly rent collection progress"
        >
          <div
            className="h-full rounded-[3px] bg-[#142B6F] transition-all duration-500"
            style={{ width: `${Math.min(100, summary.collectionRate)}%` }}
          />
        </div>
      </section>

      {/* Workday Underline Tabs: Unpaid · Proof of payments · Paid */}
      <div
        role="tablist"
        aria-label="Rent sections"
        className="border-b border-[#E1DEE6] flex items-center gap-6 overflow-x-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeView === 'unpaid'}
          onClick={() => {
            onChangeTab('roll');
            setRollSegment('unpaid');
          }}
          className={`pb-3 text-[14px] whitespace-nowrap border-b-2 inline-flex items-center gap-2 transition-colors cursor-pointer ${
            activeView === 'unpaid'
              ? 'border-[#142B6F] text-[#142B6F] font-semibold'
              : 'border-transparent text-[#5A6072] hover:text-[#111827] font-medium'
          }`}
        >
          <span>Unpaid</span>
          <span className="tabular-nums text-[12.5px] font-bold text-[#991B1B]">
            {unpaidInvoices.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeView === 'receipts'}
          onClick={() => onChangeTab('proofs')}
          className={`pb-3 text-[14px] whitespace-nowrap border-b-2 inline-flex items-center gap-2 transition-colors cursor-pointer ${
            activeView === 'receipts'
              ? 'border-[#142B6F] text-[#142B6F] font-semibold'
              : 'border-transparent text-[#5A6072] hover:text-[#111827] font-medium'
          }`}
        >
          <span>Proof of payments</span>
          {pendingReceipts.length > 0 && (
            <span className="min-w-[20px] h-[20px] px-1.5 rounded-[4px] bg-[#FFD601] text-[#142B6F] text-[11px] font-extrabold tabular-nums inline-flex items-center justify-center">
              {pendingReceipts.length}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeView === 'paid'}
          onClick={() => {
            onChangeTab('roll');
            setRollSegment('paid');
          }}
          className={`pb-3 text-[14px] whitespace-nowrap border-b-2 inline-flex items-center gap-2 transition-colors cursor-pointer ${
            activeView === 'paid'
              ? 'border-[#142B6F] text-[#142B6F] font-semibold'
              : 'border-transparent text-[#5A6072] hover:text-[#111827] font-medium'
          }`}
        >
          <span>Paid</span>
          <span className="tabular-nums text-[12.5px] text-[#5A6072]">
            {totalPaidCount}
          </span>
        </button>
      </div>

      {/* =====================================================================
          TAB 1: UNPAID — SINGLE CALM FOCUS LIST
         ===================================================================== */}
      {activeView === 'unpaid' && (
          <section
            aria-labelledby="still-owed-heading"
            className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-visible"
          >
            <div className="px-6 py-4 border-b border-[#EFEDF4] flex flex-wrap items-center justify-between gap-3">
              <h2 id="still-owed-heading" className="text-lg font-bold text-[#111827]">
                Not paid yet
              </h2>

              {unpaidInvoices.length > 0 && (
                <RemindButton
                  variant="primary"
                  label={`Remind all (${unpaidInvoices.length})`}
                  sentLabel="Reminders sent"
                  onRemind={handleRemindAll}
                />
              )}
            </div>

            {unpaidInvoices.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <CheckCircle2 className="w-8 h-8 text-[#142B6F] mx-auto" />
                <div className="text-base font-bold text-[#111827]">
                  100% collected
                </div>
                <p className="text-sm text-[#5A6072]">
                  Every tenant has paid for {state.currentMonthLabel}.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EFEDF4]">
                {unpaidInvoices.map((inv) => {
                  const tenant = tenantMap.get(inv.tenantId);
                  const property = propertyMap.get(inv.propertyId);
                  const owed = inv.amount - inv.amountPaid;
                  const hasPendingReceipt = pendingReceipts.some((p) => p.invoiceId === inv.id);

                  return (
                    <div
                      key={inv.id}
                      className="p-4 sm:px-5 sm:py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex items-baseline justify-between sm:justify-start gap-3">
                          <span className="text-base font-bold text-[#111827] truncate">
                            {tenant?.fullName ?? 'Tenant'}
                          </span>
                          <span className="sm:hidden text-base font-bold tabular-nums text-[#991B1B] shrink-0">
                            {formatZAR(owed)}
                          </span>
                        </div>
                        <div className="text-sm text-[#5A6072] mt-0.5 flex flex-wrap items-center gap-x-2">
                          <span>
                            {property?.name} · {inv.unitLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#991B1B]">{inv.status}</span>
                          {hasPendingReceipt && (
                            <>
                              <span aria-hidden="true">·</span>
                                <button
                                type="button"
                                onClick={() => onChangeTab('proofs')}
                                className="font-bold text-[#142B6F] underline cursor-pointer"
                              >
                                Proof of payment uploaded
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3">
                        <div className="hidden sm:block text-right mr-2">
                          <div className="text-base font-bold tabular-nums text-[#991B1B]">
                            {formatZAR(owed)}
                          </div>
                          <div className="text-[13px] font-medium text-[#5A6072]">Due {inv.dueDate}</div>
                        </div>

                        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                          <RemindButton
                            variant="outline"
                            label="Remind"
                            sentLabel="Sent"
                            reminded={Boolean(inv.reminderSent)}
                            className="w-full sm:w-auto"
                            onRemind={() => {
                              onSendReminder(inv.id);
                              setFeedback(
                                `Sent payment reminder to ${tenant?.fullName ?? 'tenant'}.`
                              );
                            }}
                          />

                          <button
                            type="button"
                            onClick={() => {
                              onVerifyInvoicePayment(inv.id);
                              setFeedback(
                                `Marked ${formatZAR(owed)} paid for ${tenant?.fullName}.`
                              );
                            }}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-sm font-semibold cursor-pointer whitespace-nowrap w-full sm:w-auto"
                          >
                            <Check className="w-4 h-4 text-[#FFD601] stroke-[2.25] shrink-0" />
                            <span>Mark paid</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
      )}

      {/* =====================================================================
          TAB 3: PAID — CLEAN PROPERTY FOLDERS
         ===================================================================== */}
      {activeView === 'paid' && (
          <section
            aria-labelledby="paid-this-month-heading"
            className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[#EFEDF4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2
                id="paid-this-month-heading"
                className="text-lg font-bold text-[#111827]"
              >
                Paid by property
              </h2>

              <div className="relative w-full sm:w-56">
                <Search className="w-4 h-4 text-[#5A6072] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
                <label htmlFor="paid-rent-search" className="sr-only">
                  Search paid tenants
                </label>
                <input
                  id="paid-rent-search"
                  type="search"
                  value={paidSearch}
                  onChange={(e) => setPaidSearch(e.target.value)}
                  placeholder="Search paid..."
                  className="w-full h-9 pl-9 pr-3 rounded-md border border-[#D4D0DE] bg-[#F5F5F8] focus:bg-[#FFFFFF] focus:border-[#142B6F] text-sm text-[#111827] outline-none"
                />
              </div>
            </div>

            <div className="divide-y divide-[#EFEDF4]">
              {paidInvoices.length === 0 ? (
                <div className="p-6 text-center text-sm text-[#5A6072]">
                  No matching paid tenants.
                </div>
              ) : paidSearch.trim().length > 0 ? (
                paidInvoices.map((inv) => {
                  const tenant = tenantMap.get(inv.tenantId);
                  const property = propertyMap.get(inv.propertyId);
                  return (
                    <div
                      key={inv.id}
                      className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#111827] truncate">
                          {tenant?.fullName ?? 'Tenant'}
                        </div>
                        <div className="text-xs text-[#5A6072] truncate">
                          {property?.name} · {inv.unitLabel}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold tabular-nums text-[#142B6F]">
                          {formatZAR(inv.amount)}
                        </div>
                        <div className="text-[11px] font-semibold text-[#5A6072]">Paid</div>
                      </div>
                    </div>
                  );
                })
              ) : (
                paidByPropertyFolders.map((group) => {
                  const isOpen = expandedPaidPropertyId === group.property.id;
                  return (
                    <div key={group.property.id}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() =>
                          setExpandedPaidPropertyId(isOpen ? null : group.property.id)
                        }
                        className="w-full px-5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F7F6FA] transition-colors text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-md bg-[#F0EEF5] text-[#142B6F] flex items-center justify-center shrink-0">
                            <Folder className="w-4 h-4" strokeWidth={1.75} />
                          </span>
                          <div className="min-w-0">
                            <div className="text-[15px] font-bold text-[#111827] truncate">
                              {group.property.name}
                            </div>
                            <div className="text-xs text-[#5A6072]">
                              {group.items.length} paid
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[15px] font-bold tabular-nums text-[#142B6F]">
                            {formatZAR(group.total)}
                          </span>
                          {isOpen ? (
                            <ChevronDown className="w-4 h-4 text-[#142B6F]" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-[#8E94A8]" />
                          )}
                        </div>
                      </button>

                      {isOpen && (
                        <div className="bg-[#F9F8FB] border-t border-[#EFEDF4] divide-y divide-[#EFEDF4]">
                          {group.items.map((inv) => {
                            const tenant = tenantMap.get(inv.tenantId);
                            return (
                              <div
                                key={inv.id}
                                className="px-5 sm:px-6 py-3 flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <div className="text-sm sm:text-[15px] font-bold text-[#111827] truncate">
                                    {tenant?.fullName ?? 'Tenant'}
                                  </div>
                                  <div className="text-[13px] text-[#5A6072]">
                                    {inv.unitLabel}
                                  </div>
                                </div>
                                <div className="text-sm sm:text-[15px] font-bold tabular-nums text-[#142B6F] shrink-0">
                                  {formatZAR(inv.amount)}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>
      )}

      {/* =====================================================================
          TAB 2: PAYMENT RECEIPTS — ULTRA-CLEAN, SCANNABLE APPROVAL LIST
         ===================================================================== */}
      {activeView === 'receipts' && (
        <div className="space-y-5">
          <section
            aria-labelledby="receipts-pending-heading"
            className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#EFEDF4]">
              <h2
                id="receipts-pending-heading"
                className="text-lg font-bold text-[#111827]"
              >
                To confirm ({pendingReceipts.length})
              </h2>
            </div>

            {pendingReceipts.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <CheckCircle2 className="w-8 h-8 text-[#142B6F] mx-auto" strokeWidth={1.65} />
                <div className="text-base font-bold text-[#111827]">All proof of payments confirmed</div>
              </div>
            ) : (
              <div className="divide-y divide-[#EFEDF4]">
                {pendingReceipts.map((receipt) => {
                  const tenant = tenantMap.get(receipt.tenantId);
                  const property = propertyMap.get(receipt.propertyId);

                  return (
                    <article
                      key={receipt.id}
                      className="p-4 sm:px-5 sm:py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <button
                        type="button"
                        onClick={() => setInspectingReceipt(receipt)}
                        className="text-left min-w-0 flex-1 cursor-pointer group"
                      >
                        <div className="flex items-baseline justify-between sm:justify-start gap-3">
                          <span className="text-base font-bold text-[#111827] group-hover:text-[#142B6F] truncate">
                            {tenant?.fullName ?? 'Tenant'}
                          </span>
                          <span className="sm:hidden text-base font-extrabold tabular-nums text-[#142B6F] shrink-0">
                            {formatZAR(receipt.amount)}
                          </span>
                        </div>
                        <div className="text-sm text-[#5A6072] mt-0.5 truncate">
                          {property?.name} · {receipt.unitLabel} · {receipt.paymentDate}
                        </div>
                      </button>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <span className="hidden sm:inline text-base font-extrabold tabular-nums text-[#142B6F] mr-1">
                          {formatZAR(receipt.amount)}
                        </span>

                        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                          <button
                            type="button"
                            onClick={() => setInspectingReceipt(receipt)}
                            className="inline-flex items-center justify-center min-h-[38px] px-3.5 rounded-md border border-[#D4D0DE] bg-[#FFFFFF] hover:bg-[#F5F5F8] text-sm font-semibold text-[#111827] cursor-pointer whitespace-nowrap"
                          >
                            View proof
                          </button>

                          <button
                            type="button"
                            onClick={() => handleApproveReceipt(receipt)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-sm font-bold cursor-pointer whitespace-nowrap"
                          >
                            <Check className="w-4 h-4 text-[#FFD601] stroke-[2.25] shrink-0" />
                            <span>Confirm</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Reviewed Receipts History */}
          {reviewedReceipts.length > 0 && (
            <section
              aria-labelledby="receipts-reviewed-heading"
              className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#EFEDF4]">
                <h2
                  id="receipts-reviewed-heading"
                  className="text-base sm:text-lg font-bold text-[#111827]"
                >
                  Reviewed ({reviewedReceipts.length})
                </h2>
              </div>
              <div className="divide-y divide-[#EFEDF4]">
                {reviewedReceipts.map((receipt) => {
                  const tenant = tenantMap.get(receipt.tenantId);
                  const property = propertyMap.get(receipt.propertyId);
                  return (
                    <div
                      key={receipt.id}
                      className="px-5 py-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[15px] font-bold text-[#111827] truncate">
                          {tenant?.fullName ?? 'Tenant'}
                        </div>
                        <div className="text-sm text-[#5A6072] truncate">
                          {property?.name} · {receipt.unitLabel}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <div className="text-[15px] font-bold tabular-nums text-[#111827]">
                            {formatZAR(receipt.amount)}
                          </div>
                          <div
                            className={`text-[13px] font-bold ${
                              receipt.status === 'Approved' ? 'text-[#142B6F]' : 'text-[#991B1B]'
                            }`}
                          >
                            {receipt.status === 'Approved' ? 'Confirmed' : 'Declined'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setInspectingReceipt(receipt)}
                          className="min-h-[36px] px-3.5 rounded-md border border-[#D4D0DE] text-sm font-semibold text-[#142B6F] hover:bg-[#F5F5F8] cursor-pointer whitespace-nowrap"
                        >
                          View
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* =====================================================================
          AUTHENTIC BANK PROOF OF PAYMENT SLIP + SMART PAYMENT TIMING TREND
         ===================================================================== */}
      {inspectingReceipt && (() => {
        const tenant = tenantMap.get(inspectingReceipt.tenantId);
        const property = propertyMap.get(inspectingReceipt.propertyId);
        const invoice = state.invoices.find((i) => i.id === inspectingReceipt.invoiceId);
        const receivingBank = property ? bankMap.get(property.bankAccountId) : undefined;
        const timing = computeReceiptTimingInsight(
          inspectingReceipt.paymentDate,
          invoice?.dueDate,
          tenant
        );
        const isFnb = inspectingReceipt.bankName.toLowerCase().includes('fnb');

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Proof of payment from ${tenant?.fullName ?? 'tenant'}`}
            className="fixed inset-0 z-50 bg-[#111827]/80 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
            onClick={() => setInspectingReceipt(null)}
          >
            <div
              className="w-full sm:max-w-[440px] bg-[#FFFFFF] rounded-t-xl sm:rounded-lg border border-[#DCD9E4] overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Top Bar */}
              <div className="px-5 py-3.5 border-b border-[#EFEDF4] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[#111827] truncate">
                    {tenant?.fullName ?? 'Tenant'}
                  </h2>
                  <div className="text-xs text-[#5A6072] truncate">
                    {property?.name} · {inspectingReceipt.unitLabel}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectingReceipt(null)}
                  aria-label="Close proof of payment viewer"
                  className="w-9 h-9 rounded-md bg-[#F0EEF5] hover:bg-[#E4E1EC] text-[#142B6F] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>

              <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
                {/* Smart Payment Timing Insight — Concise, Instant Landlord Intelligence */}
                <div className="rounded-md bg-[#F6F6F6] border border-[#DCD9E4] px-4 py-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-extrabold ${
                        timing.isLate ? 'text-[#991B1B]' : 'text-[#142B6F]'
                      }`}
                    >
                      {timing.timingLabel}
                    </span>
                    <span className="text-[13px] font-semibold text-[#5A6072]">
                      {timing.trendSummary}
                    </span>
                  </div>

                  {timing.recentMonths.length > 0 && (
                    <div className="flex items-center gap-1.5" aria-label="Recent payment timing history">
                      {timing.recentMonths.map((m) => (
                        <div key={m.monthShort} className="flex-1 text-center space-y-1">
                          <div
                            title={
                              m.isLate
                                ? `${m.monthShort}: ${m.daysOffset}d late`
                                : `${m.monthShort}: On time`
                            }
                            className={`h-2 rounded-[2px] ${
                              m.isLate ? 'bg-[#991B1B]' : 'bg-[#142B6F]'
                            }`}
                          />
                          <div className="text-xs font-semibold text-[#5A6072]">
                            {m.monthShort}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Authentic South African Bank EFT Proof of Payment Document */}
                <div
                  aria-label="Official bank proof of payment slip"
                  className="rounded-lg border border-[#D4D0DE] bg-[#FFFFFF] shadow-[0_4px_16px_rgba(17,24,39,0.06)] overflow-hidden"
                >
                  {/* Official Bank Masthead */}
                  <div
                    className={`px-4 py-3.5 flex items-center justify-between gap-2 ${
                      isFnb ? 'bg-[#007D84] text-[#FFFFFF]' : 'bg-[#00486D] text-[#FFFFFF]'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider opacity-85">
                        Notification of Payment
                      </div>
                      <div className="text-[15px] font-extrabold tracking-tight mt-0.5">
                        {inspectingReceipt.bankName}
                      </div>
                    </div>
                    <span className="text-xs font-mono bg-white/15 px-2.5 py-1 rounded">
                      EFT CONFIRMED
                    </span>
                  </div>

                  {/* Paper Document Body */}
                  <div className="p-4 space-y-3.5 bg-[#FCFCFE]">
                    <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-dashed border-[#D6D2DF]">
                      <div>
                        <div className="text-xs uppercase tracking-wider font-semibold text-[#5A6072]">
                          Amount paid
                        </div>
                        <div className="text-2xl font-extrabold font-mono tabular-nums text-[#111827] mt-0.5">
                          {formatZAR(inspectingReceipt.amount)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs uppercase tracking-wider font-semibold text-[#5A6072]">
                          Payment date
                        </div>
                        <div className="text-sm font-bold text-[#111827] mt-0.5">
                          {inspectingReceipt.paymentDate}
                        </div>
                        {inspectingReceipt.paymentTime && (
                          <div className="text-xs font-mono text-[#5A6072]">
                            {inspectingReceipt.paymentTime}
                          </div>
                        )}
                      </div>
                    </div>

                    <dl className="space-y-2 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#5A6072]">From</dt>
                        <dd className="font-semibold text-[#111827] text-right">
                          {tenant?.fullName ?? 'Tenant'}
                          {inspectingReceipt.fromAccountMask
                            ? ` (${inspectingReceipt.fromAccountMask.slice(-9)})`
                            : ''}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#5A6072]">To beneficiary</dt>
                        <dd className="font-semibold text-[#111827] text-right">
                          {receivingBank?.accountHolder ?? 'Landlord Account'}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#5A6072]">Account &amp; bank</dt>
                        <dd className="font-mono text-[13px] font-semibold text-[#111827] text-right">
                          {receivingBank
                            ? `${receivingBank.bankName.split(' (')[0]} · •••• ${receivingBank.accountNumber.slice(-4)}`
                            : 'Linked bank'}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#5A6072]">Beneficiary ref</dt>
                        <dd className="font-mono font-bold text-[#111827]">
                          {inspectingReceipt.reference}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#5A6072]">Bank ref no.</dt>
                        <dd className="font-mono text-[13px] text-[#5A6072]">
                          {inspectingReceipt.transactionCode ?? 'EFT-20261208-VERIFIED'}
                        </dd>
                      </div>
                    </dl>

                    <div className="pt-2.5 border-t border-dashed border-[#D6D2DF] flex items-center justify-between gap-2 text-xs text-[#5A6072]">
                      <span className="truncate font-mono">{inspectingReceipt.fileName}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#142B6F] shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                        <span>Uploaded by tenant</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Row */}
                {inspectingReceipt.status === 'Pending Review' ? (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleDeclineReceipt(inspectingReceipt)}
                      className="min-h-[42px] px-4 rounded-md border border-[#E5C5C5] bg-[#FFFFFF] hover:bg-[#FEF2F2] text-[#991B1B] text-sm font-bold cursor-pointer whitespace-nowrap"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApproveReceipt(inspectingReceipt)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-sm font-bold cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-4 h-4 text-[#FFD601] stroke-[2.25]" />
                      <span>Confirm paid</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setInspectingReceipt(null)}
                    className="w-full min-h-[42px] rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-sm font-bold cursor-pointer"
                  >
                    Done
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
      {/* =====================================================================
          FIRST-TIME RENT REMINDER SETUP POPUP — AIRY, SIMPLE, ZERO CLUTTER
         ===================================================================== */}
      {showFirstTimeReminderModal && !inspectingReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Set up monthly rent reminders"
          className="fixed inset-0 z-50 bg-[#111827]/60 backdrop-blur-[3px] flex items-end sm:items-center justify-center sm:p-4"
        >
          <div className="w-full sm:max-w-[440px] bg-[#FFFFFF] rounded-t-xl sm:rounded-lg border border-[#DCD9E4] shadow-2xl overflow-hidden">
            <div className="sm:hidden w-10 h-1 bg-[#D6D2DF] rounded-full mx-auto mt-3" />

            <div className="px-6 pt-6 pb-2 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-[#111827]">
                  Rent reminders
                </h2>
                <p className="text-[15px] text-[#5A6072] mt-1">
                  Remind tenants automatically each month.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSkipReminderSetup}
                aria-label="Close reminder setup"
                className="w-9 h-9 rounded-md bg-[#F0EEF5] hover:bg-[#E4E1EC] text-[#142B6F] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleSaveReminderSetup} className="p-6 pt-4 space-y-5">
              <div>
                <label
                  htmlFor="first-time-reminder-day"
                  className="block text-sm font-semibold text-[#111827] mb-2"
                >
                  Send every month on
                </label>
                <select
                  id="first-time-reminder-day"
                  value={setupDay}
                  onChange={(e) => setSetupDay(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-md bg-[#F6F6F6] border border-[#D4D0DE] focus:border-[#142B6F] focus:bg-[#FFFFFF] text-[15px] font-semibold text-[#111827] outline-none"
                >
                  {SETUP_REMINDER_DAYS.map((day) => (
                    <option key={day} value={day}>
                      {formatOrdinalDay(day)} of each month
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="text-sm font-semibold text-[#111827] mb-2">
                  Send via
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    aria-pressed={setupWhatsapp}
                    onClick={() => setSetupWhatsapp((prev) => !prev)}
                    className={`min-h-[44px] px-3 rounded-md border text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      setupWhatsapp
                        ? 'bg-[#142B6F] border-[#142B6F] text-[#FFFFFF]'
                        : 'bg-[#F6F6F6] border-[#D4D0DE] text-[#5A6072]'
                    }`}
                  >
                    <MessageCircle
                      className={`w-4 h-4 shrink-0 ${
                        setupWhatsapp ? 'text-[#FFD601]' : 'text-[#5A6072]'
                      }`}
                      strokeWidth={1.75}
                    />
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={setupEmail}
                    onClick={() => setSetupEmail((prev) => !prev)}
                    className={`min-h-[44px] px-3 rounded-md border text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      setupEmail
                        ? 'bg-[#142B6F] border-[#142B6F] text-[#FFFFFF]'
                        : 'bg-[#F6F6F6] border-[#D4D0DE] text-[#5A6072]'
                    }`}
                  >
                    <Mail
                      className={`w-4 h-4 shrink-0 ${
                        setupEmail ? 'text-[#FFD601]' : 'text-[#5A6072]'
                      }`}
                      strokeWidth={1.75}
                    />
                    <span>Email</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={setupSms}
                    onClick={() => setSetupSms((prev) => !prev)}
                    className={`min-h-[44px] px-3 rounded-md border text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      setupSms
                        ? 'bg-[#142B6F] border-[#142B6F] text-[#FFFFFF]'
                        : 'bg-[#F6F6F6] border-[#D4D0DE] text-[#5A6072]'
                    }`}
                  >
                    <Smartphone
                      className={`w-4 h-4 shrink-0 ${
                        setupSms ? 'text-[#FFD601]' : 'text-[#5A6072]'
                      }`}
                      strokeWidth={1.75}
                    />
                    <span>SMS</span>
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-3 text-[15px] font-medium text-[#111827] cursor-pointer">
                <input
                  type="checkbox"
                  checked={setupLateNudge}
                  onChange={(e) => setSetupLateNudge(e.target.checked)}
                  className="w-5 h-5 accent-[#142B6F] rounded"
                />
                <span>Follow up 3 days late</span>
              </label>

              <div className="space-y-2 pt-1">
                <button
                  type="submit"
                  className="w-full min-h-[46px] rounded-md bg-[#FFD601] hover:bg-[#EBC400] text-[#142B6F] text-[15px] font-bold transition-colors cursor-pointer"
                >
                  Turn on reminders
                </button>
                <button
                  type="button"
                  onClick={handleSkipReminderSetup}
                  className="w-full min-h-[40px] rounded-md text-sm font-semibold text-[#5A6072] hover:text-[#111827] cursor-pointer"
                >
                  Not now
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
