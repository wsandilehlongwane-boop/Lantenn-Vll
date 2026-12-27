import {
  LantennState,
  NavSection,
  ServiceCategory,
} from '../types/lantenn';
import {
  computeBuildingProfitability,
  computeExpenseBreakdown,
  computeLeaseRenewalStatus,
  computeMonthlyCashFlowSeries,
  computePortfolioSummary,
  computePropertyMetrics,
  detectRecurringMaintenanceIssues,
  formatOrdinalDay,
  formatZAR,
  PortfolioSummary,
} from './portfolioMath';
import { computeMaintenanceSnapshot } from './autopilotEngine';
import { isMaintenanceOpen } from './maintenanceEngine';
import { summarizeQuotationComparison } from './serviceProviderEngine';

export type AgenticTodoKind =
  | 'approve_proofs'
  | 'approve_best_quote'
  | 'dispatch_maintenance_quotes'
  | 'remind_unpaid_rent'
  | 'send_renewal_notices'
  | 'follow_up_signatures'
  | 'reply_messages'
  | 'inspect_repeat_issue';

export interface AgenticTodoItem {
  id: string;
  kind: AgenticTodoKind;
  dueLabel: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  estimatedMinutesSaved: number;
  automatable: boolean;
  priority: number;
  count: number;
  targetSection: NavSection;
  requestId?: string;
  contractorId?: string;
  propertyId?: string;
  tenantIds?: string[];
  batchDispatches?: {
    requestId: string;
    contractorIds: string[];
    serviceCategory: ServiceCategory;
  }[];
}

export interface UpcomingPortfolioDate {
  id: string;
  monthShort: string;
  dayNum: string;
  title: string;
  subtitle: string;
  targetSection: NavSection;
}

export interface GlobalSearchItem {
  id: string;
  category: 'Action' | 'Property' | 'Tenant' | 'Maintenance' | 'Page';
  title: string;
  subtitle: string;
  targetSection: NavSection;
  entityId?: string;
  actionKind?: AgenticTodoKind | 'open_quick_add';
}

export interface PortfolioAnalyticsReport {
  rentCollected: number;
  totalBilled: number;
  outstandingAmount: number;
  collectionRate: number;
  monthOverMonthRentDeltaPct: number;
  occupiedUnits: number;
  vacantUnits: number;
  totalUnits: number;
  occupancyRate: number;
  vacantUnitPotentialMonthly: number;
  netOperatingIncome: number;
  profitMargin: number;
  totalExpenses: number;
  avgTenantOnTimeRate: number;
  expiringSoonLeasesCount: number;
  pendingSignaturesCount: number;
  openMaintenanceCount: number;
  quotesReadyCount: number;
  potentialQuoteSavings: number;
  repeatIssueCount: number;
  repeatIssueTotalCost: number;
  topRepeatIssueLabel: string | null;
  cashFlowSeries: {
    month: string;
    shortLabel: string;
    income: number;
    expenses: number;
    netProfit: number;
    isCurrent: boolean;
  }[];
  propertyPerformance: {
    propertyId: string;
    propertyName: string;
    suburb: string;
    occupancyRate: number;
    collectionRate: number;
    occupiedUnits: number;
    totalUnits: number;
    collected: number;
    billed: number;
    netProfit: number;
  }[];
  expenseBreakdown: {
    category: string;
    amount: number;
    sharePercent: number;
    source: 'manual' | 'maintenance';
  }[];
  automationCoverage: {
    activeRules: number;
    totalRules: number;
    routineTasksReady: number;
    estimatedMinutesSavedIfRun: number;
  };
}

/**
 * Builds the Workday-style "To Do" queue of real, high-impact property management tasks
 * ranked by financial/operational urgency. Every routine item includes a direct 1-click automation action.
 */
