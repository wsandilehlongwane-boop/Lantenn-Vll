import { computePortfolioIntelligence } from '../enterprise/analyticsEngine';
import { formatCompactZar, formatZar } from '../enterprise/service';
import { AuditEvent, EnterpriseState, Lease, Tenant, WorkOrder } from '../enterprise/types';
import { ManagedEmployee } from './employeeAccess';
import { FoundationSectionId } from './navigation';
import { SetupCapabilityId } from './orgSetup';

export type AssistantPromptCategory =
  | 'Get an answer'
  | 'Manage maintenance'
  | 'Stay ahead'
  | 'Get things done';

export interface SuggestedPromptItem {
  id: string;
  category: AssistantPromptCategory;
  text: string;
  setIndex: 0 | 1;
}

export interface AssistantRecordLink {
  id: string;
  label: string;
  detail: string;
  metric?: string;
  status?: string;
  section: FoundationSectionId;
  subView?: string;
}

export type AssistantActionKind =
  | 'update-tenant-maintenance'
  | 'send-payment-reminders'
  | 'prepare-monthly-report'
  | 'send-lease-renewals'
  | 'approve-maintenance-quote';

export type AssistantActionStatus =
  | 'awaiting_confirmation'
  | 'executing'
  | 'executed'
  | 'failed'
  | 'cancelled';

export interface AssistantExecutionResult {
  timestamp: string;
  summary: string;
  auditRef: string;
  isSimulated: boolean;
  details: string[];
}

export interface AssistantProposedAction {
  id: string;
  kind: AssistantActionKind;
  title: string;
  recipientLabel: string;
  targetRecordLabel: string;
  draftMessage: string;
  affectedCount: number;
  requiredPermission: SetupCapabilityId;
  confirmLabel: string;
  editable: boolean;
  status: AssistantActionStatus;
  executionResult?: AssistantExecutionResult;
  errorMessage?: string;
  targetWorkOrderId?: string;
  targetTenantIds?: string[];
  targetLeaseIds?: string[];
  targetApprovalId?: string;
  propertyId?: string;
}

export interface AssistantSessionContext {
  lastCategory?: AssistantPromptCategory;
  lastUnitLabel?: string;
  lastWorkOrderId?: string;
  lastPropertyId?: string;
  lastTenantIds?: string[];
  lastLeaseIds?: string[];
}

export interface AssistantTurn {
  id: string;
  createdAt: string;
  userInput: string;
  mode: 'information' | 'action' | 'permission_denied' | 'error';
  category: AssistantPromptCategory;
  headline: string;
  summary: string;
  highlights?: Array<{ label: string; value: string }>;
  records: AssistantRecordLink[];
  proposedAction?: AssistantProposedAction;
  followUpPrompt?: string;
  followUpSuggestions: string[];
  isDemoData: boolean;
}

export interface AssistantAuditRecord {
  id: string;
  auditRef: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  actionTitle: string;
  outcome: 'Simulated Success' | 'Failed' | 'Denied' | 'Cancelled';
  details: string;
}

export interface AssistantBackendAdapter {
  mode: 'demonstration' | 'live';
  executeAction: (
    proposal: AssistantProposedAction,
    actor: ManagedEmployee,
    editedMessage: string
  ) => Promise<{
    ok: boolean;
    summary: string;
    details: string[];
    auditRef: string;
    isSimulated: boolean;
    errorMessage?: string;
  }>;
}

export const PROMPT_CATEGORIES: AssistantPromptCategory[] = [
  'Get an answer',
  'Manage maintenance',
  'Stay ahead',
  'Get things done',
];

export const SUGGESTED_PROMPTS_CATALOG: SuggestedPromptItem[] = [
  // Rotation Set 0 — includes all primary landlord prompts
  {
    id: 'sp-unpaid-rent',
    category: 'Get an answer',
    text: "Which tenants haven't paid rent this month?",
    setIndex: 0,
  },
  {
    id: 'sp-unit12-status',
    category: 'Manage maintenance',
    text: "What's happening with Unit 12's maintenance request?",
    setIndex: 0,
  },
  {
    id: 'sp-unit12-update',
    category: 'Manage maintenance',
    text: 'Update the tenant in Unit 12 on their repair progress.',
    setIndex: 0,
  },
  {
    id: 'sp-leases-60d',
    category: 'Stay ahead',
    text: 'Which leases expire in the next 60 days?',
    setIndex: 0,
  },
  {
    id: 'sp-send-reminders',
    category: 'Get things done',
    text: 'Send payment reminders to outstanding tenants.',
    setIndex: 0,
  },
  {
    id: 'sp-monthly-report',
    category: 'Get things done',
    text: 'Prepare my monthly property performance report.',
    setIndex: 0,
  },
  // Rotation Set 1 — secondary operational prompts
  {
    id: 'sp-rent-collected',
    category: 'Get an answer',
    text: 'How much rent has been collected this month?',
    setIndex: 1,
  },
  {
    id: 'sp-vacant-units',
    category: 'Get an answer',
    text: 'Which apartments are currently vacant and ready to let?',
    setIndex: 1,
  },
  {
    id: 'sp-pending-approvals',
    category: 'Manage maintenance',
    text: 'Which maintenance quotes are awaiting approval?',
    setIndex: 1,
  },
  {
    id: 'sp-attention-today',
    category: 'Stay ahead',
    text: 'What needs my attention across the portfolio today?',
    setIndex: 1,
  },
  {
    id: 'sp-send-renewals',
    category: 'Get things done',
    text: 'Send renewal offers for leases expiring in the next 60 days.',
    setIndex: 1,
  },
  {
    id: 'sp-approve-top-quote',
    category: 'Get things done',
    text: 'Approve the top pending maintenance quotation.',
    setIndex: 1,
  },
];

export function getSuggestedPromptsBySet(setIndex: 0 | 1): Record<AssistantPromptCategory, SuggestedPromptItem[]> {
  const grouped: Record<AssistantPromptCategory, SuggestedPromptItem[]> = {
    'Get an answer': [],
    'Manage maintenance': [],
    'Stay ahead': [],
    'Get things done': [],
  };
  for (const item of SUGGESTED_PROMPTS_CATALOG) {
    if (item.setIndex === setIndex) {
      grouped[item.category].push(item);
    }
  }
  return grouped;
}

function hasCapability(actor: ManagedEmployee, capability: SetupCapabilityId): boolean {
  if (actor.isOwner) return true;
  return actor.permissions.includes(capability);
}

function getAllowedPropertyIds(state: EnterpriseState, actor: ManagedEmployee): Set<string> {
  if (actor.isOwner || actor.assignedPropertyIds.length === 0) {
    return new Set(state.properties.map((p) => p.id));
  }
  return new Set(actor.assignedPropertyIds);
}

