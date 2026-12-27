import { computePortfolioIntelligence, getScopedPortfolio } from './analyticsEngine';
import { computeTicketAgeDays, formatCompactZar, formatTicketAge, formatZar } from './service';
import {
  Announcement,
  DomainEvent,
  EnterpriseState,
  PageId,
  Payment,
  RoleId,
  WorkOrder,
} from './types';

export interface RoleHubProfile {
  roleId: RoleId;
  employeeId: string;
  shortLabel: string;
  hubTitle: string;
  approvalLimitZar: number;
  scopeBadge: string;
  defaultLandingPage: PageId;
}

export const DEMO_ROLE_HUBS: RoleHubProfile[] = [
  {
    roleId: 'property_manager',
    employeeId: 'emp-pm-1',
    shortLabel: 'Property Manager',
    hubTitle: 'Property Operations Hub',
    approvalLimitZar: 20000,
    scopeBadge: 'Assigned Buildings · Limit R20,000',
    defaultLandingPage: 'home-dashboard',
  },
  {
    roleId: 'finance_manager',
    employeeId: 'emp-fin-1',
    shortLabel: 'Finance / AP',
    hubTitle: 'Finance & Treasury Hub',
    approvalLimitZar: 50000,
    scopeBadge: 'All 6 Buildings · Limit R50,000',
    defaultLandingPage: 'home-dashboard',
  },
  {
    roleId: 'maintenance_manager',
    employeeId: 'emp-maint-1',
    shortLabel: 'Maintenance',
    hubTitle: 'Maintenance Dispatch Hub',
    approvalLimitZar: 10000,
    scopeBadge: 'All 6 Buildings · Limit R10,000',
    defaultLandingPage: 'home-dashboard',
  },
  {
    roleId: 'property_owner',
    employeeId: 'emp-own-1',
    shortLabel: 'Owner / Asset',
    hubTitle: 'Owner & Asset Hub',
    approvalLimitZar: Number.POSITIVE_INFINITY,
    scopeBadge: 'Owned Portfolio · Unlimited Authority',
    defaultLandingPage: 'home-dashboard',
  },
  {
    roleId: 'external_contractor',
    employeeId: 'emp-ext-1',
    shortLabel: 'Vendor',
    hubTitle: 'Vendor Work Order Hub',
    approvalLimitZar: 0,
    scopeBadge: 'Assigned Work Orders Only',
    defaultLandingPage: 'home-dashboard',
  },
];

export const ROLE_APPROVAL_LIMITS: Record<RoleId, number> = {
  portfolio_executive: Number.POSITIVE_INFINITY,
  administrator: Number.POSITIVE_INFINITY,
  property_owner: Number.POSITIVE_INFINITY,
  finance_manager: 50000,
  property_manager: 20000,
  maintenance_manager: 10000,
  building_supervisor: 2500,
  external_contractor: 0,
};

export function getRoleApprovalLimit(roleId: RoleId): number {
  return ROLE_APPROVAL_LIMITS[roleId] ?? 0;
}

export function formatRoleName(roleId: RoleId): string {
  switch (roleId) {
    case 'portfolio_executive':
      return 'Portfolio Executive';
    case 'finance_manager':
      return 'Finance / AP';
    case 'property_manager':
      return 'Property Manager';
    case 'maintenance_manager':
      return 'Maintenance Coordinator';
    case 'building_supervisor':
      return 'Building Supervisor';
    case 'administrator':
      return 'Administrator';
    case 'external_contractor':
      return 'Vendor';
    case 'property_owner':
      return 'Owner / Asset Mgr';
  }
}

export interface ApprovalEvaluation {
  canApprove: boolean;
  limitZar: number;
  nextOwnerRole: RoleId;
  blockerLabel: string;
  policyLabel: string;
}

export function evaluateApprovalAuthority(roleId: RoleId, amountZar: number): ApprovalEvaluation {
  const limitZar = getRoleApprovalLimit(roleId);
  if (amountZar <= limitZar) {
    const policyLabel = Number.isFinite(limitZar)
      ? `Within ${formatRoleName(roleId)} limit (${formatZar(limitZar)})`
      : 'Unlimited approval authority';
    return {
      canApprove: true,
      limitZar,
      nextOwnerRole: roleId,
      blockerLabel: 'Ready for your sign-off',
      policyLabel,
    };
  }

  const nextOwnerRole: RoleId =
    amountZar > 50000
      ? 'portfolio_executive'
      : amountZar > 20000
      ? 'finance_manager'
      : 'property_manager';

  const limitDisplay = limitZar > 0 ? formatCompactZar(limitZar) : 'R0';
  return {
    canApprove: false,
    limitZar,
    nextOwnerRole,
    blockerLabel: `Exceeds ${limitDisplay} limit → routed to ${formatRoleName(nextOwnerRole)}`,
    policyLabel: `Authority limit ${limitDisplay} exceeded`,
  };
}

export interface RoleQueueItem {
  id: string;
  category: 'Payment' | 'Approval' | 'Maintenance' | 'Lease' | 'Opportunity' | 'Expense';
  urgency: 'critical' | 'warning' | 'normal';
  whatHappened: string;
  buildingUnit: string;
  amountLabel?: string;
  ageLabel: string;
  whyInMyQueue: string;
  nextOwner: string;
  blockerLabel?: string;
  primaryActionLabel: string;
  secondaryActions: Array<{ label: string; page: PageId; entityId?: string }>;
  actionKind:
    | 'approve-item'
    | 'approve-quote'
    | 'match-payment'
    | 'send-renewal'
    | 'mark-fixed'
    | 'approve-expense'
    | 'navigate';
  targetId?: string;
  secondaryTargetId?: string;
  linkedPage: PageId;
  linkedEntityId?: string;
  agentBadge?: string;
  canExecuteDirectly: boolean;
}