export function buildAgenticTodoQueue(
  state: LantennState,
  summary: PortfolioSummary = computePortfolioSummary(state),
  nowMs: number = Date.now()
): AgenticTodoItem[] {
  const items: AgenticTodoItem[] = [];
  const maint = computeMaintenanceSnapshot(
    state.maintenanceRequests,
    state.contractors,
    state.properties,
    state.currentMonthLabel,
    state.automationSettings.maintenanceSla,
    nowMs
  );

  // 1. Pending Proofs of Payment (1-click batch approve & reconcile)
  const pendingProofs = (state.proofsOfPayment ?? []).filter((p) => p.status === 'Pending Review');
  if (pendingProofs.length > 0) {
    const totalAmount = pendingProofs.reduce((sum, p) => sum + p.amount, 0);
    items.push({
      id: 'todo-approve-proofs',
      kind: 'approve_proofs',
      dueLabel: 'Due 2026/12/24',
      title: `Confirm ${pendingProofs.length} ${pendingProofs.length === 1 ? 'proof' : 'proofs'} of payment (${formatZAR(totalAmount)})`,
      subtitle: 'Rent Reconciliation · Auto-marks invoices paid & posts ledger',
      ctaLabel: pendingProofs.length === 1 ? 'Confirm' : 'Confirm all',
      estimatedMinutesSaved: pendingProofs.length * 6,
      automatable: true,
      priority: 100,
      count: pendingProofs.length,
      targetSection: 'rent',
    });
  }

  // 2. Maintenance quotes ready to accept (1-click accept best verified quote)
  const openRequests = state.maintenanceRequests.filter((r) => isMaintenanceOpen(r.stage));
  const bestQuoteCandidates = openRequests
    .map((req) => {
      const comp = summarizeQuotationComparison(req.dispatches ?? []);
      const lowestDispatch = comp.sortedDispatches.find(
        (d) => d.status === 'Responded' && typeof d.quotedAmount === 'number' && d.quotedAmount > 0
      );
      return { req, comp, lowestDispatch };
    })
    .filter(({ comp, lowestDispatch }) => comp.respondedCount > 0 && !comp.acceptedDispatch && Boolean(lowestDispatch));

  if (bestQuoteCandidates.length > 0) {
    const first = bestQuoteCandidates[0];
    const propName =
      state.properties.find((p) => p.id === first.req.propertyId)?.name ?? 'Property';
    const lowestAmt = first.comp.lowestQuotedAmount ?? first.req.quotedAmount ?? 0;
    const contractor = state.contractors.find(
      (c) => c.id === first.lowestDispatch?.contractorId
    );
    items.push({
      id: `todo-quote-${first.req.id}`,
      kind: 'approve_best_quote',
      dueLabel: 'Due 2026/12/24',
      title: `${first.comp.respondedCount} quotes ready: ${first.req.title} (${propName})`,
      subtitle:
        first.comp.savingsVsHighest > 0
          ? `Save ${formatZAR(first.comp.savingsVsHighest)} · ${contractor?.name ?? 'Pro'}`
          : `Lowest quote · ${contractor?.name ?? 'Contractor'}`,
      ctaLabel: `Book ${formatZAR(lowestAmt)}`,
      estimatedMinutesSaved: 15,
      automatable: true,
      priority: 95,
      count: first.comp.respondedCount,
      targetSection: 'maintenance',
      requestId: first.req.id,
      contractorId: first.lowestDispatch?.contractorId,
    });
  }

  // 3. Unassigned maintenance tickets (1-click auto-dispatch to matched local contractors)
  if (maint.unassignedReadyForQuotes.length > 0) {
    const jobsCount = maint.unassignedReadyForQuotes.length;
    const totalPros = maint.unassignedReadyForQuotes.reduce(
      (sum, b) => sum + b.contractorIds.length,
      0
    );
    items.push({
      id: 'todo-auto-quote',
      kind: 'dispatch_maintenance_quotes',
      dueLabel: 'Due 2026/12/24',
      title: `Send quote requests for ${jobsCount} unassigned ${jobsCount === 1 ? 'repair' : 'repairs'}`,
      subtitle: `Maintenance · Auto-sends briefs to ${totalPros} matched local pros`,
      ctaLabel: 'Send to pros',
      estimatedMinutesSaved: jobsCount * 12,
      automatable: true,
      priority: 90,
      count: jobsCount,
      targetSection: 'maintenance',
      batchDispatches: maint.unassignedReadyForQuotes.map((b) => ({
        requestId: b.requestId,
        contractorIds: b.contractorIds,
        serviceCategory: b.serviceCategory,
      })),
    });
  }

  // 4. Unpaid rent reminders (1-click remind all unpaid tenants)
  const unpaidUnreminded = state.invoices.filter(
    (inv) =>
      inv.month === state.currentMonthLabel &&
      inv.status !== 'Voided' &&
      inv.amount - inv.amountPaid > 0 &&
      !inv.reminderSent
  );
  if (unpaidUnreminded.length > 0) {
    const owed = unpaidUnreminded.reduce((sum, inv) => sum + (inv.amount - inv.amountPaid), 0);
    items.push({
      id: 'todo-remind-unpaid',
      kind: 'remind_unpaid_rent',
      dueLabel: 'Due 2026/12/24',
      title: `Send rent reminder to ${unpaidUnreminded.length} unpaid ${unpaidUnreminded.length === 1 ? 'tenant' : 'tenants'} (${formatZAR(owed)})`,
      subtitle: 'Rent Collection · WhatsApp & email nudge with bank reference',
      ctaLabel: 'Remind all',
      estimatedMinutesSaved: unpaidUnreminded.length * 5,
      automatable: true,
      priority: 85,
      count: unpaidUnreminded.length,
      targetSection: 'rent',
    });
  }

  // 5. Expiring leases needing renewal notice (1-click batch send 60-day notices)
  const expiringNeedingNotice = state.tenants.filter(
    (t) =>
      t.lifecycle !== 'Archived' &&
      !t.renewalReminderSent &&
      computeLeaseRenewalStatus(t.leaseEnd).isExpiringSoon
  );
  if (expiringNeedingNotice.length > 0) {
    items.push({
      id: 'todo-lease-renewals',
      kind: 'send_renewal_notices',
      dueLabel: 'Due 2026/12/28',
      title: `Send lease renewal notices (${expiringNeedingNotice.length} expiring soon)`,
      subtitle: 'Tenants & Leases · Automated 60-day renewal outreach',
      ctaLabel: 'Send notices',
      estimatedMinutesSaved: expiringNeedingNotice.length * 10,
      automatable: true,
      priority: 75,
      count: expiringNeedingNotice.length,
      targetSection: 'tenants',
      tenantIds: expiringNeedingNotice.map((t) => t.id),
    });
  }

  // 6. Pending lease signatures
  const pendingLeases = state.tenants.filter(
    (t) => t.lifecycle !== 'Archived' && t.leaseStatus === 'Pending Signature'
  );
  if (pendingLeases.length > 0) {
    items.push({
      id: 'todo-pending-leases',
      kind: 'follow_up_signatures',
      dueLabel: 'Due 2026/12/29',
      title: `Follow up ${pendingLeases.length} unsigned ${pendingLeases.length === 1 ? 'lease' : 'leases'}`,
      subtitle: `Tenants & Leases · ${pendingLeases.map((t) => t.fullName.split(' ')[0]).join(', ')}`,
      ctaLabel: 'Review leases',
      estimatedMinutesSaved: 8,
      automatable: false,
      priority: 65,
      count: pendingLeases.length,
      targetSection: 'tenants',
    });
  }

  // 7. Unread tenant messages
  const unreadThreads = state.inboxThreads.filter((t) => t.unread || t.needsLandlordReply);
  if (unreadThreads.length > 0) {
    items.push({
      id: 'todo-unread-messages',
      kind: 'reply_messages',
      dueLabel: 'Due 2026/12/24',
      title: `Reply to ${unreadThreads.length} tenant ${unreadThreads.length === 1 ? 'message' : 'messages'}`,
      subtitle: 'Messages · WhatsApp inbox awaiting landlord reply',
      ctaLabel: 'Open inbox',
      estimatedMinutesSaved: 5,
      automatable: false,
      priority: 60,
      count: unreadThreads.length,
      targetSection: 'communication',
    });
  }

  // 8. Repeat maintenance asset cost alert
  if (maint.topRepeatAlert) {
    items.push({
      id: `todo-repeat-${maint.topRepeatAlert.key}`,
      kind: 'inspect_repeat_issue',
      dueLabel: 'Cost Alert',
      title: `Replace vs repair: ${maint.topRepeatAlert.propertyName} ${maint.topRepeatAlert.unitLabel} ${maint.topRepeatAlert.category}`,
      subtitle: `Analytics · ${maint.topRepeatAlert.count} incidents totalling ${formatZAR(maint.topRepeatAlert.totalSpent)}`,
      ctaLabel: 'Inspect',
      estimatedMinutesSaved: 10,
      automatable: false,
      priority: 50,
      count: maint.topRepeatAlert.count,
      targetSection: 'analytics',
      propertyId: maint.topRepeatAlert.propertyId,
    });
  }

  return items.sort((a, b) => b.priority - a.priority);
}

