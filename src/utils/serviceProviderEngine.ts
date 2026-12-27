import {
  Contractor,
  ContractorDispatch,
  ContractorReview,
  MaintenanceActivityItem,
  MaintenanceCategory,
  MaintenancePaymentAgreement,
  MaintenanceRequest,
  Property,
  ServiceCategory,
  Tenant,
} from '../types/lantenn';
import { getSubmittedIso, isMaintenanceFinished } from './maintenanceEngine';
import { fromCents, toCents } from './saAccountingEngine';

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  'Plumbing',
  'Electrical',
  'Painting',
  'General maintenance and repairs',
  'Cleaning',
  'Pest control',
  'Locksmiths',
  'Appliance repairs',
  'Other',
];

export const LANTENN_COMMISSION_RATE_PERCENT = 10;

export function mapMaintenanceCategoryToServiceCategory(
  category?: MaintenanceCategory,
  title?: string
): ServiceCategory {
  const text = `${category ?? ''} ${title ?? ''}`.toLowerCase();
  if (category === 'Plumbing' || text.includes('tap') || text.includes('pipe') || text.includes('sink') || text.includes('leak')) {
    return 'Plumbing';
  }
  if (category === 'Electrical & Geyser' || text.includes('electric') || text.includes('geyser') || text.includes('meter') || text.includes('light')) {
    return 'Electrical';
  }
  if (text.includes('paint') || text.includes('repaint')) {
    return 'Painting';
  }
  if (category === 'Air Conditioning' || text.includes('aircon') || text.includes('appliance') || text.includes('stove') || text.includes('oven')) {
    return 'Appliance repairs';
  }
  if (category === 'Security & Access' || text.includes('lock') || text.includes('key') || text.includes('intercom')) {
    return 'Locksmiths';
  }
  if (text.includes('clean') || text.includes('carpet')) {
    return 'Cleaning';
  }
  if (text.includes('pest') || text.includes('ant') || text.includes('termite') || text.includes('cockroach')) {
    return 'Pest control';
  }
  if (category === 'Doors & Windows' || category === 'General') {
    return 'General maintenance and repairs';
  }
  return 'General maintenance and repairs';
}

export function mapServiceCategoryToMaintenanceCategory(
  serviceCategory: ServiceCategory
): MaintenanceCategory {
  switch (serviceCategory) {
    case 'Plumbing':
      return 'Plumbing';
    case 'Electrical':
      return 'Electrical & Geyser';
    case 'Appliance repairs':
      return 'Air Conditioning';
    case 'Locksmiths':
      return 'Security & Access';
    case 'Painting':
    case 'Cleaning':
    case 'Pest control':
    case 'General maintenance and repairs':
    case 'Other':
    default:
      return 'General';
  }
}

export function inferContractorServiceCategories(contractor: Contractor): ServiceCategory[] {
  if (contractor.serviceCategories && contractor.serviceCategories.length > 0) {
    return contractor.serviceCategories;
  }
  const hay = `${contractor.trade} ${contractor.bio ?? ''}`.toLowerCase();
  const matched: ServiceCategory[] = [];
  if (hay.includes('plumb') || hay.includes('geyser')) matched.push('Plumbing');
  if (hay.includes('electr') || hay.includes('intercom')) matched.push('Electrical');
  if (hay.includes('paint')) matched.push('Painting');
  if (hay.includes('carpentr') || hay.includes('door') || hay.includes('glass') || hay.includes('handyman') || hay.includes('general')) {
    matched.push('General maintenance and repairs');
  }
  if (hay.includes('clean')) matched.push('Cleaning');
  if (hay.includes('pest')) matched.push('Pest control');
  if (hay.includes('lock') || hay.includes('security') || hay.includes('access')) matched.push('Locksmiths');
  if (hay.includes('hvac') || hay.includes('aircon') || hay.includes('appliance')) matched.push('Appliance repairs');
  return matched.length > 0 ? matched : ['Other'];
}