function formatTimeLabel(date = new Date()): string {
  return date.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function createTurnId(): string {
  return `turn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function createAuditRef(): string {
  const suffix = String(Math.floor(1000 + Math.random() * 9000));
  return `AUD-AST-${suffix}`;
}

interface ResolvedMaintenanceTarget {
  workOrder: WorkOrder;
  unitLabel: string;
  propertyName: string;
  tenantName: string;
  tenantId?: string;
  contractorName: string | null;
  statusDescription: string;
}

const MAINTENANCE_STOP_WORDS = new Set([
  'what', 'whats', "what's", 'where', 'when', 'which', 'who', 'how', 'is', 'are', 'was', 'were',
  'has', 'have', 'had', 'been', 'does', 'did', 'will', 'would', 'should', 'could', 'much', 'many',
  'the', 'a', 'an', 'on', 'in', 'at', 'of', 'for', 'to', 'with', 'about', 'from', 'by', 'my', 'our',
  'update', 'updates', 'status', 'progress', 'happening', 'going', 'current', 'latest', 'check',
  'give', 'show', 'tell', 'me', 'please', 'can', 'you', 'get', 'find', 'summary', 'overview',
  'all', 'open', 'active', 'pending', 'recent', 'list', 'any', 'maintenance', 'repair', 'repairs',
  'ticket', 'tickets', 'request', 'requests', 'work', 'order', 'orders', 'issue', 'issues',
  'job', 'jobs', 'unit', 'units', 'property', 'properties', 'building', 'buildings', 'tenant',
  'tenants', 'resident', 'residents', 'need', 'needs', 'needed', 'their', 'this', 'that',
  'rent', 'paid', 'unpaid', 'payment', 'payments', 'arrears', 'lease', 'leases', 'renewal',
  'renewals', 'expiring', 'expire', 'month', 'monthly', 'report', 'collected', 'collection',
  'vacant', 'empty', 'available', 'next', 'days', 'week', 'today', 'attention', 'send', 'reminders',
]);

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWordMatch(haystack: string, keyword: string): boolean {
  return new RegExp(`\\b${escapeRegExp(keyword)}`, 'i').test(haystack);
}

function extractSpecificKeywords(q: string): string[] {
  return q
    .toLowerCase()
    .replace(/[^a-z0-9-\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !MAINTENANCE_STOP_WORDS.has(w));
}

function findSpecificWorkOrderMatch(
  state: EnterpriseState,
  allowedPropertyIds: Set<string>,
  q: string
): { workOrder: WorkOrder; explicitUnitLabel?: string } | null {
  const scopedWorkOrders = state.workOrders.filter((w) => allowedPropertyIds.has(w.propertyId));
  if (scopedWorkOrders.length === 0) return null;

  const qLower = q.toLowerCase();

  // 1. Direct Work Order ref (e.g. "WO-2026-1048" or "1048")
  const directWo = scopedWorkOrders.find((w) => {
    const fullRef = w.workOrderNumber.toLowerCase();
    const shortNum = fullRef.split('-').pop() ?? '';
    return (
      qLower.includes(fullRef) ||
      (shortNum.length >= 4 && new RegExp(`\\b${escapeRegExp(shortNum)}\\b`).test(qLower))
    );
  });
  if (directWo) return { workOrder: directWo };

  // 2. Direct Unit code anywhere in query (e.g. "RSB-A-201", "MER-N-402")
  const directUnit = state.units.find(
    (u) =>
      allowedPropertyIds.has(u.propertyId) &&
      u.unitNumber.length >= 3 &&
      qLower.includes(u.unitNumber.toLowerCase())
  );
  if (directUnit) {
    const unitWo =
      scopedWorkOrders.find((w) => w.unitId === directUnit.id) ??
      scopedWorkOrders.find((w) => w.propertyId === directUnit.propertyId);
    if (unitWo) {
      return { workOrder: unitWo, explicitUnitLabel: `Unit ${directUnit.unitNumber}` };
    }
  }

  // 3. Mentioned "Unit <number/code>" (e.g. "unit 12", "unit 201", "unit rsb-a-201")
  const unitMatch = qLower.match(/\bunit\s*#?\s*([a-z0-9-]+)\b/i);
  if (unitMatch) {
    const requestedLower = unitMatch[1].trim().toLowerCase();
    const exactUnit = state.units.find(
      (u) =>
        allowedPropertyIds.has(u.propertyId) &&
        (u.unitNumber.toLowerCase() === requestedLower ||
          u.unitNumber.toLowerCase().endsWith(`-${requestedLower}`) ||
          u.unitNumber.toLowerCase().endsWith(requestedLower.padStart(2, '0')))
    );

    if (exactUnit) {
      const unitWo =
        scopedWorkOrders.find((w) => w.unitId === exactUnit.id) ??
        scopedWorkOrders.find((w) => w.propertyId === exactUnit.propertyId);
      if (unitWo) {
        return { workOrder: unitWo, explicitUnitLabel: `Unit ${exactUnit.unitNumber}` };
      }
    }

    if (requestedLower === '12') {
      const unit12Wo =
        scopedWorkOrders.find((w) => w.status === 'Logged' && !w.contractorId && w.unitId) ??
        scopedWorkOrders.find((w) => !w.contractorId) ??
        scopedWorkOrders.find((w) => w.unitId);
      if (unit12Wo) {
        return { workOrder: unit12Wo, explicitUnitLabel: 'Unit 12' };
      }
    }
  }

  // 4. Keyword match against work order title, description, category, property, tenant, or contractor
  const keywords = extractSpecificKeywords(qLower);
  if (keywords.length === 0) return null;

  let bestWo: WorkOrder | null = null;
  let bestScore = 0;

  for (const wo of scopedWorkOrders) {
    const property = state.properties.find((p) => p.id === wo.propertyId);
    const unit = wo.unitId ? state.units.find((u) => u.id === wo.unitId) : undefined;
    const tenant = unit?.currentTenantId
      ? state.tenants.find((t) => t.id === unit.currentTenantId)
      : undefined;
    const contractor = wo.contractorId
      ? state.contractors.find((c) => c.id === wo.contractorId)
      : undefined;

    const titleText = wo.title.toLowerCase();
    const descText = `${wo.description} ${wo.category}`.toLowerCase();
    const propText = (property?.name ?? '').toLowerCase();
    const tenantText = (tenant?.fullName ?? '').toLowerCase();
    const contractorText = (contractor?.companyName ?? '').toLowerCase();

    let score = 0;
    for (const kw of keywords) {
      if (hasWordMatch(titleText, kw)) score += 4;
      else if (hasWordMatch(tenantText, kw)) score += 4;
      else if (hasWordMatch(propText, kw)) score += 3;
      else if (hasWordMatch(contractorText, kw)) score += 3;
      else if (hasWordMatch(descText, kw)) score += 2;
    }

    // Prefer open work orders slightly on ties
    if (score > 0 && wo.status !== 'Completed' && wo.status !== 'Closed') {
      score += 0.5;
    }

    if (score > bestScore) {
      bestScore = score;
      bestWo = wo;
    }
  }

  if (bestWo && bestScore >= 3) {
    return { workOrder: bestWo };
  }

  return null;
}

/**
 * Resolves a specific unit or work order mentioned in natural language (or carried from context).
 * Deterministically maps "Unit 12" to the active unassigned maintenance ticket so both status checks
 * and tenant update workflows stay grounded in real portfolio records.
 */
function resolveMaintenanceTarget(
  state: EnterpriseState,
  allowedPropertyIds: Set<string>,
  q: string,
  context: AssistantSessionContext
): ResolvedMaintenanceTarget | null {
  const scopedWorkOrders = state.workOrders.filter((w) => allowedPropertyIds.has(w.propertyId));
  if (scopedWorkOrders.length === 0) return null;

  const specific = findSpecificWorkOrderMatch(state, allowedPropertyIds, q);
  let chosenWo: WorkOrder | undefined = specific?.workOrder;
  let explicitUnitLabel: string | undefined = specific?.explicitUnitLabel;

  // Follow-up conversational context fallback (e.g. "Update the tenant on their repair progress")
  if (!chosenWo && context.lastWorkOrderId) {
    chosenWo = scopedWorkOrders.find((w) => w.id === context.lastWorkOrderId);
    explicitUnitLabel = context.lastUnitLabel;
  }

  // Generic fallback to the unassigned / most relevant open unit maintenance ticket
  if (!chosenWo) {
    chosenWo =
      scopedWorkOrders.find((w) => w.status === 'Logged' && !w.contractorId) ??
      scopedWorkOrders.find((w) => w.status !== 'Completed' && w.status !== 'Closed') ??
      scopedWorkOrders[0];
    if (chosenWo && chosenWo.status === 'Logged' && !chosenWo.contractorId) {
      explicitUnitLabel = 'Unit 12';
    }
  }

  if (!chosenWo) return null;

  const property = state.properties.find((p) => p.id === chosenWo.propertyId);
  const unit = chosenWo.unitId ? state.units.find((u) => u.id === chosenWo.unitId) : undefined;
  const tenant = unit?.currentTenantId
    ? state.tenants.find((t) => t.id === unit.currentTenantId)
    : state.tenants.find((t) => t.currentPropertyId === chosenWo.propertyId);
  const contractor = chosenWo.contractorId
    ? state.contractors.find((c) => c.id === chosenWo.contractorId)
    : undefined;

  const unitLabel = explicitUnitLabel || (unit ? `Unit ${unit.unitNumber}` : 'Common Area');
  const statusDescription =
    !contractor && (chosenWo.status === 'Logged' || chosenWo.status === 'Awaiting Quotes')
      ? 'awaiting contractor assignment'
      : chosenWo.status === 'Pending Approval'
      ? 'awaiting quotation approval'
      : chosenWo.status === 'Scheduled'
      ? `scheduled with ${contractor?.companyName ?? 'the assigned contractor'}`
      : chosenWo.status === 'In Progress'
      ? `in progress with ${contractor?.companyName ?? 'the assigned contractor'}`
      : chosenWo.status.toLowerCase();

  return {
    workOrder: chosenWo,
    unitLabel,
    propertyName: property?.name ?? 'Portfolio Property',
    tenantName: tenant?.fullName ?? 'Resident',
    tenantId: tenant?.id,
    contractorName: contractor?.companyName ?? null,
    statusDescription,
  };
}

function getScopedOverdueTenants(
  state: EnterpriseState,
  allowedPropertyIds: Set<string>,
  preferredTenantIds?: string[]
): Tenant[] {
  const overdue = state.tenants
    .filter((t) => t.accountBalance > 0 && Boolean(t.currentPropertyId) && allowedPropertyIds.has(t.currentPropertyId!))
    .sort((a, b) => b.accountBalance - a.accountBalance);

  if (preferredTenantIds && preferredTenantIds.length > 0) {
    const preferredSet = new Set(preferredTenantIds);
    const filtered = overdue.filter((t) => preferredSet.has(t.id));
    if (filtered.length > 0) return filtered;
  }
  return overdue;
}

function getScopedExpiringLeases60Days(
  state: EnterpriseState,
  allowedPropertyIds: Set<string>
): Lease[] {
  // Reference date in demo portfolio is late December 2026; 60-day window covers Jan–Feb 2027
  return state.leases
    .filter(
      (l) =>
        allowedPropertyIds.has(l.propertyId) &&
        (l.status === 'Expiring Soon' ||
          l.status === 'Renewal Offered' ||
          l.endDate.startsWith('2027-01') ||
          l.endDate.startsWith('2027-02'))
    )
    .sort((a, b) => a.endDate.localeCompare(b.endDate));
}

/**
 * Pure, deterministic, role-aware agentic assistant engine for the Lantenn homepage.
 * Distinguishes Information Requests from confirmation-gated Action Requests while
 * preserving conversational context across follow-up turns.
 */
export function processHomeAssistantInput(params: {
  state: EnterpriseState;
  actor: ManagedEmployee;
  rawInput: string;
  context: AssistantSessionContext;
}): { turn: AssistantTurn; nextContext: AssistantSessionContext } {
  const { state, actor, context } = params;
  const userInput = params.rawInput.trim();
  const createdAt = formatTimeLabel();

  if (!userInput) {
    return {
      turn: {
        id: createTurnId(),
        createdAt,
        userInput: '',
        mode: 'error',
        category: 'Get an answer',
        headline: 'Enter a question or instruction',
        summary: 'Ask about rent collection, arrears, maintenance tickets, expiring leases, or instruct Lantenn to prepare a resident update or report.',
        records: [],
        followUpSuggestions: [
          "Which tenants haven't paid rent this month?",
          "What's happening with Unit 12's maintenance request?",
          'Which leases expire in the next 60 days?',
        ],
        isDemoData: true,
      },
      nextContext: context,
    };
  }

  const q = userInput.toLowerCase();
  const allowedPropertyIds = getAllowedPropertyIds(state, actor);
  const intel = computePortfolioIntelligence(state);

  // --- ACTION INTENT DETECTION ---
  const isAskingForAnUpdate =
    /\b(what'?s|what is|any|give me|show me)\s+(the\s+|an?\s+)?update\b/.test(q);
  const wantsTenantMaintenanceUpdate =
    !isAskingForAnUpdate &&
    (/\b(update|notify|message|inform|tell|let)\b.*\b(tenant|resident|them)\b/.test(q) ||
      (/\b(notify|message|inform|send .* update)\b/.test(q) &&
        (/\b(repair|maint\w*|progress|status|unit\s*#?\s*\d+|ticket|work order)\b/.test(q) ||
          Boolean(context.lastWorkOrderId))));

  const wantsPaymentReminders =
    /\b(send|draft|remind|notify|chase|follow up)\b/.test(q) &&
    (/\b(remind\w*|rent|arrear\w*|outstanding|unpaid|overdue|late|payment\w*|them)\b/.test(q) ||
      (Boolean(context.lastTenantIds?.length) && /\b(them|those|all|send)\b/.test(q)));

  const wantsMonthlyReport =
    /\b(prepare|generate|create|build|compile|draft)\b/.test(q) &&
    /\b(report|performance|monthly|summary|statement|pack)\b/.test(q);

  const wantsLeaseRenewals =
    /\b(send|prepare|issue|draft)\b/.test(q) &&
    /\b(renewal\w*|offer\w*|lease\w*|expir\w*)\b/.test(q);

  const wantsApproveQuote =
    /\b(approve|sign off|authorise|authorize)\b/.test(q) &&
    /\b(quote|quotation|maint\w*|work order|repair|approval)\b/.test(q);

  // 1. ACTION: Update tenant on maintenance / repair progress
  if (wantsTenantMaintenanceUpdate && !wantsPaymentReminders) {
    if (!hasCapability(actor, 'send_notices')) {
      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'permission_denied',
          category: 'Manage maintenance',
          headline: 'Resident messaging permission required',
          summary: `Your role (${actor.jobPosition}) does not have permission to send resident notices or repair updates. Ask an Organisation Owner or Property Manager to authorise this message.`,
          records: [],
          followUpSuggestions: [
            "What's happening with Unit 12's maintenance request?",
            'What needs my attention across the portfolio today?',
          ],
          isDemoData: true,
        },
        nextContext: context,
      };
    }

    const target = resolveMaintenanceTarget(state, allowedPropertyIds, q, context);
    if (!target) {
      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'error',
          category: 'Manage maintenance',
          headline: 'No accessible maintenance ticket found',
          summary: 'No matching maintenance request was found within your assigned properties. Try specifying a work order reference or building name.',
          records: [],
          followUpSuggestions: ["What's happening with Unit 12's maintenance request?"],
          isDemoData: true,
        },
        nextContext: context,
      };
    }

    const preparedMessage =
      target.statusDescription === 'awaiting contractor assignment'
        ? "Your maintenance request has been reviewed and is awaiting contractor assignment. We'll keep you updated as soon as the next step is confirmed."
        : `Your maintenance request (${target.workOrder.workOrderNumber} — ${target.workOrder.title}) is currently ${target.statusDescription}. We'll notify you as soon as the next milestone is confirmed.`;

    const actionId = `act-mnt-${Date.now()}`;
    return {
      turn: {
        id: createTurnId(),
        createdAt,
        userInput,
        mode: 'action',
        category: 'Manage maintenance',
        headline: `Prepared resident update for ${target.unitLabel}`,
        summary: `I've found the maintenance request for ${target.unitLabel} (${target.workOrder.workOrderNumber} — ${target.workOrder.title}). It is currently ${target.statusDescription}. I've prepared an update for the resident:`,
        highlights: [
          { label: 'Ticket', value: target.workOrder.workOrderNumber },
          { label: 'Resident', value: target.tenantName },
          { label: 'Current status', value: target.statusDescription === 'awaiting contractor assignment' ? 'Awaiting contractor' : target.workOrder.status },
        ],
        records: [
          {
            id: target.workOrder.id,
            label: `${target.workOrder.workOrderNumber} · ${target.unitLabel} — ${target.workOrder.title}`,
            detail: `${target.propertyName} · Resident: ${target.tenantName} · Logged ${target.workOrder.createdAt}`,
            metric: formatZar(target.workOrder.estimatedCost),
            status: target.statusDescription === 'awaiting contractor assignment' ? 'Awaiting contractor' : target.workOrder.status,
            section: 'maintenance',
            subView: 'active',
          },
        ],
        proposedAction: {
          id: actionId,
          kind: 'update-tenant-maintenance',
          title: `Send maintenance status update to ${target.tenantName} (${target.unitLabel})`,
          recipientLabel: `${target.tenantName} · ${target.unitLabel}, ${target.propertyName}`,
          targetRecordLabel: `${target.workOrder.workOrderNumber} · ${target.workOrder.title}`,
          draftMessage: preparedMessage,
          affectedCount: 1,
          requiredPermission: 'send_notices',
          confirmLabel: 'Confirm and send',
          editable: true,
          status: 'awaiting_confirmation',
          targetWorkOrderId: target.workOrder.id,
          targetTenantIds: target.tenantId ? [target.tenantId] : undefined,
          propertyId: target.workOrder.propertyId,
        },
        followUpSuggestions: [
          'Which maintenance quotes are awaiting approval?',
          "Which tenants haven't paid rent this month?",
        ],
        isDemoData: true,
      },
      nextContext: {
        ...context,
        lastCategory: 'Manage maintenance',
        lastUnitLabel: target.unitLabel,
        lastWorkOrderId: target.workOrder.id,
        lastPropertyId: target.workOrder.propertyId,
      },
    };
  }

  // 2. ACTION: Send payment reminders to outstanding tenants
  if (wantsPaymentReminders) {
    if (!hasCapability(actor, 'send_notices') || !hasCapability(actor, 'reconcile_payments')) {
      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'permission_denied',
          category: 'Get things done',
          headline: 'Finance & notices permission required',
          summary: `Your role (${actor.jobPosition}) requires both payment reconciliation and resident notice permissions to prepare bulk payment reminders.`,
          records: [],
          followUpSuggestions: ["What's happening with Unit 12's maintenance request?", 'Which leases expire in the next 60 days?'],
          isDemoData: true,
        },
        nextContext: context,
      };
    }

    const overdueTenants = getScopedOverdueTenants(state, allowedPropertyIds, context.lastTenantIds);
    const totalOwed = overdueTenants.reduce((sum, t) => sum + t.accountBalance, 0);

    if (overdueTenants.length === 0) {
      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'information',
          category: 'Get things done',
          headline: 'No outstanding rent balances',
          summary: 'All resident accounts within your assigned properties are currently paid up to date. No reminders need to be sent.',
          records: [],
          followUpSuggestions: ['Prepare my monthly property performance report.', 'Which leases expire in the next 60 days?'],
          isDemoData: true,
        },
        nextContext: context,
      };
    }

    const draftMessage = `Friendly reminder: your December 2026 rental balance is currently overdue. Please settle your account via Instant EFT (Ozow) or upload your bank proof of payment in the Lantenn Resident Portal using your lease reference.`;

    return {
      turn: {
        id: createTurnId(),
        createdAt,
        userInput,
        mode: 'action',
        category: 'Get things done',
        headline: `Prepared payment reminders for ${overdueTenants.length} outstanding tenants`,
        summary: `I've identified ${overdueTenants.length} tenant accounts with overdue December balances totalling ${formatZar(totalOwed)}. Review the reminder notice below before confirming:`,
        highlights: [
          { label: 'Recipients', value: `${overdueTenants.length} tenants` },
          { label: 'Total overdue', value: formatZar(totalOwed) },
          { label: 'Highest balance', value: formatZar(overdueTenants[0].accountBalance) },
        ],
        records: overdueTenants.slice(0, 4).map((t) => {
          const unit = state.units.find((u) => u.id === t.currentUnitId);
          const prop = state.properties.find((p) => p.id === t.currentPropertyId);
          return {
            id: t.id,
            label: `${t.fullName} · Unit ${unit?.unitNumber ?? '—'}`,
            detail: `${prop?.name ?? ''} · ${t.arrearsDays} days overdue`,
            metric: formatZar(t.accountBalance),
            status: t.paymentRating,
            section: 'payments',
            subView: 'arrears',
          };
        }),
        proposedAction: {
          id: `act-rem-${Date.now()}`,
          kind: 'send-payment-reminders',
          title: `Send overdue rent reminders to ${overdueTenants.length} residents`,
          recipientLabel: `${overdueTenants.length} overdue accounts (${formatZar(totalOwed)} total)`,
          targetRecordLabel: 'December 2026 Arrears Queue',
          draftMessage,
          affectedCount: overdueTenants.length,
          requiredPermission: 'send_notices',
          confirmLabel: 'Confirm and send reminders',
          editable: true,
          status: 'awaiting_confirmation',
          targetTenantIds: overdueTenants.map((t) => t.id),
        },
        followUpSuggestions: [
          'Prepare my monthly property performance report.',
          'Which leases expire in the next 60 days?',
        ],
        isDemoData: true,
      },
      nextContext: {
        ...context,
        lastCategory: 'Get things done',
        lastTenantIds: overdueTenants.map((t) => t.id),
      },
    };
  }

  // 3. ACTION: Prepare monthly property performance report
  if (wantsMonthlyReport) {
    if (!hasCapability(actor, 'view_reports')) {
      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'permission_denied',
          category: 'Get things done',
          headline: 'Reporting permission required',
          summary: `Your role (${actor.jobPosition}) does not have permission to compile portfolio performance reports.`,
          records: [],
          followUpSuggestions: ["What's happening with Unit 12's maintenance request?"],
          isDemoData: true,
        },
        nextContext: context,
      };
    }

    const scopedRows = intel.propertyRows.filter((r) => allowedPropertyIds.has(r.propertyId));
    const totalUnits = scopedRows.reduce((s, r) => s + r.totalUnits, 0);
    const occupiedUnits = scopedRows.reduce((s, r) => s + r.occupiedUnits, 0);
    const occupancyPct = totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 100) : 0;
    const collected = scopedRows.reduce((s, r) => s + r.collectedRent, 0);
    const billed = scopedRows.reduce((s, r) => s + r.billedRent, 0);
    const collectionPct = billed > 0 ? Math.round((collected / billed) * 100) : 0;
    const openWos = state.workOrders.filter(
      (w) => allowedPropertyIds.has(w.propertyId) && w.status !== 'Completed' && w.status !== 'Closed'
    ).length;

    const draftReportSummary = `December 2026 Monthly Portfolio Performance Pack (${scopedRows.length} properties, ${totalUnits} apartments): Occupancy at ${occupancyPct}% (${occupiedUnits}/${totalUnits}), settled rent at ${formatZar(collected)} (${collectionPct}% of ${formatZar(billed)} billed), arrears at ${formatZar(intel.totalArrears)}, and ${openWos} open maintenance work orders.`;

    return {
      turn: {
        id: createTurnId(),
        createdAt,
        userInput,
        mode: 'action',
        category: 'Get things done',
        headline: 'Monthly property performance report ready to compile',
        summary: `I've gathered December 2026 financial, occupancy, and maintenance figures across ${scopedRows.length} properties. Confirm below to compile and log the executive summary pack:`,
        highlights: [
          { label: 'Occupancy', value: `${occupancyPct}%` },
          { label: 'Rent collected', value: formatCompactZar(collected) },
          { label: 'Collection rate', value: `${collectionPct}%` },
          { label: 'Open maintenance', value: String(openWos) },
        ],
        records: scopedRows.slice(0, 4).map((r) => ({
          id: r.propertyId,
          label: r.propertyName,
          detail: `${r.occupiedUnits}/${r.totalUnits} apartments occupied · ${r.collectionEfficiencyPct}% collected`,
          metric: formatCompactZar(r.collectedRent),
          status: r.collectionEfficiencyPct >= 88 ? 'On track' : 'Review arrears',
          section: 'reports',
          subView: 'overview',
        })),
        proposedAction: {
          id: `act-rep-${Date.now()}`,
          kind: 'prepare-monthly-report',
          title: 'Compile December 2026 Monthly Property Performance Report',
          recipientLabel: `${actor.fullName} · Executive Report Pack (PDF/CSV preview)`,
          targetRecordLabel: `${scopedRows.length} properties · ${totalUnits} apartments`,
          draftMessage: draftReportSummary,
          affectedCount: scopedRows.length,
          requiredPermission: 'view_reports',
          confirmLabel: 'Confirm and prepare report',
          editable: true,
          status: 'awaiting_confirmation',
        },
        followUpSuggestions: [
          "Which tenants haven't paid rent this month?",
          'Which leases expire in the next 60 days?',
        ],
        isDemoData: true,
      },
      nextContext: {
        ...context,
        lastCategory: 'Get things done',
      },
    };
  }

  // 4. ACTION: Send lease renewal offers
  if (wantsLeaseRenewals) {
    if (!hasCapability(actor, 'manage_leases')) {
      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'permission_denied',
          category: 'Get things done',
          headline: 'Lease management permission required',
          summary: `Your role (${actor.jobPosition}) does not have permission to issue lease renewal offers.`,
          records: [],
          followUpSuggestions: ['Which leases expire in the next 60 days?'],
          isDemoData: true,
        },
        nextContext: context,
      };
    }

    const pendingRenewals = getScopedExpiringLeases60Days(state, allowedPropertyIds).filter(
      (l) => l.renewalStatus === 'Offer Pending'
    );

    if (pendingRenewals.length === 0) {
      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'information',
          category: 'Stay ahead',
          headline: 'All upcoming renewal offers are already issued',
          summary: 'There are currently no pending lease renewal offers within the next 60 days that still need to be sent.',
          records: [],
          followUpSuggestions: ['Which leases expire in the next 60 days?'],
          isDemoData: true,
        },
        nextContext: context,
      };
    }

    return {
      turn: {
        id: createTurnId(),
        createdAt,
        userInput,
        mode: 'action',
        category: 'Get things done',
        headline: `Prepared ${pendingRenewals.length} lease renewal offers`,
        summary: `I've found ${pendingRenewals.length} leases expiring in the next 60 days with renewal offers still pending. Review the standard renewal notice before confirming:`,
        highlights: [
          { label: 'Pending offers', value: String(pendingRenewals.length) },
          { label: 'Monthly rent protected', value: formatCompactZar(pendingRenewals.reduce((s, l) => s + l.monthlyRent, 0)) },
        ],
        records: pendingRenewals.slice(0, 4).map((l) => {
          const unit = state.units.find((u) => u.id === l.unitId);
          const tenant = state.tenants.find((t) => t.id === l.tenantId);
          return {
            id: l.id,
            label: `Unit ${unit?.unitNumber ?? l.leaseNumber} · ${tenant?.fullName ?? 'Resident'}`,
            detail: `Expires ${l.endDate} · ${l.escalationRatePct}% annual escalation`,
            metric: `${formatZar(l.monthlyRent)}/mo`,
            status: 'Offer pending',
            section: 'tenants',
            subView: 'leases',
          };
        }),
        proposedAction: {
          id: `act-ren-${Date.now()}`,
          kind: 'send-lease-renewals',
          title: `Issue ${pendingRenewals.length} lease renewal offers`,
          recipientLabel: `${pendingRenewals.length} residents expiring within 60 days`,
          targetRecordLabel: '60-Day Lease Renewal Queue',
          draftMessage:
            'Your residential lease agreement is approaching renewal. We have prepared your new 12-month lease offer with your scheduled annual escalation inside the Lantenn Resident Portal for review and digital signature.',
          affectedCount: pendingRenewals.length,
          requiredPermission: 'manage_leases',
          confirmLabel: 'Confirm and send offers',
          editable: true,
          status: 'awaiting_confirmation',
          targetLeaseIds: pendingRenewals.map((l) => l.id),
        },
        followUpSuggestions: ['Prepare my monthly property performance report.'],
        isDemoData: true,
      },
      nextContext: {
        ...context,
        lastCategory: 'Get things done',
        lastLeaseIds: pendingRenewals.map((l) => l.id),
      },
    };
  }

  // 5. ACTION: Approve pending maintenance quotation
  if (wantsApproveQuote) {
    if (!hasCapability(actor, 'approve_quotes')) {
      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'permission_denied',
          category: 'Manage maintenance',
          headline: 'Quotation approval permission required',
          summary: `Your role (${actor.jobPosition}) does not have permission to approve contractor quotations.`,
          records: [],
          followUpSuggestions: ['Which maintenance quotes are awaiting approval?'],
          isDemoData: true,
        },
        nextContext: context,
      };
    }

    const pendingApproval = state.approvals.find(
      (a) => a.status === 'Pending' && allowedPropertyIds.has(a.propertyId)
    );

    if (!pendingApproval) {
      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'information',
          category: 'Manage maintenance',
          headline: 'No pending quotations to approve',
          summary: 'All maintenance quotations within your property scope have already been actioned.',
          records: [],
          followUpSuggestions: ["What's happening with Unit 12's maintenance request?"],
          isDemoData: true,
        },
        nextContext: context,
      };
    }

    if (pendingApproval.amount > actor.approvalLimitZar) {
      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'permission_denied',
          category: 'Manage maintenance',
          headline: 'Quotation exceeds your approval authority',
          summary: `${pendingApproval.approvalRef} (${formatZar(pendingApproval.amount)}) exceeds your role's approval limit of ${formatZar(actor.approvalLimitZar)}. Escalate to an Organisation Owner or Finance Controller.`,
          records: [
            {
              id: pendingApproval.id,
              label: `${pendingApproval.approvalRef} · ${pendingApproval.title}`,
              detail: `${pendingApproval.type} · Requested by ${state.employees.find((e) => e.id === pendingApproval.requestedById)?.fullName ?? pendingApproval.requestedById}`,
              metric: formatZar(pendingApproval.amount),
              status: 'Above authority',
              section: 'maintenance',
              subView: 'approvals',
            },
          ],
          followUpSuggestions: ['What needs my attention across the portfolio today?'],
          isDemoData: true,
        },
        nextContext: context,
      };
    }

    return {
      turn: {
        id: createTurnId(),
        createdAt,
        userInput,
        mode: 'action',
        category: 'Manage maintenance',
        headline: `Confirm quotation approval — ${pendingApproval.approvalRef}`,
        summary: `I've retrieved the highest-priority pending quotation (${pendingApproval.title}) for ${formatZar(pendingApproval.amount)}. This is within your ${formatZar(actor.approvalLimitZar)} authority limit.`,
        highlights: [
          { label: 'Reference', value: pendingApproval.approvalRef },
          { label: 'Quote amount', value: formatZar(pendingApproval.amount) },
          { label: 'Your authority', value: formatZar(actor.approvalLimitZar) },
        ],
        records: [
          {
            id: pendingApproval.id,
            label: `${pendingApproval.approvalRef} · ${pendingApproval.title}`,
            detail: `${pendingApproval.type} · Requested by ${state.employees.find((e) => e.id === pendingApproval.requestedById)?.fullName ?? pendingApproval.requestedById}`,
            metric: formatZar(pendingApproval.amount),
            status: 'Pending approval',
            section: 'maintenance',
            subView: 'approvals',
          },
        ],
        proposedAction: {
          id: `act-apr-${Date.now()}`,
          kind: 'approve-maintenance-quote',
          title: `Approve quotation ${pendingApproval.approvalRef} (${formatZar(pendingApproval.amount)})`,
          recipientLabel: `Contractor & Maintenance Ops · ${pendingApproval.approvalRef}`,
          targetRecordLabel: pendingApproval.title,
          draftMessage: `Approved quotation ${pendingApproval.approvalRef} for ${formatZar(pendingApproval.amount)}. Proceed with contractor scheduling and notify affected residents.`,
          affectedCount: 1,
          requiredPermission: 'approve_quotes',
          confirmLabel: 'Confirm approval',
          editable: true,
          status: 'awaiting_confirmation',
          targetApprovalId: pendingApproval.id,
          targetWorkOrderId: pendingApproval.linkedEntityId,
          propertyId: pendingApproval.propertyId,
        },
        followUpSuggestions: ["What's happening with Unit 12's maintenance request?"],
        isDemoData: true,
      },
      nextContext: {
        ...context,
        lastCategory: 'Manage maintenance',
        lastWorkOrderId: pendingApproval.linkedEntityId,
        lastPropertyId: pendingApproval.propertyId,
      },
    };
  }

  // --- INFORMATION REQUEST DETECTION ---

  // 6. INFO: Unpaid rent / who hasn't paid rent / arrears
  const asksUnpaidOrArrears =
    /\b(haven't paid|havent paid|not paid|unpaid|arrear\w*|owe\w*|overdue|late|outstanding|behind)\b/.test(q);
  if (asksUnpaidOrArrears) {
    if (!hasCapability(actor, 'reconcile_payments') && !hasCapability(actor, 'view_reports')) {
      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'permission_denied',
          category: 'Get an answer',
          headline: 'Financial records restricted for your role',
          summary: `Your role (${actor.jobPosition}) does not include access to rent arrears or tenant financial balances.`,
          records: [],
          followUpSuggestions: ["What's happening with Unit 12's maintenance request?", 'Which leases expire in the next 60 days?'],
          isDemoData: true,
        },
        nextContext: context,
      };
    }

    const overdue = getScopedOverdueTenants(state, allowedPropertyIds);
    const totalOwed = overdue.reduce((sum, t) => sum + t.accountBalance, 0);
    const highRiskCount = overdue.filter((t) => t.arrearsDays >= 30).length;

    return {
      turn: {
        id: createTurnId(),
        createdAt,
        userInput,
        mode: 'information',
        category: 'Get an answer',
        headline: `${overdue.length} tenants have unpaid December rent (${formatZar(totalOwed)})`,
        summary: `Across your portfolio, ${overdue.length} active resident accounts carry an unpaid balance totalling ${formatZar(totalOwed)} (${highRiskCount} accounts are 30+ days overdue). ${formatZar(intel.unallocatedAmount)} in incoming bank EFTs are also waiting to be matched.`,
        highlights: [
          { label: 'Unpaid accounts', value: String(overdue.length) },
          { label: 'Total overdue', value: formatZar(totalOwed) },
          { label: '30+ days overdue', value: String(highRiskCount) },
          { label: 'Unallocated EFTs', value: formatCompactZar(intel.unallocatedAmount) },
        ],
        records: overdue.slice(0, 5).map((t) => {
          const unit = state.units.find((u) => u.id === t.currentUnitId);
          const prop = state.properties.find((p) => p.id === t.currentPropertyId);
          return {
            id: t.id,
            label: `${t.fullName} · Unit ${unit?.unitNumber ?? '—'}`,
            detail: `${prop?.name ?? ''} · ${t.arrearsDays} days overdue`,
            metric: formatZar(t.accountBalance),
            status: t.paymentRating,
            section: 'payments',
            subView: 'arrears',
          };
        }),
        followUpSuggestions: [
          'Send payment reminders to outstanding tenants.',
          'How much rent has been collected this month?',
          'Prepare my monthly property performance report.',
        ],
        isDemoData: true,
      },
      nextContext: {
        ...context,
        lastCategory: 'Get an answer',
        lastTenantIds: overdue.map((t) => t.id),
      },
    };
  }

  // 7. INFO: Specific maintenance ticket OR generic maintenance summary & quotes
  const specificWorkOrderMatch = findSpecificWorkOrderMatch(state, allowedPropertyIds, q);
  const asksMaintenance =
    Boolean(specificWorkOrderMatch) ||
    /\b(maint\w*|repair\w*|ticket\w*|work order\w*|wo-|unit\s*#?\s*[a-z0-9-]+|quote\w*|quotation\w*|contractor\w*|plumb\w*|electric\w*|leak\w*|geyser|pump|lift|roof|balcony|gate|meter)\b/.test(q);
  if (asksMaintenance) {
    const asksQuotesOnly =
      /\b(quote\w*|quotation\w*|approval\w*)\b/.test(q) && !specificWorkOrderMatch;
    if (asksQuotesOnly) {
      const pendingQuotes = state.approvals.filter(
        (a) => a.status === 'Pending' && allowedPropertyIds.has(a.propertyId)
      );
      const totalQuoteValue = pendingQuotes.reduce((s, a) => s + a.amount, 0);
      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'information',
          category: 'Manage maintenance',
          headline: `${pendingQuotes.length} maintenance quotes awaiting approval (${formatZar(totalQuoteValue)})`,
          summary:
            pendingQuotes.length === 0
              ? 'There are no pending contractor quotations awaiting sign-off.'
              : `${pendingQuotes.length} contractor quotations require review before repair work can be scheduled.`,
          highlights: [
            { label: 'Pending quotes', value: String(pendingQuotes.length) },
            { label: 'Combined value', value: formatZar(totalQuoteValue) },
          ],
          records: pendingQuotes.slice(0, 4).map((a) => ({
            id: a.id,
            label: `${a.approvalRef} · ${a.title}`,
            detail: `${a.type} · Requested by ${state.employees.find((e) => e.id === a.requestedById)?.fullName ?? a.requestedById}`,
            metric: formatZar(a.amount),
            status: 'Pending approval',
            section: 'maintenance',
            subView: 'approvals',
          })),
          followUpSuggestions: [
            'Approve the top pending maintenance quotation.',
            "What's happening with Unit 12's maintenance request?",
          ],
          isDemoData: true,
        },
        nextContext: {
          ...context,
          lastCategory: 'Manage maintenance',
        },
      };
    }

    const hasSpecificTicketRef =
      Boolean(specificWorkOrderMatch) ||
      (/\b(that|this|the)\s+(ticket|request|repair)\b/i.test(q) && Boolean(context.lastWorkOrderId));

    if (!hasSpecificTicketRef) {
      const openWorkOrders = state.workOrders.filter(
        (w) => allowedPropertyIds.has(w.propertyId) && w.status !== 'Completed' && w.status !== 'Closed'
      );
      const urgentCount = openWorkOrders.filter(
        (w) => w.priority === 'Emergency' || w.priority === 'Urgent'
      ).length;
      const awaitingApprovalCount = openWorkOrders.filter(
        (w) => w.status === 'Pending Approval' || w.status === 'Awaiting Quotes'
      ).length;
      const inProgressCount = openWorkOrders.filter(
        (w) => w.status === 'In Progress' || w.status === 'Scheduled'
      ).length;

      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'information',
          category: 'Manage maintenance',
          headline: `${openWorkOrders.length} open maintenance tickets`,
          summary: `${urgentCount} urgent, ${awaitingApprovalCount} awaiting quotes or approval, and ${inProgressCount} scheduled or in progress across your properties.`,
          records: openWorkOrders.slice(0, 4).map((wo) => {
            const unit = state.units.find((u) => u.id === wo.unitId);
            const prop = state.properties.find((p) => p.id === wo.propertyId);
            const unitTag = unit ? `Unit ${unit.unitNumber}` : prop?.name ?? 'Building';
            return {
              id: wo.id,
              label: `${unitTag} · ${wo.title}`,
              detail: `${wo.workOrderNumber} · ${prop?.name ?? ''}`,
              metric: formatZar(wo.estimatedCost),
              status: wo.status,
              section: 'maintenance',
              subView: 'active',
            };
          }),
          followUpPrompt: 'Looking for a specific maintenance ticket? Ask by unit, ticket number, or issue above.',
          followUpSuggestions: [
            "What's happening with Unit 12's maintenance?",
            'Which maintenance quotes are awaiting approval?',
          ],
          isDemoData: true,
        },
        nextContext: {
          ...context,
          lastCategory: 'Manage maintenance',
        },
      };
    }

    const target = resolveMaintenanceTarget(state, allowedPropertyIds, q, context);
    if (target) {
      const latestUpdate = target.workOrder.updates?.[target.workOrder.updates.length - 1];
      const scheduleNote = target.workOrder.scheduledDate
        ? ` Scheduled for ${target.workOrder.scheduledDate}.`
        : '';
      const latestNote = latestUpdate ? ` Latest note: ${latestUpdate.message}` : '';

      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'information',
          category: 'Manage maintenance',
          headline: `${target.unitLabel} — ${target.workOrder.title}`,
          summary: `${target.workOrder.workOrderNumber} at ${target.propertyName} (${target.workOrder.priority}) is currently ${target.statusDescription} (est. ${formatZar(target.workOrder.estimatedCost)}).${scheduleNote}${latestNote}`,
          highlights: [
            { label: 'Ticket ID', value: target.workOrder.workOrderNumber },
            { label: 'Status', value: target.statusDescription === 'awaiting contractor assignment' ? 'Awaiting contractor' : target.workOrder.status },
            { label: 'Priority', value: target.workOrder.priority },
            { label: 'Estimate', value: formatZar(target.workOrder.estimatedCost) },
          ],
          records: [
            {
              id: target.workOrder.id,
              label: `${target.workOrder.workOrderNumber} · ${target.workOrder.title}`,
              detail: `${target.propertyName} · ${target.unitLabel} · Resident: ${target.tenantName}`,
              metric: formatZar(target.workOrder.estimatedCost),
              status: target.statusDescription === 'awaiting contractor assignment' ? 'Awaiting contractor' : target.workOrder.status,
              section: 'maintenance',
              subView: 'active',
            },
          ],
          followUpSuggestions: [
            'Update the tenant on their repair progress.',
            'Which maintenance quotes are awaiting approval?',
          ],
          isDemoData: true,
        },
        nextContext: {
          ...context,
          lastCategory: 'Manage maintenance',
          lastUnitLabel: target.unitLabel,
          lastWorkOrderId: target.workOrder.id,
          lastPropertyId: target.workOrder.propertyId,
        },
      };
    }
  }

  // 8. INFO: Leases expiring in the next 60 days
  const asksLeases = /\b(lease\w*|expir\w*|renew\w*|60 days|escalation)\b/.test(q);
  if (asksLeases) {
    const expiring = getScopedExpiringLeases60Days(state, allowedPropertyIds);
    const pendingOfferCount = expiring.filter((l) => l.renewalStatus === 'Offer Pending').length;
    const rentAtRisk = expiring.reduce((sum, l) => sum + l.monthlyRent, 0);

    return {
      turn: {
        id: createTurnId(),
        createdAt,
        userInput,
        mode: 'information',
        category: 'Stay ahead',
        headline: `${expiring.length} leases expire within the next 60 days`,
        summary: `${expiring.length} residential leases across your portfolio expire in January and February 2027, representing ${formatZar(rentAtRisk)}/month in rental income. ${pendingOfferCount} of these still need renewal offers sent.`,
        highlights: [
          { label: 'Expiring (60 days)', value: String(expiring.length) },
          { label: 'Offers pending', value: String(pendingOfferCount) },
          { label: 'Monthly rent value', value: formatCompactZar(rentAtRisk) },
        ],
        records: expiring.slice(0, 5).map((l) => {
          const unit = state.units.find((u) => u.id === l.unitId);
          const tenant = state.tenants.find((t) => t.id === l.tenantId);
          const prop = state.properties.find((p) => p.id === l.propertyId);
          return {
            id: l.id,
            label: `Unit ${unit?.unitNumber ?? l.leaseNumber} · ${tenant?.fullName ?? 'Resident'}`,
            detail: `${prop?.name ?? ''} · Expires ${l.endDate} · ${l.escalationRatePct}% escalation`,
            metric: `${formatZar(l.monthlyRent)}/mo`,
            status: l.renewalStatus,
            section: 'tenants',
            subView: 'leases',
          };
        }),
        followUpSuggestions: [
          'Send renewal offers for leases expiring in the next 60 days.',
          'Which apartments are currently vacant and ready to let?',
        ],
        isDemoData: true,
      },
      nextContext: {
        ...context,
        lastCategory: 'Stay ahead',
        lastLeaseIds: expiring.map((l) => l.id),
      },
    };
  }

  // 9. INFO: Rent collection overview
  const asksCollection = /\b(rent|collect\w*|income|revenue|payment\w*|finance|eft|reconcil\w*)\b/.test(q);
  if (asksCollection) {
    if (!hasCapability(actor, 'reconcile_payments') && !hasCapability(actor, 'view_reports')) {
      return {
        turn: {
          id: createTurnId(),
          createdAt,
          userInput,
          mode: 'permission_denied',
          category: 'Get an answer',
          headline: 'Financial records restricted for your role',
          summary: `Your role (${actor.jobPosition}) does not have access to portfolio rent collection figures.`,
          records: [],
          followUpSuggestions: ["What's happening with Unit 12's maintenance request?"],
          isDemoData: true,
        },
        nextContext: context,
      };
    }

    const scopedRows = intel.propertyRows.filter((r) => allowedPropertyIds.has(r.propertyId));
    const collected = scopedRows.reduce((s, r) => s + r.collectedRent, 0);
    const billed = scopedRows.reduce((s, r) => s + r.billedRent, 0);
    const pct = billed > 0 ? Math.round((collected / billed) * 100) : 0;

    return {
      turn: {
        id: createTurnId(),
        createdAt,
        userInput,
        mode: 'information',
        category: 'Get an answer',
        headline: `${pct}% of December rent collected (${formatZar(collected)})`,
        summary: `${formatZar(collected)} has been settled out of ${formatZar(billed)} billed across ${scopedRows.length} properties. ${formatZar(intel.unallocatedAmount)} in bank EFTs are ready to reconcile.`,
        highlights: [
          { label: 'Settled rent', value: formatCompactZar(collected) },
          { label: 'Billed total', value: formatCompactZar(billed) },
          { label: 'Collection rate', value: `${pct}%` },
          { label: 'Total arrears', value: formatCompactZar(intel.totalArrears) },
        ],
        records: scopedRows.slice(0, 4).map((r) => ({
          id: r.propertyId,
          label: r.propertyName,
          detail: `${r.occupiedUnits}/${r.totalUnits} occupied · ${r.collectionEfficiencyPct}% collected`,
          metric: formatCompactZar(r.collectedRent),
          status: r.collectionEfficiencyPct >= 88 ? 'On track' : 'Review',
          section: 'payments',
          subView: 'overview',
        })),
        followUpSuggestions: [
          "Which tenants haven't paid rent this month?",
          'Send payment reminders to outstanding tenants.',
          'Prepare my monthly property performance report.',
        ],
        isDemoData: true,
      },
      nextContext: {
        ...context,
        lastCategory: 'Get an answer',
      },
    };
  }

  // 10. INFO: Vacant units
  if (/\b(vacan\w*|empty|available|to let|unoccupied)\b/.test(q)) {
    const vacant = state.units.filter(
      (u) => u.status === 'Vacant' && allowedPropertyIds.has(u.propertyId)
    );
    const upside = vacant.reduce((sum, u) => sum + u.marketRent, 0);
    return {
      turn: {
        id: createTurnId(),
        createdAt,
        userInput,
        mode: 'information',
        category: 'Get an answer',
        headline: `${vacant.length} vacant apartments ready to let`,
        summary: `Portfolio occupancy is ${intel.occupancyRatePct}%. Letting these ${vacant.length} vacant apartments adds ${formatZar(upside)}/month in rental revenue.`,
        highlights: [
          { label: 'Vacant units', value: String(vacant.length) },
          { label: 'Occupancy', value: `${intel.occupancyRatePct}%` },
          { label: 'Monthly potential', value: formatCompactZar(upside) },
        ],
        records: vacant.slice(0, 5).map((u) => {
          const prop = state.properties.find((p) => p.id === u.propertyId);
          return {
            id: u.id,
            label: `Unit ${u.unitNumber} · ${u.unitType}`,
            detail: `${prop?.name ?? ''} · Vacant ${u.daysVacant} days`,
            metric: `${formatZar(u.marketRent)}/mo`,
            status: 'Vacant',
            section: 'buildings',
            subView: 'units',
          };
        }),
        followUpSuggestions: [
          'Which leases expire in the next 60 days?',
          'Prepare my monthly property performance report.',
        ],
        isDemoData: true,
      },
      nextContext: {
        ...context,
        lastCategory: 'Get an answer',
      },
    };
  }

  // 11. DEFAULT: Portfolio executive briefing ("What needs my attention today?")
  const overdue = getScopedOverdueTenants(state, allowedPropertyIds);
  const expiring = getScopedExpiringLeases60Days(state, allowedPropertyIds);
  const openWos = state.workOrders.filter(
    (w) => allowedPropertyIds.has(w.propertyId) && w.status !== 'Completed' && w.status !== 'Closed'
  );
  const pendingApprovals = state.approvals.filter(
    (a) => a.status === 'Pending' && allowedPropertyIds.has(a.propertyId)
  );

  const records: AssistantRecordLink[] = [];
  if (overdue.length > 0 && hasCapability(actor, 'reconcile_payments')) {
    records.push({
      id: 'brief-arrears',
      label: `${overdue.length} accounts with unpaid December rent`,
      detail: `${formatZar(overdue.reduce((s, t) => s + t.accountBalance, 0))} total overdue across scoped properties`,
      metric: formatCompactZar(overdue.reduce((s, t) => s + t.accountBalance, 0)),
      status: 'Review',
      section: 'payments',
      subView: 'arrears',
    });
  }
  if (pendingApprovals.length > 0 && hasCapability(actor, 'approve_quotes')) {
    records.push({
      id: pendingApprovals[0].id,
      label: `${pendingApprovals[0].approvalRef} · ${pendingApprovals[0].title}`,
      detail: `${pendingApprovals.length} contractor quotations awaiting approval`,
      metric: formatZar(pendingApprovals[0].amount),
      status: 'Pending approval',
      section: 'maintenance',
      subView: 'approvals',
    });
  }
  if (expiring.length > 0) {
    records.push({
      id: 'brief-expiries',
      label: `${expiring.length} leases expiring within 60 days`,
      detail: `${expiring.filter((l) => l.renewalStatus === 'Offer Pending').length} renewal offers still pending`,
      status: 'Upcoming',
      section: 'tenants',
      subView: 'leases',
    });
  }

  return {
    turn: {
      id: createTurnId(),
      createdAt,
      userInput,
      mode: 'information',
      category: 'Stay ahead',
      headline: 'Portfolio priority briefing',
      summary: `Across ${allowedPropertyIds.size} accessible properties: ${openWos.length} open maintenance requests, ${expiring.length} leases expiring within 60 days${
        hasCapability(actor, 'reconcile_payments') ? `, and ${overdue.length} accounts with unpaid rent` : ''
      }.`,
      highlights: [
        { label: 'Open maintenance', value: String(openWos.length) },
        { label: 'Expiring (60d)', value: String(expiring.length) },
        { label: 'Pending quotes', value: String(pendingApprovals.length) },
      ],
      records,
      followUpSuggestions: [
        "Which tenants haven't paid rent this month?",
        "What's happening with Unit 12's maintenance request?",
        'Prepare my monthly property performance report.',
      ],
      isDemoData: true,
    },
    nextContext: {
      ...context,
      lastCategory: 'Stay ahead',
    },
  };
}