export interface OperationalSignal {
  tone: 'amber' | 'navy';
  headline: string;
  detail: string;
  actionLabel: string;
  targetPage: PageId;
  targetEntityId?: string;
}

export function buildOperationalSignal(state: EnterpriseState, roleId: RoleId): OperationalSignal {
  const scoped = getScopedPortfolio(state);
  const proposals = buildPaymentProposals(state);
  const unalloc = proposals.filter((p) => p.payment.settlementStatus === 'Unallocated');
  const highConf = unalloc.filter((p) => p.confidencePct >= 88);
  const unallocSum = unalloc.reduce((s, p) => s + (p.payment.amount - p.payment.allocatedAmount), 0);

  if (roleId === 'external_contractor') {
    const activeUser = state.employees.find((e) => e.id === state.activeUserId);
    const assigned = state.workOrders.filter(
      (w) => w.contractorId === activeUser?.contractorId && w.status !== 'Completed' && w.status !== 'Closed'
    );
    return {
      tone: 'amber',
      headline: `${assigned.length} assigned work order${assigned.length === 1 ? '' : 's'} active`,
      detail: 'Update job status, submit quotes, or upload completion proof.',
      actionLabel: 'Open Work Orders',
      targetPage: 'work-order-register',
    };
  }

  if (roleId === 'maintenance_manager') {
    const openWos = state.workOrders.filter(
      (w) => scoped.propertyIds.has(w.propertyId) && w.status !== 'Completed' && w.status !== 'Closed'
    );
    const over7 = openWos.filter((w) => computeTicketAgeDays(w.createdAt) >= 7);
    const quotesWaiting = openWos.reduce((s, w) => s + w.quotations.filter((q) => q.status === 'Submitted').length, 0);
    return {
      tone: 'amber',
      headline: `${openWos.length} open maintenance tickets — ${over7.length} open 7+ days — ${quotesWaiting} quotes waiting`,
      detail: 'Emergency and aged tickets are prioritised at the top of your dispatch queue.',
      actionLabel: 'Open Maintenance',
      targetPage: 'work-order-register',
    };
  }

  if (roleId === 'property_owner') {
    const intel = computePortfolioIntelligence(state);
    const totalUpside = intel.opportunities.reduce((s, o) => s + o.impactZarAnnual, 0);
    return {
      tone: 'amber',
      headline: `${intel.opportunities.length} portfolio opportunities — ${formatCompactZar(totalUpside)} annualised upside`,
      detail: `${intel.vacantUnits} available apartments · ${intel.collectionEfficiencyPct}% rent collected`,
      actionLabel: 'Review Opportunities',
      targetPage: 'opportunity-centre',
    };
  }

  if (unalloc.length > 0 && (roleId === 'finance_manager' || roleId === 'portfolio_executive' || roleId === 'administrator' || roleId === 'property_manager')) {
    return {
      tone: 'amber',
      headline: `${unalloc.length} bank payments waiting — ${formatCompactZar(unallocSum)} — ${highConf.length} high-confidence matches`,
      detail: 'Smart Payment Matching prepared tenant allocations for your 1-click confirmation.',
      actionLabel: roleId === 'property_manager' ? 'View Payments' : 'Match Payments',
      targetPage: roleId === 'property_manager' ? 'finance-overview' : 'reconciliation-centre',
    };
  }

  const expiring = state.leases.filter(
    (l) => scoped.propertyIds.has(l.propertyId) && l.status === 'Expiring Soon'
  );
  return {
    tone: 'navy',
    headline: `${expiring.length} leases expiring soon across ${scoped.properties.length} buildings`,
    detail: 'Renewal offers are staged and ready for batch dispatch.',
    actionLabel: 'Review Renewals',
    targetPage: 'lease-renewals',
  };
}

