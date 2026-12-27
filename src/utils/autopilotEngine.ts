import {
  Contractor,
  LantennState,
  MaintenanceRequest,
  MaintenanceSlaConfig,
  Property,
  ServiceCategory,
} from '../types/lantenn';
import {
  DEFAULT_MAINTENANCE_SLA,
  computeMaintenanceTimeMetrics,
  isHighUrgency,
  isMaintenanceFinished,
  isMaintenanceOpen,
} from './maintenanceEngine';
import {
  computeCompletedMaintenanceForMonth,
  detectRecurringMaintenanceIssues,
  formatZAR,
  PortfolioSummary,
} from './portfolioMath';
import {
  getMatchingContractors,
  mapMaintenanceCategoryToServiceCategory,
  summarizeQuotationComparison,
} from './serviceProviderEngine';

export interface JobProgressStep {
  step: 1 | 2 | 3 | 4;
  label: string;
  detail?: string;
}

export interface AutoQuoteBatchItem {
  requestId: string;
  requestTitle: string;
  serviceCategory: ServiceCategory;
  contractorIds: string[];
}

export interface MaintenanceSnapshot {
  openCount: number;
  urgentCount: number;
  overdueCount: number;
  quotesReadyJobsCount: number;
  totalQuotesReceived: number;
  potentialQuoteSavings: number;
  monthlyRepairSpend: number;
  completedCount: number;
  avgRepairCost: number;
  unassignedReadyForQuotes: AutoQuoteBatchItem[];
  topRepeatAlert: {
    key: string;
    propertyId: string;
    propertyName: string;
    unitLabel: string;
    category: string;
    count: number;
    totalSpent: number;
  } | null;
}

export interface PortfolioNextAction {
  id: 'proofs' | 'quotes' | 'auto_quote' | 'rent_reminders' | 'caught_up';
  title: string;
  detail: string;
  ctaLabel: string;
  count: number;
  urgent: boolean;
}

/**
 * Translates any maintenance ticket into a simple 4-step Uber-style live progress state
 * using plain everyday language that anyone can understand in one second.
 */
export function getJobProgressStep(
  request: MaintenanceRequest,
  contractorName?: string
): JobProgressStep {
  if (isMaintenanceFinished(request.stage)) {
    return {
      step: 4,
      label: request.stage === 'Closed' ? 'Done & verified' : 'Done',
      detail: contractorName,
    };
  }

  const dispatches = request.dispatches ?? [];
  const comparison = summarizeQuotationComparison(dispatches);
  const hasPendingQuotes =
    (comparison.respondedCount > 0 && !comparison.acceptedDispatch) ||
    request.stage === 'Awaiting landlord approval' ||
    request.quoteStatus === 'Pending Approval';

  if (hasPendingQuotes) {
    if (comparison.respondedCount > 0) {
      return {
        step: 2,
        label:
          comparison.respondedCount === 1
            ? '1 quote ready'
            : `${comparison.respondedCount} quotes ready`,
        detail:
          comparison.lowestQuotedAmount !== null
            ? `From ${formatZAR(comparison.lowestQuotedAmount)}`
            : undefined,
      };
    }
    return {
      step: 2,
      label: 'Quote ready to approve',
      detail: request.quotedAmount ? formatZAR(request.quotedAmount) : undefined,
    };
  }

  if (request.contractorId) {
    if (request.stage === 'In progress') {
      return {
        step: 3,
        label: 'Repair underway',
        detail: contractorName,
      };
    }
    return {
      step: 3,
      label: request.scheduledVisitLabel ? `Booked · ${request.scheduledVisitLabel}` : 'Booked',
      detail: contractorName,
    };
  }

  if (dispatches.length > 0) {
    return {
      step: 2,
      label: `Getting quotes (${dispatches.length} sent)`,
    };
  }

  return {
    step: 1,
    label: 'Reported',
  };
}

/**
 * Computes real-time operational analytics & 1-click automation batches for Maintenance
 * directly from live portfolio records (zero fabricated scores or mock numbers).
 */