/**
 * Upcoming key dates for the Workday-style "Important Dates" card on Home.
 */
export function buildUpcomingDates(state: LantennState): UpcomingPortfolioDate[] {
  const auto = state.automationSettings;
  const activeTenants = state.tenants.filter((t) => t.lifecycle !== 'Archived');
  const expiringThisMonth = activeTenants.filter(
    (t) => t.leaseEnd.toLowerCase().includes('dec 2026')
  );

  const dates: UpcomingPortfolioDate[] = [
    {
      id: 'dt-auto-invoice',
      monthShort: 'DEC',
      dayNum: String(auto.autoInvoiceDay).padStart(2, '0'),
      title: auto.autoInvoiceEnabled ? 'Auto-invoices send' : 'Monthly invoicing',
      subtitle: `${activeTenants.length} units · ${formatOrdinalDay(auto.autoInvoiceDay)} of every month`,
      targetSection: 'rent',
    },
    {
      id: 'dt-auto-remind',
      monthShort: 'DEC',
      dayNum: String(auto.rentReminderDay).padStart(2, '0'),
      title: auto.rentReminderEnabled ? 'Rent reminders run' : 'Rent reminders paused',
      subtitle: 'WhatsApp & email automation',
      targetSection: 'settings',
    },
    {
      id: 'dt-expiring',
      monthShort: 'DEC',
      dayNum: '31',
      title:
        expiringThisMonth.length > 0
          ? `${expiringThisMonth.length} ${expiringThisMonth.length === 1 ? 'lease' : 'leases'} ending`
          : 'Month-end close',
      subtitle:
        expiringThisMonth.length > 0
          ? expiringThisMonth.map((t) => `${t.fullName.split(' ')[0]} (${t.unitLabel})`).join(', ')
          : 'Xero CSV & cash flow summary',
      targetSection: expiringThisMonth.length > 0 ? 'tenants' : 'finances',
    },
    {
      id: 'dt-next-rent',
      monthShort: 'JAN',
      dayNum: '01',
      title: 'January rent due',
      subtitle: `${state.properties.length} buildings · Next billing cycle`,
      targetSection: 'analytics',
    },
  ];

  return dates;
}

