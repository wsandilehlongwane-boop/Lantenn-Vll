import {
  Contractor,
  MaintenanceActivityItem,
  MaintenanceCategory,
  MaintenancePriority,
  MaintenanceRequest,
  MaintenanceSlaConfig,
  MaintenanceStage,
  Property,
} from '../types/lantenn';

export const MAINTENANCE_STAGES: MaintenanceStage[] = [
  'Reported',
  'Acknowledged',
  'Awaiting assignment',
  'Contractor assigned',
  'Awaiting landlord approval',
  'Scheduled',
  'In progress',
  'Completed',
  'Closed',
];

export const MAINTENANCE_PRIORITIES: MaintenancePriority[] = [
  'Emergency',
  'Urgent',
  'Normal',
  'Low',
];

export const DEFAULT_MAINTENANCE_SLA: MaintenanceSlaConfig = {
  targets: {
    Emergency: { acknowledgeHours: 1, assignHours: 2, resolveHours: 6 },
    Urgent: { acknowledgeHours: 4, assignHours: 12, resolveHours: 24 },
    Normal: { acknowledgeHours: 24, assignHours: 48, resolveHours: 72 },
    Low: { acknowledgeHours: 48, assignHours: 72, resolveHours: 168 },
  },
  escalateUnassigned: true,
  escalateUnacceptedAssignment: true,
  escalateMissedSchedule: true,
  escalateLongInProgress: true,
  autoNotifyTenant: true,
};

export function normalizeMaintenancePriority(raw: string | undefined): MaintenancePriority {
  switch ((raw ?? '').trim().toLowerCase()) {
    case 'emergency':
      return 'Emergency';
    case 'urgent':
      return 'Urgent';
    case 'low':
    case 'low priority':
      return 'Low';
    case 'normal':
    case 'standard':
    default:
      return 'Normal';
  }
}

export function normalizeMaintenanceStage(raw: string | undefined): MaintenanceStage {
  switch ((raw ?? '').trim().toLowerCase()) {
    case 'reported':
      return 'Reported';
    case 'acknowledged':
      return 'Acknowledged';
    case 'awaiting assignment':
      return 'Awaiting assignment';
    case 'contractor assigned':
      return 'Contractor assigned';
    case 'quotes requested':
    case 'awaiting landlord approval':
      return 'Awaiting landlord approval';
    case 'scheduled':
      return 'Scheduled';
    case 'in progress':
      return 'In progress';
    case 'completed':
      return 'Completed';
    case 'closed':
      return 'Closed';
    default:
      return 'Reported';
  }
}

export function isMaintenanceFinished(stage: MaintenanceStage): boolean {
  return stage === 'Completed' || stage === 'Closed';
}

export function isMaintenanceOpen(stage: MaintenanceStage): boolean {
  return !isMaintenanceFinished(stage);
}

export function isHighUrgency(priority: MaintenancePriority): boolean {
  return priority === 'Emergency' || priority === 'Urgent';
}

export function getSubmittedIso(req: MaintenanceRequest): string {
  if (req.timestamps?.reportedAt) return req.timestamps.reportedAt;
  if (req.submittedAt) return req.submittedAt;
  const parsed = Date.parse(req.reportedDate);
  if (!Number.isNaN(parsed)) return new Date(parsed).toISOString();
  return new Date('2026-12-18T08:00:00.000Z').toISOString();
}

export function formatSubmittedDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const day = dt.getDate();
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const month = months[dt.getMonth()];
  const year = dt.getFullYear();
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hh}:${mm}`;
}

export function formatShortTimestamp(iso?: string): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const day = String(dt.getDate()).padStart(2, '0');
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${day} ${months[dt.getMonth()]} · ${hh}:${mm}`;
}