export function getMatchingContractors(
  contractors: Contractor[],
  serviceCategory: ServiceCategory,
  propertyLocationHint?: string
): Contractor[] {
  const matched =
    serviceCategory === 'Other'
      ? [...contractors]
      : contractors.filter((c) => {
          const cats = inferContractorServiceCategories(c);
          return cats.includes(serviceCategory);
        });

  const loc = (propertyLocationHint ?? '').toLowerCase().trim();

  return matched.sort((a, b) => {
    const aAreaMatch =
      loc &&
      `${a.area} ${(a.areasServiced ?? []).join(' ')}`.toLowerCase().includes(loc)
        ? 1
        : 0;
    const bAreaMatch =
      loc &&
      `${b.area} ${(b.areasServiced ?? []).join(' ')}`.toLowerCase().includes(loc)
        ? 1
        : 0;
    if (bAreaMatch !== aAreaMatch) return bAreaMatch - aAreaMatch;
    if (a.verified !== b.verified) return a.verified ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

export interface ContractorTrustProfile {
  completedLantennJobs: number;
  reviewCount: number;
  averageOverallRating: number | null;
  averageQualityRating: number | null;
  averageCommunicationRating: number | null;
  averageReliabilityRating: number | null;
  ratingDisplay: string;
  isVerifiedWithDocs: boolean;
  reviews: ContractorReview[];
}

/**
 * Strictly derives ratings and completed Lantenn job counts from actual recorded data.
 * Never fabricates synthetic ratings or review counts.
 */
export function computeContractorTrustProfile(
  contractor: Contractor,
  requests: MaintenanceRequest[],
  allReviews: ContractorReview[]
): ContractorTrustProfile {
  const completedLantennJobs = requests.filter(
    (r) => r.contractorId === contractor.id && isMaintenanceFinished(r.stage)
  ).length;

  const reviews = allReviews
    .filter((rev) => rev.contractorId === contractor.id)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  const reviewCount = reviews.length;
  const avg = (picker: (r: ContractorReview) => number): number | null => {
    if (reviewCount === 0) return null;
    const sum = reviews.reduce((acc, r) => acc + picker(r), 0);
    return Math.round((sum / reviewCount) * 10) / 10;
  };

  const averageOverallRating = avg((r) => r.overallRating);
  const averageQualityRating = avg((r) => r.qualityRating);
  const averageCommunicationRating = avg((r) => r.communicationRating);
  const averageReliabilityRating = avg((r) => r.reliabilityRating);

  const ratingDisplay =
    averageOverallRating !== null
      ? `${averageOverallRating.toFixed(1)}/5 (${reviewCount})`
      : 'No reviews yet';

  const isVerifiedWithDocs = Boolean(
    contractor.verified && (contractor.verificationDocs?.length ?? 0) > 0
  );

  return {
    completedLantennJobs,
    reviewCount,
    averageOverallRating,
    averageQualityRating,
    averageCommunicationRating,
    averageReliabilityRating,
    ratingDisplay,
    isVerifiedWithDocs,
    reviews,
  };
}

export interface ContractorJobBrief {
  requestId: string;
  propertyName: string;
  propertySuburb: string;
  unitLabel: string;
  issueTitle: string;
  description: string;
  serviceCategory: ServiceCategory;
  priority: MaintenanceRequest['priority'];
  reportedDate: string;
  preferredDate?: string;
  photos: { url: string; caption?: string }[];
  landlordMessage?: string;
  tenantContact?: { name: string; phone: string } | null;
  accessNotes?: string | null;
}

/**
 * Builds the contractor-facing job brief strictly enforcing landlord sharing authorisations.
 */
export function buildContractorJobBrief(
  request: MaintenanceRequest,
  property: Property | undefined,
  tenant: Tenant | undefined,
  options: {
    shareTenantContactAuthorized: boolean;
    shareAccessNotesAuthorized: boolean;
    landlordMessage?: string;
  }
): ContractorJobBrief {
  const photos =
    request.media && request.media.length > 0
      ? request.media.map((m) => ({ url: m.url, caption: m.caption }))
      : request.photoUrl
        ? [{ url: request.photoUrl, caption: request.photoCaption }]
        : [];

  return {
    requestId: request.id,
    propertyName: property?.name ?? 'Property',
    propertySuburb: property ? `${property.suburb}, ${property.city}` : '',
    unitLabel: request.unitLabel,
    issueTitle: request.title,
    description: request.description,
    serviceCategory:
      request.serviceCategory ??
      mapMaintenanceCategoryToServiceCategory(request.category, request.title),
    priority: request.priority,
    reportedDate: request.reportedDate,
    preferredDate: request.preferredDate,
    photos,
    landlordMessage: options.landlordMessage?.trim() || undefined,
    tenantContact:
      options.shareTenantContactAuthorized && tenant
        ? { name: tenant.fullName, phone: tenant.phone }
        : null,
    accessNotes:
      options.shareAccessNotesAuthorized && request.additionalNotes
        ? request.additionalNotes
        : null,
  };
}

export function buildPaymentAgreementRecord(input: {
  requestId: string;
  contractorId: string;
  agreedAmount: number;
  landlordApprovedBy: string;
  landlordApprovedAt: string;
  commissionRatePercent?: number;
}): MaintenancePaymentAgreement {
  const rate = input.commissionRatePercent ?? LANTENN_COMMISSION_RATE_PERCENT;
  const agreedAmountCents = toCents(input.agreedAmount);
  const lantennCommissionCents = Math.round((agreedAmountCents * rate) / 100);
  const contractorNetPayoutCents = agreedAmountCents - lantennCommissionCents;

  return {
    id: `mpa-${input.requestId}-${Date.now()}`,
    requestId: input.requestId,
    contractorId: input.contractorId,
    agreedAmountCents,
    agreedAmount: fromCents(agreedAmountCents),
    commissionRatePercent: rate,
    lantennCommissionCents,
    lantennCommission: fromCents(lantennCommissionCents),
    contractorNetPayoutCents,
    contractorNetPayout: fromCents(contractorNetPayoutCents),
    landlordApprovedBy: input.landlordApprovedBy,
    landlordApprovedAt: input.landlordApprovedAt,
    paymentStatus: 'Pending Completion',
    provider: 'Ozow',
    transactionReference: undefined,
  };
}

export function dispatchRequestToContractors(
  request: MaintenanceRequest,
  contractorIds: string[],
  contractors: Contractor[],
  actorName: string,
  options: {
    landlordMessage?: string;
    shareTenantContactAuthorized: boolean;
    shareAccessNotesAuthorized: boolean;
    serviceCategory?: ServiceCategory;
    nowIso?: string;
  }
): {
  ok: boolean;
  error?: string;
  updatedRequest: MaintenanceRequest;
  dispatchedCount: number;
} {
  if (isMaintenanceFinished(request.stage)) {
    return {
      ok: false,
      error: 'Cannot send a completed or closed maintenance request to contractors.',
      updatedRequest: request,
      dispatchedCount: 0,
    };
  }

  const nowIso = options.nowIso ?? new Date().toISOString();
  const existing = request.dispatches ?? [];
  const alreadyActive = new Set(
    existing
      .filter((d) => d.status === 'Sent' || d.status === 'Responded' || d.status === 'Accepted')
      .map((d) => d.contractorId)
  );

  const uniqueNewIds = Array.from(new Set(contractorIds)).filter(
    (id) => !alreadyActive.has(id) && contractors.some((c) => c.id === id)
  );

  if (uniqueNewIds.length === 0) {
    return {
      ok: false,
      error: 'Selected contractors have already received this request.',
      updatedRequest: request,
      dispatchedCount: 0,
    };
  }

  const newDispatches: ContractorDispatch[] = uniqueNewIds.map((contractorId, idx) => ({
    id: `dsp-${request.id}-${contractorId}-${Date.now() + idx}`,
    requestId: request.id,
    contractorId,
    sentAt: nowIso,
    sentBy: actorName,
    landlordMessage: options.landlordMessage?.trim() || undefined,
    shareTenantContactAuthorized: options.shareTenantContactAuthorized,
    shareAccessNotesAuthorized: options.shareAccessNotesAuthorized,
    status: 'Sent',
  }));

  const names = uniqueNewIds
    .map((id) => contractors.find((c) => c.id === id)?.name ?? 'Contractor')
    .join(', ');

  const logEntry: MaintenanceActivityItem = {
    id: `act-dsp-${Date.now()}`,
    timestamp: nowIso,
    actorName,
    actorRole: 'Landlord',
    type: 'assignment',
    summary: `Sent job request for quotations to ${names}`,
    detail: options.landlordMessage?.trim() || undefined,
  };

  const nextStage =
    request.stage === 'Reported' || request.stage === 'Acknowledged'
      ? 'Awaiting assignment'
      : request.stage;

  return {
    ok: true,
    dispatchedCount: newDispatches.length,
    updatedRequest: {
      ...request,
      serviceCategory:
        options.serviceCategory ??
        request.serviceCategory ??
        mapMaintenanceCategoryToServiceCategory(request.category, request.title),
      stage: nextStage,
      dispatches: [...existing, ...newDispatches],
      timestamps: {
        reportedAt: request.timestamps?.reportedAt ?? getSubmittedIso(request),
        ...request.timestamps,
        acknowledgedAt: request.timestamps?.acknowledgedAt ?? nowIso,
      },
      lastUpdatedAt: nowIso,
      activityLog: [...(request.activityLog ?? []), logEntry],
    },
  };
}

export function submitContractorResponse(
  request: MaintenanceRequest,
  contractor: Contractor,
  response: {
    interested: boolean;
    available: boolean;
    estimatedAttendance?: string;
    quotedAmount?: number;
    contractorNotes?: string;
    nowIso?: string;
  }
): {
  ok: boolean;
  error?: string;
  updatedRequest: MaintenanceRequest;
} {
  const dispatches = request.dispatches ?? [];
  const target = dispatches.find((d) => d.contractorId === contractor.id);

  if (!target) {
    return {
      ok: false,
      error: 'Access denied: this request was not sent to this contractor.',
      updatedRequest: request,
    };
  }

  // Prevent multiple contractors from accepting/quoting once awarded to someone else
  const alreadyAwardedOther =
    dispatches.some((d) => d.status === 'Accepted' && d.contractorId !== contractor.id) ||
    Boolean(request.contractorId && request.contractorId !== contractor.id);

  if (alreadyAwardedOther || target.status === 'Not Selected' || isMaintenanceFinished(request.stage)) {
    return {
      ok: false,
      error: 'This maintenance opportunity has already been awarded and is no longer available.',
      updatedRequest: request,
    };
  }

  if (response.interested && (typeof response.quotedAmount !== 'number' || response.quotedAmount <= 0)) {
    return {
      ok: false,
      error: 'Enter a valid quotation amount in Rand.',
      updatedRequest: request,
    };
  }

  const nowIso = response.nowIso ?? new Date().toISOString();
  const nextDispatchStatus = response.interested ? 'Responded' : 'Declined by Contractor';
  const normalizedQuote =
    response.interested && response.quotedAmount
      ? fromCents(toCents(response.quotedAmount))
      : undefined;

  const updatedDispatches = dispatches.map((d) =>
    d.id === target.id
      ? {
          ...d,
          status: nextDispatchStatus as ContractorDispatch['status'],
          interested: response.interested,
          available: response.available,
          estimatedAttendance: response.estimatedAttendance?.trim() || undefined,
          quotedAmount: normalizedQuote,
          contractorNotes: response.contractorNotes?.trim() || undefined,
          respondedAt: nowIso,
          landlordUnreadResponse: true,
        }
      : d
  );

  const formattedQuote = normalizedQuote
    ? `R${normalizedQuote.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : '';

  const activityEntries: MaintenanceActivityItem[] = [
    {
      id: `act-resp-${Date.now()}`,
      timestamp: nowIso,
      actorName: contractor.name,
      actorRole: 'Contractor',
      type: response.interested ? 'quote' : 'contractor_update',
      summary: response.interested
        ? `Quotation received: ${formattedQuote}${
            response.estimatedAttendance ? ` · Est. attendance ${response.estimatedAttendance}` : ''
          }`
        : `Declined job request${response.contractorNotes ? `: ${response.contractorNotes}` : ''}`,
      detail: response.contractorNotes?.trim() || undefined,
    },
    {
      id: `act-resp-not-${Date.now() + 1}`,
      timestamp: nowIso,
      actorName: 'Lantenn',
      actorRole: 'System',
      type: 'notification',
      summary: response.interested
        ? `Landlord notified: ${contractor.name} responded with a quotation (awaiting your review)`
        : `Landlord notified: ${contractor.name} is unavailable for this request`,
    },
  ];

  // Do NOT auto-award! Keep under landlord review ('Awaiting landlord approval')
  const nextStage =
    response.interested && !request.contractorId ? 'Awaiting landlord approval' : request.stage;

  return {
    ok: true,
    updatedRequest: {
      ...request,
      stage: nextStage,
      dispatches: updatedDispatches,
      lastUpdatedAt: nowIso,
      activityLog: [...(request.activityLog ?? []), ...activityEntries],
    },
  };
}

export function acceptContractorQuotation(
  request: MaintenanceRequest,
  contractorId: string,
  contractors: Contractor[],
  landlordName: string,
  nowIso: string = new Date().toISOString()
): {
  ok: boolean;
  error?: string;
  updatedRequest: MaintenanceRequest;
  notifiedOtherCount: number;
} {
  const dispatches = request.dispatches ?? [];
  const chosen = dispatches.find((d) => d.contractorId === contractorId);

  if (!chosen || chosen.status !== 'Responded') {
    return {
      ok: false,
      error: 'Only a responded quotation can be accepted.',
      updatedRequest: request,
      notifiedOtherCount: 0,
    };
  }

  const alreadyAccepted = dispatches.find((d) => d.status === 'Accepted');
  if (alreadyAccepted) {
    return {
      ok: false,
      error: 'A contractor has already been assigned to this request.',
      updatedRequest: request,
      notifiedOtherCount: 0,
    };
  }

  const chosenContractor = contractors.find((c) => c.id === contractorId);
  const agreedAmount = chosen.quotedAmount ?? request.quotedAmount ?? 0;

  let notifiedOtherCount = 0;
  const updatedDispatches = dispatches.map((d) => {
    if (d.contractorId === contractorId) {
      return {
        ...d,
        status: 'Accepted' as const,
        decisionAt: nowIso,
        landlordUnreadResponse: false,
      };
    }
    if (d.status === 'Sent' || d.status === 'Responded') {
      notifiedOtherCount += 1;
      return {
        ...d,
        status: 'Not Selected' as const,
        decisionAt: nowIso,
        landlordUnreadResponse: false,
      };
    }
    return { ...d, landlordUnreadResponse: false };
  });

  const paymentAgreement =
    agreedAmount > 0
      ? buildPaymentAgreementRecord({
          requestId: request.id,
          contractorId,
          agreedAmount,
          landlordApprovedBy: landlordName,
          landlordApprovedAt: nowIso,
        })
      : undefined;

  const formattedAmount = `R${agreedAmount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  const logs: MaintenanceActivityItem[] = [
    {
      id: `act-acc-q-${Date.now()}`,
      timestamp: nowIso,
      actorName: landlordName,
      actorRole: 'Landlord',
      type: 'approval',
      summary: `Accepted ${chosenContractor?.name ?? 'contractor'} (${formattedAmount}) and assigned job`,
      detail: chosen.estimatedAttendance
        ? `Estimated attendance: ${chosen.estimatedAttendance}`
        : undefined,
    },
  ];

  if (notifiedOtherCount > 0) {
    logs.push({
      id: `act-notsel-${Date.now() + 1}`,
      timestamp: nowIso,
      actorName: 'Lantenn',
      actorRole: 'System',
      type: 'notification',
      summary: `Notified ${notifiedOtherCount} other contacted ${
        notifiedOtherCount === 1 ? 'contractor' : 'contractors'
      } that the opportunity is no longer available`,
    });
  }

  const nextStage = chosen.estimatedAttendance ? 'Scheduled' : 'Contractor assigned';

  return {
    ok: true,
    notifiedOtherCount,
    updatedRequest: {
      ...request,
      contractorId,
      contractorAccepted: true,
      stage: nextStage,
      quotedAmount: agreedAmount || request.quotedAmount,
      approvedAmount: agreedAmount || request.approvedAmount,
      quoteStatus: 'Approved',
      quoteApprovedAt: nowIso,
      quoteDecisionBy: landlordName,
      scheduledVisitLabel: chosen.estimatedAttendance ?? request.scheduledVisitLabel,
      dispatches: updatedDispatches,
      paymentAgreement,
      timestamps: {
        reportedAt: request.timestamps?.reportedAt ?? getSubmittedIso(request),
        ...request.timestamps,
        acknowledgedAt: request.timestamps?.acknowledgedAt ?? nowIso,
        assignedAt: nowIso,
        contractorAcceptedAt: nowIso,
      },
      lastUpdatedAt: nowIso,
      activityLog: [...(request.activityLog ?? []), ...logs],
    },
  };
}

export function declineContractorQuotation(
  request: MaintenanceRequest,
  contractorId: string,
  contractors: Contractor[],
  landlordName: string,
  reason?: string,
  nowIso: string = new Date().toISOString()
): MaintenanceRequest {
  const contractor = contractors.find((c) => c.id === contractorId);
  const updatedDispatches = (request.dispatches ?? []).map((d) =>
    d.contractorId === contractorId
      ? {
          ...d,
          status: 'Declined by Landlord' as const,
          decisionAt: nowIso,
          landlordUnreadResponse: false,
        }
      : d
  );

  return {
    ...request,
    dispatches: updatedDispatches,
    lastUpdatedAt: nowIso,
    activityLog: [
      ...(request.activityLog ?? []),
      {
        id: `act-dec-q-${Date.now()}`,
        timestamp: nowIso,
        actorName: landlordName,
        actorRole: 'Landlord',
        type: 'approval',
        summary: `Declined quotation from ${contractor?.name ?? 'contractor'}`,
        detail: reason?.trim() || undefined,
      },
    ],
  };
}

export function submitVerifiedContractorReview(
  requests: MaintenanceRequest[],
  existingReviews: ContractorReview[],
  input: {
    maintenanceRequestId: string;
    contractorId: string;
    propertyName: string;
    landlordName: string;
    overallRating: number;
    qualityRating: number;
    communicationRating: number;
    reliabilityRating: number;
    comment?: string;
    nowIso?: string;
  }
): {
  ok: boolean;
  error?: string;
  review?: ContractorReview;
} {
  const job = requests.find((r) => r.id === input.maintenanceRequestId);
  if (!job) {
    return { ok: false, error: 'Maintenance job not found.' };
  }
  if (!isMaintenanceFinished(job.stage)) {
    return {
      ok: false,
      error: 'Reviews can only be submitted after a Lantenn job is completed.',
    };
  }
  if (job.contractorId !== input.contractorId) {
    return {
      ok: false,
      error: 'Review contractor must match the contractor who completed the job.',
    };
  }
  if (existingReviews.some((r) => r.maintenanceRequestId === input.maintenanceRequestId)) {
    return {
      ok: false,
      error: 'A verified review has already been submitted for this completed job.',
    };
  }

  const ratings = [
    input.overallRating,
    input.qualityRating,
    input.communicationRating,
    input.reliabilityRating,
  ];
  if (ratings.some((v) => !Number.isFinite(v) || v < 1 || v > 5)) {
    return { ok: false, error: 'All ratings must be between 1 and 5.' };
  }

  const review: ContractorReview = {
    id: `rev-${input.maintenanceRequestId}-${Date.now()}`,
    contractorId: input.contractorId,
    maintenanceRequestId: input.maintenanceRequestId,
    propertyName: input.propertyName,
    jobTitle: job.title,
    landlordName: input.landlordName,
    overallRating: Math.round(input.overallRating),
    qualityRating: Math.round(input.qualityRating),
    communicationRating: Math.round(input.communicationRating),
    reliabilityRating: Math.round(input.reliabilityRating),
    comment: input.comment?.trim() || undefined,
    createdAt: input.nowIso ?? new Date().toISOString(),
  };

  return { ok: true, review };
}

/**
 * Enforces contractor access boundary: returns ONLY jobs explicitly dispatched to this contractor.
 */
export function getContractorVisibleDispatches(
  requests: MaintenanceRequest[],
  contractorId: string
): { request: MaintenanceRequest; dispatch: ContractorDispatch }[] {
  const results: { request: MaintenanceRequest; dispatch: ContractorDispatch }[] = [];
  for (const request of requests) {
    const dispatch = (request.dispatches ?? []).find((d) => d.contractorId === contractorId);
    if (dispatch) {
      results.push({ request, dispatch });
    }
  }
  return results.sort((a, b) => Date.parse(b.dispatch.sentAt) - Date.parse(a.dispatch.sentAt));
}

export function countUnreadContractorResponses(requests: MaintenanceRequest[]): number {
  let count = 0;
  for (const req of requests) {
    for (const d of req.dispatches ?? []) {
      if (d.landlordUnreadResponse && d.status === 'Responded') {
        count += 1;
      }
    }
  }
  return count;
}

export interface QuotationComparisonSummary {
  totalRequested: number;
  respondedCount: number;
  awaitingCount: number;
  acceptedDispatch: ContractorDispatch | null;
  lowestQuotedAmount: number | null;
  highestQuotedAmount: number | null;
  savingsVsHighest: number;
  bestPriceContractorIds: string[];
  sortedDispatches: ContractorDispatch[];
}

/**
 * Ranks contractor dispatches for calm side-by-side price comparison:
 * Accepted -> Responded (lowest quote first) -> Sent (awaiting quote) -> Declined / Not Selected.
 */
export function summarizeQuotationComparison(
  dispatches: ContractorDispatch[]
): QuotationComparisonSummary {
  const acceptedDispatch = dispatches.find((d) => d.status === 'Accepted') ?? null;
  const activeQuoted = dispatches.filter(
    (d) =>
      (d.status === 'Responded' || d.status === 'Accepted') &&
      typeof d.quotedAmount === 'number' &&
      d.quotedAmount > 0
  );

  const amounts = activeQuoted.map((d) => d.quotedAmount as number);
  const lowestQuotedAmount = amounts.length > 0 ? Math.min(...amounts) : null;
  const highestQuotedAmount = amounts.length > 0 ? Math.max(...amounts) : null;
  const savingsVsHighest =
    lowestQuotedAmount !== null && highestQuotedAmount !== null && amounts.length >= 2
      ? fromCents(toCents(highestQuotedAmount) - toCents(lowestQuotedAmount))
      : 0;

  const bestPriceContractorIds =
    lowestQuotedAmount !== null && activeQuoted.length >= 2
      ? activeQuoted
          .filter((d) => toCents(d.quotedAmount ?? 0) === toCents(lowestQuotedAmount))
          .map((d) => d.contractorId)
      : [];

  const statusRank = (status: ContractorDispatch['status']): number => {
    switch (status) {
      case 'Accepted':
        return 0;
      case 'Responded':
        return 1;
      case 'Sent':
        return 2;
      case 'Declined by Contractor':
      case 'Declined by Landlord':
        return 3;
      case 'Not Selected':
      default:
        return 4;
    }
  };

  const sortedDispatches = [...dispatches].sort((a, b) => {
    const rankDiff = statusRank(a.status) - statusRank(b.status);
    if (rankDiff !== 0) return rankDiff;
    if (a.status === 'Responded' && b.status === 'Responded') {
      const aAmt = typeof a.quotedAmount === 'number' ? a.quotedAmount : Number.MAX_SAFE_INTEGER;
      const bAmt = typeof b.quotedAmount === 'number' ? b.quotedAmount : Number.MAX_SAFE_INTEGER;
      if (aAmt !== bAmt) return aAmt - bAmt;
    }
    return Date.parse(b.sentAt) - Date.parse(a.sentAt);
  });

  return {
    totalRequested: dispatches.length,
    respondedCount: dispatches.filter((d) => d.status === 'Responded' || d.status === 'Accepted')
      .length,
    awaitingCount: dispatches.filter((d) => d.status === 'Sent').length,
    acceptedDispatch,
    lowestQuotedAmount,
    highestQuotedAmount,
    savingsVsHighest,
    bestPriceContractorIds,
    sortedDispatches,
  };
}

