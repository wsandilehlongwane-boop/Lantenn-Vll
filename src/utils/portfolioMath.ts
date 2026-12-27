import {
  AutomationSettings,
  BankAccountDetails,
  BankStatementRow,
  LantennState,
  MaintenanceRequest,
  MaintenanceTab,
  Property,
  ReconciliationMatch,
  RentInvoice,
  Tenant,
  TenantsTab,
} from '../types/lantenn';
import { formatZARExact, fromCents, toCents } from './saAccountingEngine';
import {
  isHighUrgency,
  isMaintenanceFinished,
  isMaintenanceOpen,
} from './maintenanceEngine';

export function getBankAccountForProperty(
  property: Property,
  bankAccounts: BankAccountDetails[]
): BankAccountDetails | undefined {
  return (
    bankAccounts.find((b) => b.id === property.bankAccountId) ??
    bankAccounts.find((b) => b.isDefault) ??
    bankAccounts[0]
  );
}

export interface PortfolioSummary {
  rentCollected: number;
  outstandingAmount: number;
  unpaidUnitsCount: number;
  occupiedUnits: number;
  totalUnits: number;
  occupancyRate: number;
  openMaintenanceCount: number;
  pendingSignaturesCount: number;
  collectionRate: number;
  totalBilled: number;
  estimatedLantennFee: number;
  netRentalIncome: number;
  priorityCount: number;
  pendingProofsCount: number;
  monthlyExpenses: number;
  maintenanceSpend: number;
  totalExpenses: number;
  netCashFlow: number;
  profitMargin: number;
}

export interface PropertyMetrics {
  property: Property;
  monthlyRent: number;
  totalUnits: number;
  occupiedUnits: number;
  occupancyRate: number;
  collectedThisMonth: number;
  outstandingThisMonth: number;
  openMaintenanceCount: number;
  healthStatus: 'On Track' | 'Needs Attention';
  healthReason: string;
}

export function formatZAR(amount: number, showPlus = false): string {
  return formatZARExact(amount, showPlus);
}

export function getMonthShortToken(monthLabel: string): string {
  return monthLabel.trim().slice(0, 3).toLowerCase();
}

export function getMonthNameOnly(monthLabel: string): string {
  return monthLabel.trim().split(/\s+/)[0] || monthLabel.trim();
}