export function formatDurationCompact(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.floor(safeMs / 60000);
  if (totalMinutes < 1) return 'Just now';
  if (totalMinutes < 60) {
    return `${totalMinutes} ${totalMinutes === 1 ? 'minute' : 'minutes'}`;
  }
  const totalHours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  if (totalHours < 24) {
    if (remMinutes === 0) return `${totalHours} ${totalHours === 1 ? 'hour' : 'hours'}`;
    return `${totalHours}h ${remMinutes}m`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  if (remHours === 0) return `${days} ${days === 1 ? 'day' : 'days'}`;
  return `${days}d ${remHours}h`;
}

export function formatDurationReadable(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.floor(safeMs / 60000);
  if (totalMinutes < 1) return 'less than a minute';
  if (totalMinutes < 60) {
    return `${totalMinutes} ${totalMinutes === 1 ? 'minute' : 'minutes'}`;
  }
  const totalHours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  if (totalHours < 24) {
    if (remMinutes === 0) return `${totalHours} ${totalHours === 1 ? 'hour' : 'hours'}`;
    return `${totalHours} ${totalHours === 1 ? 'hour' : 'hours'} ${remMinutes} ${remMinutes === 1 ? 'minute' : 'minutes'}`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  if (remHours === 0) return `${days} ${days === 1 ? 'day' : 'days'}`;
  return `${days} ${days === 1 ? 'day' : 'days'} ${remHours} ${remHours === 1 ? 'hour' : 'hours'}`;
}

export interface MaintenanceTimeMetrics {
  submittedIso: string;
  submittedLabel: string;
  elapsedMs: number;
  waitingLabel: string;
  humanStatusAge: string;
  timeToAcknowledgeMs: number | null;
  timeToAssignMs: number | null;
  timeToAttendMs: number | null;
  totalResolutionMs: number | null;
  applicableTargetHours: number;
  applicableTargetLabel: string;
  isOverdue: boolean;
  overdueMs: number;
  overdueByLabel: string | null;
  escalationReasons: string[];
}

export function computeMaintenanceTimeMetrics(
  req: MaintenanceRequest,
  sla: MaintenanceSlaConfig = DEFAULT_MAINTENANCE_SLA,
  nowMs: number = Date.now()
): MaintenanceTimeMetrics {
  const submittedIso = getSubmittedIso(req);
  const submittedMs = Date.parse(submittedIso);
  const effectiveNow = Number.isNaN(submittedMs) ? nowMs : Math.max(nowMs, submittedMs);
  const ts = req.timestamps;
  const completedMs = ts?.completedAt ? Date.parse(ts.completedAt) : null;
  const closedMs = ts?.closedAt ? Date.parse(ts.closedAt) : null;
  const ackMs = ts?.acknowledgedAt ? Date.parse(ts.acknowledgedAt) : null;
  const assignedMs = ts?.assignedAt ? Date.parse(ts.assignedAt) : null;
  const attendedMs = ts?.actualAttendanceAt ? Date.parse(ts.actualAttendanceAt) : null;
  const scheduledMs = ts?.scheduledFor ? Date.parse(ts.scheduledFor) : null;

  const endMs = isMaintenanceFinished(req.stage)
    ? (completedMs ?? closedMs ?? effectiveNow)
    : effectiveNow;
  const elapsedMs = Math.max(0, endMs - submittedMs);

  const timeToAcknowledgeMs =
    ackMs && !Number.isNaN(ackMs) ? Math.max(0, ackMs - submittedMs) : null;
  const timeToAssignMs =
    assignedMs && !Number.isNaN(assignedMs) ? Math.max(0, assignedMs - submittedMs) : null;
  const timeToAttendMs =
    attendedMs && !Number.isNaN(attendedMs) ? Math.max(0, attendedMs - submittedMs) : null;
  const totalResolutionMs = isMaintenanceFinished(req.stage) ? elapsedMs : null;

  const priorityTarget = sla.targets[req.priority] ?? DEFAULT_MAINTENANCE_SLA.targets.Normal;

  let applicableTargetHours = priorityTarget.resolveHours;
  let applicableTargetLabel = `Resolve within ${priorityTarget.resolveHours}h`;
  let deadlineMs = submittedMs + priorityTarget.resolveHours * 3600000;

  if (req.stage === 'Reported') {
    applicableTargetHours = priorityTarget.acknowledgeHours;
    applicableTargetLabel = `Acknowledge within ${priorityTarget.acknowledgeHours}h`;
    deadlineMs = submittedMs + priorityTarget.acknowledgeHours * 3600000;
  } else if (req.stage === 'Acknowledged' || req.stage === 'Awaiting assignment') {
    applicableTargetHours = priorityTarget.assignHours;
    applicableTargetLabel = `Assign within ${priorityTarget.assignHours}h`;
    deadlineMs = submittedMs + priorityTarget.assignHours * 3600000;
  }

  const overdueMs = isMaintenanceFinished(req.stage) ? 0 : Math.max(0, effectiveNow - deadlineMs);
  const isOverdue = overdueMs > 0;
  const overdueByLabel = isOverdue ? `Overdue by ${formatDurationCompact(overdueMs)}` : null;

  const escalationReasons: string[] = [];
  if (isMaintenanceOpen(req.stage)) {
    if (
      sla.escalateUnassigned &&
      !req.contractorId &&
      effectiveNow - submittedMs > priorityTarget.assignHours * 3600000
    ) {
      escalationReasons.push(`Unassigned past ${priorityTarget.assignHours}h target`);
    }
    if (
      sla.escalateUnacceptedAssignment &&
      req.contractorId &&
      req.stage === 'Contractor assigned' &&
      !req.contractorAccepted &&
      assignedMs &&
      effectiveNow - assignedMs > Math.max(2, Math.floor(priorityTarget.assignHours / 2)) * 3600000
    ) {
      escalationReasons.push('Contractor has not accepted assignment');
    }
    if (
      sla.escalateMissedSchedule &&
      req.stage === 'Scheduled' &&
      scheduledMs &&
      !Number.isNaN(scheduledMs) &&
      effectiveNow > scheduledMs + 3600000
    ) {
      escalationReasons.push('Scheduled attendance passed without update');
    }
    if (
      sla.escalateLongInProgress &&
      req.stage === 'In progress' &&
      effectiveNow - submittedMs > priorityTarget.resolveHours * 3600000
    ) {
      escalationReasons.push('In progress past resolution target');
    }
  }

  const waitingLabel = isMaintenanceFinished(req.stage)
    ? `Resolved in ${formatDurationCompact(elapsedMs)}`
    : formatDurationCompact(elapsedMs);

  const humanStatusAge = (() => {
    if (isMaintenanceFinished(req.stage)) {
      return `Resolved in ${formatDurationCompact(elapsedMs)}`;
    }
    if (isOverdue && overdueByLabel) return overdueByLabel;
    const mins = Math.floor(elapsedMs / 60000);
    if (mins < 60) return `Reported ${mins <= 1 ? 'just now' : `${mins} minutes ago`}`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `Waiting for ${formatDurationCompact(elapsedMs)}`;
    return `Outstanding for ${formatDurationCompact(elapsedMs)}`;
  })();

  return {
    submittedIso,
    submittedLabel: formatSubmittedDateTime(submittedIso),
    elapsedMs,
    waitingLabel,
    humanStatusAge,
    timeToAcknowledgeMs,
    timeToAssignMs,
    timeToAttendMs,
    totalResolutionMs,
    applicableTargetHours,
    applicableTargetLabel,
    isOverdue,
    overdueMs,
    overdueByLabel,
    escalationReasons,
  };
}

export interface MaintenanceOverviewMetrics {
  totalOpen: number;
  totalCompleted: number;
  emergencyCount: number;
  urgentCount: number;
  awaitingAssignmentCount: number;
  awaitingApprovalCount: number;
  overdueCount: number;
  escalationCount: number;
}

export function computeMaintenanceOverviewMetrics(
  requests: MaintenanceRequest[],
  sla: MaintenanceSlaConfig = DEFAULT_MAINTENANCE_SLA,
  nowMs: number = Date.now()
): MaintenanceOverviewMetrics {
  const open = requests.filter((r) => isMaintenanceOpen(r.stage));
  const completed = requests.filter((r) => isMaintenanceFinished(r.stage));

  let emergencyCount = 0;
  let urgentCount = 0;
  let awaitingAssignmentCount = 0;
  let awaitingApprovalCount = 0;
  let overdueCount = 0;
  let escalationCount = 0;

  for (const req of open) {
    if (req.priority === 'Emergency') emergencyCount += 1;
    if (req.priority === 'Emergency' || req.priority === 'Urgent') urgentCount += 1;
    if (
      !req.contractorId &&
      (req.stage === 'Reported' ||
        req.stage === 'Acknowledged' ||
        req.stage === 'Awaiting assignment')
    ) {
      awaitingAssignmentCount += 1;
    }
    if (req.stage === 'Awaiting landlord approval' || req.quoteStatus === 'Pending Approval') {
      awaitingApprovalCount += 1;
    }
    const tm = computeMaintenanceTimeMetrics(req, sla, nowMs);
    if (tm.isOverdue) overdueCount += 1;
    if (tm.escalationReasons.length > 0) escalationCount += 1;
  }

  return {
    totalOpen: open.length,
    totalCompleted: completed.length,
    emergencyCount,
    urgentCount,
    awaitingAssignmentCount,
    awaitingApprovalCount,
    overdueCount,
    escalationCount,
  };
}

export interface PropertyMaintenanceFolderSummary {
  property: Property;
  items: MaintenanceRequest[];
  urgentCount: number;
  emergencyCount: number;
  overdueCount: number;
  photoCount: number;
  hasRecurring: boolean;
  oldestWaitingLabel: string | null;
}

export function computePropertyMaintenanceFolders(
  properties: Property[],
  visibleRequests: MaintenanceRequest[],
  recurringRequestIds: Set<string>,
  sla: MaintenanceSlaConfig = DEFAULT_MAINTENANCE_SLA,
  nowMs: number = Date.now()
): PropertyMaintenanceFolderSummary[] {
  return properties
    .map((property) => {
      const items = visibleRequests.filter((req) => req.propertyId === property.id);
      let urgentCount = 0;
      let emergencyCount = 0;
      let overdueCount = 0;
      let photoCount = 0;
      let maxElapsed = 0;

      for (const item of items) {
        if (item.priority === 'Emergency') emergencyCount += 1;
        if (item.priority === 'Emergency' || item.priority === 'Urgent') urgentCount += 1;
        const tm = computeMaintenanceTimeMetrics(item, sla, nowMs);
        if (tm.isOverdue) overdueCount += 1;
        if (tm.elapsedMs > maxElapsed) maxElapsed = tm.elapsedMs;
        const mediaCount = item.media?.length ?? (item.photoUrl ? 1 : 0);
        photoCount += mediaCount;
      }

      const hasRecurring = items.some((r) => recurringRequestIds.has(r.id));

      return {
        property,
        items,
        urgentCount,
        emergencyCount,
        overdueCount,
        photoCount,
        hasRecurring,
        oldestWaitingLabel: items.length > 0 ? formatDurationCompact(maxElapsed) : null,
      };
    })
    .filter((folder) => folder.items.length > 0);
}

export interface PrioritySuggestion {
  suggested: MaintenancePriority;
  isEmergencySignal: boolean;
  reason: string;
}

const EMERGENCY_TERMS = [
  'burst pipe',
  'flooding',
  'flood',
  'sparks',
  'sparking',
  'electrical fire',
  'smoke',
  'burning smell',
  'gas leak',
  'break-in',
  'broken front door',
  'exposed wire',
  'shock',
  'security breach',
];

const URGENT_TERMS = [
  'no water',
  'no power',
  'no electricity',
  'tripping',
  'geyser',
  'major leak',
  'leaking',
  'sewage',
  'blocked toilet',
  'aircon leaking',
  'lock jammed',
];

const LOW_TERMS = [
  'paint',
  'scuff',
  'hinge',
  'cosmetic',
  'noisy',
  'dim',
  'scratch',
  'touch up',
];

const PRIORITY_RANK: Record<MaintenancePriority, number> = {
  Emergency: 4,
  Urgent: 3,
  Normal: 2,
  Low: 1,
};

/**
 * Suggests a priority based on issue description without ever silently downgrading a higher user selection.
 */
export function suggestPriorityForIssue(
  title: string,
  description: string,
  currentSelected?: MaintenancePriority
): PrioritySuggestion {
  const hay = `${title} ${description}`.toLowerCase();
  let suggested: MaintenancePriority = 'Normal';
  let isEmergencySignal = false;
  let reason = 'Standard repair timeline';

  if (EMERGENCY_TERMS.some((term) => hay.includes(term))) {
    suggested = 'Emergency';
    isEmergencySignal = true;
    reason = 'Immediate risk to people, safety, or property — notify landlord immediately.';
  } else if (URGENT_TERMS.some((term) => hay.includes(term))) {
    suggested = 'Urgent';
    reason = 'Active leak or essential utility affected — same-day attention recommended.';
  } else if (LOW_TERMS.some((term) => hay.includes(term))) {
    suggested = 'Low';
    reason = 'Minor or cosmetic defect — flexible scheduling.';
  }

  // Never downgrade a user's higher priority selection
  if (currentSelected && PRIORITY_RANK[currentSelected] > PRIORITY_RANK[suggested]) {
    return {
      suggested: currentSelected,
      isEmergencySignal: currentSelected === 'Emergency',
      reason: 'Keeping your higher priority selection.',
    };
  }

  return { suggested, isEmergencySignal, reason };
}

export interface ContractorPerformanceSummary {
  contractor: Contractor;
  jobsAssigned: number;
  jobsCompleted: number;
  outstandingJobs: number;
  totalBilled: number;
  avgResolutionHours: number | null;
  jobs: MaintenanceRequest[];
}

export function computeContractorPerformance(
  contractor: Contractor,
  requests: MaintenanceRequest[],
  nowMs: number = Date.now()
): ContractorPerformanceSummary {
  const assigned = requests.filter((r) => r.contractorId === contractor.id);
  const completed = assigned.filter((r) => isMaintenanceFinished(r.stage));
  const outstanding = assigned.filter((r) => isMaintenanceOpen(r.stage));

  const totalBilled = completed.reduce(
    (sum, r) => sum + (r.actualCost ?? r.approvedAmount ?? r.quotedAmount ?? 0),
    0
  );

  let totalResHours = 0;
  let resCount = 0;
  for (const job of completed) {
    const tm = computeMaintenanceTimeMetrics(job, DEFAULT_MAINTENANCE_SLA, nowMs);
    if (tm.totalResolutionMs !== null && tm.totalResolutionMs > 0) {
      totalResHours += tm.totalResolutionMs / 3600000;
      resCount += 1;
    }
  }

  return {
    contractor,
    jobsAssigned: assigned.length,
    jobsCompleted: Math.max(contractor.jobsCompleted, completed.length),
    outstandingJobs: outstanding.length,
    totalBilled,
    avgResolutionHours: resCount > 0 ? Math.round((totalResHours / resCount) * 10) / 10 : null,
    jobs: assigned.sort(
      (a, b) => Date.parse(getSubmittedIso(b)) - Date.parse(getSubmittedIso(a))
    ),
  };
}

export function transitionMaintenanceStageRecord(
  req: MaintenanceRequest,
  nextStage: MaintenanceStage,
  actor: { name: string; role: 'Landlord' | 'Tenant' | 'Contractor' | 'System' },
  options?: {
    nowIso?: string;
    note?: string;
    actualCost?: number;
    scheduledFor?: string;
    scheduledVisitLabel?: string;
    autoNotifyTenant?: boolean;
  }
): MaintenanceRequest {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const prevTs = req.timestamps ?? { reportedAt: getSubmittedIso(req) };
  const nextTs = { ...prevTs };

  if (nextStage === 'Acknowledged' && !nextTs.acknowledgedAt) {
    nextTs.acknowledgedAt = nowIso;
  }
  if (nextStage === 'Contractor assigned') {
    if (!nextTs.acknowledgedAt) nextTs.acknowledgedAt = nowIso;
    nextTs.assignedAt = nowIso;
  }
  if (nextStage === 'Scheduled') {
    if (!nextTs.acknowledgedAt) nextTs.acknowledgedAt = nowIso;
    if (options?.scheduledFor) nextTs.scheduledFor = options.scheduledFor;
  }
  if (nextStage === 'In progress') {
    if (!nextTs.acknowledgedAt) nextTs.acknowledgedAt = nowIso;
    if (!nextTs.actualAttendanceAt) nextTs.actualAttendanceAt = nowIso;
  }
  if (nextStage === 'Completed') {
    if (!nextTs.acknowledgedAt) nextTs.acknowledgedAt = nowIso;
    if (!nextTs.completedAt) nextTs.completedAt = nowIso;
  }
  if (nextStage === 'Closed') {
    if (!nextTs.completedAt) nextTs.completedAt = nowIso;
    nextTs.closedAt = nowIso;
  }

  const newEntries: MaintenanceActivityItem[] = [
    {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowIso,
      actorName: actor.name,
      actorRole: actor.role,
      type: 'status_change',
      summary: `Status changed from ${req.stage} to ${nextStage}`,
      detail: options?.note?.trim() || undefined,
    },
  ];

  if (options?.autoNotifyTenant !== false) {
    const notifyText =
      nextStage === 'Scheduled'
        ? `Tenant notified: attendance scheduled${options?.scheduledVisitLabel ? ` (${options.scheduledVisitLabel})` : ''}.`
        : nextStage === 'Completed'
          ? 'Tenant notified: contractor marked repair completed.'
          : nextStage === 'Closed'
            ? 'Tenant notified: repair verified and maintenance case closed.'
            : nextStage === 'Acknowledged'
              ? 'Tenant notified: maintenance request acknowledged by landlord.'
              : null;

    if (notifyText) {
      newEntries.push({
        id: `act-not-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowIso,
        actorName: 'Lantenn',
        actorRole: 'System',
        type: 'notification',
        summary: notifyText,
      });
    }
  }

  return {
    ...req,
    stage: nextStage,
    scheduledVisitLabel: options?.scheduledVisitLabel ?? req.scheduledVisitLabel,
    actualCost: options?.actualCost ?? req.actualCost,
    paymentApproved:
      nextStage === 'Completed' || nextStage === 'Closed' ? true : req.paymentApproved,
    timestamps: nextTs,
    lastUpdatedAt: nowIso,
    activityLog: [...(req.activityLog ?? []), ...newEntries],
  };
}

export function applyQuoteDecisionToRequest(
  req: MaintenanceRequest,
  decision: 'Approved' | 'Declined',
  actorName: string,
  options?: { nowIso?: string; approvedAmount?: number; note?: string }
): MaintenanceRequest {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const amount = options?.approvedAmount ?? req.quotedAmount;
  const nextStage: MaintenanceStage =
    decision === 'Approved'
      ? req.scheduledVisitLabel
        ? 'Scheduled'
        : req.contractorId
          ? 'Contractor assigned'
          : 'Awaiting assignment'
      : 'Awaiting assignment';

  const entry: MaintenanceActivityItem = {
    id: `act-q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowIso,
    actorName,
    actorRole: 'Landlord',
    type: 'approval',
    summary:
      decision === 'Approved'
        ? `Approved quotation${amount ? ` of R${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : ''}`
        : `Declined quotation${options?.note ? `: ${options.note}` : ''}`,
    detail: options?.note,
  };

  return {
    ...req,
    quoteStatus: decision,
    approvedAmount: decision === 'Approved' ? amount : req.approvedAmount,
    quoteApprovedAt: nowIso,
    quoteDecisionBy: actorName,
    stage: req.stage === 'Awaiting landlord approval' ? nextStage : req.stage,
    lastUpdatedAt: nowIso,
    activityLog: [...(req.activityLog ?? []), entry],
  };
}

export function getLatestActivitySummary(req: MaintenanceRequest): string {
  const log = req.activityLog;
  if (log && log.length > 0) {
    return log[log.length - 1].summary;
  }
  if (req.scheduledVisitLabel) return `Scheduled: ${req.scheduledVisitLabel}`;
  if (req.quoteStatus === 'Pending Approval' && req.quotedAmount) {
    return `Quote of R${req.quotedAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} awaiting landlord approval`;
  }
  return `Logged as ${req.stage}`;
}

export function scopeMaintenanceRequestsForViewer(
  requests: MaintenanceRequest[],
  viewer: {
    role: 'Landlord' | 'Tenant' | 'Contractor';
    ownedPropertyIds?: string[];
    tenantId?: string;
    contractorId?: string;
  }
): MaintenanceRequest[] {
  if (viewer.role === 'Landlord') {
    if (!viewer.ownedPropertyIds) return requests;
    const allowed = new Set(viewer.ownedPropertyIds);
    return requests.filter((r) => allowed.has(r.propertyId));
  }
  if (viewer.role === 'Tenant') {
    if (!viewer.tenantId) return [];
    return requests.filter((r) => r.tenantId === viewer.tenantId);
  }
  if (viewer.role === 'Contractor') {
    if (!viewer.contractorId) return [];
    return requests.filter((r) => r.contractorId === viewer.contractorId);
  }
  return [];
}

export function buildNewMaintenanceRequestRecord(input: {
  id?: string;
  propertyId: string;
  unitLabel: string;
  tenantId?: string;
  tenantName?: string;
  title: string;
  description: string;
  category: MaintenanceCategory;
  priority: MaintenancePriority;
  photoUrl?: string;
  photoCaption?: string;
  additionalNotes?: string;
  submittedByRole?: 'Landlord' | 'Tenant';
  submittedByName?: string;
  nowIso?: string;
  autoNotifyTenant?: boolean;
}): MaintenanceRequest {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const dt = new Date(nowIso);
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const reportedDate = `${String(dt.getDate()).padStart(2, '0')} ${months[dt.getMonth()]} ${dt.getFullYear()}`;

  const actorRole = input.submittedByRole ?? 'Landlord';
  const actorName = input.submittedByName ?? (actorRole === 'Tenant' ? input.tenantName ?? 'Tenant' : 'Sandile');

  const activityLog: MaintenanceActivityItem[] = [
    {
      id: `act-sub-${Date.now()}`,
      timestamp: nowIso,
      actorName,
      actorRole,
      type: 'submission',
      summary: `Maintenance request logged (${input.priority})`,
      detail: input.description,
    },
  ];

  if (input.priority === 'Emergency') {
    activityLog.push({
      id: `act-emg-${Date.now() + 1}`,
      timestamp: nowIso,
      actorName: 'Lantenn',
      actorRole: 'System',
      type: 'escalation',
      summary: 'Emergency alert sent to landlord — immediate action required',
    });
  } else if (input.autoNotifyTenant !== false) {
    activityLog.push({
      id: `act-conf-${Date.now() + 1}`,
      timestamp: nowIso,
      actorName: 'Lantenn',
      actorRole: 'System',
      type: 'notification',
      summary: 'Receipt confirmation sent to tenant',
    });
  }

  return {
    id: input.id ?? `mnt-${Date.now()}`,
    title: input.title,
    description: input.description,
    category: input.category,
    propertyId: input.propertyId,
    unitLabel: input.unitLabel,
    tenantId: input.tenantId,
    reportedDate,
    submittedAt: nowIso,
    priority: input.priority,
    stage: actorRole === 'Landlord' ? 'Awaiting assignment' : 'Reported',
    quoteStatus: 'None',
    photoUrl: input.photoUrl,
    photoCaption: input.photoCaption,
    media: input.photoUrl
      ? [
          {
            id: `med-${Date.now()}`,
            url: input.photoUrl,
            caption: input.photoCaption ?? input.title,
            kind: 'photo',
            uploadedAt: nowIso,
            uploadedBy: actorName,
          },
        ]
      : undefined,
    additionalNotes: input.additionalNotes,
    timestamps: {
      reportedAt: nowIso,
      acknowledgedAt: actorRole === 'Landlord' ? nowIso : undefined,
    },
    activityLog,
    lastUpdatedAt: nowIso,
  };
}
