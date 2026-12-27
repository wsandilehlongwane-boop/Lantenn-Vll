import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Inbox,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Wrench,
  X,
} from 'lucide-react';
import {
  Contractor,
  LantennState,
  MaintenancePriority,
  MaintenanceRequest,
  MaintenanceSlaConfig,
  MaintenanceStage,
  MaintenanceTab,
  ServiceCategory,
} from '../types/lantenn';
import {
  DEFAULT_MAINTENANCE_SLA,
  MAINTENANCE_PRIORITIES,
  computeMaintenanceTimeMetrics,
  isHighUrgency,
  isMaintenanceOpen,
} from '../utils/maintenanceEngine';
import {
  SERVICE_CATEGORIES,
  computeContractorTrustProfile,
  getMatchingContractors,
  inferContractorServiceCategories,
  mapMaintenanceCategoryToServiceCategory,
  summarizeQuotationComparison,
} from '../utils/serviceProviderEngine';
import {
  computeMaintenanceSnapshot,
  getJobProgressStep,
} from '../utils/autopilotEngine';
import { filterMaintenanceByTab, formatZAR } from '../utils/portfolioMath';
import { ContractorFormData, ContractorModal } from './ContractorModal';
import { ContractorResponseModal } from './ContractorResponseModal';
import {
  FindServiceProviderModal,
  StandaloneProviderRequestInput,
} from './FindServiceProviderModal';
import {
  MaintenanceDetailModal,
  MaintenanceUpdatePayload,
} from './MaintenanceDetailModal';

type OpenFilterMode = 'all' | 'quotes' | 'urgent';

interface MaintenanceViewProps {
  state: LantennState;
  activeTab: MaintenanceTab;
  onChangeTab: (tab: MaintenanceTab) => void;
  onAssignContractor: (requestId: string, contractorId: string, quote?: number) => void;
  onAdvanceStage: (
    requestId: string,
    nextStage: MaintenanceStage,
    options?: { note?: string; actualCost?: number }
  ) => void;
  onUpdateRequest: (requestId: string, payload: MaintenanceUpdatePayload) => void;
  onAddContractor: (data: ContractorFormData) => void;
  onUpdateContractor: (data: ContractorFormData) => void;
  onUpdateSlaConfig: (config: MaintenanceSlaConfig) => void;
  onOpenLogMaintenance: () => void;
  onSendRequestToContractors: (input: {
    requestId: string;
    contractorIds: string[];
    serviceCategory: ServiceCategory;
    landlordMessage?: string;
    shareTenantContactAuthorized: boolean;
    shareAccessNotesAuthorized: boolean;
  }) => void;
  onBulkAutoRequestQuotes: (
    batches: {
      requestId: string;
      contractorIds: string[];
      serviceCategory: ServiceCategory;
    }[]
  ) => { jobsDispatched: number; providersContacted: number };
  onCreateStandaloneProviderRequest: (input: StandaloneProviderRequestInput) => string;
  onSubmitContractorResponse: (input: {
    requestId: string;
    contractorId: string;
    interested: boolean;
    available: boolean;
    estimatedAttendance?: string;
    quotedAmount?: number;
    contractorNotes?: string;
  }) => { ok: boolean; error?: string };
  onAcceptQuotation: (requestId: string, contractorId: string) => void;
  onDeclineQuotation: (requestId: string, contractorId: string) => void;
  onSubmitVerifiedReview: (input: {
    maintenanceRequestId: string;
    contractorId: string;
    overallRating: number;
    qualityRating: number;
    communicationRating: number;
    reliabilityRating: number;
    comment?: string;
  }) => { ok: boolean; error?: string };
}