export function formatOrdinalDay(day: number): string {
  const n = Math.max(1, Math.min(31, Math.round(day)));
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function formatAutomationSummary(settings: AutomationSettings): {
  activeCount: number;
  headline: string;
  detail: string;
} {
  const activeChannels: string[] = [];
  if (settings.reminderChannels.whatsapp) activeChannels.push('WhatsApp');
  if (settings.reminderChannels.email) activeChannels.push('Email');
  if (settings.reminderChannels.sms) activeChannels.push('SMS');
  const channelLabel =
    activeChannels.length === 0
      ? 'No channel selected'
      : activeChannels.length === 1
        ? activeChannels[0]
        : `${activeChannels.slice(0, -1).join(', ')} & ${activeChannels[activeChannels.length - 1]}`;

  const parts: string[] = [];
  let activeCount = 0;

  if (settings.rentReminderEnabled) {
    activeCount += 1;
    parts.push(`Rent reminders on the ${formatOrdinalDay(settings.rentReminderDay)} via ${channelLabel}`);
  }
  if (settings.autoInvoiceEnabled) {
    activeCount += 1;
    parts.push(`Invoices on the ${formatOrdinalDay(settings.autoInvoiceDay)}`);
  }
  if (settings.lateFollowUpEnabled) {
    activeCount += 1;
    parts.push(`Late follow-up +${settings.lateFollowUpDays}d`);
  }
  if (settings.notifyOnReceiptUpload) activeCount += 1;
  if (settings.flagRecurringMaintenance) activeCount += 1;

  if (parts.length === 0) {
    return {
      activeCount,
      headline: 'Automation paused',
      detail: 'Turn on scheduled reminders and invoices in Settings to run rent on autopilot.',
    };
  }

  return {
    activeCount,
    headline: 'Running on autopilot',
    detail: parts.join(' · '),
  };
}

export function computeCompletedMaintenanceForMonth(
  requests: MaintenanceRequest[],
  monthLabel: string
): MaintenanceRequest[] {
  const monthToken = getMonthShortToken(monthLabel);
  return requests.filter((req) => {
    const cost = req.actualCost ?? req.approvedAmount ?? req.quotedAmount ?? 0;
    if (!isMaintenanceFinished(req.stage) || cost <= 0) return false;
    return req.reportedDate.toLowerCase().includes(monthToken);
  });
}

export function computePortfolioSummary(state: LantennState): PortfolioSummary {
  const totalUnits = state.properties.reduce((sum, p) => sum + p.units.length, 0);
  const occupiedUnits = state.properties.reduce(
    (sum, p) => sum + p.units.filter((u) => u.occupied).length,
    0
  );
  const occupancyRate = totalUnits === 0 ? 0 : Math.round((occupiedUnits / totalUnits) * 100);

  const currentMonthInvoices = state.invoices.filter(
    (inv) => inv.month === state.currentMonthLabel && inv.status !== 'Voided'
  );

  const rentCollectedCents = currentMonthInvoices.reduce(
    (sum, inv) => sum + toCents(inv.amountPaid),
    0
  );
  const totalBilledCents = currentMonthInvoices.reduce((sum, inv) => sum + toCents(inv.amount), 0);
  const unpaidInvoices = currentMonthInvoices.filter(
    (inv) => toCents(inv.amount) - toCents(inv.amountPaid) > 0
  );
  const outstandingCents = unpaidInvoices.reduce(
    (sum, inv) => sum + Math.max(0, toCents(inv.amount) - toCents(inv.amountPaid)),
    0
  );

  const rentCollected = fromCents(rentCollectedCents);
  const totalBilled = fromCents(totalBilledCents);
  const outstandingAmount = fromCents(outstandingCents);
  const unpaidUnitsCount = unpaidInvoices.length;
  const collectionRate =
    totalBilledCents === 0 ? 100 : Math.round((rentCollectedCents / totalBilledCents) * 100);

  const openMaintenanceCount = state.maintenanceRequests.filter((m) =>
    isMaintenanceOpen(m.stage)
  ).length;

  const pendingSignaturesCount = state.tenants.filter(
    (t) => t.leaseStatus === 'Pending Signature' && t.lifecycle !== 'Archived'
  ).length;

  const estimatedLantennFeeCents = Math.round(rentCollectedCents * 0.02);
  const estimatedLantennFee = fromCents(estimatedLantennFeeCents);
  const netRentalIncome = fromCents(rentCollectedCents - estimatedLantennFeeCents);

  const pendingProofsCount = (state.proofsOfPayment ?? []).filter(
    (pop) => pop.status === 'Pending Review'
  ).length;

  const monthlyExpensesCents = (state.expenses ?? [])
    .filter((exp) => exp.month === state.currentMonthLabel && exp.status !== 'Voided')
    .reduce((sum, exp) => sum + toCents(exp.amount), 0);

  const maintenanceSpendCents = computeCompletedMaintenanceForMonth(
    state.maintenanceRequests,
    state.currentMonthLabel
  ).reduce((sum, req) => sum + toCents(req.actualCost ?? req.approvedAmount ?? req.quotedAmount ?? 0), 0);

  const totalExpensesCents = monthlyExpensesCents + maintenanceSpendCents;
  const netCashFlowCents = rentCollectedCents - totalExpensesCents;

  const monthlyExpenses = fromCents(monthlyExpensesCents);
  const maintenanceSpend = fromCents(maintenanceSpendCents);
  const totalExpenses = fromCents(totalExpensesCents);
  const netCashFlow = fromCents(netCashFlowCents);
  const profitMargin =
    rentCollectedCents > 0
      ? Math.max(0, Math.round((netCashFlowCents / rentCollectedCents) * 100))
      : 0;

  let priorityCount = 0;
  if (unpaidUnitsCount > 0) priorityCount += 1;
  if (pendingSignaturesCount > 0) priorityCount += 1;
  if (openMaintenanceCount > 0) priorityCount += 1;

  return {
    rentCollected,
    outstandingAmount,
    unpaidUnitsCount,
    occupiedUnits,
    totalUnits,
    occupancyRate,
    openMaintenanceCount,
    pendingSignaturesCount,
    collectionRate,
    totalBilled,
    estimatedLantennFee,
    netRentalIncome,
    priorityCount,
    pendingProofsCount,
    monthlyExpenses,
    maintenanceSpend,
    totalExpenses,
    netCashFlow,
    profitMargin,
  };
}

export function computePropertyMetrics(
  property: Property,
  state: LantennState
): PropertyMetrics {
  const totalUnits = property.units.length;
  const occupiedUnits = property.units.filter((u) => u.occupied).length;
  const occupancyRate = totalUnits === 0 ? 0 : Math.round((occupiedUnits / totalUnits) * 100);
  const monthlyRent = fromCents(
    property.units
      .filter((u) => u.occupied)
      .reduce((sum, u) => sum + toCents(u.monthlyRent), 0)
  );

  const propertyInvoices = state.invoices.filter(
    (inv) =>
      inv.propertyId === property.id &&
      inv.month === state.currentMonthLabel &&
      inv.status !== 'Voided'
  );
  const collectedThisMonth = fromCents(
    propertyInvoices.reduce((sum, inv) => sum + toCents(inv.amountPaid), 0)
  );
  const outstandingThisMonth = fromCents(
    propertyInvoices.reduce(
      (sum, inv) => sum + Math.max(0, toCents(inv.amount) - toCents(inv.amountPaid)),
      0
    )
  );
  const openMaintenanceCount = state.maintenanceRequests.filter(
    (m) => m.propertyId === property.id && isMaintenanceOpen(m.stage)
  ).length;

  const hasOverdue = outstandingThisMonth > 0;
  const hasUrgentMaintenance = state.maintenanceRequests.some(
    (m) => m.propertyId === property.id && isMaintenanceOpen(m.stage) && isHighUrgency(m.priority)
  );

  let healthStatus: 'On Track' | 'Needs Attention' = 'On Track';
  let healthReason = 'Rent collected';

  if (hasOverdue) {
    healthStatus = 'Needs Attention';
    healthReason = `${formatZAR(outstandingThisMonth)} unpaid`;
  } else if (hasUrgentMaintenance && totalUnits > 1) {
    healthStatus = 'Needs Attention';
    healthReason = 'Urgent repair open';
  } else if (occupancyRate < 100) {
    healthReason = `${totalUnits - occupiedUnits} vacant`;
  }

  return {
    property,
    monthlyRent,
    totalUnits,
    occupiedUnits,
    occupancyRate,
    collectedThisMonth,
    outstandingThisMonth,
    openMaintenanceCount,
    healthStatus,
    healthReason,
  };
}

export function filterTenantsByTab(
  tenants: Tenant[],
  tab: TenantsTab,
  searchQuery: string,
  properties: Property[]
): Tenant[] {
  const q = searchQuery.trim().toLowerCase();
  const propertyNameMap = new Map(properties.map((p) => [p.id, p.name.toLowerCase()]));

  return tenants.filter((tenant) => {
    const matchesTab = (() => {
      switch (tab) {
        case 'all':
          return tenant.lifecycle !== 'Archived';
        case 'leases':
          return tenant.lifecycle !== 'Archived';
        case 'pending':
          return tenant.leaseStatus === 'Pending Signature' && tenant.lifecycle !== 'Archived';
        case 'moves':
          return (
            tenant.lifecycle === 'Move-in Scheduled' || tenant.lifecycle === 'Move-out Notice'
          );
        case 'archived':
          return tenant.lifecycle === 'Archived';
      }
    })();

    if (!matchesTab) return false;
    if (!q) return true;

    const propName = propertyNameMap.get(tenant.propertyId) ?? '';
    return (
      tenant.fullName.toLowerCase().includes(q) ||
      tenant.unitLabel.toLowerCase().includes(q) ||
      tenant.email.toLowerCase().includes(q) ||
      propName.includes(q)
    );
  });
}

export function filterMaintenanceByTab(
  requests: MaintenanceRequest[],
  tab: MaintenanceTab
): MaintenanceRequest[] {
  if (tab === 'open') {
    return requests.filter((r) => isMaintenanceOpen(r.stage));
  }
  if (tab === 'completed') {
    return requests.filter((r) => isMaintenanceFinished(r.stage));
  }
  return requests;
}

export function computeTenantPaymentSummary(tenant: Tenant): {
  percentage: number;
  label: string;
} {
  if (tenant.totalMonths <= 0) {
    return { percentage: 100, label: 'New tenant' };
  }
  const percentage = Math.round((tenant.onTimeMonths / tenant.totalMonths) * 100);
  return {
    percentage,
    label: `${percentage}% on-time (${tenant.onTimeMonths} of ${tenant.totalMonths} months)`,
  };
}

export interface LeaseRenewalStatus {
  daysRemaining: number | null;
  isExpiringSoon: boolean;
  isExpired: boolean;
  badgeLabel: string | null;
}

export function computeLeaseRenewalStatus(
  leaseEnd: string,
  referenceDateStr = '08 Dec 2026'
): LeaseRenewalStatus {
  const endDt = parseDayMonthYear(leaseEnd);
  const refDt = parseDayMonthYear(referenceDateStr);
  if (!endDt || !refDt) {
    return { daysRemaining: null, isExpiringSoon: false, isExpired: false, badgeLabel: null };
  }
  const daysRemaining = Math.round((endDt.getTime() - refDt.getTime()) / (1000 * 60 * 60 * 24));
  if (daysRemaining < 0) {
    return {
      daysRemaining,
      isExpiringSoon: false,
      isExpired: true,
      badgeLabel: 'Lease ended',
    };
  }
  if (daysRemaining <= 90) {
    return {
      daysRemaining,
      isExpiringSoon: true,
      isExpired: false,
      badgeLabel: daysRemaining === 0 ? 'Ends today' : `Ends in ${daysRemaining}d`,
    };
  }
  return { daysRemaining, isExpiringSoon: false, isExpired: false, badgeLabel: null };
}

export function reconcileBankStatementRows(
  rows: BankStatementRow[],
  invoices: RentInvoice[],
  tenants: Tenant[],
  properties: Property[]
): ReconciliationMatch[] {
  const tenantMap = new Map(tenants.map((t) => [t.id, t]));
  const propertyMap = new Map(properties.map((p) => [p.id, p]));
  const unpaidInvoices = invoices.filter(
    (inv) => inv.status !== 'Voided' && toCents(inv.amount) - toCents(inv.amountPaid) > 0
  );

  return rows.map((row) => {
    const normalizedRef = row.reference.trim().toUpperCase();
    const matched = unpaidInvoices.find(
      (inv) =>
        inv.reference.toUpperCase() === normalizedRef ||
        row.description.toUpperCase().includes(inv.reference.toUpperCase())
    );

    if (!matched) {
      return { row, status: 'Unmatched' };
    }

    const remainingCents = toCents(matched.amount) - toCents(matched.amountPaid);
    const tenant = tenantMap.get(matched.tenantId);
    const property = propertyMap.get(matched.propertyId);

    return {
      row,
      matchedInvoiceId: matched.id,
      tenantName: tenant?.fullName,
      propertyName: property?.name,
      status: toCents(row.amount) >= remainingCents ? 'Exact Match' : 'Partial Match',
    };
  });
}

export function parseCsvStatement(csvText: string): BankStatementRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rows: BankStatementRow[] = [];
  lines.forEach((line, idx) => {
    // Expected simple format: Date, Description, Reference, Amount
    const parts = line.split(',').map((p) => p.trim());
    if (parts.length < 4) return;
    const amount = Number(parts[3].replace(/[^0-9.-]/g, ''));
    if (!Number.isFinite(amount) || amount <= 0) return;
    rows.push({
      id: `csv-${idx}-${Date.now()}`,
      date: parts[0],
      description: parts[1],
      reference: parts[2],
      amount,
    });
  });

  return rows;
}

