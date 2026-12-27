import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { computePortfolioIntelligence } from '../analyticsEngine';
import {
  DataTable,
  HorizontalProgressBar,
  InteractiveBarChart,
  MetricStrip,
  PageHeader,
  SectionCard,
  StatusLabel,
  TabBar,
} from '../components/EnterpriseUI';
import { formatCompactZar, formatZar } from '../service';
import { EnterpriseState, PageId, RouteState } from '../types';
import { formatRoleName } from '../workflowEngine';

function getOpportunityActionLabel(category: string): string {
  if (category === 'Vacancy Reduction') return 'Start Leasing';
  if (category === 'Rental Optimisation') return 'Apply Escalation';
  if (category === 'Maintenance Cost') return 'Review Spend';
  return 'Review Action';
}

export function AnalyticsViews({
  state,
  route,
  onNavigate,
}: {
  state: EnterpriseState;
  route: RouteState;
  onNavigate: (page: PageId, entityId?: string, subTab?: string) => void;
}) {
  const activeUser = state.employees.find((e) => e.id === state.activeUserId) ?? state.employees[0];
  const activeOrg = state.organisations.find((o) => o.id === state.activeOrganisationId) ?? state.organisations[0];
  const intel = useMemo(() => computePortfolioIntelligence(state), [state]);
  const totalAnnualUpside = intel.opportunities.reduce((s, o) => s + o.impactZarAnnual, 0);

  const reportsTabs = (
    <TabBar
      activeTab={
        route.page === 'revenue-intelligence'
          ? 'rent'
          : route.page === 'occupancy-intelligence'
          ? 'occupancy'
          : route.page === 'maintenance-intelligence'
          ? 'maintenance'
          : route.page === 'opportunity-centre'
          ? 'opportunities'
          : 'overview'
      }
      onChange={(tab) => {
        if (tab === 'overview') onNavigate('analytics-overview');
        else if (tab === 'rent') onNavigate('revenue-intelligence');
        else if (tab === 'occupancy') onNavigate('occupancy-intelligence');
        else if (tab === 'maintenance') onNavigate('maintenance-intelligence');
        else if (tab === 'opportunities') onNavigate('opportunity-centre');
      }}
      tabs={[
        { id: 'overview', label: 'Overview' },
        { id: 'rent', label: 'Rent' },
        { id: 'occupancy', label: 'Occupancy' },
        { id: 'maintenance', label: 'Maintenance' },
        { id: 'opportunities', label: 'Opportunities', count: intel.opportunities.length },
      ]}
    />
  );

  // 1. REPORTS OVERVIEW — Role-scoped with Opportunities Decision Queue at top
  if (route.page === 'analytics-overview') {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Reports & Opportunities"
          subtitle={`${activeOrg.name} · Scoped for ${formatRoleName(activeUser.roleId)}`}
          primaryAction={{
            label: 'All Opportunities',
            onClick: () => onNavigate('opportunity-centre'),
          }}
        />
        {reportsTabs}

        <MetricStrip
          columns={4}
          items={[
            {
              label: 'Rent Collected',
              value: `${intel.collectionEfficiencyPct}%`,
              helper: formatCompactZar(intel.settledCollectedRent),
              tone: 'success',
              onClick: () => onNavigate('revenue-intelligence'),
            },
            {
              label: 'Occupancy',
              value: `${intel.occupancyRatePct}%`,
              helper: `${intel.vacantUnits} available`,
              tone: 'blue',
              onClick: () => onNavigate('occupancy-intelligence'),
            },
            {
              label: 'Repairs / Unit',
              value: formatZar(intel.maintenanceCostPerUnit),
              helper: `${intel.avgResolutionHours}h avg fix`,
              tone: 'warning',
              onClick: () => onNavigate('maintenance-intelligence'),
            },
            {
              label: 'Actionable Upside',
              value: formatCompactZar(totalAnnualUpside),
              helper: `${intel.opportunities.length} decisions ready`,
              tone: 'blue',
              onClick: () => onNavigate('opportunity-centre'),
            },
          ]}
        />

        {/* Actionable Opportunities Decision Queue (Top Priority) */}
        <SectionCard
          title="Actionable Opportunities Queue"
          subtitle={`${formatCompactZar(totalAnnualUpside)} annualised portfolio impact · Click any row to execute`}
          action={
            <button
              type="button"
              onClick={() => onNavigate('opportunity-centre')}
              className="text-xs font-semibold text-[#142B6F] hover:underline cursor-pointer"
            >
              Full Breakdown
            </button>
          }
          noPadding
        >
          <div className="divide-y divide-[#EEF1F6]">
            {intel.opportunities.map((opp) => (
              <div
                key={opp.id}
                className="flex flex-col gap-3 px-4 py-3.5 hover:bg-[#FAFBFD] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-semibold text-[#142B6F]">{opp.category}</span>
                    <span className="text-[#CBD5E1]">·</span>
                    <span className="text-[#5F6B7A]">{opp.confidenceNote}</span>
                  </div>
                  <p className="mt-0.5 text-xs font-bold text-[#101D35]">{opp.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#5F6B7A]">{opp.evidence}</p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <span className="block font-mono text-sm font-bold text-[#15803D] tabular-nums">
                      {formatCompactZar(opp.impactZarAnnual)}
                    </span>
                    <span className="text-[10px] text-[#6B7686]">/ year</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(opp.linkedPage, opp.linkedEntityId)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#F5B81D] px-3.5 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] whitespace-nowrap cursor-pointer"
                  >
                    <span>{getOpportunityActionLabel(opp.category)}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Actionable 6-Month Rent Chart + Building Performance */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SectionCard
              title="Rent Collected vs Expected (6 Months)"
              subtitle="Click any month bar to inspect building collection breakdown"
            >
              <InteractiveBarChart
                data={intel.monthlyTrend.map((m) => ({
                  id: m.month,
                  label: m.month.slice(0, 3),
                  value: m.collected,
                  secondaryValue: m.expected,
                  tone: m.month.startsWith('Dec') ? 'blue' : 'navy',
                }))}
                formatValue={(v) => formatCompactZar(v)}
                onBarClick={() => onNavigate('revenue-intelligence')}
              />
            </SectionCard>
          </div>
          <div className="lg:col-span-5">
            <SectionCard title="Occupancy by Building">
              <div className="space-y-2">
                {intel.propertyRows.map((p) => (
                  <HorizontalProgressBar
                    key={p.propertyId}
                    label={`${p.propertyName} (${p.vacantUnits} avail)`}
                    valueText={`${p.occupancyPct}%`}
                    pct={p.occupancyPct}
                    tone={p.occupancyPct >= 95 ? 'success' : p.occupancyPct >= 90 ? 'blue' : 'warning'}
                    onClick={() => onNavigate('property-profile', p.propertyId)}
                  />
                ))}
              </div>
            </SectionCard>
          </div>
        </div>
      </div>
    );
  }

  // 2. RENT REPORT
  if (route.page === 'revenue-intelligence') {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Rent Report"
          primaryAction={{ label: 'Open Late Rent', onClick: () => onNavigate('arrears-management') }}
        />
        {reportsTabs}
        <MetricStrip
          columns={4}
          items={[
            { label: 'Full Rent Potential', value: formatCompactZar(intel.grossPotentialRent) },
            { label: 'Rent Collected', value: formatCompactZar(intel.settledCollectedRent), tone: 'success' },
            { label: 'Collection Rate', value: `${intel.collectionEfficiencyPct}%`, tone: 'blue' },
            { label: 'Monthly Rent Gap', value: formatCompactZar(intel.revenueLeakageMonthly), tone: 'danger' },
          ]}
        />
        <DataTable
          rows={intel.propertyRows.map((r) => ({ ...r, id: r.propertyId }))}
          onRowClick={(r) => onNavigate('property-profile', r.propertyId)}
          exportFileName="lantenn-rent-report"
          columns={[
            { key: 'p', header: 'Building', render: (r) => <span className="font-semibold text-[#142B6F]">{r.propertyName}</span> },
            { key: 'gpr', header: 'Expected Rent', align: 'right', sortValue: (r) => r.grossPotentialRent, render: (r) => <span className="font-mono">{formatZar(r.grossPotentialRent)}</span> },
            { key: 'bil', header: 'Billed', align: 'right', sortValue: (r) => r.billedRent, render: (r) => <span className="font-mono">{formatZar(r.billedRent)}</span> },
            { key: 'col', header: 'Collected', align: 'right', sortValue: (r) => r.collectedRent, render: (r) => <span className="font-mono font-semibold text-[#15803D]">{formatZar(r.collectedRent)}</span> },
            { key: 'eff', header: 'Rate', align: 'right', sortValue: (r) => r.collectionEfficiencyPct, render: (r) => <span className="font-mono font-semibold">{r.collectionEfficiencyPct}%</span> },
            { key: 'arr', header: 'Late Rent', align: 'right', sortValue: (r) => r.arrearsTotal, render: (r) => <span className="font-mono text-[#DC2626]">{formatZar(r.arrearsTotal)}</span> },
          ]}
        />
      </div>
    );
  }

  // 3. OCCUPANCY REPORT
  if (route.page === 'occupancy-intelligence') {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Occupancy Report"
          primaryAction={{ label: 'Start Leasing', onClick: () => onNavigate('unit-register') }}
        />
        {reportsTabs}
        <MetricStrip
          columns={4}
          items={[
            { label: 'Occupancy', value: `${intel.occupancyRatePct}%`, tone: 'success' },
            { label: 'Avg Days Empty', value: `${intel.avgVacancyDays} days`, tone: 'warning' },
            {
              label: 'Renewals',
              value: `${intel.renewalConversionPct}%`,
              helper: `${intel.expiring60DaysCount} ending soon`,
              tone: 'blue',
              onClick: () => onNavigate('lease-renewals'),
            },
            { label: 'Vacancy Cost / mo', value: formatCompactZar(intel.monthlyVacancyCost), tone: 'danger' },
          ]}
        />
        <SectionCard title="Occupancy by Building">
          <div className="grid grid-cols-1 gap-x-6 gap-y-1 md:grid-cols-2">
            {intel.buildingRows.map((b) => (
              <HorizontalProgressBar
                key={b.buildingId}
                label={`${b.buildingName} (${b.unitCount} apartments)`}
                valueText={`${b.occupancyPct}%`}
                pct={b.occupancyPct}
                tone={b.occupancyPct >= 94 ? 'success' : b.occupancyPct >= 90 ? 'blue' : 'warning'}
                onClick={() => onNavigate('property-profile', b.propertyId)}
              />
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  // 4. MAINTENANCE REPORT
  if (route.page === 'maintenance-intelligence') {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Maintenance Report"
          primaryAction={{ label: 'Open Maintenance', onClick: () => onNavigate('work-order-register') }}
        />
        {reportsTabs}
        <MetricStrip
          items={[
            { label: 'Avg Fix Time', value: `${intel.avgResolutionHours} hrs`, tone: 'blue' },
            { label: 'Repeat Issues', value: `${intel.repeatMaintenanceRatePct}%`, tone: 'danger' },
            { label: 'Cost / Apartment', value: formatZar(intel.maintenanceCostPerUnit) },
            { label: 'Total Spend', value: formatZar(intel.totalMaintenanceSpend), tone: 'warning' },
          ]}
        />
        <DataTable
          rows={intel.contractorScorecards.map((c) => ({ ...c, id: c.contractorId }))}
          onRowClick={(c) => onNavigate('contractor-profile', c.contractorId)}
          exportFileName="lantenn-maintenance-report"
          columns={[
            { key: 'name', header: 'Service Provider', render: (c) => <span className="font-semibold text-[#142B6F]">{c.companyName}</span> },
            { key: 'jobs', header: 'Completed Jobs', align: 'right', sortValue: (c) => c.completedJobs, render: (c) => c.completedJobs },
            { key: 'hrs', header: 'Avg Fix Time', align: 'right', sortValue: (c) => c.avgResolutionHours, render: (c) => `${c.avgResolutionHours}h` },
            { key: 'sla', header: 'On-Time Rate', align: 'right', sortValue: (c) => c.slaCompliancePct, render: (c) => <span className="font-mono font-semibold">{c.slaCompliancePct}%</span> },
            { key: 'rt', header: 'Rating', align: 'right', render: (c) => `${c.rating.toFixed(1)} / 5` },
          ]}
        />
      </div>
    );
  }

  // 5. TENANT REPORT
  if (route.page === 'tenant-intelligence') {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Tenant Report"
          primaryAction={{ label: 'View Tenants', onClick: () => onNavigate('tenant-directory') }}
        />
        {reportsTabs}
        <MetricStrip
          columns={5}
          items={[
            { label: 'Total Tenancy Records', value: intel.totalTenancyRecords.toLocaleString('en-ZA') },
            { label: 'Portfolio Retention', value: `${intel.retentionRatePct}%`, tone: 'success' },
            { label: 'On-Time Payment Share', value: `${intel.onTimePaymentSharePct}%`, tone: 'blue' },
            { label: 'Avg Tenancy Duration', value: `${intel.avgTenancyMonths} mos` },
            { label: 'Open Queries', value: String(intel.openComplaintsCount), tone: 'warning', onClick: () => onNavigate('complaints-queries') },
          ]}
        />
        <SectionCard title="Payment Behaviour Distribution">
          {(['Excellent', 'Good', 'Watch', 'High Risk'] as const).map((tier) => {
            const count = state.tenants.filter((t) => (t.status === 'Active' || t.status === 'Notice') && t.paymentRating === tier).length;
            const pct = Math.round((count / Math.max(1, intel.activeTenantsCount)) * 1000) / 10;
            return (
              <HorizontalProgressBar
                key={tier}
                label={tier}
                valueText={`${count} tenants (${pct}%)`}
                pct={pct}
                tone={tier === 'Excellent' ? 'success' : tier === 'Good' ? 'blue' : tier === 'Watch' ? 'warning' : 'danger'}
                onClick={() => onNavigate('tenant-directory')}
              />
            );
          })}
        </SectionCard>
      </div>
    );
  }

  // 6. OPERATIONS / TEAM WORKLOAD REPORT
  if (route.page === 'operational-intelligence') {
    return (
      <div className="space-y-4">
        <PageHeader title="Team Workload" />
        {reportsTabs}
        <MetricStrip
          items={[
            { label: 'Pending Approvals', value: String(intel.pendingApprovalsCount), tone: 'warning', onClick: () => onNavigate('my-approvals') },
            { label: 'Team Members', value: String(intel.staffWorkload.length), tone: 'blue' },
            { label: 'Open Tickets', value: String(intel.openWorkOrdersCount) },
            { label: 'Occupied', value: `${intel.occupancyRatePct}%`, tone: 'success' },
          ]}
        />
        <DataTable
          rows={intel.staffWorkload.map((s) => ({ ...s, id: s.employeeId }))}
          columns={[
            { key: 'name', header: 'Team Member', render: (s) => <span className="font-semibold text-[#101D35]">{s.name}</span> },
            { key: 'role', header: 'Role', render: (s) => s.role },
            { key: 'units', header: 'Apartments', align: 'right', sortValue: (s) => s.assignedUnits, render: (s) => <span className="font-mono">{s.assignedUnits}</span> },
            { key: 'open', header: 'Open Items', align: 'right', sortValue: (s) => s.openTasks, render: (s) => s.openTasks },
          ]}
        />
      </div>
    );
  }

  // 7. BUILDING COMPARISON
  if (route.page === 'property-benchmarking') {
    return (
      <div className="space-y-4">
        <PageHeader title="Building Comparison" />
        {reportsTabs}
        <DataTable
          rows={intel.buildingRows.map((b) => ({ ...b, id: b.buildingId }))}
          onRowClick={(b) => onNavigate('property-profile', b.propertyId)}
          exportFileName="lantenn-building-comparison"
          columns={[
            { key: 'bld', header: 'Building', sortValue: (b) => b.buildingName, render: (b) => <span className="font-semibold text-[#142B6F]">{b.buildingName}</span> },
            { key: 'units', header: 'Apartments', align: 'right', sortValue: (b) => b.unitCount, render: (b) => b.unitCount },
            { key: 'occ', header: 'Occupancy', align: 'right', sortValue: (b) => b.occupancyPct, render: (b) => <span className="font-mono font-semibold">{b.occupancyPct}%</span> },
            { key: 'col', header: 'Rent Collected', align: 'right', sortValue: (b) => b.collectionPct, render: (b) => <span className="font-mono">{b.collectionPct}%</span> },
            { key: 'arr', header: 'Late Rent', align: 'right', sortValue: (b) => b.arrearsAmount, render: (b) => <span className="font-mono">{formatZar(b.arrearsAmount)}</span> },
          ]}
        />
      </div>
    );
  }

  // 8. FORECAST
  if (route.page === 'forecasting') {
    return (
      <div className="space-y-4">
        <PageHeader title="3-Month Forecast" />
        {reportsTabs}
        <SectionCard title="Expected Rent Collection">
          <InteractiveBarChart
            data={intel.forecast3Months.map((f) => ({
              id: f.month,
              label: f.month,
              value: f.projectedCollection,
              tone: 'blue',
            }))}
            formatValue={(v) => formatCompactZar(v)}
          />
        </SectionCard>
        <DataTable
          rows={intel.forecast3Months.map((f) => ({ ...f, id: f.month }))}
          exportFileName="lantenn-forecast"
          columns={[
            { key: 'm', header: 'Month', render: (f) => <span className="font-semibold text-[#101D35]">{f.month}</span> },
            { key: 'col', header: 'Expected Rent', align: 'right', render: (f) => <span className="font-mono font-semibold text-[#15803D]">{formatZar(f.projectedCollection)}</span> },
            { key: 'vac', header: 'Vacancy Cost', align: 'right', render: (f) => <span className="font-mono text-[#B45309]">{formatZar(f.projectedVacancyCost)}</span> },
            { key: 'mnt', header: 'Maintenance', align: 'right', render: (f) => <span className="font-mono">{formatZar(f.projectedMaintenance)}</span> },
            { key: 'net', header: 'Net Cash Flow', align: 'right', render: (f) => <span className="font-mono font-bold text-[#101D35]">{formatZar(f.projectedNetCashFlow)}</span> },
          ]}
        />
      </div>
    );
  }

  // 9. OPPORTUNITIES DECISION QUEUE
  return (
    <div className="space-y-4">
      <PageHeader title="Opportunities" subtitle={`${formatCompactZar(totalAnnualUpside)} annualised upside`} />
      {reportsTabs}
      <MetricStrip
        columns={3}
        items={[
          { label: 'Active Decisions', value: String(intel.opportunities.length), tone: 'blue' },
          { label: 'Annualised Impact', value: formatZar(totalAnnualUpside), tone: 'success' },
          { label: 'Data Scope', value: activeOrg.name },
        ]}
      />
      <div className="space-y-3">
        {intel.opportunities.map((opp) => (
          <div
            key={opp.id}
            className="flex flex-col gap-3 rounded-xl border border-[#E0E0E0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs">
                <StatusLabel label={opp.category} tone="info" />
                <span className="text-[#5F6B7A]">· {opp.confidenceNote}</span>
              </div>
              <h2 className="mt-1.5 text-sm font-bold text-[#101D35]">{opp.title}</h2>
              <p className="mt-1 text-xs text-[#475467]">{opp.evidence}</p>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <div className="text-right">
                <p className="font-mono text-base font-bold text-[#15803D] tabular-nums">
                  {formatZar(opp.impactZarAnnual)}
                </p>
                <p className="text-[11px] text-[#5F6B7A]">Annualised</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(opp.linkedPage, opp.linkedEntityId)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F5B81D] px-4 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] whitespace-nowrap cursor-pointer"
              >
                <span>{getOpportunityActionLabel(opp.category)}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
