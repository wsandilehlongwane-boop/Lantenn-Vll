import { useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, ChevronRight } from 'lucide-react';
import { LantennState, NavSection, RentTab } from '../types/lantenn';
import { computePortfolioAnalytics } from '../utils/analyticsEngine';
import { formatZAR } from '../utils/portfolioMath';

interface AnalyticsViewProps {
  state: LantennState;
  onNavigate: (
    section: NavSection,
    options?: { rentTab?: RentTab; propertyId?: string }
  ) => void;
  onRunRoutineAutopilot: () => { actionsRun: number; summaryText: string };
  onOpenAddTenant: () => void;
}

type AnalyticsTab = 'overview' | 'collection' | 'properties' | 'maintenance';

export function AnalyticsView({
  state,
  onNavigate,
  onRunRoutineAutopilot,
  onOpenAddTenant,
}: AnalyticsViewProps) {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('overview');
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const report = useMemo(() => computePortfolioAnalytics(state), [state]);
  const series = report.cashFlowSeries;
  const activeIdx =
    selectedMonthIdx !== null && selectedMonthIdx < series.length
      ? selectedMonthIdx
      : Math.max(0, series.length - 1);
  const activePoint = series[activeIdx] ?? series[series.length - 1];
  const maxBarValue = Math.max(1, ...series.map((p) => p.income));

  const donutRadius = 42;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const occupiedStroke =
    (Math.min(100, Math.max(0, report.occupancyRate)) / 100) * donutCircumference;

  const handleRunAutopilot = () => {
    const res = onRunRoutineAutopilot();
    if (res.actionsRun > 0) {
      setFeedback(res.summaryText);
    }
  };

  return (
    <div className="space-y-5">
      {/* Workday-Style Header + Inline Summary Totals + Primary Action */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-[#111827]">
            Analytics
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13.5px] text-[#5A6072]">
            <span>
              Collected:{' '}
              <strong className="font-bold text-[#111827] tabular-nums">
                {formatZAR(report.rentCollected)}
              </strong>
            </span>
            <span>
              Occupancy:{' '}
              <strong className="font-bold text-[#111827] tabular-nums">
                {report.occupancyRate}%
              </strong>
            </span>
            <span>
              Net profit:{' '}
              <strong className="font-bold text-[#111827] tabular-nums">
                {formatZAR(report.netOperatingIncome)}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {report.automationCoverage.routineTasksReady > 0 && (
            <button
              type="button"
              onClick={handleRunAutopilot}
              className="px-3.5 py-2 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-[13px] font-semibold transition-colors cursor-pointer"
            >
              Run {report.automationCoverage.routineTasksReady} routine tasks
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('finances')}
            className="px-3.5 py-2 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] hover:border-[#142B6F] text-[13px] font-semibold text-[#111827] hover:text-[#142B6F] transition-colors cursor-pointer"
          >
            Open Finances
          </button>
        </div>
      </div>

      {/* Workday Underline Tab Strip */}
      <div className="border-b border-[#E1DEE6] flex items-center gap-6 overflow-x-auto">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'collection', label: 'Collection' },
            { id: 'properties', label: 'Properties' },
            { id: 'maintenance', label: 'Maintenance & Automation' },
          ] as { id: AnalyticsTab; label: string }[]
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 text-[14px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-[#142B6F] text-[#142B6F] font-semibold'
                  : 'border-transparent text-[#5A6072] hover:text-[#111827] font-medium'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-md bg-[#142B6F] text-[#FFFFFF] text-[13px] font-medium flex items-center gap-2"
        >
          <CheckCircle2 strokeWidth={1.75} className="w-4 h-4 text-[#FFD601] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* OVERVIEW BENTO GRID (Image 4 KPI Card Language) */}
      {(activeTab === 'overview' || activeTab === 'collection') && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Card 1: Rent Collected Bar Chart */}
          <div className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14.5px] font-semibold text-[#111827]">
                  Rent collected
                </h2>
                <span className="text-[12px] text-[#5A6072]">
                  {activePoint?.month ?? state.currentMonthLabel}
                </span>
              </div>

              <div className="mt-2.5 text-[34px] font-extrabold tabular-nums tracking-tight text-[#111827] leading-none">
                {formatZAR(activePoint?.income ?? report.rentCollected)}
              </div>

              <div className="mt-2 flex items-center gap-2 text-[12.5px]">
                <span className="inline-flex items-center gap-0.5 font-semibold text-[#142B6F]">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  {report.collectionRate}% collected
                </span>
                <span className="text-[#9CA3AF]">·</span>
                <span className="text-[#5A6072] tabular-nums">
                  {report.outstandingAmount > 0
                    ? `${formatZAR(report.outstandingAmount)} left`
                    : 'All paid'}
                </span>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-6 gap-2.5 items-end h-[126px]">
              {series.map((point, idx) => {
                const isSelected = idx === activeIdx;
                const heightPct = Math.max(
                  18,
                  Math.round((point.income / maxBarValue) * 100)
                );
                return (
                  <button
                    key={point.month}
                    type="button"
                    onClick={() => setSelectedMonthIdx(idx)}
                    aria-label={`${point.month}: ${formatZAR(point.income)}`}
                    className="flex flex-col items-center justify-end h-full gap-1.5 group cursor-pointer"
                  >
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className={`w-full max-w-[30px] rounded-t-[4px] rounded-b-[2px] transition-all ${
                          isSelected
                            ? 'bg-[#142B6F]'
                            : 'bg-[#E1DEE6] group-hover:bg-[#C6C2D4]'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span
                      className={`text-[11.5px] leading-none ${
                        isSelected
                          ? 'font-bold text-[#142B6F]'
                          : 'font-medium text-[#6B7280]'
                      }`}
                    >
                      {point.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card 2: Portfolio Occupancy Donut */}
          <div className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-6 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[14.5px] font-semibold text-[#111827]">
                  Occupancy
                </h2>
                <p className="text-[12px] text-[#5A6072] mt-0.5">
                  {report.occupiedUnits} of {report.totalUnits} units leased
                </p>
              </div>
              <div className="text-right">
                <div className="text-[18px] font-extrabold text-[#111827] tabular-nums leading-none">
                  {report.avgTenantOnTimeRate}%
                </div>
                <div className="text-[11.5px] text-[#5A6072] mt-0.5">
                  On-time pay
                </div>
              </div>
            </div>

            <div className="my-4 flex items-center justify-center">
              <div className="relative w-[112px] h-[112px]">
                <svg
                  viewBox="0 0 100 100"
                  className="w-full h-full -rotate-90"
                  aria-label={`Occupancy ${report.occupancyRate} percent`}
                >
                  <circle
                    cx="50"
                    cy="50"
                    r={donutRadius}
                    fill="none"
                    stroke="#E1DEE6"
                    strokeWidth="10"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={donutRadius}
                    fill="none"
                    stroke="#142B6F"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${occupiedStroke} ${donutCircumference}`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[22px] font-extrabold text-[#111827] tabular-nums leading-none">
                    {report.occupancyRate}%
                  </span>
                  <span className="text-[11px] text-[#5A6072] mt-0.5">
                    Leased
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#EFEFF4] flex items-center justify-between gap-2 text-[12.5px]">
              <span className="text-[#5A6072]">
                {report.vacantUnits > 0
                  ? `${report.vacantUnits} vacant · ${formatZAR(report.vacantUnitPotentialMonthly)}/mo`
                  : '100% occupied'}
              </span>
              {report.vacantUnits > 0 && (
                <button
                  type="button"
                  onClick={onOpenAddTenant}
                  className="font-semibold text-[#142B6F] hover:underline cursor-pointer"
                >
                  Fill vacancy
                </button>
              )}
            </div>
          </div>

          {/* Card 3: Net Operating Income */}
          <div className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14.5px] font-semibold text-[#111827]">
                  Net profit
                </h2>
                <span className="text-[12px] text-[#5A6072]">This month</span>
              </div>

              <div className="mt-2.5 text-[34px] font-extrabold tabular-nums tracking-tight text-[#111827] leading-none">
                {formatZAR(report.netOperatingIncome)}
              </div>

              <div className="mt-2 text-[12.5px] font-semibold text-[#142B6F]">
                {report.profitMargin}% profit margin
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <div>
                <div className="flex items-center justify-between text-[12.5px] mb-1">
                  <span className="text-[#5A6072]">Rent in</span>
                  <span className="font-semibold text-[#111827] tabular-nums">
                    {formatZAR(report.rentCollected)}
                  </span>
                </div>
                <div className="h-2 rounded-[3px] bg-[#EFEFF4] overflow-hidden">
                  <div className="h-full rounded-[3px] bg-[#142B6F]" style={{ width: '100%' }} />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[12.5px] mb-1">
                  <span className="text-[#5A6072]">Expenses</span>
                  <span className="font-semibold text-[#111827] tabular-nums">
                    {formatZAR(report.totalExpenses)}
                  </span>
                </div>
                <div className="h-2 rounded-[3px] bg-[#EFEFF4] overflow-hidden">
                  <div
                    className="h-full rounded-[3px] bg-[#FFD601]"
                    style={{
                      width: `${
                        report.rentCollected > 0
                          ? Math.min(
                              100,
                              Math.round((report.totalExpenses / report.rentCollected) * 100)
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('finances')}
              className="mt-4 pt-3 border-t border-[#EFEFF4] flex items-center justify-between text-[13px] font-semibold text-[#142B6F] hover:underline cursor-pointer"
            >
              <span>View expense breakdown</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* SECOND ROW: Property Performance + Maintenance Costs + Automation Impact */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Card 4: Collection by Property (Image 4 Madrid/Lisbon Progress Bars) */}
        {(activeTab === 'overview' || activeTab === 'properties' || activeTab === 'collection') && (
          <div
            className={`bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-6 ${
              activeTab === 'properties' ? 'lg:col-span-3' : 'lg:col-span-1'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-[14.5px] font-semibold text-[#111827]">
                  Property collection
                </h2>
                <p className="text-[12px] text-[#5A6072]">
                  {state.currentMonthLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('properties')}
                className="text-[12.5px] font-semibold text-[#142B6F] hover:underline cursor-pointer"
              >
                All properties
              </button>
            </div>

            <div className="space-y-3.5">
              {report.propertyPerformance.map((prop) => (
                <button
                  key={prop.propertyId}
                  type="button"
                  onClick={() =>
                    onNavigate('properties', { propertyId: prop.propertyId })
                  }
                  className="w-full text-left group cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[13px] mb-1">
                    <span className="font-medium text-[#111827] group-hover:text-[#142B6F] truncate pr-2">
                      {prop.propertyName}
                    </span>
                    <span className="font-bold text-[#142B6F] tabular-nums shrink-0">
                      {prop.collectionRate}%
                    </span>
                  </div>
                  <div className="h-2 rounded-[3px] bg-[#EFEFF4] overflow-hidden">
                    <div
                      className={`h-full rounded-[3px] transition-all ${
                        prop.collectionRate >= 100
                          ? 'bg-[#142B6F]'
                          : prop.collectionRate >= 70
                            ? 'bg-[#4662B0]'
                            : 'bg-[#FFD601]'
                      }`}
                      style={{ width: `${Math.min(100, prop.collectionRate)}%` }}
                    />
                  </div>
                  {activeTab === 'properties' && (
                    <div className="mt-1 flex items-center justify-between text-[12px] text-[#5A6072] tabular-nums">
                      <span>
                        {prop.suburb} · {prop.occupiedUnits}/{prop.totalUnits} leased
                      </span>
                      <span>
                        Collected {formatZAR(prop.collected)} · Net {formatZAR(prop.netProfit)}
                      </span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Card 5: Maintenance & Repeat Costs */}
        {(activeTab === 'overview' || activeTab === 'maintenance') && (
          <div className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14.5px] font-semibold text-[#111827]">
                  Maintenance spend
                </h2>
                <span className="text-[12px] text-[#5A6072]">
                  {report.openMaintenanceCount} open
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-md bg-[#F5F5F8] border border-[#DCD9E4]">
                  <div className="text-[11.5px] text-[#5A6072]">Quote savings</div>
                  <div className="text-[20px] font-extrabold text-[#142B6F] tabular-nums mt-0.5">
                    {formatZAR(report.potentialQuoteSavings)}
                  </div>
                </div>
                <div className="p-3.5 rounded-md bg-[#F5F5F8] border border-[#DCD9E4]">
                  <div className="text-[11.5px] text-[#5A6072]">Repeat cost</div>
                  <div className="text-[20px] font-extrabold text-[#111827] tabular-nums mt-0.5">
                    {formatZAR(report.repeatIssueTotalCost)}
                  </div>
                </div>
              </div>

              {report.topRepeatIssueLabel && (
                <div className="mt-4 p-3.5 rounded-md bg-[#FFFBEB] border border-[#F5E08A]">
                  <div className="text-[11.5px] font-bold text-[#142B6F]">
                    Repeat asset alert
                  </div>
                  <div className="text-[13px] font-semibold text-[#111827] mt-0.5">
                    {report.topRepeatIssueLabel}
                  </div>
                  <div className="text-[12px] text-[#5A6072] mt-0.5">
                    Consider replacing this asset instead of repeat callouts.
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('maintenance')}
              className="mt-4 pt-3 border-t border-[#EFEFF4] flex items-center justify-between text-[13px] font-semibold text-[#142B6F] hover:underline cursor-pointer"
            >
              <span>Manage maintenance jobs</span>
              <ChevronRight strokeWidth={1.75} className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Card 6: Automation Coverage & Time Saved */}
        {(activeTab === 'overview' || activeTab === 'maintenance') && (
          <div className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14.5px] font-semibold text-[#111827]">
                  Automation
                </h2>
                <span className="text-[12px] font-semibold text-[#142B6F] tabular-nums">
                  {report.automationCoverage.activeRules}/{report.automationCoverage.totalRules} active
                </span>
              </div>

              <div className="mt-2.5 text-[34px] font-extrabold tabular-nums tracking-tight text-[#111827] leading-none">
                {report.automationCoverage.routineTasksReady}
                <span className="text-[15px] font-semibold text-[#5A6072] ml-2">
                  ready to run
                </span>
              </div>

              <p className="mt-2 text-[13px] text-[#5A6072]">
                {report.automationCoverage.estimatedMinutesSavedIfRun > 0
                  ? `Saves ~${report.automationCoverage.estimatedMinutesSavedIfRun} min of manual follow-up right now.`
                  : 'All routine rent, lease, and maintenance tasks are cleared.'}
              </p>

              <div className="mt-4 space-y-2 text-[12.5px]">
                <div className="flex items-center justify-between py-1.5 border-b border-[#EFEFF4]">
                  <span className="text-[#5A6072]">Expiring leases (60d)</span>
                  <span className="font-semibold text-[#111827] tabular-nums">
                    {report.expiringSoonLeasesCount}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-[#EFEFF4]">
                  <span className="text-[#5A6072]">Unsigned leases</span>
                  <span className="font-semibold text-[#111827] tabular-nums">
                    {report.pendingSignaturesCount}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-[#5A6072]">Quotes ready to compare</span>
                  <span className="font-semibold text-[#111827] tabular-nums">
                    {report.quotesReadyCount}
                  </span>
                </div>
              </div>
            </div>

            {report.automationCoverage.routineTasksReady > 0 ? (
              <button
                type="button"
                onClick={handleRunAutopilot}
                className="mt-4 w-full py-2.5 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-[13px] font-semibold transition-colors cursor-pointer"
              >
                Run routine tasks now
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="mt-4 pt-3 border-t border-[#EFEFF4] flex items-center justify-between text-[13px] font-semibold text-[#142B6F] hover:underline cursor-pointer"
              >
                <span>Automation rules</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