export interface RecurringMaintenanceAlert {
  key: string;
  propertyId: string;
  propertyName: string;
  unitLabel: string;
  category: string;
  count: number;
  totalSpent: number;
  recommendation: string;
  requestIds: string[];
  incidents: MaintenanceRequest[];
}

export function inferMaintenanceCategory(req: MaintenanceRequest): string {
  if (req.category) return req.category;
  const hay = `${req.title} ${req.description}`.toLowerCase();
  if (hay.includes('aircon') || hay.includes('air con') || hay.includes('hvac') || hay.includes('cooling')) {
    return 'Air Conditioning';
  }
  if (hay.includes('tap') || hay.includes('leak') || hay.includes('pipe') || hay.includes('toilet') || hay.includes('sink')) {
    return 'Plumbing';
  }
  if (hay.includes('geyser') || hay.includes('electric') || hay.includes('breaker') || hay.includes('light') || hay.includes('meter') || hay.includes('fan')) {
    return 'Electrical & Geyser';
  }
  if (hay.includes('door') || hay.includes('window') || hay.includes('roller') || hay.includes('glass')) {
    return 'Doors & Windows';
  }
  if (hay.includes('intercom') || hay.includes('gate') || hay.includes('lock')) {
    return 'Security & Access';
  }
  return 'General';
}

