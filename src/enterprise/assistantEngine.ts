import { computePortfolioIntelligence, getScopedPortfolio } from './analyticsEngine';
import { canAccessPage, hasPermission } from './permissions';
import { formatCompactZar, formatZar } from './service';
import { EnterpriseState, PageId, RoleId } from './types';

export interface AssistantAction {
  label: string;
  kind: 'navigate' | 'approve-item' | 'send-renewal' | 'open-quick-action';
  page?: PageId;
  entityId?: string;
  targetId?: string;
  quickAction?: 'add-tenant' | 'register-property' | 'record-payment' | 'create-work-order' | 'schedule-inspection';
  primary?: boolean;
}

export interface AssistantItem {
  id: string;
  title: string;
  subtitle: string;
  statusLabel?: string;
  metric?: string;
  action?: AssistantAction;
}

export interface AssistantResponse {
  query: string;
  headline: string;
  summary: string;
  category: 'Maintenance' | 'Finance' | 'Leasing' | 'Properties' | 'Tenants' | 'Portfolio Summary';
  highlights?: Array<{ label: string; value: string }>;
  items: AssistantItem[];
  primaryAction?: AssistantAction;
  followUpSuggestions: string[];
}

export const SUGGESTED_PROMPTS = [
  "What's the maintenance update at The Meridian Precinct?",
  'How much rent has been collected this month?',
  'Who owes rent or is in arrears?',
  'Which leases expire soon?',
  'What needs my attention today?',
];

function findMentionedProperty(state: EnterpriseState, q: string) {
  return state.properties.find((p) => {
    const tokens = [p.name, p.suburb, p.city, p.code]
      .join(' ')
      .toLowerCase()
      .split(/[\s,-]+/)
      .filter((t) => t.length >= 4 && !['apartments', 'precinct', 'flats', 'lofts', 'ridge', 'residences', 'exchange'].includes(t));
    return tokens.some((tok) => q.includes(tok));
  });
}

/**
 * Pure, deterministic conversational query engine over live Lantenn portfolio state.
 * Answers natural-language operational questions while strictly respecting role-based permissions.
 */
