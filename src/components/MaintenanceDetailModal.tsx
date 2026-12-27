import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Expand,
  FileText,
  Lock,
  MessageSquare,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import {
  Contractor,
  ContractorReview,
  MaintenancePriority,
  MaintenanceRequest,
  MaintenanceSlaConfig,
  MaintenanceStage,
  Property,
  ServiceCategory,
  Tenant,
} from '../types/lantenn';
import {
  MAINTENANCE_PRIORITIES,
  MAINTENANCE_STAGES,
  computeMaintenanceTimeMetrics,
  formatShortTimestamp,
  isMaintenanceFinished,
} from '../utils/maintenanceEngine';
import {
  computeContractorTrustProfile,
  getMatchingContractors,
  inferContractorServiceCategories,
  mapMaintenanceCategoryToServiceCategory,
  summarizeQuotationComparison,
} from '../utils/serviceProviderEngine';
import { formatZAR } from '../utils/portfolioMath';

export type MaintenanceUpdatePayload =
  | { type: 'change_priority'; priority: MaintenancePriority }
  | { type: 'accept_contractor'; accepted: boolean }
  | { type: 'schedule_visit'; scheduledVisitLabel: string; scheduledFor?: string }
  | { type: 'submit_quote'; quotedAmount: number; quoteNote?: string }
  | {
      type: 'quote_decision';
      decision: 'Approved' | 'Declined';
      approvedAmount?: number;
      note?: string;
    }
  | { type: 'record_cost'; actualCost: number; invoiceRef?: string; completionNotes?: string }
  | { type: 'add_comment'; text: string; actorRole: 'Landlord' | 'Contractor'; actorName?: string };

interface MaintenanceDetailModalProps {
  request: MaintenanceRequest;
  initialTab?: DetailTab;
  property?: Property;
  tenant?: Tenant;
  contractor?: Contractor;
  contractors: Contractor[];
  allRequests: MaintenanceRequest[];
  reviews: ContractorReview[];
  slaConfig: MaintenanceSlaConfig;
  nowMs: number;
  onClose: () => void;
  onAssignContractor: (requestId: string, contractorId: string, quote?: number) => void;
  onAdvanceStage: (
    requestId: string,
    nextStage: MaintenanceStage,
    options?: { note?: string; actualCost?: number }
  ) => void;
  onUpdateRequest: (requestId: string, payload: MaintenanceUpdatePayload) => void;
  onOpenPhoto: (url: string, caption?: string) => void;
  onFindServiceProvider: (request: MaintenanceRequest) => void;
  onDispatchToContractors: (input: {
    requestId: string;
    contractorIds: string[];
    serviceCategory: ServiceCategory;
    landlordMessage?: string;
    shareTenantContactAuthorized: boolean;
    shareAccessNotesAuthorized: boolean;
  }) => void;
  onOpenContractorResponse: (contractorId: string, requestId: string) => void;
  onAcceptQuotation: (requestId: string, contractorId: string) => void;
  onDeclineQuotation: (requestId: string, contractorId: string) => void;
  onInspectContractor: (contractor: Contractor) => void;
  onSubmitReview: (input: {
    maintenanceRequestId: string;
    contractorId: string;
    overallRating: number;
    qualityRating: number;
    communicationRating: number;
    reliabilityRating: number;
    comment?: string;
  }) => { ok: boolean; error?: string };
}

type DetailTab = 'overview' | 'quotes' | 'activity';

function getNextRecommendedStage(req: MaintenanceRequest): {
  stage: MaintenanceStage;
  label: string;
} | null {
  switch (req.stage) {
    case 'Reported':
      return { stage: 'Acknowledged', label: 'Acknowledge request' };
    case 'Acknowledged':
      return { stage: 'Awaiting assignment', label: 'Ready to assign' };
    case 'Contractor assigned':
      return { stage: 'Scheduled', label: 'Mark scheduled' };
    case 'Scheduled':
      return { stage: 'In progress', label: 'Start work' };
    case 'In progress':
      return { stage: 'Completed', label: 'Mark completed' };
    case 'Completed':
      return { stage: 'Closed', label: 'Verify & close' };
    default:
      return null;
  }
}