/**
 * Live search index powering Workday's centered global search bar across Home and sub-pages.
 */
export function searchPortfolioGlobal(
  state: LantennState,
  query: string
): GlobalSearchItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: GlobalSearchItem[] = [];

  const quickCommands: GlobalSearchItem[] = [
    {
      id: 'cmd-remind',
      category: 'Action',
      title: 'Remind all unpaid tenants',
      subtitle: 'Send WhatsApp & email rent nudges now',
      targetSection: 'rent',
      actionKind: 'remind_unpaid_rent',
    },
    {
      id: 'cmd-proofs',
      category: 'Action',
      title: 'Confirm all pending proofs of payment',
      subtitle: 'Approve EFT slips and update rent collected',
      targetSection: 'rent',
      actionKind: 'approve_proofs',
    },
    {
      id: 'cmd-quotes',
      category: 'Action',
      title: 'Auto-request quotes for unassigned repairs',
      subtitle: 'Send job briefs to matched local contractors',
      targetSection: 'maintenance',
      actionKind: 'dispatch_maintenance_quotes',
    },
    {
      id: 'cmd-analytics',
      category: 'Page',
      title: 'Portfolio Analytics & KPIs',
      subtitle: 'Collection trends, occupancy, yield & repeat costs',
      targetSection: 'analytics',
    },
    {
      id: 'cmd-finances',
      category: 'Page',
      title: 'Finances & Xero Export',
      subtitle: 'Net profit, expenses & CSV export',
      targetSection: 'finances',
    },
  ];

  for (const cmd of quickCommands) {
    if (`${cmd.title} ${cmd.subtitle}`.toLowerCase().includes(q)) {
      results.push(cmd);
    }
  }

  for (const prop of state.properties) {
    if (`${prop.name} ${prop.suburb} ${prop.city}`.toLowerCase().includes(q)) {
      results.push({
        id: `search-prop-${prop.id}`,
        category: 'Property',
        title: prop.name,
        subtitle: `${prop.suburb}, ${prop.city} · ${prop.units.length} units`,
        targetSection: 'properties',
        entityId: prop.id,
      });
    }
  }

  for (const tenant of state.tenants) {
    if (tenant.lifecycle === 'Archived') continue;
    const prop = state.properties.find((p) => p.id === tenant.propertyId);
    if (`${tenant.fullName} ${tenant.unitLabel} ${prop?.name ?? ''}`.toLowerCase().includes(q)) {
      results.push({
        id: `search-ten-${tenant.id}`,
        category: 'Tenant',
        title: tenant.fullName,
        subtitle: `${prop?.name ?? 'Property'} · ${tenant.unitLabel} · ${formatZAR(tenant.monthlyRent)}`,
        targetSection: 'tenants',
        entityId: tenant.id,
      });
    }
  }

  for (const req of state.maintenanceRequests) {
    if (!isMaintenanceOpen(req.stage)) continue;
    const prop = state.properties.find((p) => p.id === req.propertyId);
    if (`${req.title} ${req.category ?? ''} ${prop?.name ?? ''} ${req.unitLabel}`.toLowerCase().includes(q)) {
      results.push({
        id: `search-mnt-${req.id}`,
        category: 'Maintenance',
        title: req.title,
        subtitle: `${prop?.name ?? 'Property'} · ${req.unitLabel} · ${req.stage}`,
        targetSection: 'maintenance',
        entityId: req.id,
      });
    }
  }

  return results.slice(0, 7);
}