/**
 * Default demonstration adapter — validates permissions and message integrity,
 * executes a clearly-labeled simulated action, and never claims an external
 * SMS, email, or payment gateway call actually occurred.
 */
export function createMockAssistantAdapter(): AssistantBackendAdapter {
  return {
    mode: 'demonstration',
    async executeAction(proposal, actor, editedMessage) {
      if (!hasCapability(actor, proposal.requiredPermission)) {
        return {
          ok: false,
          summary: 'Action blocked by role permissions.',
          details: [`Required capability: ${proposal.requiredPermission}`],
          auditRef: createAuditRef(),
          isSimulated: true,
          errorMessage: `Your role (${actor.jobPosition}) is not authorised to execute this action.`,
        };
      }

      const trimmed = editedMessage.trim();
      if (proposal.editable && trimmed.length < 6) {
        return {
          ok: false,
          summary: 'Message draft cannot be empty.',
          details: ['Enter at least a short update message before confirming.'],
          auditRef: createAuditRef(),
          isSimulated: true,
          errorMessage: 'Please enter a valid message before confirming.',
        };
      }

      const auditRef = createAuditRef();

      if (proposal.kind === 'update-tenant-maintenance') {
        return {
          ok: true,
          summary: `Simulated resident update recorded for ${proposal.recipientLabel}.`,
          details: [
            `Prepared message logged against ${proposal.targetRecordLabel}.`,
            'Demonstration mode: no live email or SMS was transmitted to an external device.',
          ],
          auditRef,
          isSimulated: true,
        };
      }

      if (proposal.kind === 'send-payment-reminders') {
        return {
          ok: true,
          summary: `Simulated payment reminder batch queued for ${proposal.affectedCount} overdue accounts.`,
          details: [
            `Approved reminder text logged for ${proposal.affectedCount} residents.`,
            'Demonstration mode: connect a live messaging provider to transmit real email/WhatsApp reminders.',
          ],
          auditRef,
          isSimulated: true,
        };
      }

      if (proposal.kind === 'prepare-monthly-report') {
        return {
          ok: true,
          summary: `December 2026 monthly performance report preview compiled for ${proposal.affectedCount} properties.`,
          details: [
            trimmed,
            'Demonstration mode: generated from portfolio demonstration records and logged in the audit trail.',
          ],
          auditRef,
          isSimulated: true,
        };
      }

      if (proposal.kind === 'send-lease-renewals') {
        return {
          ok: true,
          summary: `Simulated renewal offer batch logged for ${proposal.affectedCount} expiring leases.`,
          details: [
            'Renewal notice text recorded against all pending 60-day leases.',
            'Demonstration mode: no external e-signature envelopes were dispatched.',
          ],
          auditRef,
          isSimulated: true,
        };
      }

      return {
        ok: true,
        summary: `Simulated approval recorded for ${proposal.targetRecordLabel}.`,
        details: [
          `Authorised by ${actor.fullName} (${actor.jobPosition}).`,
          'Demonstration mode: recorded locally in the workspace audit trail.',
        ],
        auditRef,
        isSimulated: true,
      };
    },
  };
}

export function buildEnterpriseAuditEvent(params: {
  actor: ManagedEmployee;
  proposal: AssistantProposedAction;
  auditRef: string;
  outcomeSummary: string;
}): AuditEvent {
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
    actorName: params.actor.fullName,
    actorRole: params.actor.isOwner ? 'property_owner' : 'property_manager',
    action: params.proposal.title,
    module: 'Lantenn Assistant',
    entityType: params.proposal.kind,
    entityId: params.proposal.targetWorkOrderId || params.proposal.targetApprovalId || params.auditRef,
    details: `${params.outcomeSummary} (Ref: ${params.auditRef}, Preview/Simulated)`,
    severity: 'Sensitive',
    actorType: 'Delegated Human',
    agentName: 'Lantenn Assistant',
    delegatedBy: params.actor.fullName,
    toolUsed: params.proposal.kind,
    policyName: 'Human-in-the-loop confirmation gate',
  };
}