export function buildRoleActionQueue(state: EnterpriseState, roleId: RoleId): RoleQueueItem[] {
  const activeUser = state.employees.find((e) => e.id === state.activeUserId);
  const scoped = getScopedPortfolio(state);
  const items: RoleQueueItem[] = [];
  const limit = getRoleApprovalLimit(roleId);

  // 1. VENDOR HUB — strictly isolated to assigned work orders only
  if (roleId === 'external_contractor') {
    const assignedWos = state.workOrders
      .filter((w) => w.contractorId === activeUser?.contractorId && w.status !== 'Completed' && w.status !== 'Closed')
      .sort((a, b) => computeTicketAgeDays(b.createdAt) - computeTicketAgeDays(a.createdAt));

    for (const wo of assignedWos) {
      const prop = state.properties.find((p) => p.id === wo.propertyId);
      const unit = wo.unitId ? state.units.find((u) => u.id === wo.unitId) : undefined;
      const isInProgress = wo.status === 'In Progress' || wo.status === 'Scheduled';
      items.push({
        id: `q-wo-${wo.id}`,
        category: 'Maintenance',
        urgency: wo.priority === 'Emergency' ? 'critical' : 'warning',
        whatHappened: `${wo.workOrderNumber} · ${wo.title}`,
        buildingUnit: `${prop?.name ?? ''}${unit ? ` · ${unit.unitNumber}` : ''}`,
        amountLabel: formatZar(wo.approvedAmount ?? wo.estimatedCost),
        ageLabel: formatTicketAge(wo.createdAt),
        whyInMyQueue: 'Assigned to your company · Vendor scope',
        nextOwner: isInProgress ? 'Property Manager (Verification)' : 'Maintenance Coordinator (Quote Approval)',
        blockerLabel: wo.status === 'Pending Approval' ? 'Awaiting quote sign-off' : undefined,
        primaryActionLabel: wo.status === 'In Progress' ? 'Mark Fixed' : 'Open Job',
        secondaryActions: [{ label: 'View Work Order', page: 'work-order-details', entityId: wo.id }],
        actionKind: wo.status === 'In Progress' ? 'mark-fixed' : 'navigate',
        targetId: wo.id,
        linkedPage: 'work-order-details',
        linkedEntityId: wo.id,
        canExecuteDirectly: true,
      });
    }
    return items;
  }

  // 2. OWNER / ASSET MANAGER HUB — Opportunities + Executive Approvals + Vacancy Cost
  if (roleId === 'property_owner') {
    const intel = computePortfolioIntelligence(state);
    for (const opp of intel.opportunities.slice(0, 4)) {
      items.push({
        id: `q-opp-${opp.id}`,
        category: 'Opportunity',
        urgency: opp.impactZarAnnual >= 120000 ? 'warning' : 'normal',
        whatHappened: opp.title,
        buildingUnit: opp.category,
        amountLabel: `${formatCompactZar(opp.impactZarAnnual)}/yr`,
        ageLabel: 'Live Signal',
        whyInMyQueue: 'Owner / Asset Manager portfolio return decision',
        nextOwner: 'Property Manager (Execution)',
        primaryActionLabel:
          opp.category === 'Vacancy Reduction'
            ? 'Start Leasing'
            : opp.category === 'Rental Optimisation'
            ? 'Apply Escalation'
            : opp.category === 'Maintenance Cost'
            ? 'Review Spend'
            : 'Review Action',
        secondaryActions: [{ label: 'Open Report', page: opp.linkedPage, entityId: opp.linkedEntityId }],
        actionKind: 'navigate',
        linkedPage: opp.linkedPage,
        linkedEntityId: opp.linkedEntityId,
        canExecuteDirectly: true,
      });
    }

    const pendingAprs = state.approvals.filter((a) => a.status === 'Pending' && scoped.propertyIds.has(a.propertyId));
    for (const apr of pendingAprs.slice(0, 2)) {
      const prop = state.properties.find((p) => p.id === apr.propertyId);
      items.push({
        id: `q-apr-${apr.id}`,
        category: 'Approval',
        urgency: 'warning',
        whatHappened: apr.title.replace(/^WO-\d+-\d+\s*·\s*/, ''),
        buildingUnit: prop?.name ?? 'Portfolio',
        amountLabel: formatZar(apr.amount),
        ageLabel: formatTicketAge(apr.submittedAt),
        whyInMyQueue: `Above PM threshold · Owner approval authority`,
        nextOwner: 'Maintenance / Finance (Execution)',
        primaryActionLabel: 'Approve',
        secondaryActions: [{ label: 'Inspect Record', page: apr.linkedPage, entityId: apr.linkedEntityId }],
        actionKind: 'approve-item',
        targetId: apr.id,
        linkedPage: apr.linkedPage,
        linkedEntityId: apr.linkedEntityId,
        canExecuteDirectly: true,
      });
    }
    return items.slice(0, 6);
  }

  // 3. FINANCE / AP HUB — Payment Matching, Invoices Pending Approval, Over-Limit Quotes
  if (roleId === 'finance_manager') {
    const proposals = buildPaymentProposals(state).filter(
      (p) => p.payment.settlementStatus === 'Unallocated' || p.payment.settlementStatus === 'Pending Bank Settlement'
    );
    for (const propItem of proposals.slice(0, 3)) {
      const remaining = propItem.payment.amount - propItem.payment.allocatedAmount;
      items.push({
        id: `q-pay-${propItem.payment.id}`,
        category: 'Payment',
        urgency: propItem.confidencePct < 80 ? 'critical' : 'warning',
        whatHappened: `${propItem.payment.bankReference} → ${propItem.proposedTenantName ?? 'Unidentified Deposit'}`,
        buildingUnit: `${propItem.proposedBuildingName ?? 'Portfolio'}${propItem.proposedUnitNumber ? ` · ${propItem.proposedUnitNumber}` : ''}`,
        amountLabel: formatZar(remaining),
        ageLabel: formatTicketAge(propItem.payment.receivedDate),
        whyInMyQueue: 'Finance / AP reconciliation queue',
        nextOwner: 'Tenant Ledger (Settled & Confirmed)',
        blockerLabel: propItem.exceptionNote,
        primaryActionLabel: propItem.proposedChargeId ? 'Match' : 'Review',
        secondaryActions: [{ label: 'Open Matcher', page: 'reconciliation-centre' }],
        actionKind: propItem.proposedChargeId ? 'match-payment' : 'navigate',
        targetId: propItem.payment.id,
        secondaryTargetId: propItem.proposedChargeId,
        linkedPage: 'reconciliation-centre',
        agentBadge: propItem.proposedChargeId ? `Agent ${propItem.confidencePct}% match` : undefined,
        canExecuteDirectly: Boolean(propItem.proposedChargeId),
      });
    }

    const pendingExpenses = state.expenses.filter((e) => e.status === 'Pending Approval');
    for (const exp of pendingExpenses.slice(0, 2)) {
      const prop = state.properties.find((p) => p.id === exp.propertyId);
      items.push({
        id: `q-exp-${exp.id}`,
        category: 'Expense',
        urgency: 'warning',
        whatHappened: `${exp.invoiceNumber} · ${exp.supplierName}`,
        buildingUnit: `${prop?.name ?? ''} · ${exp.category}`,
        amountLabel: formatZar(exp.amount),
        ageLabel: formatTicketAge(exp.invoiceDate),
        whyInMyQueue: `Supplier invoice pending AP sign-off (Limit ${formatCompactZar(limit)})`,
        nextOwner: 'EFT Payment Batch',
        primaryActionLabel: 'Approve Invoice',
        secondaryActions: [{ label: 'View Expenses', page: 'expenses' }],
        actionKind: 'approve-expense',
        targetId: exp.id,
        linkedPage: 'expenses',
        agentBadge: 'Triaged by Invoice Agent',
        canExecuteDirectly: true,
      });
    }

    const financeAprs = state.approvals.filter((a) => a.status === 'Pending' && (a.approverRole === 'finance_manager' || a.amount > 20000));
    for (const apr of financeAprs.slice(0, 2)) {
      const prop = state.properties.find((p) => p.id === apr.propertyId);
      const auth = evaluateApprovalAuthority(roleId, apr.amount);
      items.push({
        id: `q-apr-${apr.id}`,
        category: 'Approval',
        urgency: 'warning',
        whatHappened: apr.title.replace(/^WO-\d+-\d+\s*·\s*/, ''),
        buildingUnit: prop?.name ?? 'Portfolio',
        amountLabel: formatZar(apr.amount),
        ageLabel: formatTicketAge(apr.submittedAt),
        whyInMyQueue: auth.policyLabel,
        nextOwner: auth.canApprove ? 'Maintenance / Leasing (Released)' : formatRoleName(auth.nextOwnerRole),
        blockerLabel: auth.canApprove ? undefined : auth.blockerLabel,
        primaryActionLabel: auth.canApprove ? 'Approve' : 'Inspect',
        secondaryActions: [{ label: 'Open Record', page: apr.linkedPage, entityId: apr.linkedEntityId }],
        actionKind: auth.canApprove ? 'approve-item' : 'navigate',
        targetId: apr.id,
        linkedPage: apr.linkedPage,
        linkedEntityId: apr.linkedEntityId,
        canExecuteDirectly: auth.canApprove,
      });
    }
    return items.slice(0, 6);
  }

  // 4. MAINTENANCE COORDINATOR HUB — Aged Tickets, Quotes & Approval Limit Routing
  if (roleId === 'maintenance_manager') {
    const openWos = state.workOrders
      .filter((w) => scoped.propertyIds.has(w.propertyId) && w.status !== 'Completed' && w.status !== 'Closed')
      .sort((a, b) => {
        const aEm = a.priority === 'Emergency' ? 0 : 1;
        const bEm = b.priority === 'Emergency' ? 0 : 1;
        if (aEm !== bEm) return aEm - bEm;
        return computeTicketAgeDays(b.createdAt) - computeTicketAgeDays(a.createdAt);
      });

    for (const wo of openWos.slice(0, 6)) {
      const prop = state.properties.find((p) => p.id === wo.propertyId);
      const unit = wo.unitId ? state.units.find((u) => u.id === wo.unitId) : undefined;
      const pendingQuote = wo.quotations.find((q) => q.status === 'Submitted');
      const amount = pendingQuote?.amount ?? wo.approvedAmount ?? wo.estimatedCost;
      const auth = evaluateApprovalAuthority(roleId, amount);
      const ageDays = computeTicketAgeDays(wo.createdAt);

      items.push({
        id: `q-wo-${wo.id}`,
        category: 'Maintenance',
        urgency: wo.priority === 'Emergency' || ageDays >= 7 ? 'critical' : 'warning',
        whatHappened: wo.title,
        buildingUnit: `${prop?.name ?? ''}${unit ? ` · ${unit.unitNumber}` : ''}`,
        amountLabel: formatZar(amount),
        ageLabel: formatTicketAge(wo.createdAt),
        whyInMyQueue: pendingQuote ? `Quote from ${pendingQuote.contractorName}` : `${wo.category} · ${wo.status}`,
        nextOwner: pendingQuote
          ? auth.canApprove
            ? 'Contractor (Booked)'
            : `${formatRoleName(auth.nextOwnerRole)} (Approval)`
          : wo.status === 'In Progress'
          ? 'Finance (Billing-Ready)'
          : 'Vendor (Quote)',
        blockerLabel: pendingQuote && !auth.canApprove ? auth.blockerLabel : undefined,
        primaryActionLabel:
          pendingQuote && auth.canApprove
            ? 'Approve Quote'
            : wo.status === 'In Progress'
            ? 'Mark Fixed'
            : 'Open',
        secondaryActions: [{ label: 'Inspect Ticket', page: 'work-order-details', entityId: wo.id }],
        actionKind:
          pendingQuote && auth.canApprove
            ? 'approve-quote'
            : wo.status === 'In Progress'
            ? 'mark-fixed'
            : 'navigate',
        targetId: wo.id,
        secondaryTargetId: pendingQuote?.id,
        linkedPage: 'work-order-details',
        linkedEntityId: wo.id,
        canExecuteDirectly: !pendingQuote || auth.canApprove,
      });
    }
    return items;
  }

  // 5. PROPERTY MANAGER / PORTFOLIO EXECUTIVE / ADMIN DEFAULT HUB
  const proposals = buildPaymentProposals(state).filter((p) => p.payment.settlementStatus === 'Unallocated');
  if (proposals.length > 0 && roleId !== 'property_manager') {
    const top = proposals[0];
    items.push({
      id: `q-pay-${top.payment.id}`,
      category: 'Payment',
      urgency: 'critical',
      whatHappened: `${top.payment.bankReference} → ${top.proposedTenantName ?? 'Unidentified EFT'}`,
      buildingUnit: `${top.proposedBuildingName ?? 'Portfolio'}${top.proposedUnitNumber ? ` · ${top.proposedUnitNumber}` : ''}`,
      amountLabel: formatZar(top.payment.amount - top.payment.allocatedAmount),
      ageLabel: formatTicketAge(top.payment.receivedDate),
      whyInMyQueue: `${proposals.length} bank deposits awaiting reconciliation`,
      nextOwner: 'Tenant Ledger (Settled)',
      primaryActionLabel: top.proposedChargeId ? 'Match' : 'Review',
      secondaryActions: [{ label: 'Open Payments Matcher', page: 'reconciliation-centre' }],
      actionKind: top.proposedChargeId ? 'match-payment' : 'navigate',
      targetId: top.payment.id,
      secondaryTargetId: top.proposedChargeId,
      linkedPage: 'reconciliation-centre',
      agentBadge: top.proposedChargeId ? `Agent ${top.confidencePct}% match` : undefined,
      canExecuteDirectly: Boolean(top.proposedChargeId),
    });
  }

  const pendingAprs = state.approvals.filter((a) => a.status === 'Pending' && scoped.propertyIds.has(a.propertyId));
  for (const apr of pendingAprs.slice(0, 2)) {
    const prop = state.properties.find((p) => p.id === apr.propertyId);
    const auth = evaluateApprovalAuthority(roleId, apr.amount);
    items.push({
      id: `q-apr-${apr.id}`,
      category: 'Approval',
      urgency: 'warning',
      whatHappened: apr.title.replace(/^WO-\d+-\d+\s*·\s*/, ''),
      buildingUnit: prop?.name ?? 'Portfolio',
      amountLabel: formatZar(apr.amount),
      ageLabel: formatTicketAge(apr.submittedAt),
      whyInMyQueue: auth.canApprove
        ? `${apr.type} · Within ${formatRoleName(roleId)} authority`
        : `${apr.type} · ${auth.blockerLabel}`,
      nextOwner: auth.canApprove ? 'Execution Team (Unlocked)' : formatRoleName(auth.nextOwnerRole),
      blockerLabel: auth.canApprove ? undefined : auth.blockerLabel,
      primaryActionLabel: auth.canApprove ? 'Approve' : 'Inspect',
      secondaryActions: [{ label: 'View Record', page: apr.linkedPage, entityId: apr.linkedEntityId }],
      actionKind: auth.canApprove ? 'approve-item' : 'navigate',
      targetId: apr.id,
      linkedPage: apr.linkedPage,
      linkedEntityId: apr.linkedEntityId,
      canExecuteDirectly: auth.canApprove,
    });
  }

  const openWos = state.workOrders
    .filter((w) => scoped.propertyIds.has(w.propertyId) && w.status !== 'Completed' && w.status !== 'Closed')
    .sort((a, b) => computeTicketAgeDays(b.createdAt) - computeTicketAgeDays(a.createdAt));

  for (const wo of openWos.slice(0, 2)) {
    const prop = state.properties.find((p) => p.id === wo.propertyId);
    const unit = wo.unitId ? state.units.find((u) => u.id === wo.unitId) : undefined;
    const pendingQuote = wo.quotations.find((q) => q.status === 'Submitted');
    const amount = pendingQuote?.amount ?? wo.estimatedCost;
    const auth = evaluateApprovalAuthority(roleId, amount);
    items.push({
      id: `q-wo-${wo.id}`,
      category: 'Maintenance',
      urgency: wo.priority === 'Emergency' || computeTicketAgeDays(wo.createdAt) >= 7 ? 'critical' : 'warning',
      whatHappened: wo.title,
      buildingUnit: `${prop?.name ?? ''}${unit ? ` · ${unit.unitNumber}` : ''}`,
      amountLabel: formatZar(amount),
      ageLabel: formatTicketAge(wo.createdAt),
      whyInMyQueue: pendingQuote ? `Quote submitted · ${wo.category}` : `${wo.priority} ticket · ${wo.status}`,
      nextOwner: pendingQuote && !auth.canApprove ? formatRoleName(auth.nextOwnerRole) : 'Contractor Dispatch',
      blockerLabel: pendingQuote && !auth.canApprove ? auth.blockerLabel : undefined,
      primaryActionLabel: pendingQuote && auth.canApprove ? 'Approve Quote' : 'Open',
      secondaryActions: [{ label: 'Open Ticket', page: 'work-order-details', entityId: wo.id }],
      actionKind: pendingQuote && auth.canApprove ? 'approve-quote' : 'navigate',
      targetId: wo.id,
      secondaryTargetId: pendingQuote?.id,
      linkedPage: 'work-order-details',
      linkedEntityId: wo.id,
      canExecuteDirectly: !pendingQuote || auth.canApprove,
    });
  }

  const expiringLeases = state.leases.filter(
    (l) => scoped.propertyIds.has(l.propertyId) && l.status === 'Expiring Soon' && l.renewalStatus === 'Offer Pending'
  );
  if (expiringLeases.length > 0) {
    const lease = expiringLeases[0];
    const tenant = state.tenants.find((t) => t.id === lease.tenantId);
    const unit = state.units.find((u) => u.id === lease.unitId);
    const prop = state.properties.find((p) => p.id === lease.propertyId);
    items.push({
      id: `q-lse-${lease.id}`,
      category: 'Lease',
      urgency: 'normal',
      whatHappened: `Renewal offer staged · ${tenant?.fullName ?? lease.leaseNumber}`,
      buildingUnit: `${prop?.name ?? ''} · ${unit?.unitNumber ?? ''}`,
      amountLabel: `${formatZar(lease.monthlyRent)}/mo`,
      ageLabel: `Ends ${lease.endDate}`,
      whyInMyQueue: `${expiringLeases.length} leases expiring within 60 days`,
      nextOwner: 'Tenant (Signature)',
      primaryActionLabel: 'Send Offer',
      secondaryActions: [{ label: 'Open Lease', page: 'lease-profile', entityId: lease.id }],
      actionKind: 'send-renewal',
      targetId: lease.id,
      linkedPage: 'lease-profile',
      linkedEntityId: lease.id,
      agentBadge: 'Prepped by Renewal Agent',
      canExecuteDirectly: true,
    });
  }

  return items.slice(0, 6);
}