/**
 * Computes the complete Portfolio Analytics report powering both the Home KPI card
 * and the dedicated Analytics page — 100% derived from live portfolio records.
 */
export function computePortfolioAnalytics(
  state: LantennState,
  nowMs: number = Date.now()
): PortfolioAnalyticsReport {
  const summary = computePortfolioSummary(state);
  const cashFlowSeries = computeMonthlyCashFlowSeries(state);
  const expenseBreakdown = computeExpenseBreakdown(state);
  const buildingProfit = computeBuildingProfitability(state);
  const profitByProp = new Map(buildingProfit.map((b) => [b.propertyId, b.netProfit]));

  const prevMonthIncome =
    cashFlowSeries.length >= 2 ? cashFlowSeries[cashFlowSeries.length - 2].income : 0;
  const monthOverMonthRentDeltaPct =
    prevMonthIncome > 0
      ? Math.round(((summary.rentCollected - prevMonthIncome) / prevMonthIncome) * 1000) / 10
      : 0;

  const vacantUnitsList = state.properties.flatMap((p) =>
    p.units.filter((u) => !u.occupied)
  );
  const vacantUnits = vacantUnitsList.length;
  const vacantUnitPotentialMonthly = vacantUnitsList.reduce((sum, u) => sum + u.monthlyRent, 0);

  const activeTenants = state.tenants.filter((t) => t.lifecycle !== 'Archived');
  const tenantsWithHistory = activeTenants.filter((t) => t.totalMonths > 0);
  const avgTenantOnTimeRate =
    tenantsWithHistory.length > 0
      ? Math.round(
          tenantsWithHistory.reduce(
            (sum, t) => sum + (t.onTimeMonths / t.totalMonths) * 100,
            0
          ) / tenantsWithHistory.length
        )
      : 100;

  const expiringSoonLeasesCount = activeTenants.filter(
    (t) => computeLeaseRenewalStatus(t.leaseEnd).isExpiringSoon
  ).length;

  const maint = computeMaintenanceSnapshot(
    state.maintenanceRequests,
    state.contractors,
    state.properties,
    state.currentMonthLabel,
    state.automationSettings.maintenanceSla,
    nowMs
  );
  const repeatIssues = detectRecurringMaintenanceIssues(
    state.maintenanceRequests,
    state.properties
  );
  const repeatIssueTotalCost = repeatIssues.reduce((sum, r) => sum + r.totalSpent, 0);

  const propertyPerformance = state.properties.map((prop) => {
    const pm = computePropertyMetrics(prop, state);
    const billed = pm.collectedThisMonth + pm.outstandingThisMonth;
    const collectionRate = billed > 0 ? Math.round((pm.collectedThisMonth / billed) * 100) : 100;
    return {
      propertyId: prop.id,
      propertyName: prop.name,
      suburb: prop.suburb,
      occupancyRate: pm.occupancyRate,
      collectionRate,
      occupiedUnits: pm.occupiedUnits,
      totalUnits: pm.totalUnits,
      collected: pm.collectedThisMonth,
      billed,
      netProfit: profitByProp.get(prop.id) ?? 0,
    };
  });

  const auto = state.automationSettings;
  const ruleFlags = [
    auto.autoInvoiceEnabled,
    auto.rentReminderEnabled,
    auto.lateFollowUpEnabled,
    auto.notifyOnReceiptUpload,
    auto.flagRecurringMaintenance,
    auto.afterHoursAutoReplyEnabled,
  ];
  const activeRules = ruleFlags.filter(Boolean).length;

  const todos = buildAgenticTodoQueue(state, summary, nowMs);
  const automatableTodos = todos.filter((t) => t.automatable);
  const estimatedMinutesSavedIfRun = automatableTodos.reduce(
    (sum, t) => sum + t.estimatedMinutesSaved,
    0
  );

  return {
    rentCollected: summary.rentCollected,
    totalBilled: summary.totalBilled,
    outstandingAmount: summary.outstandingAmount,
    collectionRate: summary.collectionRate,
    monthOverMonthRentDeltaPct,
    occupiedUnits: summary.occupiedUnits,
    vacantUnits,
    totalUnits: summary.totalUnits,
    occupancyRate: summary.occupancyRate,
    vacantUnitPotentialMonthly,
    netOperatingIncome: summary.netCashFlow,
    profitMargin: summary.profitMargin,
    totalExpenses: summary.totalExpenses,
    avgTenantOnTimeRate,
    expiringSoonLeasesCount,
    pendingSignaturesCount: summary.pendingSignaturesCount,
    openMaintenanceCount: summary.openMaintenanceCount,
    quotesReadyCount: maint.quotesReadyJobsCount,
    potentialQuoteSavings: maint.potentialQuoteSavings,
    repeatIssueCount: repeatIssues.length,
    repeatIssueTotalCost,
    topRepeatIssueLabel: maint.topRepeatAlert
      ? `${maint.topRepeatAlert.propertyName} ${maint.topRepeatAlert.unitLabel} · ${maint.topRepeatAlert.category}`
      : null,
    cashFlowSeries,
    propertyPerformance,
    expenseBreakdown,
    automationCoverage: {
      activeRules,
      totalRules: ruleFlags.length,
      routineTasksReady: automatableTodos.length,
      estimatedMinutesSavedIfRun,
    },
  };
}
