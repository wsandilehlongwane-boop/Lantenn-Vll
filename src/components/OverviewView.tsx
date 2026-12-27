import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  ListChecks,
  Search,
  X,
} from 'lucide-react';
import {
  CommunicationTab,
  LantennState,
  NavSection,
  QuickActionType,
  RentTab,
  TenantsTab,
} from '../types/lantenn';
import {
  AgenticTodoItem,
  buildAgenticTodoQueue,
  buildUpcomingDates,
  computePortfolioAnalytics,
  GlobalSearchItem,
  searchPortfolioGlobal,
} from '../utils/analyticsEngine';
import { formatZAR, PortfolioSummary } from '../utils/portfolioMath';

interface OverviewViewProps {
  state: LantennState;
  summary: PortfolioSummary;
  onNavigate: (
    section: NavSection,
    options?: {
      rentTab?: RentTab;
      tenantsTab?: TenantsTab;
      commTab?: CommunicationTab;
    }
  ) => void;
  onOpenQuickAction: (action: QuickActionType | null) => void;
  onExecuteTodo: (item: AgenticTodoItem) => string | null;
  onRunRoutineAutopilot: () => { actionsRun: number; summaryText: string };
  onSelectSearchResult: (item: GlobalSearchItem) => void;
}

const CLARITY_BANNER_URL =
  '/assets/aistudio/7608D08B-2FE5-4F5B-9EB5-35F911C7FDEF_d590f894.png';