function ContractorAvatar({
  contractor,
  sizeClass = 'w-11 h-11',
}: {
  contractor?: Contractor;
  sizeClass?: string;
}) {
  const initials = (contractor?.name ?? 'C')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden bg-[#F0EEF5] text-[#142B6F] font-bold text-xs flex items-center justify-center shrink-0 border border-[#E1DEE6]`}
    >
      {contractor?.photoUrl ? (
        <img
          src={contractor.photoUrl}
          alt={contractor.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top"
        />
      ) : (
        initials
      )}
    </div>
  );
}

export function MaintenanceDetailModal({
  request,
  initialTab = 'overview',
  property,
  tenant,
  contractor,
  contractors,
  allRequests,
  reviews,
  slaConfig,
  nowMs,
  onClose,
  onAssignContractor,
  onAdvanceStage,
  onUpdateRequest,
  onOpenPhoto,
  onFindServiceProvider,
  onDispatchToContractors,
  onOpenContractorResponse,
  onAcceptQuotation,
  onDeclineQuotation,
  onInspectContractor,
  onSubmitReview,
}: MaintenanceDetailModalProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>(initialTab);
  const [showReassign, setShowReassign] = useState(false);
  const [assignConId, setAssignConId] = useState(request.contractorId ?? contractors[0]?.id ?? '');
  const [assignQuote, setAssignQuote] = useState(
    request.quotedAmount ? String(request.quotedAmount) : ''
  );

  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [scheduleLabel, setScheduleLabel] = useState(request.scheduledVisitLabel ?? '');
  const [scheduleDateTime, setScheduleDateTime] = useState('');

  const [showFinanceForm, setShowFinanceForm] = useState(false);
  const [quoteInput, setQuoteInput] = useState(
    request.quotedAmount ? String(request.quotedAmount) : ''
  );
  const [quoteNoteInput, setQuoteNoteInput] = useState(request.quoteNote ?? '');
  const [actualCostInput, setActualCostInput] = useState(
    request.actualCost ? String(request.actualCost) : ''
  );
  const [invoiceRefInput, setInvoiceRefInput] = useState(request.invoiceRef ?? '');

  const [commentText, setCommentText] = useState('');
  const [commentRole, setCommentRole] = useState<'Landlord' | 'Contractor'>('Landlord');

  // Post-completion verified review state
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [overallRating, setOverallRating] = useState(5);
  const [qualityRating, setQualityRating] = useState(5);
  const [communicationRating, setCommunicationRating] = useState(5);
  const [reliabilityRating, setReliabilityRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);

  // Auto-matched service providers for this ticket's category
  const ticketServiceCategory = useMemo(
    () =>
      request.serviceCategory ??
      mapMaintenanceCategoryToServiceCategory(request.category, request.title),
    [request.serviceCategory, request.category, request.title]
  );

  const matchedProviders = useMemo(
    () => getMatchingContractors(contractors, ticketServiceCategory, property?.suburb),
    [contractors, ticketServiceCategory, property?.suburb]
  );

  const dispatches = useMemo(() => request.dispatches ?? [], [request.dispatches]);
  const alreadyDispatchedIds = useMemo(
    () => new Set(dispatches.map((d) => d.contractorId)),
    [dispatches]
  );

  const availableMatchedProviders = useMemo(
    () => matchedProviders.filter((c) => !alreadyDispatchedIds.has(c.id)),
    [matchedProviders, alreadyDispatchedIds]
  );

  const availableIdsKey = availableMatchedProviders.map((c) => c.id).join(',');

  // Default all remaining matched providers selected so landlord can send to all in 1 click
  const [selectedProviderIds, setSelectedProviderIds] = useState<string[]>(() =>
    availableMatchedProviders.map((c) => c.id)
  );
  const [dispatchNotice, setDispatchNotice] = useState<string | null>(null);

  // Keep selectedProviderIds synced strictly when the available provider IDs actually change
  useEffect(() => {
    const availableIds = availableIdsKey ? availableIdsKey.split(',') : [];
    const availableSet = new Set(availableIds);
    setSelectedProviderIds((prev) => {
      const valid = prev.filter((id) => availableSet.has(id));
      const next = valid.length > 0 ? valid : availableIds;
      if (next.length === prev.length && next.every((id, idx) => id === prev[idx])) {
        return prev;
      }
      return next;
    });
  }, [availableIdsKey]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const timeMetrics = computeMaintenanceTimeMetrics(request, slaConfig, nowMs);
  const nextRecommended = getNextRecommendedStage(request);
  const isFinished = isMaintenanceFinished(request.stage);

  const mediaItems =
    request.media && request.media.length > 0
      ? request.media
      : request.photoUrl
        ? [
            {
              id: 'primary-photo',
              url: request.photoUrl,
              caption: request.photoCaption ?? request.title,
              kind: 'photo' as const,
              uploadedAt: timeMetrics.submittedIso,
            },
          ]
        : [];

  const activityItems = [...(request.activityLog ?? [])].sort(
    (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)
  );

  const contractorMap = useMemo(
    () => new Map(contractors.map((c) => [c.id, c])),
    [contractors]
  );
  const comparison = useMemo(() => summarizeQuotationComparison(dispatches), [dispatches]);
  const hasAwardedDispatch = Boolean(comparison.acceptedDispatch);
  const existingReview = reviews.find((r) => r.maintenanceRequestId === request.id) ?? null;

  const toggleProvider = (id: string) => {
    setSelectedProviderIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allAvailableSelected =
    availableMatchedProviders.length > 0 &&
    selectedProviderIds.length === availableMatchedProviders.length;

  const toggleSelectAllProviders = () => {
    if (allAvailableSelected) {
      setSelectedProviderIds([]);
    } else {
      setSelectedProviderIds(availableMatchedProviders.map((c) => c.id));
    }
  };

  const handleDispatchSelected = (idsToSend: string[]) => {
    if (idsToSend.length === 0) return;
    onDispatchToContractors({
      requestId: request.id,
      contractorIds: idsToSend,
      serviceCategory: ticketServiceCategory,
      landlordMessage:
        'Please review the job brief and share your quotation with earliest available attendance time.',
      shareTenantContactAuthorized: false,
      shareAccessNotesAuthorized: true,
    });
    setDispatchNotice(
      `Quote request sent to ${idsToSend.length} ${idsToSend.length === 1 ? 'provider' : 'providers'}.`
    );
    setActiveTab('quotes');
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setReviewFeedback(null);
    if (!contractor) return;
    const res = onSubmitReview({
      maintenanceRequestId: request.id,
      contractorId: contractor.id,
      overallRating,
      qualityRating,
      communicationRating,
      reliabilityRating,
      comment: reviewComment.trim() || undefined,
    });
    if (!res.ok) {
      setReviewFeedback(res.error ?? 'Could not save review.');
      return;
    }
    setShowReviewForm(false);
    setReviewComment('');
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onUpdateRequest(request.id, {
      type: 'add_comment',
      text: commentText.trim(),
      actorRole: commentRole,
      actorName: commentRole === 'Contractor' ? contractor?.name ?? 'Contractor' : undefined,
    });
    setCommentText('');
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleLabel.trim() && !scheduleDateTime) return;
    const formattedLabel =
      scheduleLabel.trim() ||
      (scheduleDateTime ? formatShortTimestamp(new Date(scheduleDateTime).toISOString()) : '');
    onUpdateRequest(request.id, {
      type: 'schedule_visit',
      scheduledVisitLabel: formattedLabel,
      scheduledFor: scheduleDateTime ? new Date(scheduleDateTime).toISOString() : undefined,
    });
    setShowScheduleForm(false);
  };

  const handleSaveFinance = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedQuote = Number(quoteInput);
    const parsedActual = Number(actualCostInput);
    if (Number.isFinite(parsedQuote) && parsedQuote > 0 && parsedQuote !== request.quotedAmount) {
      onUpdateRequest(request.id, {
        type: 'submit_quote',
        quotedAmount: parsedQuote,
        quoteNote: quoteNoteInput.trim() || undefined,
      });
    }
    if (
      (Number.isFinite(parsedActual) && parsedActual > 0) ||
      invoiceRefInput.trim() !== (request.invoiceRef ?? '')
    ) {
      onUpdateRequest(request.id, {
        type: 'record_cost',
        actualCost:
          Number.isFinite(parsedActual) && parsedActual > 0
            ? parsedActual
            : request.actualCost ?? request.approvedAmount ?? request.quotedAmount ?? 0,
        invoiceRef: invoiceRefInput.trim() || undefined,
      });
    }
    setShowFinanceForm(false);
  };

  const quotesTabCount = dispatches.length > 0 ? dispatches.length : matchedProviders.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Maintenance request details: ${request.title}`}
      className="fixed inset-0 z-50 bg-[#111827]/55 backdrop-blur-[3px] flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[740px] bg-[#FFFFFF] rounded-t-xl sm:rounded-lg overflow-hidden shadow-2xl max-h-[90dvh] flex flex-col border border-[#DCD9E4]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 bg-[#D6D2DF] rounded-full mx-auto mt-2.5 shrink-0" />

        {/* Clean Xero-Style Header */}
        <div className="px-6 sm:px-7 pt-5 pb-4 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5A6072]">
              <span className="font-semibold text-[#111827]">{property?.name ?? 'Property'}</span>
              <span aria-hidden="true">·</span>
              <span>{request.unitLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{ticketServiceCategory}</span>
            </div>

            <h2 className="text-xl sm:text-[22px] font-bold tracking-tight text-[#111827] leading-snug">
              {request.title}
            </h2>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5A6072] pt-0.5">
              <span
                className={`font-semibold ${
                  request.priority === 'Emergency' || request.priority === 'Urgent'
                    ? 'text-[#991B1B]'
                    : 'text-[#142B6F]'
                }`}
              >
                {request.priority}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#111827]">{request.stage}</span>
              <span aria-hidden="true">·</span>
              <span className={timeMetrics.isOverdue ? 'font-semibold text-[#991B1B]' : ''}>
                {timeMetrics.isOverdue ? timeMetrics.overdueByLabel : timeMetrics.humanStatusAge}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close request details"
            className="w-9 h-9 rounded-md hover:bg-[#F3F5F4] flex items-center justify-center text-[#111827] shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Xero Horizontal Underline Tab Navigation */}
        <div
          role="tablist"
          aria-label="Maintenance ticket sections"
          className="px-6 sm:px-7 border-b border-[#EBEFEE] flex items-center gap-6 shrink-0 overflow-x-auto"
        >
          {(
            [
              { id: 'overview', label: 'Details' },
              {
                id: 'quotes',
                label:
                  dispatches.length > 0
                    ? `Quotes (${comparison.respondedCount}/${dispatches.length})`
                    : `Quotes (${quotesTabCount})`,
              },
              { id: 'activity', label: 'Costs & notes' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#142B6F] text-[#111827]'
                    : 'border-transparent text-[#5A6072] hover:text-[#111827]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Panel Content */}
        <div className="px-6 sm:px-7 py-5 overflow-y-auto flex-1">
          {/* =================================================================
              TAB 1: OVERVIEW (Calm, Xero-Clean, Zero Intimidation)
          ================================================================== */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Issue Summary + Compact Clickable Photo */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="text-xs font-semibold text-[#5A6072]">Reported issue</div>
                  <p className="text-[15px] text-[#111827] leading-relaxed">
                    {request.description}
                  </p>
                  {request.additionalNotes && (
                    <p className="text-xs text-[#5A6072] pt-1">
                      <span className="font-semibold text-[#111827]">Access note: </span>
                      {request.additionalNotes}
                    </p>
                  )}
                </div>

                {mediaItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenPhoto(mediaItems[0].url, mediaItems[0].caption)}
                    className="group relative w-full sm:w-[136px] h-[96px] rounded-md overflow-hidden bg-[#F2F4F3] border border-[#DCD9E4] shrink-0 cursor-pointer"
                  >
                    <img
                      src={mediaItems[0].url}
                      alt={mediaItems[0].caption || request.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                    <span className="absolute right-2 bottom-2 w-7 h-7 rounded-md bg-[#111827]/80 text-[#FFFFFF] flex items-center justify-center">
                      <Expand className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </span>
                  </button>
                )}
              </div>

              {/* Xero-Style Structured Key-Value Grid */}
              <div className="border-t border-b border-[#EBEFEE] divide-y divide-[#F0F3F1] text-sm">
                {/* Row: Tenant */}
                {tenant && (
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-xs font-semibold text-[#5A6072] w-28 shrink-0">
                      Tenant
                    </span>
                    <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
                      <span className="font-medium text-[#111827] truncate">
                        {tenant.fullName}{' '}
                        <span className="text-[#5A6072] font-normal">· {tenant.phone}</span>
                      </span>
                      <a
                        href={`tel:${tenant.phone}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#142B6F] hover:underline shrink-0"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Call</span>
                      </a>
                    </div>
                  </div>
                )}

                {/* Row: Stage & Priority */}
                <div className="py-3 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-6">
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="detail-stage-select"
                      className="text-xs font-semibold text-[#5A6072] w-24 shrink-0"
                    >
                      Stage
                    </label>
                    <select
                      id="detail-stage-select"
                      value={request.stage}
                      onChange={(e) => onAdvanceStage(request.id, e.target.value as MaintenanceStage)}
                      className="flex-1 h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#DCE3DE] text-xs font-semibold text-[#111827] cursor-pointer outline-none focus:border-[#142B6F]"
                    >
                      {MAINTENANCE_STAGES.map((stage) => (
                        <option key={stage} value={stage}>
                          {stage}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="detail-priority-select"
                      className="text-xs font-semibold text-[#5A6072] w-20 shrink-0"
                    >
                      Priority
                    </label>
                    <select
                      id="detail-priority-select"
                      value={request.priority}
                      onChange={(e) =>
                        onUpdateRequest(request.id, {
                          type: 'change_priority',
                          priority: e.target.value as MaintenancePriority,
                        })
                      }
                      className="flex-1 h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#DCE3DE] text-xs font-semibold text-[#111827] cursor-pointer outline-none focus:border-[#142B6F]"
                    >
                      {MAINTENANCE_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Row: Reported & Resolution Target */}
                <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#5A6072] w-28 shrink-0">
                    Timeline
                  </span>
                  <div className="flex-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[#111827] tabular-nums">
                    <span>Reported {timeMetrics.submittedLabel}</span>
                    <span className="text-[#5A6072]">
                      {isFinished
                        ? request.stage === 'Closed'
                          ? 'Verified & closed'
                          : 'Awaiting verification'
                        : `Target: ${timeMetrics.applicableTargetLabel}`}
                    </span>
                  </div>
                </div>

                {/* Row: Assigned Service Provider */}
                <div className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-[#5A6072] w-28 shrink-0">
                    Tradesperson
                  </span>

                  {contractor ? (
                    <div className="flex-1 flex flex-wrap items-center justify-between gap-3 min-w-0">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ContractorAvatar contractor={contractor} sizeClass="w-8 h-8" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onInspectContractor(contractor)}
                              className="text-sm font-semibold text-[#111827] hover:text-[#142B6F] hover:underline truncate cursor-pointer"
                            >
                              {contractor.name}
                            </button>
                            {contractor.verified && (
                              <ShieldCheck className="w-3.5 h-3.5 text-[#142B6F] shrink-0" />
                            )}
                          </div>
                          <div className="text-xs text-[#5A6072] truncate">
                            {request.scheduledVisitLabel
                              ? `Scheduled: ${request.scheduledVisitLabel}`
                              : contractor.trade}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowScheduleForm((prev) => !prev)}
                          className="text-xs font-semibold text-[#142B6F] hover:underline cursor-pointer"
                        >
                          {showScheduleForm ? 'Cancel' : 'Visit time'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowReassign((prev) => !prev)}
                          className="text-xs font-semibold text-[#5A6072] hover:text-[#111827] cursor-pointer"
                        >
                          Reassign
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center justify-between gap-2">
                      <span className="text-xs text-[#5A6072]">
                        {dispatches.length > 0
                          ? `Awaiting quote selection (${comparison.respondedCount} of ${dispatches.length} received)`
                          : 'Unassigned'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowReassign((prev) => !prev)}
                        className="text-xs font-semibold text-[#142B6F] hover:underline cursor-pointer shrink-0"
                      >
                        {showReassign ? 'Cancel' : 'Assign directly'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Inline Schedule Visit Drawer */}
              {contractor && showScheduleForm && (
                <form
                  onSubmit={handleSaveSchedule}
                  className="rounded-xl border border-[#DCE3DE] bg-[#F9F8FB] p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                >
                  <input
                    type="text"
                    aria-label="Scheduled visit description"
                    value={scheduleLabel}
                    onChange={(e) => setScheduleLabel(e.target.value)}
                    placeholder="e.g. Thu 19 Dec · 09:00 – 11:00"
                    className="h-9 px-3 rounded-lg bg-[#FFFFFF] border border-[#D6D2DF] text-sm text-[#111827] outline-none focus:border-[#142B6F]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="datetime-local"
                      aria-label="Scheduled date and time"
                      value={scheduleDateTime}
                      onChange={(e) => setScheduleDateTime(e.target.value)}
                      className="flex-1 h-9 px-2.5 rounded-lg bg-[#FFFFFF] border border-[#D6D2DF] text-xs text-[#111827] outline-none focus:border-[#142B6F]"
                    />
                    <button
                      type="submit"
                      className="px-4 h-9 rounded-lg bg-[#142B6F] text-[#FFFFFF] text-xs font-semibold cursor-pointer shrink-0"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}

              {/* Inline Direct Assign Drawer */}
              {showReassign && (
                <div className="rounded-xl border border-[#DCE3DE] bg-[#F9F8FB] p-3.5 flex flex-col sm:flex-row gap-2">
                  <select
                    aria-label="Select contractor"
                    value={assignConId}
                    onChange={(e) => setAssignConId(e.target.value)}
                    className="flex-1 h-9 px-3 rounded-lg bg-[#FFFFFF] border border-[#D6D2DF] text-sm text-[#111827]"
                  >
                    {contractors.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} — {c.trade}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    aria-label="Optional quote amount in Rand"
                    value={assignQuote}
                    onChange={(e) => setAssignQuote(e.target.value)}
                    placeholder="Quote (R, optional)"
                    className="sm:w-36 h-9 px-3 rounded-lg bg-[#FFFFFF] border border-[#D6D2DF] text-sm font-mono tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!assignConId) return;
                      onAssignContractor(request.id, assignConId, Number(assignQuote) || undefined);
                      setShowReassign(false);
                    }}
                    className="h-9 px-4 rounded-lg bg-[#142B6F] text-[#FFFFFF] text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Assign
                  </button>
                </div>
              )}

              {/* Auto-Matched Service Providers / Live Quotes Action Strip */}
              {!isFinished && !contractor && (
                <div className="rounded-lg border border-[#DCD9E4] bg-[#F7F6FA] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex -space-x-2 shrink-0">
                      {(dispatches.length > 0
                        ? dispatches.slice(0, 4).map((d) => contractorMap.get(d.contractorId))
                        : matchedProviders.slice(0, 4)
                      ).map((c, idx) => (
                        <div key={c?.id ?? idx} className="ring-2 ring-[#F7F6FA] rounded-full">
                          <ContractorAvatar contractor={c} sizeClass="w-9 h-9" />
                        </div>
                      ))}
                    </div>

                    <div className="min-w-0">
                      {dispatches.length > 0 ? (
                        <>
                          <div className="text-sm font-semibold text-[#111827]">
                            {comparison.respondedCount > 0
                              ? `${comparison.respondedCount} of ${dispatches.length} quotes received`
                              : `Quotes requested from ${dispatches.length} ${ticketServiceCategory.toLowerCase()} pros`}
                          </div>
                          <div className="text-xs text-[#5A6072] mt-0.5 tabular-nums">
                            {comparison.lowestQuotedAmount !== null
                              ? `Lowest quote ${formatZAR(comparison.lowestQuotedAmount)}${
                                  comparison.savingsVsHighest > 0
                                    ? ` · Save ${formatZAR(comparison.savingsVsHighest)} vs highest`
                                    : ''
                                }`
                              : 'Waiting for providers to submit prices and availability'}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-sm font-semibold text-[#111827]">
                            {matchedProviders.length} local {ticketServiceCategory.toLowerCase()} pros ready
                          </div>
                          <div className="text-xs text-[#5A6072] mt-0.5">
                            Ask all {matchedProviders.length} to quote and pick the best price.
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {dispatches.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setActiveTab('quotes')}
                        className="min-h-[38px] px-4 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                      >
                        Compare quotes
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveTab('quotes')}
                          className="min-h-[38px] px-3.5 rounded-md border border-[#D4D0DE] bg-[#FFFFFF] hover:bg-[#F3F6F4] text-[#111827] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                        >
                          See pros
                        </button>
                        {availableMatchedProviders.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              handleDispatchSelected(availableMatchedProviders.map((c) => c.id))
                            }
                            className="min-h-[38px] px-4 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                          >
                            Get {availableMatchedProviders.length} quotes
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Assigned Job Cost & Attendance Summary Strip */}
              {contractor && (
                <div className="rounded-lg border border-[#DCD9E4] bg-[#F7F6FA] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#5A6072]">
                    <span>
                      Approved quote:{' '}
                      <strong className="font-mono tabular-nums text-[#111827]">
                        {request.approvedAmount
                          ? formatZAR(request.approvedAmount)
                          : request.quotedAmount
                            ? formatZAR(request.quotedAmount)
                            : 'Pending'}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Contractor status:{' '}
                      <strong className="text-[#111827]">
                        {request.contractorAccepted ? 'Accepted' : 'Awaiting confirmation'}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {!request.contractorAccepted && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRequest(request.id, {
                            type: 'accept_contractor',
                            accepted: true,
                          })
                        }
                        className="font-semibold text-[#142B6F] hover:underline cursor-pointer"
                      >
                        Mark accepted
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveTab('activity')}
                      className="font-semibold text-[#142B6F] hover:underline cursor-pointer"
                    >
                      Costs & log
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              TAB 2: QUOTES & PROS (Auto-Matched Category Companies + Price Comparison)
          ================================================================== */}
          {activeTab === 'quotes' && (
            <div className="space-y-6">
              {dispatchNotice && (
                <div className="rounded-xl bg-[#EEF1F9] border border-[#C7D2EE] px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#142B6F]">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{dispatchNotice}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setDispatchNotice(null)}
                    aria-label="Dismiss notice"
                    className="text-[#142B6F]/70 hover:text-[#142B6F] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* PART A: Active Quotation Comparison (Sorted Lowest Price First) */}
              {dispatches.length > 0 && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#111827]">
                        Quotation comparison ({comparison.respondedCount} of {dispatches.length}{' '}
                        received)
                      </h3>
                      <p className="text-xs text-[#5A6072] mt-0.5 tabular-nums">
                        {comparison.lowestQuotedAmount !== null
                          ? `Lowest quote ${formatZAR(comparison.lowestQuotedAmount)}${
                              comparison.savingsVsHighest > 0
                                ? ` · ${formatZAR(comparison.savingsVsHighest)} less than highest quote`
                                : ''
                            }`
                          : 'Sorted automatically by best price as companies respond.'}
                      </p>
                    </div>
                    {!hasAwardedDispatch && !isFinished && (
                      <span className="text-xs text-[#6A7B70]">
                        No provider is assigned until you accept
                      </span>
                    )}
                  </div>

                  <div className="rounded-lg border border-[#DCD9E4] divide-y divide-[#EFEDF4] overflow-hidden bg-[#FFFFFF]">
                    {comparison.sortedDispatches.map((dispatch) => {
                      const c = contractorMap.get(dispatch.contractorId);
                      const trust = c
                        ? computeContractorTrustProfile(c, allRequests, reviews)
                        : null;
                      const isAccepted = dispatch.status === 'Accepted';
                      const isResponded = dispatch.status === 'Responded';
                      const isSent = dispatch.status === 'Sent';
                      const isBestPrice = comparison.bestPriceContractorIds.includes(
                        dispatch.contractorId
                      );

                      return (
                        <div
                          key={dispatch.id}
                          className={`px-4 py-4 space-y-3 ${
                            isAccepted ? 'bg-[#F4F3F8]' : 'bg-[#FFFFFF]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <ContractorAvatar contractor={c} sizeClass="w-11 h-11" />

                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  {c ? (
                                    <button
                                      type="button"
                                      onClick={() => onInspectContractor(c)}
                                      className="text-[15px] font-semibold text-[#111827] hover:text-[#142B6F] hover:underline cursor-pointer text-left"
                                    >
                                      {c.name}
                                    </button>
                                  ) : (
                                    <span className="text-[15px] font-semibold text-[#111827]">
                                      Service Provider
                                    </span>
                                  )}
                                  {trust?.isVerifiedWithDocs && (
                                    <ShieldCheck
                                      aria-label="Verified credentials"
                                      className="w-4 h-4 text-[#142B6F] shrink-0"
                                    />
                                  )}
                                  {isBestPrice && !hasAwardedDispatch && (
                                    <span className="text-xs font-bold text-[#142B6F]">
                                      · Best price
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5A6072]">
                                  {trust && (
                                    <span className="inline-flex items-center gap-1 font-medium text-[#111827]">
                                      <Star className="w-3 h-3 fill-[#111827] text-[#111827]" />
                                      {trust.averageOverallRating !== null
                                        ? `${trust.averageOverallRating.toFixed(1)} (${trust.reviewCount})`
                                        : 'New'}
                                    </span>
                                  )}
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className={`font-semibold ${
                                      isAccepted
                                        ? 'text-[#142B6F]'
                                        : isResponded
                                          ? 'text-[#8A6100]'
                                          : 'text-[#6A7B70]'
                                    }`}
                                  >
                                    {dispatch.status}
                                  </span>
                                  {dispatch.estimatedAttendance && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>Can attend {dispatch.estimatedAttendance}</span>
                                    </>
                                  )}
                                </div>

                                {dispatch.contractorNotes && (
                                  <p className="text-xs text-[#5A6072] leading-relaxed pt-0.5">
                                    {dispatch.contractorNotes}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              {typeof dispatch.quotedAmount === 'number' ? (
                                <div className="text-base font-bold font-mono tabular-nums text-[#111827]">
                                  {formatZAR(dispatch.quotedAmount)}
                                </div>
                              ) : (
                                <div className="text-xs text-[#6A7B70]">Awaiting quote</div>
                              )}
                            </div>
                          </div>

                          {/* Row Actions */}
                          {!hasAwardedDispatch && !isFinished && (isSent || isResponded) && (
                            <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
                              {isSent && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenContractorResponse(dispatch.contractorId, request.id)
                                  }
                                  className="min-h-[34px] px-3.5 rounded-md border border-[#D4D0DE] bg-[#FFFFFF] hover:bg-[#F3F6F4] text-xs font-semibold text-[#111827] cursor-pointer transition-colors"
                                >
                                  Enter quote
                                </button>
                              )}

                              {isResponded && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onDeclineQuotation(request.id, dispatch.contractorId)
                                    }
                                    className="min-h-[34px] px-3.5 rounded-md border border-[#D4D0DE] bg-[#FFFFFF] hover:text-[#991B1B] text-xs font-semibold text-[#5A6072] cursor-pointer transition-colors"
                                  >
                                    Decline
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onAcceptQuotation(request.id, dispatch.contractorId)
                                    }
                                    className="min-h-[34px] px-4 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-xs font-semibold cursor-pointer transition-colors"
                                  >
                                    Accept & assign
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* PART B: Auto-Matched Database Companies for this Ticket's Category */}
              {!hasAwardedDispatch && !isFinished && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#111827]">
                        More {ticketServiceCategory.toLowerCase()} pros ({matchedProviders.length})
                      </h3>
                      <p className="text-xs text-[#5A6072] mt-0.5">
                        Ask multiple pros to quote so you can pick the best price.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onFindServiceProvider(request)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#142B6F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>All trades</span>
                    </button>
                  </div>

                  {/* Select-All & Bulk Send Toolbar */}
                  {availableMatchedProviders.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 px-4 rounded-md bg-[#F7F9F8] border border-[#DCD9E4]">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={toggleSelectAllProviders}
                          className="inline-flex items-center gap-2 text-xs font-semibold text-[#111827] cursor-pointer"
                        >
                          <span
                            className={`w-4.5 h-4.5 rounded flex items-center justify-center border transition-colors ${
                              allAvailableSelected
                                ? 'bg-[#142B6F] border-[#142B6F] text-[#FFD601]'
                                : 'bg-[#FFFFFF] border-[#BAC6BE]'
                            }`}
                          >
                            {allAvailableSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                          <span>
                            {allAvailableSelected
                              ? `All ${availableMatchedProviders.length} selected`
                              : `Select all (${availableMatchedProviders.length})`}
                          </span>
                        </button>

                        <span className="hidden sm:inline text-xs text-[#6A7B70]">
                          <Lock className="w-3 h-3 inline mr-1 -mt-0.5" />
                          Tenant contact stays hidden until award
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={selectedProviderIds.length === 0}
                        onClick={() => handleDispatchSelected(selectedProviderIds)}
                        className="min-h-[36px] px-4 rounded-md bg-[#142B6F] hover:bg-[#0E2054] disabled:opacity-40 text-[#FFFFFF] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                      >
                        {selectedProviderIds.length === availableMatchedProviders.length &&
                        availableMatchedProviders.length > 1
                          ? `Get quotes from all ${selectedProviderIds.length}`
                          : selectedProviderIds.length === 1
                            ? 'Get quote (1)'
                            : `Get quotes (${selectedProviderIds.length})`}
                      </button>
                    </div>
                  )}

                  {/* Clean Matched Provider Directory Rows */}
                  <div className="rounded-lg border border-[#DCD9E4] divide-y divide-[#EFEDF4] overflow-hidden bg-[#FFFFFF]">
                    {matchedProviders.map((pro) => {
                      const trust = computeContractorTrustProfile(pro, allRequests, reviews);
                      const isAlreadySent = alreadyDispatchedIds.has(pro.id);
                      const isSelected = selectedProviderIds.includes(pro.id);
                      const categories = inferContractorServiceCategories(pro);

                      return (
                        <div
                          key={pro.id}
                          onClick={() => {
                            if (!isAlreadySent) toggleProvider(pro.id);
                          }}
                          className={`px-4 py-3.5 flex items-start justify-between gap-3 transition-colors ${
                            isAlreadySent
                              ? 'bg-[#FAFBFA]'
                              : isSelected
                                ? 'bg-[#F5F9F6] cursor-pointer'
                                : 'bg-[#FFFFFF] hover:bg-[#F9F8FB] cursor-pointer'
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            {/* Selection Checkbox */}
                            <button
                              type="button"
                              disabled={isAlreadySent}
                              aria-label={`Select ${pro.name} for quote request`}
                              aria-pressed={isSelected}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!isAlreadySent) toggleProvider(pro.id);
                              }}
                              className={`mt-2 w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition-colors cursor-pointer ${
                                isAlreadySent
                                  ? 'bg-[#F0EEF5] border-[#D6D2DF] text-[#5A6072]'
                                  : isSelected
                                    ? 'bg-[#142B6F] border-[#142B6F] text-[#FFD601]'
                                    : 'bg-[#FFFFFF] border-[#BAC6BE]'
                              }`}
                            >
                              {(isSelected || isAlreadySent) && (
                                <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                              )}
                            </button>

                            <ContractorAvatar contractor={pro} sizeClass="w-11 h-11" />

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="text-[15px] font-semibold text-[#111827] truncate">
                                  {pro.name}
                                </span>
                                {trust.isVerifiedWithDocs && (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#142B6F] shrink-0">
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    Verified
                                  </span>
                                )}
                                {isAlreadySent && (
                                  <span className="text-xs font-medium text-[#5A6072]">
                                    · Quote requested
                                  </span>
                                )}
                              </div>

                              {/* Trust essentials: rating, areas, availability, completed jobs */}
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5A6072]">
                                <span className="inline-flex items-center gap-1 font-medium text-[#111827]">
                                  <Star className="w-3 h-3 fill-[#111827] text-[#111827]" />
                                  {trust.averageOverallRating !== null
                                    ? `${trust.averageOverallRating.toFixed(1)} (${trust.reviewCount})`
                                    : 'New'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {pro.areasServiced?.slice(0, 3).join(', ') || pro.area}
                                </span>
                                {pro.availabilityStatus && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{pro.availabilityStatus}</span>
                                  </>
                                )}
                              </div>

                              {/* Services & Credentials Line */}
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#6A7B70]">
                                <span>{categories.join(' · ')}</span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {trust.completedLantennJobs}{' '}
                                  {trust.completedLantennJobs === 1
                                    ? 'completed job'
                                    : 'completed jobs'}
                                </span>
                                {pro.verificationDocs && pro.verificationDocs.length > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="truncate max-w-[240px]">
                                      {pro.verificationDocs[0].title}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onInspectContractor(pro);
                            }}
                            className="text-xs font-semibold text-[#111827] underline underline-offset-2 hover:text-[#142B6F] shrink-0 pt-1 cursor-pointer"
                          >
                            View profile
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* =================================================================
              TAB 3: ACTIVITY & COSTS (Financial Ledger + Review + Audit Trail)
          ================================================================== */}
          {activeTab === 'activity' && (
            <div className="space-y-6">
              {/* Cost & Invoice Section */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#111827] flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#142B6F]" />
                    <span>Repair cost & invoice</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowFinanceForm((prev) => !prev)}
                    className="text-xs font-semibold text-[#142B6F] hover:underline cursor-pointer"
                  >
                    {showFinanceForm ? 'Cancel' : 'Edit quote / cost'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg border border-[#DCD9E4] bg-[#FFFFFF] p-4 text-sm">
                  <div>
                    <div className="text-xs text-[#5A6072]">Quoted</div>
                    <div className="font-bold font-mono tabular-nums text-[#111827] mt-0.5">
                      {request.quotedAmount ? formatZAR(request.quotedAmount) : 'Pending'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#5A6072]">Approved</div>
                    <div className="font-bold font-mono tabular-nums text-[#111827] mt-0.5">
                      {request.approvedAmount ? formatZAR(request.approvedAmount) : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#5A6072]">Actual cost</div>
                    <div className="font-bold font-mono tabular-nums text-[#111827] mt-0.5">
                      {request.actualCost ? formatZAR(request.actualCost) : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#5A6072]">Invoice ref</div>
                    <div className="font-semibold text-[#111827] mt-0.5 truncate">
                      {request.invoiceRef || '—'}
                    </div>
                  </div>
                </div>

                {request.quoteStatus === 'Pending Approval' && request.quotedAmount && (
                  <div className="rounded-md bg-[#FFFDF0] border border-[#FFD601] p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs">
                      <div className="font-bold text-[#111827]">
                        Quote of {formatZAR(request.quotedAmount)} awaiting approval
                      </div>
                      <div className="text-[#5A6072] mt-0.5">
                        Approving lets the contractor schedule attendance immediately.
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRequest(request.id, {
                            type: 'quote_decision',
                            decision: 'Approved',
                            approvedAmount: request.quotedAmount,
                          })
                        }
                        className="min-h-[34px] px-4 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-xs font-semibold cursor-pointer"
                      >
                        Approve quote
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRequest(request.id, {
                            type: 'quote_decision',
                            decision: 'Declined',
                            note: 'Requested revised quote',
                          })
                        }
                        className="min-h-[34px] px-3.5 rounded-md border border-[#D4D0DE] bg-[#FFFFFF] text-xs font-semibold text-[#5A6072] hover:text-[#991B1B] cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                )}

                {showFinanceForm && (
                  <form
                    onSubmit={handleSaveFinance}
                    className="rounded-xl border border-[#DCE3DE] bg-[#F9F8FB] p-3.5 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-[#5A6072] mb-1">
                          Quoted amount (R)
                        </label>
                        <input
                          type="number"
                          value={quoteInput}
                          onChange={(e) => setQuoteInput(e.target.value)}
                          placeholder="e.g. 1450"
                          className="w-full h-9 px-3 rounded-lg bg-[#FFFFFF] border border-[#D6D2DF] text-sm font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#5A6072] mb-1">
                          Actual cost (R)
                        </label>
                        <input
                          type="number"
                          value={actualCostInput}
                          onChange={(e) => setActualCostInput(e.target.value)}
                          placeholder="e.g. 1450"
                          className="w-full h-9 px-3 rounded-lg bg-[#FFFFFF] border border-[#D6D2DF] text-sm font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#5A6072] mb-1">
                          Invoice ref
                        </label>
                        <input
                          type="text"
                          value={invoiceRefInput}
                          onChange={(e) => setInvoiceRefInput(e.target.value)}
                          placeholder="INV-2026-..."
                          className="w-full h-9 px-3 rounded-lg bg-[#FFFFFF] border border-[#D6D2DF] text-sm"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={quoteNoteInput}
                        onChange={(e) => setQuoteNoteInput(e.target.value)}
                        placeholder="Quote breakdown or notes..."
                        className="flex-1 h-9 px-3 rounded-lg bg-[#FFFFFF] border border-[#D6D2DF] text-sm"
                      />
                      <button
                        type="submit"
                        className="h-9 px-4 rounded-lg bg-[#142B6F] text-[#FFFFFF] text-xs font-semibold cursor-pointer shrink-0"
                      >
                        Save
                      </button>
                    </div>
                  </form>
                )}

                {request.paymentAgreement && (
                  <div className="rounded-xl border border-[#DCE5DF] bg-[#F7F6FA] p-3.5 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#111827] inline-flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-[#142B6F]" />
                        <span>
                          Payment readiness ({request.paymentAgreement.provider}) ·{' '}
                          {request.paymentAgreement.paymentStatus}
                        </span>
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 tabular-nums">
                      <div>
                        <div className="text-[#5A6072]">Agreed quote</div>
                        <div className="font-bold font-mono text-[#111827] mt-0.5">
                          {formatZAR(request.paymentAgreement.agreedAmount)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#5A6072]">
                          Lantenn ({request.paymentAgreement.commissionRatePercent}%)
                        </div>
                        <div className="font-bold font-mono text-[#111827] mt-0.5">
                          {formatZAR(request.paymentAgreement.lantennCommission)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#5A6072]">Contractor net</div>
                        <div className="font-bold font-mono text-[#142B6F] mt-0.5">
                          {formatZAR(request.paymentAgreement.contractorNetPayout)}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* Post-Completion Verified Landlord Review */}
              {isFinished && contractor && (
                <section className="space-y-3 pt-4 border-t border-[#EBEFEE]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#111827] flex items-center gap-1.5">
                      <Star className="w-4 h-4 text-[#C29500]" />
                      <span>Verified service review</span>
                    </h3>
                    {!existingReview && (
                      <button
                        type="button"
                        onClick={() => setShowReviewForm((prev) => !prev)}
                        className="text-xs font-semibold text-[#142B6F] hover:underline cursor-pointer"
                      >
                        {showReviewForm ? 'Cancel' : 'Leave verified review'}
                      </button>
                    )}
                  </div>

                  {existingReview ? (
                    <div className="rounded-xl bg-[#F7F6FA] border border-[#E1DEE6] p-3.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#142B6F]">
                          Reviewed {contractor.name} · {existingReview.overallRating.toFixed(1)} / 5
                        </span>
                        <span className="text-[#6B7280]">
                          {formatShortTimestamp(existingReview.createdAt)}
                        </span>
                      </div>
                      {existingReview.comment && (
                        <p className="text-sm text-[#111827]">{existingReview.comment}</p>
                      )}
                    </div>
                  ) : showReviewForm ? (
                    <form
                      onSubmit={handleReviewSubmit}
                      className="rounded-xl border border-[#E1DEE6] bg-[#F9F8FB] p-4 space-y-3"
                    >
                      {reviewFeedback && (
                        <div className="px-3 py-2 rounded-lg bg-[#FEF2F2] text-xs font-semibold text-[#991B1B]">
                          {reviewFeedback}
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {(
                          [
                            { label: 'Overall', value: overallRating, setter: setOverallRating },
                            { label: 'Quality', value: qualityRating, setter: setQualityRating },
                            {
                              label: 'Communication',
                              value: communicationRating,
                              setter: setCommunicationRating,
                            },
                            {
                              label: 'Reliability',
                              value: reliabilityRating,
                              setter: setReliabilityRating,
                            },
                          ] as const
                        ).map((row) => (
                          <div key={row.label} className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#5A6072]">{row.label}</span>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  aria-label={`${row.label} ${star} out of 5`}
                                  onClick={() => row.setter(star)}
                                  className={`w-7 h-7 rounded-lg text-xs font-bold cursor-pointer ${
                                    star <= row.value
                                      ? 'bg-[#142B6F] text-[#FFD601]'
                                      : 'bg-[#FFFFFF] border border-[#D6D2DF] text-[#6B7280]'
                                  }`}
                                >
                                  {star}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Share how the repair went..."
                        className="w-full p-3 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] text-sm text-[#111827] outline-none focus:border-[#142B6F]"
                      />
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          className="min-h-[36px] px-4 rounded-md bg-[#142B6F] text-[#FFFFFF] text-xs font-semibold cursor-pointer"
                        >
                          Submit review
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="text-xs text-[#5A6072]">
                      This job is completed. Rate {contractor.name} to record verified landlord
                      feedback.
                    </p>
                  )}
                </section>
              )}

              {/* Activity Feed & Note Composer */}
              <section className="space-y-3 pt-4 border-t border-[#EBEFEE]">
                <h3 className="text-sm font-semibold text-[#111827] flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-[#142B6F]" strokeWidth={1.75} />
                  <span>Notes & history ({activityItems.length})</span>
                </h3>

                <form onSubmit={handleCommentSubmit} className="space-y-2">
                  <div className="flex items-center gap-4 text-xs">
                    <button
                      type="button"
                      onClick={() => setCommentRole('Landlord')}
                      className={`font-semibold cursor-pointer ${
                        commentRole === 'Landlord'
                          ? 'text-[#142B6F] underline underline-offset-4'
                          : 'text-[#6A7B70] hover:text-[#111827]'
                      }`}
                    >
                      Landlord note
                    </button>
                    <button
                      type="button"
                      onClick={() => setCommentRole('Contractor')}
                      className={`font-semibold cursor-pointer ${
                        commentRole === 'Contractor'
                          ? 'text-[#142B6F] underline underline-offset-4'
                          : 'text-[#6A7B70] hover:text-[#111827]'
                      }`}
                    >
                      Contractor update
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      aria-label="Add activity comment or update"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder={
                        commentRole === 'Landlord'
                          ? 'Add a note or tenant instruction...'
                          : 'Record contractor ETA or finding...'
                      }
                      className="flex-1 h-9 px-3.5 rounded-md bg-[#F7F9F8] border border-[#D4D0DE] focus:bg-[#FFFFFF] focus:border-[#142B6F] text-sm text-[#111827] outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Post maintenance update"
                      className="h-9 px-4 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5 text-[#FFD601]" strokeWidth={1.75} />
                      <span>Post</span>
                    </button>
                  </div>
                </form>

                <div className="divide-y divide-[#F0F3F1] border-t border-[#F0F3F1]">
                  {activityItems.map((entry) => (
                    <div key={entry.id} className="py-3 space-y-0.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#111827] truncate">
                          {entry.actorName}{' '}
                          <span className="font-normal text-[#6A7B70]">· {entry.actorRole}</span>
                        </span>
                        <span className="text-[#6B7280] shrink-0 inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {formatShortTimestamp(entry.timestamp)}
                        </span>
                      </div>
                      <div className="text-sm text-[#111827]">{entry.summary}</div>
                      {entry.detail && (
                        <div className="text-xs text-[#5A6072] leading-relaxed">{entry.detail}</div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Clean Single-Row Footer */}
        <div className="px-6 sm:px-7 py-4 border-t border-[#EBEFEE] flex items-center justify-between gap-3 shrink-0 bg-[#FFFFFF]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 rounded-md border border-[#D4D0DE] text-sm font-semibold text-[#5A6072] hover:text-[#111827] cursor-pointer transition-colors"
          >
            Close
          </button>

          <div className="flex items-center gap-2">
            {nextRecommended && (
              <button
                type="button"
                onClick={() => onAdvanceStage(request.id, nextRecommended.stage)}
                className="min-h-[40px] px-5 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-4 h-4 text-[#FFD601]" strokeWidth={1.75} />
                <span>{nextRecommended.label}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