export function computeMaintenanceSnapshot(
  requests: MaintenanceRequest[],
  contractors: Contractor[],
  properties: Property[],
  currentMonthLabel: string,
  slaConfig: MaintenanceSlaConfig = DEFAULT_MAINTENANCE_SLA,
  nowMs: number = Date.now()
): MaintenanceSnapshot {
  const propertyMap = new Map(properties.map((p) => [p.id, p]));
  const openRequests = requests.filter((r) => isMaintenanceOpen(r.stage));
  const finishedRequests = requests.filter((r) => isMaintenanceFinished(r.stage));

  let urgentCount = 0;
  let overdueCount = 0;
  let quotesReadyJobsCount = 0;
  let totalQuotesReceived = 0;
  let potentialQuoteSavings = 0;

  const unassignedReadyForQuotes: AutoQuoteBatchItem[] = [];

  for (const req of openRequests) {
    if (isHighUrgency(req.priority)) urgentCount += 1;

    const tm = computeMaintenanceTimeMetrics(req, slaConfig, nowMs);
    if (tm.isOverdue) overdueCount += 1;

    const dispatches = req.dispatches ?? [];
    const comparison = summarizeQuotationComparison(dispatches);
    const hasPendingQuotes =
      (comparison.respondedCount > 0 && !comparison.acceptedDispatch) ||
      req.stage === 'Awaiting landlord approval' ||
      req.quoteStatus === 'Pending Approval';

    if (hasPendingQuotes) {
      quotesReadyJobsCount += 1;
      totalQuotesReceived += Math.max(1, comparison.respondedCount);
      if (comparison.savingsVsHighest > 0) {
        potentialQuoteSavings += comparison.savingsVsHighest;
      }
    }

    if (!req.contractorId && dispatches.length === 0) {
      const prop = propertyMap.get(req.propertyId);
      const serviceCategory =
        req.serviceCategory ?? mapMaintenanceCategoryToServiceCategory(req.category, req.title);
      const matched = getMatchingContractors(
        contractors,
        serviceCategory,
        prop ? `${prop.suburb} ${prop.city}` : undefined
      );
      if (matched.length > 0) {
        unassignedReadyForQuotes.push({
          requestId: req.id,
          requestTitle: req.title,
          serviceCategory,
          contractorIds: matched.map((c) => c.id),
        });
      }
    }
  }

  const completedThisMonth = computeCompletedMaintenanceForMonth(requests, currentMonthLabel);
  const monthlyRepairSpend = completedThisMonth.reduce(
    (sum, r) => sum + (r.actualCost ?? r.approvedAmount ?? r.quotedAmount ?? 0),
    0
  );

  const pricedCompleted = finishedRequests
    .map((r) => r.actualCost ?? r.approvedAmount ?? r.quotedAmount ?? 0)
    .filter((amt) => amt > 0);
  const avgRepairCost =
    pricedCompleted.length > 0
      ? Math.round(pricedCompleted.reduce((a, b) => a + b, 0) / pricedCompleted.length)
      : 0;

  const recurring = detectRecurringMaintenanceIssues(requests, properties);
  const topRepeat = recurring[0]
    ? {
        key: recurring[0].key,
        propertyId: recurring[0].propertyId,
        propertyName: recurring[0].propertyName,
        unitLabel: recurring[0].unitLabel,
        category: recurring[0].category,
        count: recurring[0].count,
        totalSpent: recurring[0].totalSpent,
      }
    : null;

  return {
    openCount: openRequests.length,
    urgentCount,
    overdueCount,
    quotesReadyJobsCount,
    totalQuotesReceived,
    potentialQuoteSavings,
    monthlyRepairSpend,
    completedCount: finishedRequests.length,
    avgRepairCost,
    unassignedReadyForQuotes,
    topRepeatAlert: topRepeat,
  };
}

/**
 * Surfaces the single highest-impact routine task Lantenn can clear for the landlord
 * right now — shown calmly on Home with plain everyday language and zero clutter.
 */
export function computePortfolioNextAction(
  state: LantennState,
  summary: PortfolioSummary,
  nowMs: number = Date.now()
): PortfolioNextAction {
  const maint = computeMaintenanceSnapshot(
    state.maintenanceRequests,
    state.contractors,
    state.properties,
    state.currentMonthLabel,
    state.automationSettings.maintenanceSla ?? DEFAULT_MAINTENANCE_SLA,
    nowMs
  );

  if (summary.pendingProofsCount > 0) {
    return {
      id: 'proofs',
      title:
        summary.pendingProofsCount === 1
          ? '1 proof of payment to confirm'
          : `${summary.pendingProofsCount} proofs of payment to confirm`,
      detail: 'Approve slips to mark rent paid automatically.',
      ctaLabel: 'Review slips',
      count: summary.pendingProofsCount,
      urgent: false,
    };
  }

  if (maint.quotesReadyJobsCount > 0) {
    return {
      id: 'quotes',
      title:
        maint.quotesReadyJobsCount === 1
          ? 'Contractor quotes ready to pick'
          : `${maint.quotesReadyJobsCount} jobs have quotes ready`,
      detail:
        maint.potentialQuoteSavings > 0
          ? `Save ${formatZAR(maint.potentialQuoteSavings)} by choosing the lowest quote.`
          : 'Compare prices and book in one tap.',
      ctaLabel: 'Compare quotes',
      count: maint.quotesReadyJobsCount,
      urgent: false,
    };
  }

  if (maint.unassignedReadyForQuotes.length > 0) {
    const jobsCount = maint.unassignedReadyForQuotes.length;
    return {
      id: 'auto_quote',
      title:
        jobsCount === 1
          ? '1 open repair needs quotes'
          : `${jobsCount} open repairs need quotes`,
      detail: 'Matched local pros are ready — send briefs in one tap.',
      ctaLabel: 'Get quotes',
      count: jobsCount,
      urgent: maint.urgentCount > 0,
    };
  }

  if (summary.unpaidUnitsCount > 0) {
    return {
      id: 'rent_reminders',
      title:
        summary.unpaidUnitsCount === 1
          ? '1 tenant has not paid yet'
          : `${summary.unpaidUnitsCount} tenants have not paid yet`,
      detail: `${formatZAR(summary.outstandingAmount)} still owed for ${state.currentMonthLabel}.`,
      ctaLabel: 'Remind now',
      count: summary.unpaidUnitsCount,
      urgent: true,
    };
  }

  return {
    id: 'caught_up',
    title: 'Everything is up to date',
    detail: 'All rent is collected and repairs are on track.',
    ctaLabel: 'View finances',
    count: 0,
    urgent: false,
  };
}