export function OverviewView({
  state,
  summary,
  onNavigate,
  onOpenQuickAction,
  onExecuteTodo,
  onRunRoutineAutopilot,
  onSelectSearchResult,
}: OverviewViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const analytics = useMemo(() => computePortfolioAnalytics(state), [state]);
  const todos = useMemo(
    () => buildAgenticTodoQueue(state, summary),
    [state, summary]
  );
  const upcomingDates = useMemo(() => buildUpcomingDates(state), [state]);

  const series = analytics.cashFlowSeries;
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(
    Math.max(0, series.length - 1)
  );

  useEffect(() => {
    setSelectedMonthIndex(Math.max(0, series.length - 1));
  }, [series.length]);

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const searchResults = useMemo(
    () => searchPortfolioGlobal(state, searchQuery),
    [state, searchQuery]
  );

  const automatableTodos = useMemo(
    () => todos.filter((item) => item.automatable),
    [todos]
  );

  const activeBarPoint = series[selectedMonthIndex] ?? series[series.length - 1];
  const maxBarIncome = Math.max(
    1,
    ...series.map((p) => p.income)
  );

  const handleTodoAction = (item: AgenticTodoItem) => {
    const feedback = onExecuteTodo(item);
    if (feedback) {
      setToastMessage(feedback);
    }
  };

  const handleRunAllRoutine = () => {
    const result = onRunRoutineAutopilot();
    if (result.actionsRun > 0) {
      setToastMessage(result.summaryText);
    }
  };

  // Workday-style suggested quick-action pills directly under the centered search bar
  const suggestedPills = useMemo(() => {
    const pills: { id: string; label: string; onClick: () => void }[] = [];

    const proofTodo = todos.find((t) => t.kind === 'approve_proofs');
    if (proofTodo) {
      pills.push({
        id: 'pill-proofs',
        label: `Confirm Proofs (${proofTodo.count})`,
        onClick: () => handleTodoAction(proofTodo),
      });
    }

    const quoteTodo = todos.find((t) => t.kind === 'approve_best_quote');
    if (quoteTodo) {
      pills.push({
        id: 'pill-best-quote',
        label: `Book Best Quote`,
        onClick: () => handleTodoAction(quoteTodo),
      });
    }

    const dispatchTodo = todos.find((t) => t.kind === 'dispatch_maintenance_quotes');
    if (dispatchTodo) {
      pills.push({
        id: 'pill-dispatch',
        label: `Auto-Quote Repairs (${dispatchTodo.count})`,
        onClick: () => handleTodoAction(dispatchTodo),
      });
    }

    const remindTodo = todos.find((t) => t.kind === 'remind_unpaid_rent');
    if (remindTodo) {
      pills.push({
        id: 'pill-remind',
        label: `Remind Unpaid (${remindTodo.count})`,
        onClick: () => handleTodoAction(remindTodo),
      });
    }

    pills.push(
      {
        id: 'pill-analytics',
        label: 'View Analytics',
        onClick: () => onNavigate('analytics'),
      },
      {
        id: 'pill-expense',
        label: 'Log Expense',
        onClick: () => onOpenQuickAction('log_expense'),
      }
    );

    return pills.slice(0, 5);
  }, [todos]);

  return (
    <div className="min-h-full bg-[#F5F5F8]">
      {/* Exact Unmodified "Where clarity meets possibility." Banner */}
      <section
        aria-label="Where clarity meets possibility"
        className="w-full bg-[#010942] border-b border-[#010942]"
      >
        <div className="max-w-[1280px] mx-auto flex items-center justify-center overflow-hidden">
          <img
            src={CLARITY_BANNER_URL}
            alt="Where clarity meets possibility."
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="block h-[130px] sm:h-[164px] lg:h-[186px] w-auto max-w-full object-contain select-none"
          />
        </div>
      </section>

      {/* Workday-Style Centered Command Search & Suggested Action Pills */}
      <section
        aria-label="Quick search and actions"
        className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-5"
      >
        <h1 className="text-[22px] sm:text-[25px] font-bold tracking-tight text-[#111827] text-center">
          Here&apos;s What&apos;s Happening
        </h1>

        <div ref={searchBoxRef} className="relative max-w-[540px] mx-auto mt-3.5">
          <div className="flex items-center gap-2.5 h-[42px] px-3.5 rounded-lg bg-[#FFFFFF] border border-[#D4D0DE] shadow-[0_1px_2px_rgba(17,24,39,0.04)] focus-within:border-[#142B6F] focus-within:ring-2 focus-within:ring-[#142B6F]/12 transition-all">
            <Search strokeWidth={1.75} className="w-4 h-4 text-[#5A6072] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search properties, tenants, repairs, or actions"
              aria-label="Search portfolio or run an action"
              className="w-full bg-transparent text-[14px] text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="text-[#5A6072] hover:text-[#111827] cursor-pointer"
              >
                <X strokeWidth={1.75} className="w-4 h-4" />
              </button>
            )}
          </div>

          {searchOpen && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-[48px] bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_12px_28px_rgba(20,43,111,0.12)] py-1 z-40 overflow-hidden">
              {searchResults.length === 0 ? (
                <div className="px-4 py-3 text-xs text-[#5A6072]">
                  No results for &ldquo;{searchQuery}&rdquo;
                </div>
              ) : (
                searchResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSearchResult(item);
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#F5F5F8] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-[#111827] truncate">
                        {item.title}
                      </div>
                      <div className="text-[12px] text-[#5A6072] truncate">
                        {item.subtitle}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-[#142B6F] bg-[#EEF1F9] px-2 py-0.5 rounded-[4px] shrink-0">
                      {item.category}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Suggested Quick-Action Controls */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {suggestedPills.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={pill.onClick}
              className="px-3 py-1.5 rounded-md bg-[#FFFFFF] border border-[#D4D0DE] hover:border-[#142B6F] hover:bg-[#EEF1F9] text-[13px] font-medium text-[#111827] hover:text-[#142B6F] transition-colors cursor-pointer"
            >
              {pill.label}
            </button>
          ))}
        </div>

        {/* Transient Action Confirmation */}
        {toastMessage && (
          <div
            role="status"
            className="mt-4 max-w-[720px] mx-auto px-4 py-2.5 rounded-md bg-[#142B6F] text-[#FFFFFF] text-[13px] font-medium flex items-center justify-between gap-3 shadow-sm"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 strokeWidth={1.75} className="w-4 h-4 text-[#FFD601] shrink-0" />
              <span>{toastMessage}</span>
            </span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="Dismiss notification"
              className="text-[#C7D2EE] hover:text-[#FFFFFF] cursor-pointer"
            >
              <X strokeWidth={1.75} className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {/* Workday 2-Column Workspace: Left = Date & To Do Queue, Right = Rent KPI Chart + Important Dates */}
      <section
        aria-label="Daily tasks and portfolio highlights"
        className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        {/* LEFT COLUMN: Date + Actionable To Do Queue */}
        <div className="lg:col-span-7 bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden">
          <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-[#EFEFF4] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[19px] sm:text-[21px] font-bold tracking-tight text-[#111827]">
                Thursday 24 December 2026
              </h2>
            </div>

            {automatableTodos.length > 0 ? (
              <button
                type="button"
                onClick={handleRunAllRoutine}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF] text-[13px] font-semibold transition-colors cursor-pointer"
              >
                <span>Run {automatableTodos.length} routine {automatableTodos.length === 1 ? 'task' : 'tasks'}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#142B6F]">
                <Check strokeWidth={2} className="w-4 h-4" />
                Routine tasks complete
              </span>
            )}
          </div>

          <div className="px-5 sm:px-6 pt-4 pb-2 flex items-center justify-between">
            <div className="flex items-center gap-2 text-[15px] font-bold text-[#111827]">
              <ListChecks strokeWidth={1.75} className="w-[18px] h-[18px] text-[#142B6F]" />
              <span>To Do</span>
            </div>
            <span className="text-[12.5px] font-medium text-[#5A6072] tabular-nums">
              {todos.length} {todos.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          {todos.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <div className="w-10 h-10 rounded-md bg-[#EEF1F9] text-[#142B6F] flex items-center justify-center mx-auto mb-2.5">
                <Check strokeWidth={2} className="w-5 h-5" />
              </div>
              <p className="text-[15px] font-semibold text-[#111827]">
                Everything is up to date
              </p>
              <p className="text-[13px] text-[#5A6072] mt-1">
                Rent reminders, proofs of payment, and maintenance quotes are all handled.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EFEFF4]">
              {todos.map((item, idx) => {
                const isTopAction = idx === 0 && item.automatable;
                return (
                  <li
                    key={item.id}
                    className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF9FC] transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="inline-block px-2 py-0.5 rounded-[4px] bg-[#EAF0FA] text-[#142B6F] text-[11px] font-semibold tracking-tight">
                        {item.dueLabel}
                      </span>
                      <div className="text-[14.5px] font-semibold text-[#111827] mt-1.5 leading-snug">
                        {item.title}
                      </div>
                      <div className="text-[12.5px] text-[#5A6072] mt-0.5 truncate">
                        {item.subtitle}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleTodoAction(item)}
                      className={`shrink-0 inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-md text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        isTopAction
                          ? 'bg-[#142B6F] hover:bg-[#0E2054] text-[#FFFFFF]'
                          : item.automatable
                            ? 'bg-[#FFFFFF] border border-[#142B6F]/35 text-[#142B6F] hover:bg-[#142B6F] hover:text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] border border-[#D4D0DE] text-[#111827] hover:border-[#142B6F] hover:text-[#142B6F]'
                      }`}
                    >
                      <span>{item.ctaLabel}</span>
                      {!item.automatable && <ChevronRight strokeWidth={1.75} className="w-3.5 h-3.5" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* RIGHT COLUMN: Clean KPI Rent Collected Bar Graph + Important Dates */}
        <div className="lg:col-span-5 space-y-5">
          {/* KPI Card — Inspired directly by Image 4 "Monthly sales" card */}
          <div className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-[#111827]">
                  Rent collected
                </h2>
                <p className="text-[12px] text-[#5A6072] mt-0.5">
                  {activeBarPoint?.month ?? state.currentMonthLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="inline-flex items-center gap-0.5 text-[13px] font-semibold text-[#142B6F] hover:underline cursor-pointer"
              >
                <span>Analytics</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 flex items-baseline justify-between gap-3">
              <div className="text-[34px] sm:text-[38px] font-extrabold tabular-nums tracking-tight text-[#111827] leading-none">
                {formatZAR(activeBarPoint?.income ?? summary.rentCollected)}
              </div>
              {activeBarPoint?.isCurrent ? (
                <div className="text-right">
                  <div className="text-[13px] font-bold text-[#142B6F] tabular-nums">
                    {summary.collectionRate}% collected
                  </div>
                  <div className="text-[12px] text-[#5A6072] tabular-nums">
                    {summary.outstandingAmount > 0
                      ? `${formatZAR(summary.outstandingAmount)} left`
                      : 'All paid'}
                  </div>
                </div>
              ) : (
                <div className="text-right">
                  <div className="text-[12.5px] font-semibold text-[#5A6072] tabular-nums">
                    Net {formatZAR(activeBarPoint?.netProfit ?? 0)}
                  </div>
                </div>
              )}
            </div>

            {/* 6-Month Clean Rounded-Top Bar Chart */}
            <div
              className="mt-6 grid grid-cols-6 gap-3 items-end h-[132px]"
              role="group"
              aria-label="6-month rent collected trend"
            >
              {series.map((point, index) => {
                const isSelected = index === selectedMonthIndex;
                const heightPct = Math.max(
                  16,
                  Math.round((point.income / maxBarIncome) * 100)
                );
                return (
                  <button
                    key={point.month}
                    type="button"
                    onClick={() => setSelectedMonthIndex(index)}
                    aria-pressed={isSelected}
                    aria-label={`${point.month}: ${formatZAR(point.income)}`}
                    className="flex flex-col items-center justify-end h-full gap-2 group cursor-pointer focus:outline-none"
                  >
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className={`w-full max-w-[34px] rounded-t-[4px] rounded-b-[2px] transition-all duration-300 ${
                          isSelected
                            ? 'bg-[#142B6F]'
                            : 'bg-[#E1DEE6] group-hover:bg-[#C6C2D4]'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span
                      className={`text-[12px] leading-none ${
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

          {/* Important Dates Card — Directly matching Workday's right-rail schedule card */}
          <div className="bg-[#FFFFFF] rounded-lg border border-[#DCD9E4] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-5 sm:p-6">
            <h2 className="text-[16px] font-bold text-[#111827] mb-3.5">
              Important Dates
            </h2>

            <div className="space-y-2">
              {upcomingDates.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onNavigate(d.targetSection)}
                  className="w-full flex items-center gap-3.5 p-2 -mx-2 rounded-md hover:bg-[#F5F5F8] text-left transition-colors cursor-pointer group"
                >
                  <div className="w-11 h-11 rounded-md bg-[#F5F5F8] border border-[#DCD9E4] flex flex-col items-center justify-center shrink-0">
                    <span className="text-[9.5px] font-bold tracking-wider uppercase text-[#142B6F] leading-none">
                      {d.monthShort}
                    </span>
                    <span className="text-[15px] font-extrabold text-[#111827] leading-tight tabular-nums">
                      {d.dayNum}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-semibold text-[#111827] truncate">
                      {d.title}
                    </div>
                    <div className="text-[12px] text-[#5A6072] truncate">
                      {d.subtitle}
                    </div>
                  </div>

                  <ChevronRight strokeWidth={1.75} className="w-4 h-4 text-[#9CA3AF] group-hover:text-[#142B6F] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