export function detectRecurringMaintenanceIssues(
  requests: MaintenanceRequest[],
  properties: Property[],
  threshold = 3
): RecurringMaintenanceAlert[] {
  const propertyMap = new Map(properties.map((p) => [p.id, p.name]));
  const groups = new Map<string, MaintenanceRequest[]>();

  for (const req of requests) {
    const category = inferMaintenanceCategory(req);
    const key = `${req.propertyId}::${req.unitLabel.trim().toLowerCase()}::${category}`;
    const list = groups.get(key) ?? [];
    list.push(req);
    groups.set(key, list);
  }

  const alerts: RecurringMaintenanceAlert[] = [];
  for (const [key, incidents] of groups.entries()) {
    if (incidents.length < threshold) continue;
    const first = incidents[0];
    const category = inferMaintenanceCategory(first);
    const totalSpent = incidents.reduce(
      (sum, item) => sum + (item.actualCost ?? item.approvedAmount ?? item.quotedAmount ?? 0),
      0
    );
    const subjectLabel =
      category === 'Air Conditioning'
        ? 'aircon unit'
        : category === 'Plumbing'
          ? 'plumbing fitting'
          : category === 'Electrical & Geyser'
            ? 'electrical / geyser unit'
            : category.toLowerCase();

    alerts.push({
      key,
      propertyId: first.propertyId,
      propertyName: propertyMap.get(first.propertyId) ?? 'Property',
      unitLabel: first.unitLabel,
      category,
      count: incidents.length,
      totalSpent,
      recommendation: `Consider replacing the ${subjectLabel} instead of paying for repeated call-outs.`,
      requestIds: incidents.map((i) => i.id),
      incidents,
    });
  }

  return alerts.sort((a, b) => b.count - a.count);
}