export function answerPortfolioQuestion(
  state: EnterpriseState,
  rawQuery: string,
  roleId: RoleId
): AssistantResponse {
  const query = rawQuery.trim();
  const q = query.toLowerCase();
  const intel = computePortfolioIntelligence(state);
  const scoped = getScopedPortfolio(state);
  const canFinance = hasPermission(roleId, 'view_portfolio_financials');
  const canPii = hasPermission(roleId, 'view_tenant_pii');
  const canReconcile = hasPermission(roleId, 'reconcile_payments');
  const isContractor = roleId === 'external_contractor';
  const activeUser = state.employees.find((e) => e.id === state.activeUserId);

  const mentionedProperty = findMentionedProperty(state, q);

  // 1. Direct Work Order ID or Maintenance update question
  const directWo = state.workOrders.find(
    (w) => q.includes(w.workOrderNumber.toLowerCase()) || (q.length > 5 && w.title.toLowerCase().includes(q))
  );
  const isMaintenanceQuery =
    !!directWo ||
    /\b(maint\w*|repair\w*|work order\w*|wo-|fix\w*|plumb\w*|electric\w*|heat pump|pump\w*|lift\w*|leak\w*|contractor\w*|quote\w*|quotation\w*)/.test(q);

  if (isMaintenanceQuery) {
    let matchingWos = state.workOrders.filter((w) =>
      isContractor ? w.contractorId === activeUser?.contractorId : scoped.propertyIds.has(w.propertyId)
    );
    if (directWo) {
      matchingWos = [directWo];
    } else if (mentionedProperty) {
      matchingWos = matchingWos.filter((w) => w.propertyId === mentionedProperty.id);
    }

    const openWos = matchingWos.filter((w) => w.status !== 'Completed' && w.status !== 'Closed');
    const emergencyCount = openWos.filter((w) => w.priority === 'Emergency').length;
    const pendingQuotes = openWos.filter((w) => w.status === 'Pending Approval');
    const scopeLabel = mentionedProperty ? mentionedProperty.name : 'your portfolio';

    if (directWo) {
      const prop = state.properties.find((p) => p.id === directWo.propertyId);
      const bld = state.buildings.find((b) => b.id === directWo.buildingId);
      const ctr = state.contractors.find((c) => c.id === directWo.contractorId);
      const linkedApproval = state.approvals.find(
        (a) => a.linkedEntityId === directWo.id && a.status === 'Pending'
      );

      return {
        query,
        category: 'Maintenance',
        headline: `${directWo.workOrderNumber}: ${directWo.title}`,
        summary: `Currently ${directWo.status} (${directWo.priority} priority) at ${prop?.name ?? ''} — ${bld?.name ?? ''}. ${
          ctr ? `Assigned to ${ctr.companyName}.` : 'Awaiting contractor assignment.'
        } Estimated cost ${formatZar(directWo.estimatedCost)}.`,
        highlights: [
          { label: 'Status', value: directWo.status },
          { label: 'Priority', value: directWo.priority },
          { label: 'Estimate', value: formatZar(directWo.estimatedCost) },
        ],
        items: [
          {
            id: directWo.id,
            title: `${directWo.workOrderNumber} · ${directWo.title}`,
            subtitle: `${prop?.name ?? ''} · ${ctr?.companyName ?? 'Unassigned'} · Due ${directWo.dueDate}`,
            statusLabel: directWo.status,
            metric: formatZar(directWo.estimatedCost),
            action: linkedApproval && canAccessPage(roleId, 'my-approvals')
              ? { label: 'Approve Quote', kind: 'approve-item', targetId: linkedApproval.id, primary: true }
              : { label: 'Open Work Order', kind: 'navigate', page: 'work-order-details', entityId: directWo.id, primary: true },
          },
        ],
        primaryAction: { label: 'Open Work Order', kind: 'navigate', page: 'work-order-details', entityId: directWo.id, primary: true },
        followUpSuggestions: ['What needs my attention today?', 'Show contractors with best SLA', 'How much rent has been collected this month?'],
      };
    }

    return {
      query,
      category: 'Maintenance',
      headline: mentionedProperty
        ? `Maintenance Update — ${mentionedProperty.name}`
        : `Portfolio Maintenance Status (${openWos.length} Open)`,
      summary:
        openWos.length === 0
          ? `All maintenance work orders at ${scopeLabel} are currently completed or closed.`
          : `${openWos.length} open work order${openWos.length === 1 ? '' : 's'} at ${scopeLabel}${
              emergencyCount > 0 ? ` (${emergencyCount} emergency)` : ''
            }${pendingQuotes.length > 0 ? `, with ${pendingQuotes.length} awaiting quotation approval` : ''}.`,
      highlights: [
        { label: 'Open Jobs', value: String(openWos.length) },
        { label: 'Emergency', value: String(emergencyCount) },
        { label: 'Pending Approval', value: String(pendingQuotes.length) },
      ],
      items: openWos.slice(0, 4).map((wo) => {
        const prop = state.properties.find((p) => p.id === wo.propertyId);
        const ctr = state.contractors.find((c) => c.id === wo.contractorId);
        const pendingApr = state.approvals.find((a) => a.linkedEntityId === wo.id && a.status === 'Pending');
        return {
          id: wo.id,
          title: `${wo.workOrderNumber} · ${wo.title}`,
          subtitle: `${prop?.name ?? ''} · ${ctr?.companyName ?? 'Unassigned'} · ${wo.status}`,
          statusLabel: wo.priority,
          metric: formatZar(wo.estimatedCost),
          action:
            pendingApr && hasPermission(roleId, 'approve_quotations')
              ? { label: 'Approve Now', kind: 'approve-item', targetId: pendingApr.id, primary: true }
              : { label: 'Open Job', kind: 'navigate', page: 'work-order-details', entityId: wo.id },
        };
      }),
      primaryAction: { label: 'Open Maintenance', kind: 'navigate', page: 'work-order-register', primary: true },
      followUpSuggestions: ['What needs my attention today?', 'How much rent has been collected this month?', 'Which leases expire soon?'],
    };
  }

  // 2. Finance: Arrears / Who owes rent / Unallocated EFT / Collection
  const isFinanceQuery = /\b(rent\w*|collect\w*|paid|payment\w*|arrear\w*|owe\w*|unalloc\w*|eft\w*|reconcil\w*|bank\w*|income|revenue|deposit\w*|balance\w*|debit\w*)/.test(q);
  if (isFinanceQuery) {
    if (!canFinance) {
      return {
        query,
        category: 'Finance',
        headline: 'Financial Access Restricted',
        summary: 'Your active role does not have permission to view portfolio rent collections, arrears, or tenant account balances.',
        items: [],
        followUpSuggestions: ["What's the maintenance update at The Meridian Precinct?", 'What needs my attention today?'],
      };
    }

    const asksArrears = /\b(arrear\w*|owe\w*|late|overdue|unpaid|default\w*|behind)/.test(q);
    const asksReconcile = /\b(unalloc\w*|reconcil\w*|eft\w*|bank\w*|settle\w*|match\w*)/.test(q);

    if (asksReconcile) {
      const queue = state.payments.filter(
        (p) => p.settlementStatus === 'Unallocated' || p.settlementStatus === 'Pending Bank Settlement'
      );
      const totalQueueAmt = queue.reduce((s, p) => s + (p.amount - p.allocatedAmount), 0);
      return {
        query,
        category: 'Finance',
        headline: `${queue.length} Payments Ready to Reconcile`,
        summary: `${formatZar(totalQueueAmt)} in incoming EFTs and pending settlements are waiting to be matched and confirmed before updating tenant balances.`,
        highlights: [
          { label: 'Unallocated EFTs', value: String(state.payments.filter((p) => p.settlementStatus === 'Unallocated').length) },
          { label: 'Pending Settlement', value: String(state.payments.filter((p) => p.settlementStatus === 'Pending Bank Settlement').length) },
          { label: 'Total Pending Value', value: formatCompactZar(totalQueueAmt) },
        ],
        items: queue.slice(0, 4).map((p) => ({
          id: p.id,
          title: `${p.reference} · ${p.bankReference}`,
          subtitle: `Received ${p.receivedDate} via ${p.method}`,
          statusLabel: p.settlementStatus,
          metric: formatZar(p.amount),
          action: canReconcile
            ? { label: 'Reconcile', kind: 'navigate', page: 'reconciliation-centre', primary: true }
            : { label: 'View Payments', kind: 'navigate', page: 'payment-register' },
        })),
        primaryAction: canReconcile
          ? { label: 'Match Payments', kind: 'navigate', page: 'reconciliation-centre', primary: true }
          : { label: 'View Payments', kind: 'navigate', page: 'payment-register', primary: true },
        followUpSuggestions: ['Who owes rent or is in arrears?', 'How much rent has been collected this month?', 'What needs my attention today?'],
      };
    }

    if (asksArrears) {
      const arrearsTenants = state.tenants
        .filter((t) => t.accountBalance > 0 && (!mentionedProperty || t.currentPropertyId === mentionedProperty.id))
        .sort((a, b) => b.accountBalance - a.accountBalance);
      const totalOwed = arrearsTenants.reduce((s, t) => s + t.accountBalance, 0);

      return {
        query,
        category: 'Finance',
        headline: `${arrearsTenants.length} Tenants in Arrears (${formatZar(totalOwed)})`,
        summary: mentionedProperty
          ? `${arrearsTenants.length} accounts at ${mentionedProperty.name} carry an overdue balance totalling ${formatZar(totalOwed)}.`
          : `${arrearsTenants.length} active tenant accounts currently carry overdue rent totalling ${formatZar(totalOwed)}. Top overdue accounts are prioritised below.`,
        highlights: [
          { label: 'Total Arrears', value: formatCompactZar(totalOwed) },
          { label: 'Overdue Accounts', value: String(arrearsTenants.length) },
          { label: 'Unallocated EFTs', value: formatCompactZar(intel.unallocatedAmount) },
        ],
        items: arrearsTenants.slice(0, 4).map((t) => {
          const unit = state.units.find((u) => u.id === t.currentUnitId);
          const prop = state.properties.find((p) => p.id === t.currentPropertyId);
          return {
            id: t.id,
            title: `${canPii ? t.fullName : t.accountCode} · ${unit?.unitNumber ?? ''}`,
            subtitle: `${prop?.name ?? ''} · ${t.arrearsDays} days overdue`,
            statusLabel: t.paymentRating,
            metric: formatZar(t.accountBalance),
            action: canPii
              ? { label: 'Open Account', kind: 'navigate', page: 'tenant-profile', entityId: t.id }
              : { label: 'Arrears Queue', kind: 'navigate', page: 'arrears-management' },
          };
        }),
        primaryAction: { label: 'View Late Rent', kind: 'navigate', page: 'arrears-management', primary: true },
        followUpSuggestions: ['Show unallocated EFTs to reconcile', 'How much rent has been collected this month?', 'Which leases expire soon?'],
      };
    }

    // Default Finance: Rent collected overview
    return {
      query,
      category: 'Finance',
      headline: `${intel.collectionEfficiencyPct}% of December Rent Collected`,
      summary: `${formatZar(intel.settledCollectedRent)} settled and confirmed out of ${formatZar(intel.billedRentalIncome)} billed across ${intel.occupiedUnits} occupied apartments. ${formatZar(intel.unallocatedAmount)} in incoming EFTs are ready to reconcile.`,
      highlights: [
        { label: 'Settled Rent', value: formatCompactZar(intel.settledCollectedRent) },
        { label: 'Collection Rate', value: `${intel.collectionEfficiencyPct}%` },
        { label: 'Total Arrears', value: formatCompactZar(intel.totalArrears) },
      ],
      items: intel.propertyRows.slice(0, 4).map((row) => ({
        id: row.propertyId,
        title: row.propertyName,
        subtitle: `${row.occupiedUnits}/${row.totalUnits} occupied · ${row.collectionEfficiencyPct}% collected`,
        statusLabel: row.collectionEfficiencyPct >= 88 ? 'On Track' : 'Action Required',
        metric: formatCompactZar(row.collectedRent),
        action: { label: 'View Property', kind: 'navigate', page: 'property-profile', entityId: row.propertyId },
      })),
      primaryAction: canReconcile
        ? { label: 'Match Payments', kind: 'navigate', page: 'reconciliation-centre', primary: true }
        : { label: 'View Payments', kind: 'navigate', page: 'finance-overview', primary: true },
      followUpSuggestions: ['Who owes rent or is in arrears?', 'Show unallocated EFTs to reconcile', "What's the maintenance update at The Meridian Precinct?"],
    };
  }

  // 3. Leasing & Expiries / Vacancies
  const isLeaseQuery = /\b(lease\w*|renew\w*|expir\w*|escalat\w*|vacan\w*|empty|available|move)/.test(q);
  if (isLeaseQuery) {
    const asksVacant = /\b(vacan\w*|empty|available)/.test(q);
    if (asksVacant) {
      const vacant = state.units.filter(
        (u) => u.status === 'Vacant' && scoped.propertyIds.has(u.propertyId) && (!mentionedProperty || u.propertyId === mentionedProperty.id)
      );
      return {
        query,
        category: 'Properties',
        headline: `${vacant.length} Vacant Units Ready to Let`,
        summary: `Portfolio occupancy is ${intel.occupancyRatePct}% (${intel.occupiedUnits} of ${intel.totalUnits} apartments occupied). Filling these ${vacant.length} vacant units unlocks ${formatZar(vacant.reduce((s, u) => s + u.marketRent, 0))}/mo in rental income.`,
        highlights: [
          { label: 'Occupancy', value: `${intel.occupancyRatePct}%` },
          { label: 'Vacant Units', value: String(vacant.length) },
          { label: 'Monthly Upside', value: formatCompactZar(vacant.reduce((s, u) => s + u.marketRent, 0)) },
        ],
        items: vacant.slice(0, 4).map((u) => {
          const prop = state.properties.find((p) => p.id === u.propertyId);
          return {
            id: u.id,
            title: `Unit ${u.unitNumber} · ${u.unitType}`,
            subtitle: `${prop?.name ?? ''} · Vacant ${u.daysVacant} days`,
            statusLabel: 'Vacant',
            metric: `${formatZar(u.marketRent)}/mo`,
            action: canAccessPage(roleId, 'create-lease')
              ? { label: 'Create Lease', kind: 'navigate', page: 'create-lease', primary: true }
              : { label: 'View Unit', kind: 'navigate', page: 'unit-profile', entityId: u.id },
          };
        }),
        primaryAction: { label: 'View Apartments', kind: 'navigate', page: 'unit-register', primary: true },
        followUpSuggestions: ['Which leases expire soon?', 'How much rent has been collected this month?', 'What needs my attention today?'],
      };
    }

    const expiring = state.leases.filter(
      (l) =>
        scoped.propertyIds.has(l.propertyId) &&
        (l.status === 'Expiring Soon' || l.status === 'Renewal Offered') &&
        (!mentionedProperty || l.propertyId === mentionedProperty.id)
    );
    return {
      query,
      category: 'Leasing',
      headline: `${expiring.length} Leases in Renewal Window`,
      summary: `${expiring.filter((l) => l.renewalStatus === 'Offer Pending').length} leases still need renewal offers sent ahead of January/February 2027 expiry dates.`,
      highlights: [
        { label: 'Expiring / Renewing', value: String(expiring.length) },
        { label: 'Offers Pending', value: String(expiring.filter((l) => l.renewalStatus === 'Offer Pending').length) },
        { label: 'Offers Sent', value: String(expiring.filter((l) => l.renewalStatus === 'Offer Sent').length) },
      ],
      items: expiring.slice(0, 4).map((l) => {
        const unit = state.units.find((u) => u.id === l.unitId);
        const tenant = state.tenants.find((t) => t.id === l.tenantId);
        return {
          id: l.id,
          title: `${unit?.unitNumber ?? l.leaseNumber} · ${canPii ? tenant?.fullName ?? '' : l.leaseNumber}`,
          subtitle: `Expires ${l.endDate} · ${l.escalationRatePct}% escalation`,
          statusLabel: l.renewalStatus === 'Offer Sent' ? 'Offer Sent' : 'Expiring Soon',
          metric: `${formatZar(l.monthlyRent)}/mo`,
          action:
            l.renewalStatus === 'Offer Pending' && canAccessPage(roleId, 'lease-renewals')
              ? { label: 'Send Offer', kind: 'send-renewal', targetId: l.id, primary: true }
              : { label: 'View Lease', kind: 'navigate', page: 'lease-profile', entityId: l.id },
        };
      }),
      primaryAction: { label: 'Open Lease Renewals', kind: 'navigate', page: 'lease-renewals', primary: true },
      followUpSuggestions: ['Show vacant units ready to let', 'How much rent has been collected this month?', 'What needs my attention today?'],
    };
  }

  // 4. Specific Tenant / Unit / Property Lookup
  if (canPii) {
    const matchedTenant = state.tenants.find(
      (t) =>
        t.fullName.toLowerCase().includes(q) ||
        t.accountCode.toLowerCase().includes(q)
    );
    if (matchedTenant) {
      const unit = state.units.find((u) => u.id === matchedTenant.currentUnitId);
      const prop = state.properties.find((p) => p.id === matchedTenant.currentPropertyId);
      return {
        query,
        category: 'Tenants',
        headline: `${matchedTenant.fullName} (${matchedTenant.accountCode})`,
        summary: `${matchedTenant.status} resident at ${prop?.name ?? ''} — Unit ${unit?.unitNumber ?? 'Unassigned'}. Payment rating: ${matchedTenant.paymentRating}. ${
          matchedTenant.accountBalance > 0
            ? `Current overdue balance: ${formatZar(matchedTenant.accountBalance)} (${matchedTenant.arrearsDays} days).`
            : 'Account is paid up to date.'
        }`,
        highlights: [
          { label: 'Unit', value: unit?.unitNumber ?? '—' },
          { label: 'Balance', value: formatZar(matchedTenant.accountBalance) },
          { label: 'Rating', value: matchedTenant.paymentRating },
        ],
        items: [
          {
            id: matchedTenant.id,
            title: matchedTenant.fullName,
            subtitle: `${prop?.name ?? ''} · ${matchedTenant.phone} · ${matchedTenant.email}`,
            statusLabel: matchedTenant.status,
            metric: formatZar(matchedTenant.accountBalance),
            action: { label: 'Open Tenant Profile', kind: 'navigate', page: 'tenant-profile', entityId: matchedTenant.id, primary: true },
          },
        ],
        primaryAction: { label: 'Open Tenant Profile', kind: 'navigate', page: 'tenant-profile', entityId: matchedTenant.id, primary: true },
        followUpSuggestions: ['Who owes rent or is in arrears?', 'Which leases expire soon?', 'What needs my attention today?'],
      };
    }
  }

  const matchedUnit = state.units.find((u) => q.includes(u.unitNumber.toLowerCase()));
  if (matchedUnit && canAccessPage(roleId, 'unit-profile')) {
    const prop = state.properties.find((p) => p.id === matchedUnit.propertyId);
    const tenant = state.tenants.find((t) => t.id === matchedUnit.currentTenantId);
    return {
      query,
      category: 'Properties',
      headline: `Unit ${matchedUnit.unitNumber} — ${prop?.name ?? ''}`,
      summary: `${matchedUnit.unitType} (${matchedUnit.sqm}m², Floor ${matchedUnit.floor}) is currently ${matchedUnit.status} at ${formatZar(matchedUnit.currentRent)}/mo.${
        tenant && canPii ? ` Occupied by ${tenant.fullName}.` : ''
      }`,
      highlights: [
        { label: 'Status', value: matchedUnit.status },
        { label: 'Monthly Rent', value: formatZar(matchedUnit.currentRent) },
        { label: 'Type', value: matchedUnit.unitType },
      ],
      items: [
        {
          id: matchedUnit.id,
          title: `Unit ${matchedUnit.unitNumber} · ${matchedUnit.unitType}`,
          subtitle: `${prop?.name ?? ''} · ${tenant && canPii ? tenant.fullName : matchedUnit.status}`,
          statusLabel: matchedUnit.status,
          metric: `${formatZar(matchedUnit.currentRent)}/mo`,
          action: { label: 'Open Unit Profile', kind: 'navigate', page: 'unit-profile', entityId: matchedUnit.id, primary: true },
        },
      ],
      primaryAction: { label: 'Open Unit Profile', kind: 'navigate', page: 'unit-profile', entityId: matchedUnit.id, primary: true },
      followUpSuggestions: ["What's the maintenance update at The Meridian Precinct?", 'Show vacant units ready to let', 'What needs my attention today?'],
    };
  }

  if (mentionedProperty && canAccessPage(roleId, 'property-profile')) {
    const row = intel.propertyRows.find((r) => r.propertyId === mentionedProperty.id);
    const propWos = state.workOrders.filter((w) => w.propertyId === mentionedProperty.id && w.status !== 'Completed' && w.status !== 'Closed');
    return {
      query,
      category: 'Properties',
      headline: `${mentionedProperty.name} (${mentionedProperty.suburb}, ${mentionedProperty.city})`,
      summary: `${row?.occupiedUnits ?? 0} of ${row?.totalUnits ?? 0} units occupied (${row?.occupancyPct ?? 0}%). ${
        canFinance ? `${row?.collectionEfficiencyPct ?? 0}% of December rent collected (${formatCompactZar(row?.collectedRent ?? 0)}). ` : ''
      }${propWos.length} open maintenance work order${propWos.length === 1 ? '' : 's'}.`,
      highlights: [
        { label: 'Occupancy', value: `${row?.occupancyPct ?? 0}%` },
        ...(canFinance ? [{ label: 'Collected', value: `${row?.collectionEfficiencyPct ?? 0}%` }] : []),
        { label: 'Open Jobs', value: String(propWos.length) },
      ],
      items: propWos.slice(0, 3).map((wo) => ({
        id: wo.id,
        title: `${wo.workOrderNumber} · ${wo.title}`,
        subtitle: `${wo.category} · ${wo.status}`,
        statusLabel: wo.priority,
        metric: formatZar(wo.estimatedCost),
        action: { label: 'Open Job', kind: 'navigate', page: 'work-order-details', entityId: wo.id },
      })),
      primaryAction: { label: 'Open Property Profile', kind: 'navigate', page: 'property-profile', entityId: mentionedProperty.id, primary: true },
      followUpSuggestions: [`What's the maintenance update at ${mentionedProperty.name}?`, 'Who owes rent or is in arrears?', 'Which leases expire soon?'],
    };
  }

  // 5. Default: "What needs my attention today?" / Priority Briefing
  const pendingApprovals = state.approvals.filter((a) => a.status === 'Pending' && scoped.propertyIds.has(a.propertyId));
  const urgentWos = state.workOrders.filter(
    (w) =>
      (isContractor ? w.contractorId === activeUser?.contractorId : scoped.propertyIds.has(w.propertyId)) &&
      (w.priority === 'Emergency' || w.priority === 'Urgent') &&
      w.status !== 'Completed' &&
      w.status !== 'Closed'
  );
  const unallocatedCount = state.payments.filter((p) => p.settlementStatus === 'Unallocated').length;

  const items: AssistantItem[] = [];
  if (pendingApprovals.length > 0 && canAccessPage(roleId, 'my-approvals')) {
    const topApr = pendingApprovals[0];
    items.push({
      id: topApr.id,
      title: `Approve: ${topApr.title}`,
      subtitle: `${topApr.approvalRef} · ${topApr.type} awaiting sign-off`,
      statusLabel: 'Pending',
      metric: formatZar(topApr.amount),
      action: { label: 'Approve Now', kind: 'approve-item', targetId: topApr.id, primary: true },
    });
  }
  if (canReconcile && unallocatedCount > 0) {
    items.push({
      id: 'reconcile-shortcut',
      title: `Reconcile ${unallocatedCount} unallocated December EFT deposits`,
      subtitle: `${formatZar(intel.unallocatedAmount)} waiting for bank settlement confirmation`,
      statusLabel: 'Action Required',
      metric: formatCompactZar(intel.unallocatedAmount),
      action: { label: 'Reconcile', kind: 'navigate', page: 'reconciliation-centre', primary: true },
    });
  }
  urgentWos.slice(0, 2).forEach((wo) => {
    const prop = state.properties.find((p) => p.id === wo.propertyId);
    items.push({
      id: wo.id,
      title: `${wo.workOrderNumber} · ${wo.title}`,
      subtitle: `${prop?.name ?? ''} · ${wo.status}`,
      statusLabel: wo.priority,
      metric: formatZar(wo.estimatedCost),
      action: { label: 'Inspect Job', kind: 'navigate', page: 'work-order-details', entityId: wo.id },
    });
  });

  return {
    query,
    category: 'Portfolio Summary',
    headline: 'Your Priority Action Briefing',
    summary: isContractor
      ? `You have ${urgentWos.length} priority work order${urgentWos.length === 1 ? '' : 's'} assigned to your company today.`
      : `Across ${intel.totalUnits} apartments (${intel.occupancyRatePct}% occupied): ${pendingApprovals.length} approvals pending, ${urgentWos.length} urgent maintenance jobs${
          canReconcile ? `, and ${unallocatedCount} EFTs ready to reconcile` : ''
        }.`,
    highlights: [
      { label: 'Units', value: String(intel.totalUnits) },
      { label: 'Occupancy', value: `${intel.occupancyRatePct}%` },
      ...(canFinance ? [{ label: 'Collected', value: `${intel.collectionEfficiencyPct}%` }] : []),
      { label: 'Approvals', value: String(pendingApprovals.length) },
    ],
    items,
    primaryAction: canReconcile
      ? { label: 'Match Payments', kind: 'navigate', page: 'reconciliation-centre', primary: true }
      : { label: 'Open Maintenance', kind: 'navigate', page: 'work-order-register', primary: true },
    followUpSuggestions: [
      "What's the maintenance update at The Meridian Precinct?",
      'How much rent has been collected this month?',
      'Who owes rent or is in arrears?',
    ],
  };
}