export interface PaymentProposal {
  payment: Payment;
  proposedTenantId?: string;
  proposedTenantName?: string;
  proposedUnitNumber?: string;
  proposedBuildingName?: string;
  proposedChargeId?: string;
  confidencePct: number;
  reasoning: string;
  varianceZar: number;
  exceptionNote?: string;
  autoMatchedByAgent: boolean;
}

export function buildPaymentProposals(state: EnterpriseState): PaymentProposal[] {
  const scoped = getScopedPortfolio(state);
  const openCharges = state.charges.filter(
    (c) => scoped.propertyIds.has(c.propertyId) && c.status !== 'Paid'
  );

  return state.payments
    .filter((p) => !p.propertyId || scoped.propertyIds.has(p.propertyId))
    .map((payment, idx) => {
      const remaining = payment.amount - payment.allocatedAmount;
      const directTenant = payment.tenantId ? state.tenants.find((t) => t.id === payment.tenantId) : undefined;
      const matchingCharge =
        (directTenant ? openCharges.find((c) => c.tenantId === directTenant.id) : undefined) ??
        openCharges.find((c) => Math.abs((c.amountDue - c.amountAllocated) - remaining) <= 350) ??
        openCharges[idx % Math.max(1, openCharges.length)];

      const tenant = directTenant ?? (matchingCharge ? state.tenants.find((t) => t.id === matchingCharge.tenantId) : undefined);
      const unit = matchingCharge ? state.units.find((u) => u.id === matchingCharge.unitId) : undefined;
      const prop = matchingCharge ? state.properties.find((pr) => pr.id === matchingCharge.propertyId) : undefined;

      const chargeRemaining = matchingCharge ? matchingCharge.amountDue - matchingCharge.amountAllocated : remaining;
      const varianceZar = remaining - chargeRemaining;

      const isFailed = payment.settlementStatus === 'Failed / Returned';
      const isException = payment.settlementStatus === 'Exception Logged';
      const isSettled = payment.settlementStatus === 'Settled & Confirmed';

      const confidencePct = isFailed
        ? 0
        : isException
        ? 46
        : directTenant && Math.abs(varianceZar) === 0
        ? 98
        : Math.abs(varianceZar) <= 250
        ? 92
        : 76;

      const reasoning = isFailed
        ? 'Bank returned debit order — cannot settle'
        : isException
        ? payment.exceptionReason || 'Reference mismatch — requires proof of payment'
        : directTenant
        ? `Matched account ${directTenant.accountCode} & exact charge amount`
        : Math.abs(varianceZar) <= 250
        ? `Matched bank ref pattern + amount within ${formatZar(Math.abs(varianceZar))}`
        : 'Partial amount match — verify tenant before confirming';

      return {
        payment,
        proposedTenantId: tenant?.id,
        proposedTenantName: tenant?.fullName,
        proposedUnitNumber: unit?.unitNumber,
        proposedBuildingName: prop?.name,
        proposedChargeId: !isFailed ? matchingCharge?.id : undefined,
        confidencePct,
        reasoning,
        varianceZar,
        exceptionNote: isFailed
          ? 'Returned debit order'
          : isException
          ? payment.exceptionReason || 'Disputed reference'
          : Math.abs(varianceZar) > 0 && !isSettled
          ? `Variance ${formatZar(varianceZar)}`
          : undefined,
        autoMatchedByAgent: isSettled && idx < 48,
      };
    });
}