export interface ReceiptTimingInsight {
  daysLate: number;
  isLate: boolean;
  timingLabel: string;
  onTimeRate: number;
  trendSummary: string;
  recentMonths: { monthShort: string; isLate: boolean; daysOffset: number }[];
}

function parseDayMonthYear(dateStr: string): Date | null {
  const parsed = Date.parse(dateStr);
  if (!Number.isNaN(parsed)) return new Date(parsed);
  return null;
}

export function computeReceiptTimingInsight(
  paymentDate: string,
  dueDate: string | undefined,
  tenant: Tenant | undefined
): ReceiptTimingInsight {
  const paidDt = parseDayMonthYear(paymentDate);
  const dueDt = dueDate ? parseDayMonthYear(dueDate) : null;
  let daysLate = 0;
  if (paidDt && dueDt) {
    const diffMs = paidDt.getTime() - dueDt.getTime();
    daysLate = Math.round(diffMs / (1000 * 60 * 60 * 24));
  }

  const isLate = daysLate > 0;
  const timingLabel = isLate
    ? `${daysLate} ${daysLate === 1 ? 'day' : 'days'} late`
    : daysLate === 0
      ? 'Paid on due date'
      : `Paid ${Math.abs(daysLate)} ${Math.abs(daysLate) === 1 ? 'day' : 'days'} early`;

  const onTimeRate =
    tenant && tenant.totalMonths > 0
      ? Math.round((tenant.onTimeMonths / tenant.totalMonths) * 100)
      : 100;

  const recentMonths = (tenant?.recentPayments ?? []).map((rec) => ({
    monthShort: rec.monthShort,
    isLate: rec.daysOffset > 0,
    daysOffset: rec.daysOffset,
  }));

  const lateCount = recentMonths.filter((m) => m.isLate).length;
  const trendSummary =
    !tenant || tenant.totalMonths === 0
      ? 'First rent payment on record'
      : lateCount === 0
        ? `Always on time (${tenant.onTimeMonths}/${tenant.totalMonths} months)`
        : lateCount === 1
          ? `Usually on time · ${tenant.onTimeMonths} of ${tenant.totalMonths} months`
          : `Paid late ${lateCount} times in the last ${recentMonths.length} months`;

  return {
    daysLate,
    isLate,
    timingLabel,
    onTimeRate,
    trendSummary,
    recentMonths,
  };
}

