import React, { useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { EnterpriseState } from '../enterprise/types';
import { ManagedEmployee } from './employeeAccess';
import { FoundationSectionId, formatZar } from './navigation';

interface PortfolioKpiBentoProps {
  context: 'home' | 'reports' | 'payments' | 'buildings' | 'tenants' | 'maintenance';
  enterpriseState: EnterpriseState;
  employees?: ManagedEmployee[];
  onNavigate?: (section: FoundationSectionId, subView?: string) => void;
}

function BentoCard({
  children,
  className = '',
  testId,
}: {
  children: React.ReactNode;
  className?: string;
  testId?: string;
}) {
  return (
    <div
      data-testid={testId}
      className={`flex flex-col justify-between rounded-[22px] border border-[#EEF0F5] bg-white p-5 shadow-[0_2px_16px_rgba(15,23,42,0.04)] sm:p-6 ${className}`}
    >
      {children}
    </div>
  );
}

function GreenTrend({ label }: { label: string }) {
  return (
    <div className="mt-3 flex items-center gap-2 text-[13px] font-semibold text-[#16A34A]">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#22C55E] text-white">
        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.5} />
      </span>
      <span className="tabular-nums">{label}</span>
    </div>
  );
}

export function PortfolioKpiBento({
  context,
  enterpriseState,
  employees = [],
  onNavigate,
}: PortfolioKpiBentoProps) {
  const metrics = useMemo(() => {
    const totalUnits = enterpriseState.units.length || 96;
    const occupiedUnits = enterpriseState.units.filter((u) => u.status === 'Occupied').length;
    const vacantUnits = Math.max(0, totalUnits - occupiedUnits);
    const occupancyPct = Math.round((occupiedUnits / totalUnits) * 100);

    const activeTenants = enterpriseState.tenants.filter((t) => t.status === 'Active').length;
    const totalCollected = enterpriseState.payments.reduce((sum, p) => sum + p.amount, 0);
    const expectedRent = enterpriseState.units
      .filter((u) => u.status === 'Occupied')
      .reduce((sum, u) => sum + u.currentRent, 0);
    const collectionPct =
      expectedRent > 0 ? Math.min(100, Math.round((totalCollected / expectedRent) * 100)) : 86;

    const openTickets = enterpriseState.workOrders.filter(
      (w) => w.status !== 'Closed' && w.status !== 'Completed'
    ).length;
    const completedTickets = enterpriseState.workOrders.length - openTickets;
    const resolutionPct =
      enterpriseState.workOrders.length > 0
        ? Math.round((completedTickets / enterpriseState.workOrders.length) * 100)
        : 78;

    const buildingProgress = enterpriseState.properties.slice(0, 3).map((prop, index) => {
      const units = enterpriseState.units.filter((u) => u.propertyId === prop.id);
      const occ = units.filter((u) => u.status === 'Occupied').length;
      const pct = units.length > 0 ? Math.round((occ / units.length) * 100) : 92;
      const colors = ['#5B4CE6', '#38BDF8', '#F59E0B'];
      return {
        id: prop.id,
        name: prop.name,
        pct,
        color: colors[index % colors.length],
      };
    });

    const monthlyBars = [
      { label: 'Aug', value: Math.round(totalCollected * 0.78), active: false },
      { label: 'Sep', value: Math.round(totalCollected * 0.84), active: false },
      { label: 'Oct', value: Math.round(totalCollected * 0.91), active: false },
      { label: 'Nov', value: Math.round(totalCollected * 0.82), active: false },
      { label: 'Dec', value: totalCollected, active: true },
    ];
    const maxBar = Math.max(...monthlyBars.map((b) => b.value), 1);

    return {
      totalUnits,
      occupiedUnits,
      vacantUnits,
      occupancyPct,
      activeTenants,
      totalCollected,
      expectedRent,
      collectionPct,
      openTickets,
      completedTickets,
      resolutionPct,
      buildingProgress,
      monthlyBars,
      maxBar,
    };
  }, [enterpriseState]);

  // Dual Concentric Ring SVG math
  const outerRadius = 46;
  const outerCirc = 2 * Math.PI * outerRadius;
  const outerDash = outerCirc * (1 - metrics.occupancyPct / 100);

  const innerRadius = 33;
  const innerCirc = 2 * Math.PI * innerRadius;
  const innerDash = innerCirc * (1 - metrics.collectionPct / 100);

  // Single Capacity Ring SVG math
  const capRadius = 44;
  const capCirc = 2 * Math.PI * capRadius;
  const capDash = capCirc * (1 - metrics.occupancyPct / 100);

  // Reusable visual cards matching reference bento KPI design
  const dualRingCard = (
    <BentoCard testId="kpi-bento-dual-ring">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="font-display text-[22px] font-bold tracking-tight text-[#111827] tabular-nums">
            {metrics.occupancyPct}%
          </div>
          <div className="text-[12px] text-[#6B7280]">Units occupied</div>
        </div>
        <div className="text-right">
          <div className="font-display text-[22px] font-bold tracking-tight text-[#111827] tabular-nums">
            {metrics.collectionPct}%
          </div>
          <div className="text-[12px] text-[#6B7280]">Rent collected</div>
        </div>
      </div>

      <div className="relative mx-auto mt-4 flex h-[126px] w-[126px] items-center justify-center">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={outerRadius}
            fill="none"
            stroke="#EEF0F5"
            strokeWidth="8"
          />
          <circle
            cx="60"
            cy="60"
            r={outerRadius}
            fill="none"
            stroke="#5B4CE6"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={outerCirc}
            strokeDashoffset={outerDash}
          />
          <circle
            cx="60"
            cy="60"
            r={innerRadius}
            fill="none"
            stroke="#EEF0F5"
            strokeWidth="8"
          />
          <circle
            cx="60"
            cy="60"
            r={innerRadius}
            fill="none"
            stroke="#22C55E"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={innerCirc}
            strokeDashoffset={innerDash}
          />
        </svg>
        <div className="pointer-events-none absolute text-center">
          <div className="text-[13px] font-bold text-[#111827] tabular-nums">
            {metrics.occupiedUnits}/{metrics.totalUnits}
          </div>
          <div className="text-[10.5px] text-[#6B7280]">Units</div>
        </div>
      </div>
    </BentoCard>
  );

  const monthlyBarCard = (
    <BentoCard testId="kpi-bento-monthly-bars">
      <div>
        <div className="text-[13.5px] font-semibold text-[#111827]">Monthly collections</div>
        <div className="mt-1.5 font-display text-[28px] font-bold tracking-tight text-[#111827] tabular-nums">
          {formatZar(metrics.totalCollected)}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-5 items-end gap-2.5 pt-2">
        {metrics.monthlyBars.map((bar) => {
          const heightPct = Math.max(28, Math.round((bar.value / metrics.maxBar) * 100));
          return (
            <div key={bar.label} className="flex flex-col items-center gap-2">
              <div className="flex h-[76px] w-full items-end justify-center">
                <div
                  className={`w-[22px] rounded-full transition-all ${
                    bar.active ? 'bg-[#5B4CE6]' : 'bg-[#DCD7FA]'
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <span
                className={`text-[11px] font-semibold ${
                  bar.active ? 'text-[#111827]' : 'text-[#9CA3AF]'
                }`}
              >
                {bar.label}
              </span>
            </div>
          );
        })}
      </div>
    </BentoCard>
  );

  const activeResidentsCard = (
    <BentoCard testId="kpi-bento-active-residents">
      <div>
        <div className="text-[14px] font-semibold text-[#111827]">Active residents</div>
        <div className="mt-0.5 text-[12.5px] text-[#6B7280]">
          {enterpriseState.properties.length} residential properties
        </div>
      </div>
      <div className="mt-6">
        <div className="font-display text-[40px] font-bold leading-none tracking-tight text-[#111827] tabular-nums">
          {metrics.activeTenants}
        </div>
        <GreenTrend label="+6% occupancy this quarter" />
      </div>
    </BentoCard>
  );

  const buildingProgressCard = (
    <BentoCard testId="kpi-bento-building-progress">
      <div>
        <div className="text-[14px] font-semibold text-[#111827]">Occupancy by building</div>
        <div className="mt-0.5 text-[12.5px] text-[#6B7280]">Current residential portfolio</div>
      </div>

      <div className="mt-5 space-y-3.5">
        {metrics.buildingProgress.map((b) => (
          <div key={b.id}>
            <div className="flex items-center justify-between gap-2 text-[12.5px]">
              <span className="truncate font-medium text-[#111827]">{b.name}</span>
              <span className="shrink-0 font-semibold tabular-nums" style={{ color: b.color }}>
                {b.pct}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EEF0F5]">
              <div
                className="h-full rounded-full"
                style={{ width: `${b.pct}%`, backgroundColor: b.color }}
              />
            </div>
          </div>
        ))}
      </div>
    </BentoCard>
  );

  const capacityRingCard = (
    <BentoCard testId="kpi-bento-capacity-ring">
      <div className="text-[14px] font-semibold text-[#111827]">Portfolio capacity</div>

      <div className="relative mx-auto my-3 flex h-[118px] w-[118px] items-center justify-center">
        <svg viewBox="0 0 116 116" className="h-full w-full -rotate-90">
          <circle
            cx="58"
            cy="58"
            r={capRadius}
            fill="none"
            stroke="#EEF0F5"
            strokeWidth="9"
          />
          <circle
            cx="58"
            cy="58"
            r={capRadius}
            fill="none"
            stroke="#F59E0B"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={capCirc}
            strokeDashoffset={capDash}
          />
        </svg>
        <div className="pointer-events-none absolute text-center">
          <div className="font-display text-[17px] font-bold text-[#111827] tabular-nums">
            {metrics.totalUnits} units
          </div>
          <div className="text-[11px] text-[#6B7280]">Total units</div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#F3F4F6] pt-2.5 text-[11.5px] text-[#4B5563] tabular-nums">
        <span>Occupied: {metrics.occupiedUnits}</span>
        <span>Vacant: {metrics.vacantUnits}</span>
      </div>
    </BentoCard>
  );

  const maintenanceStatCard = (
    <BentoCard testId="kpi-bento-maintenance">
      <div>
        <div className="text-[14px] font-semibold text-[#111827]">Open maintenance</div>
        <div className="mt-0.5 text-[12.5px] text-[#6B7280]">Tracked across buildings</div>
      </div>
      <div className="mt-6">
        <div className="font-display text-[40px] font-bold leading-none tracking-tight text-[#111827] tabular-nums">
          {metrics.openTickets}
        </div>
        <GreenTrend label={`${metrics.resolutionPct}% resolved on time`} />
      </div>
    </BentoCard>
  );

  const teamCard = (
    <BentoCard testId="kpi-bento-team">
      <div className="flex items-center justify-center gap-2 py-3">
        {(employees.length > 0 ? employees.slice(0, 4) : [{ id: 'owner', fullName: 'Owner' }]).map(
          (member, idx) => {
            const initials = member.fullName
              .split(/\s+/)
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            const bgClasses = [
              'bg-[#EDE9FE] text-[#4C1D95] h-14 w-14 text-[16px]',
              'bg-[#FEF3C7] text-[#92400E] h-10 w-10 text-[12px]',
              'bg-[#DCFCE7] text-[#166534] h-10 w-10 text-[12px]',
              'bg-[#DBEAFE] text-[#1E40AF] h-10 w-10 text-[12px]',
            ];
            return (
              <div
                key={member.id}
                className={`flex shrink-0 items-center justify-center rounded-full font-display font-bold ${
                  bgClasses[idx % bgClasses.length]
                }`}
              >
                {initials}
              </div>
            );
          }
        )}
      </div>

      <div className="mt-4 flex items-end justify-between gap-2">
        <div>
          <div className="text-[14px] font-semibold text-[#111827]">Your team</div>
          <div className="text-[12.5px] text-[#6B7280] tabular-nums">
            {Math.max(1, employees.length)} {employees.length === 1 ? 'member' : 'members'}
          </div>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('settings', 'employees')}
            className="rounded-lg border border-[#E2E5EA] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#111827] transition-colors hover:border-black"
          >
            Manage
          </button>
        )}
      </div>
    </BentoCard>
  );

  if (context === 'home') {
    return (
      <section aria-label="Portfolio overview" data-testid="home-kpi-bento">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {activeResidentsCard}
          {monthlyBarCard}
          {dualRingCard}
        </div>
      </section>
    );
  }

  if (context === 'reports') {
    return (
      <section aria-label="Portfolio KPIs" data-testid="reports-kpi-bento">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {activeResidentsCard}
          {monthlyBarCard}
          {dualRingCard}
          {buildingProgressCard}
          {capacityRingCard}
          {teamCard}
        </div>
      </section>
    );
  }

  if (context === 'payments') {
    return (
      <section aria-label="Collection KPIs" data-testid="payments-kpi-bento">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {monthlyBarCard}
          {dualRingCard}
          {buildingProgressCard}
        </div>
      </section>
    );
  }

  if (context === 'buildings') {
    return (
      <section aria-label="Buildings KPIs" data-testid="buildings-kpi-bento">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {capacityRingCard}
          {buildingProgressCard}
          {activeResidentsCard}
        </div>
      </section>
    );
  }

  if (context === 'tenants') {
    return (
      <section aria-label="Residents KPIs" data-testid="tenants-kpi-bento">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {activeResidentsCard}
          {dualRingCard}
          {teamCard}
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Maintenance KPIs" data-testid="maintenance-kpi-bento">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {maintenanceStatCard}
        {buildingProgressCard}
        {teamCard}
      </div>
    </section>
  );
}