export interface CommandBarResult {
  id: string;
  verb: string;
  title: string;
  detail: string;
  badge: string;
  actionType: 'navigate' | 'quick-action';
  page?: PageId;
  entityId?: string;
  subTab?: string;
  quickAction?: 'create-work-order' | 'record-payment' | 'add-tenant' | 'register-property' | 'schedule-inspection';
}

export function parseCommandBarAction(
  state: EnterpriseState,
  rawQuery: string,
  roleId: RoleId
): CommandBarResult[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  const results: CommandBarResult[] = [];
  const isContractor = roleId === 'external_contractor';

  // Command 1: Log maintenance (supports building/unit matching e.g. "Log maintenance for Meridian 204")
  if (q.includes('log') || q.includes('maint') || q.includes('ticket') || q.includes('repair') || q.includes('leak') || q.includes('plumb')) {
    const matchedProp = state.properties.find(
      (p) => q.includes(p.name.toLowerCase()) || q.includes(p.suburb.toLowerCase()) || (p.name.toLowerCase().includes('meridian') && q.includes('meridian'))
    );
    const unitMatch = q.match(/\b(\d{3,4})\b/);
    const matchedUnit = unitMatch
      ? state.units.find((u) => u.unitNumber.includes(unitMatch[1]) && (!matchedProp || u.propertyId === matchedProp.id))
      : undefined;

    if (!isContractor) {
      results.push({
        id: 'cmd-log-maint',
        verb: 'Create',
        title: `Log maintenance ticket${matchedProp ? ` — ${matchedProp.name}` : ''}${matchedUnit ? ` · ${matchedUnit.unitNumber}` : ''}`,
        detail: 'Opens pre-configured ticket composer with trade provider matching',
        badge: 'Command',
        actionType: 'quick-action',
        quickAction: 'create-work-order',
      });
    }
    results.push({
      id: 'cmd-open-maint',
      verb: 'Open',
      title: `View open maintenance queue (${state.workOrders.filter((w) => w.status !== 'Completed' && w.status !== 'Closed').length} tickets)`,
      detail: 'Sorted by emergency priority and ticket age',
      badge: 'Workspace',
      actionType: 'navigate',
      page: 'work-order-register',
    });
  }

  // Command 2: Match payments / arrears / rent
  if (!isContractor && (q.includes('match') || q.includes('pay') || q.includes('eft') || q.includes('rent') || q.includes('late') || q.includes('arrear'))) {
    const unalloc = state.payments.filter((p) => p.settlementStatus === 'Unallocated').length;
    results.push({
      id: 'cmd-match-pay',
      verb: 'Execute',
      title: `Match ${unalloc} unallocated bank payments`,
      detail: 'Opens Payments Matching with Smart Agent proposals ready to confirm',
      badge: 'Finance',
      actionType: 'navigate',
      page: roleId === 'property_manager' ? 'finance-overview' : 'reconciliation-centre',
    });
    results.push({
      id: 'cmd-late-rent',
      verb: 'Filter',
      title: 'Open Late Rent ageing queue (1–30 / 31–60 / 61–90+ days)',
      detail: 'Inspect overdue tenant accounts and batch send reminders',
      badge: 'Finance',
      actionType: 'navigate',
      page: 'arrears-management',
    });
  }

  // Command 3: Expiring leases / renewals
  if (!isContractor && (q.includes('lease') || q.includes('expir') || q.includes('renew') || q.includes('60'))) {
    const expiring = state.leases.filter((l) => l.status === 'Expiring Soon').length;
    results.push({
      id: 'cmd-expiring',
      verb: 'Filter',
      title: `Show ${expiring} leases expiring in 60 days`,
      detail: 'Opens Tenants workspace filtered to Expiring stage with bulk renewal actions',
      badge: 'Leasing',
      actionType: 'navigate',
      page: 'lease-renewals',
    });
  }

  // Command 4: Approvals / quotes
  if (!isContractor && (q.includes('approv') || q.includes('quote'))) {
    const pending = state.approvals.filter((a) => a.status === 'Pending').length;
    results.push({
      id: 'cmd-approvals',
      verb: 'Review',
      title: `Review ${pending} pending approvals & quotations`,
      detail: 'Shows approval limits, next owner handoffs, and 1-click sign-off',
      badge: 'Approvals',
      actionType: 'navigate',
      page: 'my-approvals',
    });
  }

  // Command 5: Notices / broadcast
  if (!isContractor && (q.includes('notice') || q.includes('sms') || q.includes('lift') || q.includes('water') || q.includes('announce'))) {
    results.push({
      id: 'cmd-notice',
      verb: 'Draft',
      title: 'Open event-triggered Notices workspace',
      detail: 'Use auto-drafted building notices for lift service, water pressure, or rent reminders',
      badge: 'Notices',
      actionType: 'navigate',
      page: 'announcements',
    });
  }

  // Direct entity matches (Building, Tenant, Work Order)
  for (const p of state.properties) {
    if (p.name.toLowerCase().includes(q) || p.suburb.toLowerCase().includes(q) || p.city.toLowerCase().includes(q)) {
      results.push({
        id: `cmd-prop-${p.id}`,
        verb: 'Open',
        title: p.name,
        detail: `${p.suburb}, ${p.city} · Dual-axis building profile`,
        badge: 'Building',
        actionType: 'navigate',
        page: 'property-profile',
        entityId: p.id,
      });
    }
  }

  if (!isContractor && roleId !== 'property_owner') {
    for (const t of state.tenants) {
      if (t.fullName.toLowerCase().includes(q) || t.accountCode.toLowerCase().includes(q)) {
        results.push({
          id: `cmd-ten-${t.id}`,
          verb: 'Open',
          title: t.fullName,
          detail: `${t.accountCode} · ${t.status} · Balance ${formatZar(t.accountBalance)}`,
          badge: 'Tenant',
          actionType: 'navigate',
          page: 'tenant-profile',
          entityId: t.id,
        });
        if (results.length >= 6) break;
      }
    }
  }

  for (const w of state.workOrders) {
    if (w.title.toLowerCase().includes(q) || w.workOrderNumber.toLowerCase().includes(q)) {
      results.push({
        id: `cmd-wo-${w.id}`,
        verb: 'Open',
        title: `${w.workOrderNumber} · ${w.title}`,
        detail: `${w.priority} · ${w.status} · ${formatTicketAge(w.createdAt)}`,
        badge: 'Ticket',
        actionType: 'navigate',
        page: 'work-order-details',
        entityId: w.id,
      });
      if (results.length >= 7) break;
    }
  }

  return results.slice(0, 6);
}