const TABS: { id: MaintenanceTab; label: string; mobileLabel: string }[] = [
  { id: 'open', label: 'Open', mobileLabel: 'Open' },
  { id: 'completed', label: 'Completed', mobileLabel: 'Done' },
  { id: 'contractors', label: 'Contractors', mobileLabel: 'Pros' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function MaintenanceView({
  state,
  activeTab,
  onChangeTab,
  onAssignContractor,
  onAdvanceStage,
  onUpdateRequest,
  onAddContractor,
  onUpdateContractor,
  onUpdateSlaConfig,
  onOpenLogMaintenance,
  onSendRequestToContractors,
  onBulkAutoRequestQuotes,
  onCreateStandaloneProviderRequest,
  onSubmitContractorResponse,
  onAcceptQuotation,
  onDeclineQuotation,
  onSubmitVerifiedReview,
}: MaintenanceViewProps) {
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>('all');
  const [openFilter, setOpenFilter] = useState<OpenFilterMode>('all');
  const [detailModal, setDetailModal] = useState<{
    requestId: string;
    initialTab?: 'overview' | 'quotes' | 'activity';
  } | null>(null);
  const [contractorCategoryFilter, setContractorCategoryFilter] = useState<ServiceCategory | 'All'>(
    'All'
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  const [findProviderContext, setFindProviderContext] = useState<{
    open: boolean;
    request: MaintenanceRequest | null;
  }>({ open: false, request: null });

  const [contractorInboxContext, setContractorInboxContext] = useState<{
    open: boolean;
    contractorId?: string;
    requestId?: string;
  }>({ open: false });

  const [lightboxMedia, setLightboxMedia] = useState<{
    url: string;
    caption?: string;
    title: string;
    subtitle: string;
  } | null>(null);

  const [contractorModalState, setContractorModalState] = useState<{
    mode: 'form' | 'history';
    contractor: Contractor | null;
  } | null>(null);

  const [showSlaModal, setShowSlaModal] = useState(false);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!lightboxMedia && !showSlaModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (lightboxMedia) setLightboxMedia(null);
      else if (showSlaModal) setShowSlaModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxMedia, showSlaModal]);

  const slaConfig = state.automationSettings.maintenanceSla ?? DEFAULT_MAINTENANCE_SLA;
  const [draftSla, setDraftSla] = useState<MaintenanceSlaConfig>(slaConfig);

  const propertyMap = useMemo(
    () => new Map(state.properties.map((p) => [p.id, p])),
    [state.properties]
  );
  const tenantMap = useMemo(
    () => new Map(state.tenants.map((t) => [t.id, t])),
    [state.tenants]
  );
  const contractorMap = useMemo(
    () => new Map(state.contractors.map((c) => [c.id, c])),
    [state.contractors]
  );

  const snapshot = useMemo(
    () =>
      computeMaintenanceSnapshot(
        state.maintenanceRequests,
        state.contractors,
        state.properties,
        state.currentMonthLabel,
        slaConfig,
        nowMs
      ),
    [state.maintenanceRequests, state.contractors, state.properties, state.currentMonthLabel, slaConfig, nowMs]
  );

  const visibleRequests = useMemo(
    () => filterMaintenanceByTab(state.maintenanceRequests, activeTab),
    [state.maintenanceRequests, activeTab]
  );

  const propertiesWithJobs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of visibleRequests) {
      counts.set(r.propertyId, (counts.get(r.propertyId) ?? 0) + 1);
    }
    return state.properties
      .filter((p) => (counts.get(p.id) ?? 0) > 0)
      .map((p) => ({ property: p, count: counts.get(p.id) ?? 0 }));
  }, [state.properties, visibleRequests]);

  const sortedJobs = useMemo(() => {
    const rank: Record<MaintenancePriority, number> = {
      Emergency: 4,
      Urgent: 3,
      Normal: 2,
      Low: 1,
    };

    const filtered = visibleRequests.filter((req) => {
      if (selectedPropertyId !== 'all' && req.propertyId !== selectedPropertyId) {
        return false;
      }
      if (activeTab === 'open' && openFilter === 'urgent') {
        return isHighUrgency(req.priority);
      }
      if (activeTab === 'open' && openFilter === 'quotes') {
        const comp = summarizeQuotationComparison(req.dispatches ?? []);
        return (
          (comp.respondedCount > 0 && !comp.acceptedDispatch) ||
          req.stage === 'Awaiting landlord approval' ||
          req.quoteStatus === 'Pending Approval'
        );
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (activeTab === 'open') {
        // Put quotes ready & urgent jobs right at the top for instant action
        const aQuotes =
          summarizeQuotationComparison(a.dispatches ?? []).respondedCount > 0 ||
          a.stage === 'Awaiting landlord approval'
            ? 1
            : 0;
        const bQuotes =
          summarizeQuotationComparison(b.dispatches ?? []).respondedCount > 0 ||
          b.stage === 'Awaiting landlord approval'
            ? 1
            : 0;
        if (bQuotes !== aQuotes) return bQuotes - aQuotes;
        if (rank[b.priority] !== rank[a.priority]) return rank[b.priority] - rank[a.priority];
      }
      const tmA = computeMaintenanceTimeMetrics(a, slaConfig, nowMs);
      const tmB = computeMaintenanceTimeMetrics(b, slaConfig, nowMs);
      return tmB.elapsedMs - tmA.elapsedMs;
    });
  }, [visibleRequests, selectedPropertyId, activeTab, openFilter, slaConfig, nowMs]);

  const filteredContractors = useMemo(() => {
    if (contractorCategoryFilter === 'All') return state.contractors;
    return state.contractors.filter((c) => {
      const cats = inferContractorServiceCategories(c);
      return cats.includes(contractorCategoryFilter);
    });
  }, [state.contractors, contractorCategoryFilter]);

  const detailRequest = detailModal
    ? state.maintenanceRequests.find((r) => r.id === detailModal.requestId) ?? null
    : null;

  const handleGetQuotesForAll = () => {
    if (snapshot.unassignedReadyForQuotes.length === 0) return;
    const res = onBulkAutoRequestQuotes(snapshot.unassignedReadyForQuotes);
    if (res.jobsDispatched > 0) {
      setFeedback(
        `Sent quote requests to ${res.providersContacted} local pros across ${res.jobsDispatched} ${
          res.jobsDispatched === 1 ? 'job' : 'jobs'
        }.`
      );
    }
  };

  const handleQuickDispatchJob = (
    e: React.MouseEvent,
    req: MaintenanceRequest,
    serviceCategory: ServiceCategory,
    matched: Contractor[]
  ) => {
    e.stopPropagation();
    if (matched.length === 0) return;
    onSendRequestToContractors({
      requestId: req.id,
      contractorIds: matched.map((c) => c.id),
      serviceCategory,
      landlordMessage: 'Please share your quote and earliest available time.',
      shareTenantContactAuthorized: false,
      shareAccessNotesAuthorized: true,
    });
    setFeedback(
      `Asked ${matched.length} ${serviceCategory.toLowerCase()} ${
        matched.length === 1 ? 'company' : 'companies'
      } to quote on "${req.title}".`
    );
  };

  const renderJobRow = (req: MaintenanceRequest) => {
    const prop = propertyMap.get(req.propertyId);
    const contractor = req.contractorId ? contractorMap.get(req.contractorId) : undefined;
    const isOpenJob = isMaintenanceOpen(req.stage);
    const dispatches = req.dispatches ?? [];
    const comparison = summarizeQuotationComparison(dispatches);
    const progress = getJobProgressStep(req, contractor?.name);

    const hasPendingQuotes =
      isOpenJob &&
      ((comparison.respondedCount > 0 && !comparison.acceptedDispatch) ||
        req.stage === 'Awaiting landlord approval' ||
        req.quoteStatus === 'Pending Approval');

    const serviceCategory =
      req.serviceCategory ?? mapMaintenanceCategoryToServiceCategory(req.category, req.title);

    const matchedPros =
      isOpenJob && !contractor && dispatches.length === 0
        ? getMatchingContractors(
            state.contractors,
            serviceCategory,
            prop ? `${prop.suburb} ${prop.city}` : undefined
          )
        : [];

    const finalCost = req.actualCost ?? req.approvedAmount ?? req.quotedAmount;

    return (
      <div
        key={req.id}
        onClick={() =>
          setDetailModal({
            requestId: req.id,
            initialTab: hasPendingQuotes ? 'quotes' : 'overview',
          })
        }
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setDetailModal({
              requestId: req.id,
              initialTab: hasPendingQuotes ? 'quotes' : 'overview',
            });
          }
        }}
        className="group px-5 sm:px-6 py-4 hover:bg-[#FAF9FC] flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors cursor-pointer"
      >
        {/* Left: Minimal Icon Monogram + Clear 3-Line Hierarchy (Zero Stock Thumbnail Clutter) */}
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-md bg-[#EEF1F9] border border-[#DCD9E4] shrink-0 flex items-center justify-center text-[#142B6F]">
            <Wrench className="w-4 h-4" strokeWidth={1.75} />
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="text-[15px] sm:text-base font-semibold text-[#111827] truncate group-hover:text-[#142B6F] transition-colors">
                {req.title}
              </span>
              {isOpenJob && isHighUrgency(req.priority) && (
                <span className="text-xs font-semibold text-[#991B1B] shrink-0">
                  {req.priority}
                </span>
              )}
            </div>

            <div className="text-sm text-[#5A6072] truncate">
              {prop?.name} <span aria-hidden="true">·</span> {req.unitLabel}
            </div>

            {/* Minimal 4-Bar Live Progress Indicator */}
            <div className="flex items-center gap-2.5 pt-0.5">
              <div
                aria-hidden="true"
                className="flex items-center gap-1 w-20 shrink-0"
              >
                {[1, 2, 3, 4].map((seg) => (
                  <span
                    key={seg}
                    className={`h-1 flex-1 rounded-[2px] ${
                      seg <= progress.step ? 'bg-[#142B6F]' : 'bg-[#E1DEE6]'
                    }`}
                  />
                ))}
              </div>
              <span
                className={`text-xs font-medium truncate ${
                  hasPendingQuotes ? 'text-[#142B6F] font-semibold' : 'text-[#5A6072]'
                }`}
              >
                {progress.label}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Single Clear Action — Zero Tiny Overfilled Metadata */}
        <div className="flex items-center justify-between sm:justify-end gap-3 pl-[72px] sm:pl-0 shrink-0">
          {hasPendingQuotes ? (
            <>
              <div className="text-left sm:text-right">
                <div className="text-sm font-bold tabular-nums text-[#111827]">
                  {comparison.lowestQuotedAmount !== null
                    ? `From ${formatZAR(comparison.lowestQuotedAmount)}`
                    : req.quotedAmount
                      ? formatZAR(req.quotedAmount)
                      : 'Quote ready'}
                </div>
                {comparison.savingsVsHighest > 0 && (
                  <div className="text-xs font-medium text-[#142B6F] tabular-nums">
                    Save {formatZAR(comparison.savingsVsHighest)}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDetailModal({ requestId: req.id, initialTab: 'quotes' });
                }}
                className="min-h-[36px] px-3.5 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
              >
                {comparison.respondedCount > 1 ? 'Compare' : 'Review'}
              </button>
            </>
          ) : isOpenJob && !contractor && matchedPros.length > 0 ? (
            <>
              <div className="hidden md:flex -space-x-1.5 shrink-0" aria-hidden="true">
                {matchedPros.slice(0, 3).map((pro) => (
                  <div
                    key={pro.id}
                    className="w-7 h-7 rounded-full ring-2 ring-[#FFFFFF] bg-[#EEF1F9] border border-[#E1DEE6] flex items-center justify-center text-[10px] font-bold text-[#142B6F]"
                  >
                    {getInitials(pro.name)}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={(e) => handleQuickDispatchJob(e, req, serviceCategory, matchedPros)}
                className="min-h-[36px] px-3.5 rounded-md bg-[#EEF1F9] hover:bg-[#142B6F] text-[#142B6F] hover:text-[#FFFFFF] text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer"
              >
                Get {matchedPros.length} quotes
              </button>
            </>
          ) : isOpenJob && contractor ? (
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-[#EEF1F9] border border-[#E1DEE6] flex items-center justify-center text-[11px] font-bold text-[#142B6F] shrink-0">
                {getInitials(contractor.name)}
              </div>
              <span className="text-sm font-medium text-[#111827] truncate max-w-[140px]">
                {contractor.name}
              </span>
              <ChevronRight className="w-4 h-4 text-[#8E94A8] group-hover:text-[#142B6F] transition-colors shrink-0" />
            </div>
          ) : !isOpenJob ? (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-sm font-semibold tabular-nums text-[#111827]">
                  {finalCost ? formatZAR(finalCost) : 'Done'}
                </div>
                {contractor && (
                  <div className="text-xs text-[#5A6072] truncate max-w-[150px]">
                    {contractor.name}
                  </div>
                )}
              </div>
              <ChevronRight className="w-4 h-4 text-[#8E94A8] group-hover:text-[#142B6F] transition-colors shrink-0" />
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm text-[#5A6072]">
              <span>{dispatches.length > 0 ? `${dispatches.length} sent` : 'Open'}</span>
              <ChevronRight className="w-4 h-4 text-[#8E94A8] group-hover:text-[#142B6F] transition-colors shrink-0" />
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Yoco-Clean Header — Minimal Words, Clear Hierarchy */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#111827] leading-tight">
          Maintenance
        </h1>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDraftSla(slaConfig);
              setShowSlaModal(true);
            }}
            title="Response times"
            aria-label="Response times"
            className="w-10 h-10 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] hover:border-[#142B6F] text-[#5A6072] hover:text-[#142B6F] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={() => setFindProviderContext({ open: true, request: null })}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] hover:border-[#142B6F] text-[#111827] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="w-4 h-4 text-[#142B6F]" strokeWidth={1.75} />
            <span>Find a pro</span>
          </button>

          <button
            type="button"
            onClick={onOpenLogMaintenance}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 sm:px-5 rounded-md bg-[#142B6F] text-[#FFFFFF] hover:bg-[#0E2054] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#FFD601]" strokeWidth={2} />
            <span>New request</span>
          </button>
        </div>
      </div>

      {/* Live Feedback Toast */}
      {feedback && (
        <div
          role="status"
          className="px-4 py-3 rounded-md bg-[#FFFBEB] border border-[#FFD601] text-sm font-medium text-[#111827] flex items-center justify-between gap-3"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#142B6F] shrink-0" strokeWidth={1.75} />
            <span>{feedback}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-sm font-bold text-[#142B6F] underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Workday Clean Maintenance Totals & 1-Tap Automation Strip */}
      <section
        aria-label="Maintenance summary"
        className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] px-5 py-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
          <div>
            <div className="text-[12px] font-medium text-[#5A6072]">Open jobs</div>
            <div className="text-[26px] font-extrabold tabular-nums text-[#111827] leading-tight">
              {snapshot.openCount}
            </div>
          </div>

          <div>
            <div className="text-[12px] font-medium text-[#5A6072]">Quotes ready</div>
            <div className="text-[26px] font-extrabold tabular-nums text-[#142B6F] leading-tight">
              {snapshot.quotesReadyJobsCount}
            </div>
          </div>

          <div>
            <div className="text-[12px] font-medium text-[#5A6072]">Spent this month</div>
            <div className="text-[26px] font-extrabold tabular-nums text-[#111827] leading-tight">
              {formatZAR(snapshot.monthlyRepairSpend)}
            </div>
          </div>
        </div>

        {/* Single High-Value 1-Tap Automation CTA */}
        <div className="flex items-center justify-between lg:justify-end gap-3">
          {snapshot.unassignedReadyForQuotes.length > 0 ? (
            <button
              type="button"
              onClick={handleGetQuotesForAll}
              className="w-full lg:w-auto min-h-[38px] px-4 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-[13.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              Get quotes for all ({snapshot.unassignedReadyForQuotes.length})
            </button>
          ) : snapshot.quotesReadyJobsCount > 0 ? (
            <button
              type="button"
              onClick={() => {
                onChangeTab('open');
                setSelectedPropertyId('all');
                setOpenFilter('quotes');
              }}
              className="w-full lg:w-auto min-h-[38px] px-4 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-[13.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              {snapshot.potentialQuoteSavings > 0
                ? `Compare quotes · Save ${formatZAR(snapshot.potentialQuoteSavings)}`
                : 'Compare ready quotes'}
            </button>
          ) : (
            <span className="text-[13px] font-medium text-[#5A6072]">All open jobs are underway</span>
          )}
        </div>
      </section>

      {/* Workday Underline Tabs + Building Filter */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 border-b border-[#E1DEE6]">
        <div
          role="tablist"
          aria-label="Maintenance sections"
          className="flex items-center gap-6 overflow-x-auto"
        >
          {TABS.map((tab) => {
            const count =
              tab.id === 'open'
                ? snapshot.openCount
                : tab.id === 'completed'
                  ? snapshot.completedCount
                  : state.contractors.length;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  onChangeTab(tab.id);
                  setSelectedPropertyId('all');
                  setOpenFilter('all');
                }}
                className={`pb-3 text-[14px] whitespace-nowrap border-b-2 flex items-center gap-2 transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#142B6F] text-[#142B6F] font-semibold'
                    : 'border-transparent text-[#5A6072] hover:text-[#111827] font-medium'
                }`}
              >
                <span className="sm:hidden">{tab.mobileLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
                <span
                  className={`tabular-nums text-[12.5px] ${
                    isSelected ? 'text-[#142B6F] font-bold' : 'text-[#6B7280]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Building & Quick Filters (Open & Completed tabs) */}
        {activeTab !== 'contractors' && (
          <div className="flex flex-wrap items-center gap-3 pb-2">
            {activeTab === 'open' && (
              <div className="flex items-center gap-3 text-sm" role="group" aria-label="Filter open jobs">
                {(
                  [
                    { id: 'all' as const, label: 'All' },
                    ...(snapshot.quotesReadyJobsCount > 0
                      ? [{ id: 'quotes' as const, label: `Quotes (${snapshot.quotesReadyJobsCount})` }]
                      : []),
                    ...(snapshot.urgentCount > 0
                      ? [{ id: 'urgent' as const, label: `Urgent (${snapshot.urgentCount})` }]
                      : []),
                  ] as const
                ).map((item) => {
                  const active = openFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setOpenFilter(item.id)}
                      aria-pressed={active}
                      className={`py-1 whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'text-[#142B6F] font-semibold border-b-2 border-[#142B6F]'
                          : 'text-[#5A6072] hover:text-[#111827] font-medium border-b-2 border-transparent'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}

            {propertiesWithJobs.length > 1 && (
              <select
                aria-label="Filter by building"
                value={selectedPropertyId}
                onChange={(e) => setSelectedPropertyId(e.target.value)}
                className="h-9 px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] focus:border-[#142B6F] text-sm font-medium text-[#111827] outline-none cursor-pointer"
              >
                <option value="all">All buildings</option>
                {propertiesWithJobs.map(({ property, count }) => (
                  <option key={property.id} value={property.id}>
                    {property.name} ({count})
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {/* Quiet Smart Insight Line — Repeat Repair Cost Detection (Unboxed, Zero Clutter) */}
      {activeTab === 'open' && snapshot.topRepeatAlert && openFilter === 'all' && (
        <div className="px-1 flex flex-wrap items-center justify-between gap-2 text-sm text-[#5A6072]">
          <span>
            <strong className="font-semibold text-[#111827]">Repeat repair:</strong>{' '}
            {snapshot.topRepeatAlert.propertyName} ({snapshot.topRepeatAlert.unitLabel}) has{' '}
            {snapshot.topRepeatAlert.count} {snapshot.topRepeatAlert.category.toLowerCase()} jobs
            totalling{' '}
            <span className="font-semibold text-[#111827] tabular-nums">
              {formatZAR(snapshot.topRepeatAlert.totalSpent)}
            </span>
            .
          </span>
          <button
            type="button"
            onClick={() =>
              setSelectedPropertyId(
                selectedPropertyId === snapshot.topRepeatAlert?.propertyId
                  ? 'all'
                  : snapshot.topRepeatAlert?.propertyId ?? 'all'
              )
            }
            className="text-sm font-semibold text-[#142B6F] hover:underline whitespace-nowrap cursor-pointer"
          >
            {selectedPropertyId === snapshot.topRepeatAlert.propertyId
              ? 'Show all buildings'
              : `View ${snapshot.topRepeatAlert.propertyName}`}
          </button>
        </div>
      )}

      {/* OPEN & COMPLETED: UBER-SIMPLE JOB LIST */}
      {activeTab !== 'contractors' && (
        <>
          {sortedJobs.length === 0 ? (
            <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-10 text-center space-y-2">
              <CheckCircle2 className="w-7 h-7 text-[#142B6F] mx-auto" strokeWidth={1.65} />
              <p className="text-base font-semibold text-[#111827]">
                {activeTab === 'open' ? 'No open maintenance jobs' : 'No completed jobs yet'}
              </p>
              {selectedPropertyId !== 'all' || openFilter !== 'all' ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPropertyId('all');
                    setOpenFilter('all');
                  }}
                  className="text-sm font-semibold text-[#142B6F] hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              ) : null}
            </section>
          ) : (
            <section
              aria-label={activeTab === 'open' ? 'Open maintenance jobs' : 'Completed maintenance jobs'}
              className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] divide-y divide-[#EFEDF4] overflow-hidden"
            >
              {sortedJobs.map((req) => renderJobRow(req))}
            </section>
          )}
        </>
      )}

      {/* CONTRACTORS TAB — Clean Directory */}
      {activeTab === 'contractors' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <select
              aria-label="Filter contractors by service category"
              value={contractorCategoryFilter}
              onChange={(e) =>
                setContractorCategoryFilter(e.target.value as ServiceCategory | 'All')
              }
              className="h-9 px-3.5 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] focus:border-[#142B6F] text-sm font-medium text-[#111827] outline-none cursor-pointer"
            >
              <option value="All">All trades ({state.contractors.length})</option>
              {SERVICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setContractorInboxContext({ open: true })}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] hover:border-[#142B6F] text-[#111827] text-sm font-semibold cursor-pointer whitespace-nowrap transition-colors"
              >
                <Inbox className="w-4 h-4 text-[#142B6F]" strokeWidth={1.75} />
                <span>Pro inbox</span>
              </button>
              <button
                type="button"
                onClick={() => setContractorModalState({ mode: 'form', contractor: null })}
                className="min-h-[38px] px-3.5 rounded-md bg-[#F0EEF5] hover:bg-[#E4E1EC] text-[#142B6F] text-sm font-semibold cursor-pointer whitespace-nowrap transition-colors"
              >
                Add pro
              </button>
            </div>
          </div>

          {filteredContractors.length === 0 ? (
            <section className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-8 text-center">
              <p className="text-sm font-semibold text-[#5A6072]">
                No tradespeople listed in {contractorCategoryFilter} yet.
              </p>
            </section>
          ) : (
            <section
              aria-label="Contractors list"
              className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] divide-y divide-[#EFEDF4] overflow-hidden"
            >
              {filteredContractors.map((contractor) => {
                const trust = computeContractorTrustProfile(
                  contractor,
                  state.maintenanceRequests,
                  state.contractorReviews
                );

                return (
                  <button
                    key={contractor.id}
                    type="button"
                    onClick={() => setContractorModalState({ mode: 'history', contractor })}
                    className="group w-full px-5 sm:px-6 py-4 hover:bg-[#F7F6FA] flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-full bg-[#EEF1F9] text-[#142B6F] font-bold text-xs flex items-center justify-center shrink-0 border border-[#E1DEE6]">
                        {getInitials(contractor.businessName || contractor.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[15px] font-semibold text-[#111827] truncate group-hover:text-[#142B6F] transition-colors">
                            {contractor.name}
                          </span>
                          {trust.isVerifiedWithDocs && (
                            <ShieldCheck
                              aria-label="Verified"
                              className="w-4 h-4 text-[#142B6F] shrink-0"
                            />
                          )}
                        </div>
                        <div className="text-sm text-[#5A6072] truncate mt-0.5">
                          {contractor.trade} ·{' '}
                          {contractor.areasServiced?.slice(0, 2).join(', ') || contractor.area}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right text-sm">
                        <div className="inline-flex items-center gap-1 font-semibold text-[#111827]">
                          <Star className="w-3.5 h-3.5 text-[#C29500]" />
                          <span>{trust.ratingDisplay}</span>
                        </div>
                        <div className="text-xs text-[#5A6072] mt-0.5 tabular-nums">
                          {trust.completedLantennJobs}{' '}
                          {trust.completedLantennJobs === 1 ? 'job' : 'jobs'}
                        </div>
                      </div>

                      <ChevronRight className="w-4 h-4 text-[#8E94A8] group-hover:text-[#142B6F] transition-colors" />
                    </div>
                  </button>
                );
              })}
            </section>
          )}
        </div>
      )}

      {/* Clean Ticket Detail Modal */}
      {detailRequest && (
        <MaintenanceDetailModal
          request={detailRequest}
          initialTab={detailModal?.initialTab}
          property={propertyMap.get(detailRequest.propertyId)}
          tenant={detailRequest.tenantId ? tenantMap.get(detailRequest.tenantId) : undefined}
          contractor={
            detailRequest.contractorId ? contractorMap.get(detailRequest.contractorId) : undefined
          }
          contractors={state.contractors}
          allRequests={state.maintenanceRequests}
          reviews={state.contractorReviews}
          slaConfig={slaConfig}
          nowMs={nowMs}
          onClose={() => setDetailModal(null)}
          onAssignContractor={onAssignContractor}
          onAdvanceStage={onAdvanceStage}
          onUpdateRequest={onUpdateRequest}
          onOpenPhoto={(url, caption) =>
            setLightboxMedia({
              url,
              caption,
              title: detailRequest.title,
              subtitle: `${propertyMap.get(detailRequest.propertyId)?.name ?? 'Property'} · ${detailRequest.unitLabel}`,
            })
          }
          onFindServiceProvider={(req) => setFindProviderContext({ open: true, request: req })}
          onDispatchToContractors={onSendRequestToContractors}
          onOpenContractorResponse={(contractorId, requestId) =>
            setContractorInboxContext({ open: true, contractorId, requestId })
          }
          onAcceptQuotation={onAcceptQuotation}
          onDeclineQuotation={onDeclineQuotation}
          onInspectContractor={(c) => setContractorModalState({ mode: 'history', contractor: c })}
          onSubmitReview={onSubmitVerifiedReview}
        />
      )}

      {/* Airbnb-Style Find a Pro Modal */}
      {findProviderContext.open && (
        <FindServiceProviderModal
          request={findProviderContext.request}
          properties={state.properties}
          tenants={state.tenants}
          contractors={state.contractors}
          requests={state.maintenanceRequests}
          reviews={state.contractorReviews}
          onClose={() => setFindProviderContext({ open: false, request: null })}
          onInspectContractor={(c) => setContractorModalState({ mode: 'history', contractor: c })}
          onSendExistingRequest={(input) => {
            onSendRequestToContractors(input);
          }}
          onCreateStandaloneAndSend={(input) => {
            const createdId = onCreateStandaloneProviderRequest(input);
            setDetailModal({ requestId: createdId, initialTab: 'quotes' });
          }}
        />
      )}

      {/* Pro Response Inbox Modal */}
      {contractorInboxContext.open && (
        <ContractorResponseModal
          contractors={state.contractors}
          initialContractorId={contractorInboxContext.contractorId}
          initialRequestId={contractorInboxContext.requestId}
          requests={state.maintenanceRequests}
          properties={state.properties}
          tenants={state.tenants}
          onClose={() => setContractorInboxContext({ open: false })}
          onSubmitResponse={onSubmitContractorResponse}
        />
      )}

      {/* Contractor Profile / Edit Modal */}
      {contractorModalState && (
        <ContractorModal
          mode={contractorModalState.mode}
          contractor={contractorModalState.contractor}
          requests={state.maintenanceRequests}
          properties={state.properties}
          reviews={state.contractorReviews}
          onClose={() => setContractorModalState(null)}
          onEdit={(c) => setContractorModalState({ mode: 'form', contractor: c })}
          onSave={(data) => {
            if (data.id) onUpdateContractor(data);
            else onAddContractor(data);
            setContractorModalState(null);
          }}
          onOpenRequest={(reqId) => {
            setContractorModalState(null);
            setDetailModal({ requestId: reqId, initialTab: 'overview' });
          }}
        />
      )}

      {/* Response Times Settings Modal (Plain English) */}
      {showSlaModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Response times"
          className="fixed inset-0 z-50 bg-[#111827]/60 backdrop-blur-[3px] flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setShowSlaModal(false)}
        >
          <div
            className="w-full sm:max-w-[520px] bg-[#FFFFFF] rounded-t-xl sm:rounded-lg overflow-hidden shadow-2xl max-h-[90dvh] flex flex-col border border-[#DCD9E4]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#EFEDF4] flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#111827]">Response times</h2>
                <p className="text-sm text-[#5A6072]">
                  Choose how quickly repairs should be handled.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSlaModal(false)}
                aria-label="Close response times"
                className="w-9 h-9 rounded-md bg-[#F0EEF5] hover:bg-[#E4E1EC] flex items-center justify-center text-[#142B6F] cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateSlaConfig(draftSla);
                setShowSlaModal(false);
              }}
              className="p-6 space-y-4 overflow-y-auto"
            >
              <div className="space-y-2.5">
                {MAINTENANCE_PRIORITIES.map((priority) => {
                  const target = draftSla.targets[priority];
                  return (
                    <div
                      key={priority}
                      className="rounded-md bg-[#F6F6F6] border border-[#E6E4EC] p-3.5 grid grid-cols-1 sm:grid-cols-3 items-center gap-3"
                    >
                      <div className="text-sm font-semibold text-[#111827]">{priority}</div>
                      <div>
                        <label
                          htmlFor={`sla-ack-${priority}`}
                          className="block text-xs font-medium text-[#5A6072] mb-1"
                        >
                          Reply (hours)
                        </label>
                        <input
                          id={`sla-ack-${priority}`}
                          type="number"
                          min={1}
                          max={240}
                          value={target.acknowledgeHours}
                          onChange={(e) =>
                            setDraftSla((prev) => ({
                              ...prev,
                              targets: {
                                ...prev.targets,
                                [priority]: {
                                  ...prev.targets[priority],
                                  acknowledgeHours: Math.max(1, Number(e.target.value) || 1),
                                },
                              },
                            }))
                          }
                          className="w-full h-9 px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`sla-res-${priority}`}
                          className="block text-xs font-medium text-[#5A6072] mb-1"
                        >
                          Fix (hours)
                        </label>
                        <input
                          id={`sla-res-${priority}`}
                          type="number"
                          min={1}
                          max={720}
                          value={target.resolveHours}
                          onChange={(e) =>
                            setDraftSla((prev) => ({
                              ...prev,
                              targets: {
                                ...prev.targets,
                                [priority]: {
                                  ...prev.targets[priority],
                                  resolveHours: Math.max(1, Number(e.target.value) || 1),
                                },
                              },
                            }))
                          }
                          className="w-full h-9 px-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] text-sm tabular-nums"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-md border border-[#DCD9E4] p-4 space-y-2.5 text-sm text-[#111827]">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftSla.escalateUnassigned}
                    onChange={(e) =>
                      setDraftSla((prev) => ({
                        ...prev,
                        escalateUnassigned: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-[#142B6F] rounded"
                  />
                  <span>Flag jobs still waiting for a tradesperson</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftSla.escalateMissedSchedule}
                    onChange={(e) =>
                      setDraftSla((prev) => ({
                        ...prev,
                        escalateMissedSchedule: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-[#142B6F] rounded"
                  />
                  <span>Flag missed appointment times</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftSla.autoNotifyTenant}
                    onChange={(e) =>
                      setDraftSla((prev) => ({
                        ...prev,
                        autoNotifyTenant: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-[#142B6F] rounded"
                  />
                  <span>Keep tenants updated automatically</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowSlaModal(false)}
                  className="min-h-[38px] px-4 rounded-md border border-[#D4D0DE] text-sm font-semibold text-[#5A6072] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] px-5 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-sm font-semibold cursor-pointer"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Photo Lightbox Modal */}
      {lightboxMedia && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Maintenance photo: ${lightboxMedia.title}`}
          className="fixed inset-0 z-[60] bg-[#111827]/80 backdrop-blur-[3px] flex items-center justify-center p-4"
          onClick={() => setLightboxMedia(null)}
        >
          <div
            className="w-full max-w-[680px] bg-[#FFFFFF] rounded-lg overflow-hidden shadow-2xl border border-[#DCD9E4]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#EFEDF4] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#111827] truncate">
                  {lightboxMedia.title}
                </h3>
                <p className="text-sm text-[#5A6072] truncate">{lightboxMedia.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxMedia(null)}
                aria-label="Close photo"
                className="w-9 h-9 rounded-md bg-[#F0EEF5] hover:bg-[#E8E6EE] flex items-center justify-center text-[#142B6F] shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>
            <div className="bg-[#111827]">
              <img
                src={lightboxMedia.url}
                alt={lightboxMedia.caption || lightboxMedia.title}
                className="w-full max-h-[68vh] object-contain mx-auto"
              />
            </div>
            {lightboxMedia.caption && (
              <div className="px-5 py-3 text-sm text-[#5A6072]">{lightboxMedia.caption}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