export interface CashFlowMonthPoint {
  month: string;
  shortLabel: string;
  income: number;
  expenses: number;
  netProfit: number;
  isCurrent: boolean;
}

export function computeMonthlyCashFlowSeries(state: LantennState): CashFlowMonthPoint[] {
  const summary = computePortfolioSummary(state);
  const currentShort = state.currentMonthLabel.trim().slice(0, 3);
  const history = (state.monthlyHistory ?? []).map((item) => ({
    month: item.month,
    shortLabel: item.shortLabel,
    income: item.income,
    expenses: item.expenses,
    netProfit: item.income - item.expenses,
    isCurrent: false,
  }));

  return [
    ...history,
    {
      month: state.currentMonthLabel,
      shortLabel: currentShort,
      income: summary.rentCollected,
      expenses: summary.totalExpenses,
      netProfit: summary.netCashFlow,
      isCurrent: true,
    },
  ];
}

export interface ExpenseBreakdownSlice {
  category: string;
  amount: number;
  sharePercent: number;
  source: 'manual' | 'maintenance';
}

export function computeExpenseBreakdown(state: LantennState): ExpenseBreakdownSlice[] {
  const totals = new Map<string, { amountCents: number; source: 'manual' | 'maintenance' }>();

  for (const exp of state.expenses ?? []) {
    if (exp.month !== state.currentMonthLabel || exp.status === 'Voided') continue;
    const prev = totals.get(exp.category) ?? { amountCents: 0, source: 'manual' };
    totals.set(exp.category, { amountCents: prev.amountCents + toCents(exp.amount), source: 'manual' });
  }

  const completedMaintenance = computeCompletedMaintenanceForMonth(
    state.maintenanceRequests,
    state.currentMonthLabel
  );
  const maintenanceTotalCents = completedMaintenance.reduce(
    (sum, item) => sum + toCents(item.actualCost ?? item.approvedAmount ?? item.quotedAmount ?? 0),
    0
  );
  if (maintenanceTotalCents > 0) {
    const existing = totals.get('Maintenance (Synced)');
    totals.set('Maintenance (Synced)', {
      amountCents: (existing?.amountCents ?? 0) + maintenanceTotalCents,
      source: 'maintenance',
    });
  }

  const grandTotalCents = Array.from(totals.values()).reduce((sum, v) => sum + v.amountCents, 0);
  if (grandTotalCents === 0) return [];

  return Array.from(totals.entries())
    .map(([category, info]) => ({
      category,
      amount: fromCents(info.amountCents),
      sharePercent: Math.round((info.amountCents / grandTotalCents) * 100),
      source: info.source,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface BuildingProfitRow {
  propertyId: string;
  propertyName: string;
  income: number;
  expenses: number;
  netProfit: number;
  marginPercent: number;
}

export function computeBuildingProfitability(state: LantennState): BuildingProfitRow[] {
  const completedMaintenance = computeCompletedMaintenanceForMonth(
    state.maintenanceRequests,
    state.currentMonthLabel
  );

  return state.properties
    .map((prop) => {
      const incomeCents = state.invoices
        .filter(
          (inv) =>
            inv.propertyId === prop.id &&
            inv.month === state.currentMonthLabel &&
            inv.status !== 'Voided'
        )
        .reduce((sum, inv) => sum + toCents(inv.amountPaid), 0);

      const manualExpCents = (state.expenses ?? [])
        .filter(
          (exp) =>
            exp.propertyId === prop.id &&
            exp.month === state.currentMonthLabel &&
            exp.status !== 'Voided'
        )
        .reduce((sum, exp) => sum + toCents(exp.amount), 0);

      const maintExpCents = completedMaintenance
        .filter((req) => req.propertyId === prop.id)
        .reduce(
          (sum, req) => sum + toCents(req.actualCost ?? req.approvedAmount ?? req.quotedAmount ?? 0),
          0
        );

      const expensesCents = manualExpCents + maintExpCents;
      const netProfitCents = incomeCents - expensesCents;
      const marginPercent =
        incomeCents > 0 ? Math.round((netProfitCents / incomeCents) * 100) : 0;

      return {
        propertyId: prop.id,
        propertyName: prop.name,
        income: fromCents(incomeCents),
        expenses: fromCents(expensesCents),
        netProfit: fromCents(netProfitCents),
        marginPercent,
      };
    })
    .sort((a, b) => b.netProfit - a.netProfit);
}