export interface EventNoticeDraft {
  id: string;
  triggerLabel: string;
  category: Announcement['category'];
  audience: Announcement['audience'];
  propertyId?: string;
  propertyName?: string;
  channel: Announcement['channel'];
  title: string;
  message: string;
  recipientCount: number;
}

export function buildEventNoticeDrafts(state: EnterpriseState): EventNoticeDraft[] {
  const activeTenants = state.tenants.filter((t) => t.status === 'Active' || t.status === 'Notice');
  const drafts: EventNoticeDraft[] = [];

  const liftEvent = state.calendarEvents.find((e) => e.title.toLowerCase().includes('lift'));
  const meridian = state.properties.find((p) => p.id === (liftEvent?.propertyId ?? 'prop-1')) ?? state.properties[0];
  const meridianCount = activeTenants.filter((t) => t.currentPropertyId === meridian.id).length;

  drafts.push({
    id: 'evt-lift',
    triggerLabel: `Triggered by ${liftEvent?.date ?? '2026-12-28'} Lift Maintenance`,
    category: 'Maintenance',
    audience: 'Specific Building',
    propertyId: meridian.id,
    propertyName: meridian.name,
    channel: 'WhatsApp & Email',
    title: `Scheduled Lift Service — ${meridian.name}`,
    message: `Technicians will service Lift #2 at ${meridian.name} on ${liftEvent?.date ?? '2026-12-28'} from 08:00 to 10:30. Lift #1 remains operational.`,
    recipientCount: Math.max(1, meridianCount),
  });

  const waterWo = state.workOrders.find((w) => w.category === 'Plumbing' && w.status !== 'Completed');
  const waterProp = state.properties.find((p) => p.id === (waterWo?.propertyId ?? 'prop-2')) ?? state.properties[1] ?? meridian;
  const waterCount = activeTenants.filter((t) => t.currentPropertyId === waterProp.id).length;
  drafts.push({
    id: 'evt-water',
    triggerLabel: `Triggered by ${waterWo?.workOrderNumber ?? 'Plumbing Work Order'}`,
    category: 'Water / Power',
    audience: 'Specific Building',
    propertyId: waterProp.id,
    propertyName: waterProp.name,
    channel: 'SMS Only',
    title: `Water Pressure Notice — ${waterProp.name}`,
    message: `Plumbing technicians are attending to ${waterWo?.title ?? 'pressure maintenance'} at ${waterProp.name}. Expect brief low water pressure between 09:00 and 11:30.`,
    recipientCount: Math.max(1, waterCount),
  });

  const overdueCount = activeTenants.filter((t) => t.accountBalance > 0).length;
  drafts.push({
    id: 'evt-late-rent',
    triggerLabel: `Dynamic Cohort · ${overdueCount} Late Accounts`,
    category: 'Rent Reminder',
    audience: 'Overdue Tenants',
    channel: 'Email & SMS',
    title: 'December Rent Settlement Reminder',
    message: 'Our records show an outstanding December rental balance on your account. Please settle via EFT using your apartment code as reference or upload proof of payment.',
    recipientCount: Math.max(1, overdueCount),
  });

  return drafts;
}

export function getWorkOrderBlockerInfo(
  wo: WorkOrder,
  roleId: RoleId
): { stageKey: 'needs_quote' | 'needs_approval' | 'booked' | 'in_progress' | 'fixed'; label: string; blockerText?: string; nextOwner: string } {
  const age = formatTicketAge(wo.createdAt);
  const pendingQuote = wo.quotations.find((q) => q.status === 'Submitted');
  const amount = pendingQuote?.amount ?? wo.approvedAmount ?? wo.estimatedCost;

  if (wo.status === 'Completed' || wo.status === 'Closed') {
    return {
      stageKey: 'fixed',
      label: 'Fixed / Billing-Ready',
      nextOwner: 'Finance / AP (Invoice)',
    };
  }
  if (wo.status === 'In Progress' || wo.status === 'Awaiting Verification') {
    return {
      stageKey: 'in_progress',
      label: wo.status === 'Awaiting Verification' ? 'Verify Work' : 'In Progress',
      nextOwner: 'Property Manager (Sign-Off)',
    };
  }
  if (wo.status === 'Scheduled') {
    return {
      stageKey: 'booked',
      label: 'Booked',
      nextOwner: 'Vendor (On-Site)',
    };
  }
  if (wo.status === 'Pending Approval' || pendingQuote) {
    const auth = evaluateApprovalAuthority(roleId, amount);
    const approverName = auth.canApprove ? formatRoleName(roleId) : formatRoleName(auth.nextOwnerRole);
    return {
      stageKey: 'needs_approval',
      label: 'Needs Approval',
      blockerText: `Needs Approval — ${approverName} — ${formatZar(amount)} — ${age}`,
      nextOwner: approverName,
    };
  }
  return {
    stageKey: 'needs_quote',
    label: 'Needs Quote',
    blockerText: `Awaiting Vendor Quotes — ${age}`,
    nextOwner: 'Service Providers',
  };
}

export function createDomainEvent(
  event: Omit<DomainEvent, 'id' | 'timestamp' | 'status'>
): DomainEvent {
  return {
    id: `ev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: '2026-12-24 14:20',
    status: 'Open',
    ...event,
  };
}
