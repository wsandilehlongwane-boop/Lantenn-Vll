import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { computePortfolioIntelligence, getScopedPortfolio } from '../analyticsEngine';
import { DataTable, MetricStrip, PageHeader, SectionCard } from '../components/EnterpriseUI';
import { AuditHistoryTable } from '../components/DualAxisProfile';
import { QuickActionKind } from '../components/QuickActionModals';
import { hasPermission } from '../permissions';
import { formatCompactZar, formatZar } from '../service';
import { AgentWorkerId, EnterpriseState, PageId, RouteState } from '../types';
import {
  buildOperationalSignal,
  buildRoleActionQueue,
  DEMO_ROLE_HUBS,
  evaluateApprovalAuthority,
  formatRoleName,
  getRoleApprovalLimit,
  parseCommandBarAction,
  RoleQueueItem,
} from '../workflowEngine';

export function HomeWorkspaceViews({
  state,
  route,
  onNavigate,
  onOpenQuickAction,
  onSwitchUser,
  onToggleTeamMode,
  onToggleAgentWorker,
  onDecideApproval,
  onApproveQuotation,
  onQuickMatchPayment,
  onApproveExpense,
  onMarkWorkOrderFixed,
  onSendRenewalOffer,
  onMarkNotificationRead,
  onMarkAllRead,
}: {
  state: EnterpriseState;
  route: RouteState;
  onNavigate: (page: PageId, entityId?: string, subTab?: string) => void;
  onOpenQuickAction: (kind: QuickActionKind) => void;
  onSwitchUser?: (employeeId: string) => void;
  onToggleTeamMode?: (enabled: boolean) => void;
  onToggleAgentWorker?: (agentId: AgentWorkerId) => void;
  onDecideApproval: (id: string, decision: 'Approved' | 'Rejected', notes: string) => void;
  onApproveQuotation?: (woId: string, quoteId: string) => void;
  onQuickMatchPayment?: (paymentId: string, chargeId: string) => void;
  onApproveExpense?: (expenseId: string, nextStatus: 'Approved' | 'Paid') => void;
  onMarkWorkOrderFixed?: (woId: string) => void;
  onSendRenewalOffer?: (leaseId: string) => void;
  onToggleTaskChecklist?: (taskId: string, itemId: string) => void;
  onUpdateTaskStatus?: (taskId: string, status: 'Open' | 'In Progress' | 'Completed') => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllRead: () => void;
}) {
  const activeUser = state.employees.find((e) => e.id === state.activeUserId) ?? state.employees[0];
  const activeOrg = state.organisations.find((o) => o.id === state.activeOrganisationId) ?? state.organisations[0];
  const teamMode = state.teamModeEnabled !== false;
  const intel = useMemo(() => computePortfolioIntelligence(state), [state]);
  const scoped = useMemo(() => getScopedPortfolio(state), [state]);

  const [commandInput, setCommandInput] = useState('');
  const [commandFocused, setCommandFocused] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [inspectAgentAudit, setInspectAgentAudit] = useState(false);
  const [approvalNotes, setApprovalNotes] = useState<Record<string, string>>({});

  const canFinance = hasPermission(activeUser.roleId, 'view_portfolio_financials');
  const isContractor = activeUser.roleId === 'external_contractor';

  const commandResults = useMemo(
    () => parseCommandBarAction(state, commandInput, activeUser.roleId),
    [state, commandInput, activeUser.roleId]
  );

  // 1. ROLE-DERIVED ACTION HUB (HOME)
  if (route.page === 'home-dashboard') {
    const queue = buildRoleActionQueue(state, activeUser.roleId);
    const signal = buildOperationalSignal(state, activeUser.roleId);
    const limitZar = getRoleApprovalLimit(activeUser.roleId);
    const hubMeta = DEMO_ROLE_HUBS.find((h) => h.roleId === activeUser.roleId);
    const hubTitle = hubMeta?.hubTitle ?? 'Portfolio Operations Hub';
    const limitText = Number.isFinite(limitZar)
      ? limitZar > 0
        ? `Approval Limit ${formatZar(limitZar)}`
        : 'Vendor Scope Only'
      : 'Unlimited Authority';

    const quickCommands = isContractor
      ? [
          { label: 'My open jobs', command: 'open maintenance' },
          { label: 'Meridian tickets', command: 'Meridian' },
        ]
      : [
          { label: 'Log maintenance for Meridian 204', command: 'Log maintenance for Meridian 204' },
          { label: 'Match payments', command: 'Match payments' },
          { label: 'Show leases expiring in 60 days', command: 'Show leases expiring in 60 days' },
          { label: 'Approve quotes', command: 'Approve quotes' },
        ];

    const runQueuePrimary = (item: RoleQueueItem) => {
      if (item.actionKind === 'approve-item' && item.targetId) {
        onDecideApproval(item.targetId, 'Approved', `Approved from ${hubTitle}`);
        return;
      }
      if (item.actionKind === 'approve-quote' && item.targetId && item.secondaryTargetId && onApproveQuotation) {
        onApproveQuotation(item.targetId, item.secondaryTargetId);
        return;
      }
      if (item.actionKind === 'match-payment' && item.targetId && item.secondaryTargetId && onQuickMatchPayment) {
        onQuickMatchPayment(item.targetId, item.secondaryTargetId);
        return;
      }
      if (item.actionKind === 'approve-expense' && item.targetId && onApproveExpense) {
        onApproveExpense(item.targetId, 'Approved');
        return;
      }
      if (item.actionKind === 'mark-fixed' && item.targetId && onMarkWorkOrderFixed) {
        onMarkWorkOrderFixed(item.targetId);
        return;
      }
      if (item.actionKind === 'send-renewal' && item.targetId && onSendRenewalOffer) {
        onSendRenewalOffer(item.targetId);
        return;
      }
      onNavigate(item.linkedPage, item.linkedEntityId);
    };

    const agentWorkers = state.agentWorkers ?? [];
    const recentEvents = (state.domainEvents ?? []).slice(0, 4);

    return (
      <div className="space-y-4">
        {/* Top Role Hub Header + Progressive Mode Switch */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#101D35]">{hubTitle}</h1>
              <span className="text-xs font-medium text-[#5F6B7A]">
                · {activeOrg.name} · {limitText}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {teamMode && onSwitchUser && (
              <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E0E0E0] bg-white p-1">
                {DEMO_ROLE_HUBS.map((hub) => {
                  const active = activeUser.roleId === hub.roleId;
                  return (
                    <button
                      key={hub.roleId}
                      type="button"
                      onClick={() => onSwitchUser(hub.employeeId)}
                      className={`h-7 rounded-lg px-2.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#142B6F] text-white'
                          : 'text-[#475467] hover:bg-[#F5F7FA] hover:text-[#101D35]'
                      }`}
                    >
                      {hub.shortLabel}
                    </button>
                  );
                })}
              </div>
            )}

            {!isContractor && (
              <button
                type="button"
                onClick={() => onOpenQuickAction('create-work-order')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F5B81D] px-4 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Log Ticket
              </button>
            )}
          </div>
        </div>

        {/* Yellow Operational Signal Banner (Decisions / Blockers / Urgent Attention) */}
        <div
          className={`flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
            signal.tone === 'amber'
              ? 'border-[#F5B81D] bg-[#FFFBEB]'
              : 'border-[#142B6F] bg-[#142B6F] text-white'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                signal.tone === 'amber' ? 'text-[#B45309]' : 'text-[#FFD601]'
              }`}
            />
            <div className="min-w-0">
              <p className={`text-xs font-bold ${signal.tone === 'amber' ? 'text-[#101D35]' : 'text-white'}`}>
                {signal.headline}
              </p>
              <p className={`mt-0.5 text-[11px] ${signal.tone === 'amber' ? 'text-[#5F6B7A]' : 'text-white/80'}`}>
                {signal.detail}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(signal.targetPage, signal.targetEntityId)}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#F5B81D] px-3.5 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] whitespace-nowrap cursor-pointer"
          >
            <span>{signal.actionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Inline Command / Action Bar (NOT an AI Chat Panel) */}
        <div className="relative rounded-xl border border-[#E0E0E0] bg-white p-3">
          <div className="flex items-center gap-2.5">
            <Search className="h-4 w-4 shrink-0 text-[#5F6B7A]" />
            <input
              type="text"
              value={commandInput}
              onFocus={() => setCommandFocused(true)}
              onChange={(e) => {
                setCommandInput(e.target.value);
                setCommandFocused(true);
              }}
              aria-label="Command bar"
              placeholder='Run a command — e.g. "Log maintenance for Meridian 204", "Match payments", "Show leases expiring in 60 days"'
              className="h-8 flex-1 bg-transparent text-xs text-[#101D35] placeholder:text-[#7A8596] focus:outline-none"
            />
            {commandInput && (
              <button
                type="button"
                aria-label="Clear command"
                onClick={() => {
                  setCommandInput('');
                  setCommandFocused(false);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#6B7686] hover:bg-[#F5F7FA] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#F1F4F8] pt-2">
            <span className="text-[11px] font-semibold text-[#6B7686]">Commands:</span>
            {quickCommands.map((qc) => (
              <button
                key={qc.label}
                type="button"
                onClick={() => {
                  setCommandInput(qc.command);
                  setCommandFocused(true);
                }}
                className="rounded-lg border border-[#E2E6EE] bg-[#FAFBFD] px-2.5 py-1 text-[11px] font-semibold text-[#142B6F] hover:border-[#142B6F] hover:bg-white cursor-pointer"
              >
                {qc.label}
              </button>
            ))}
          </div>

          {commandFocused && commandInput.trim().length > 0 && (
            <div className="mt-2 overflow-hidden rounded-xl border border-[#142B6F]/25 bg-[#FAFBFD]">
              {commandResults.length === 0 ? (
                <p className="px-3.5 py-2.5 text-xs text-[#5F6B7A]">No matching action or record.</p>
              ) : (
                <div className="divide-y divide-[#E8ECF2]">
                  {commandResults.map((res) => (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => {
                        if (res.actionType === 'quick-action' && res.quickAction) {
                          onOpenQuickAction(res.quickAction);
                        } else if (res.page) {
                          onNavigate(res.page, res.entityId, res.subTab);
                        }
                        setCommandInput('');
                        setCommandFocused(false);
                      }}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-white cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#101D35]">{res.title}</p>
                        <p className="truncate text-[11px] text-[#5F6B7A]">{res.detail}</p>
                      </div>
                      <span className="inline-flex h-7 shrink-0 items-center rounded-lg bg-[#F5B81D] px-3 text-[11px] font-bold text-[#101D35]">
                        {res.verb}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Primary 2-Column Decision Surface */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* LEFT 8 COLUMNS: Role-Derived Decision Queue */}
          <div className="lg:col-span-8 space-y-4">
            <div className="overflow-hidden rounded-xl border border-[#E0E0E0] bg-white">
              <div className="flex items-center justify-between border-b border-[#E6E9EF] bg-[#FAFBFD] px-4 py-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-[#101D35]">
                    Awaiting My Action ({queue.length})
                  </h2>
                  <span className="text-xs text-[#5F6B7A]">· {formatRoleName(activeUser.roleId)}</span>
                </div>
                {!isContractor && (
                  <button
                    type="button"
                    onClick={() => onNavigate('my-approvals')}
                    className="text-xs font-semibold text-[#142B6F] hover:underline cursor-pointer"
                  >
                    All Approvals ({state.approvals.filter((a) => a.status === 'Pending').length})
                  </button>
                )}
              </div>

              {queue.length === 0 ? (
                <div className="p-10 text-center">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-[#15803D]" />
                  <p className="mt-2 text-xs font-semibold text-[#101D35]">No items awaiting your decision.</p>
                </div>
              ) : (
                <div className="divide-y divide-[#EEF1F6]">
                  {queue.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[#FAFBFD] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        {/* Line 1: What happened + Urgency + Age */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                          <span
                            className={`font-bold ${
                              item.urgency === 'critical'
                                ? 'text-[#DC2626]'
                                : item.urgency === 'warning'
                                ? 'text-[#B45309]'
                                : 'text-[#142B6F]'
                            }`}
                          >
                            {item.category}
                          </span>
                          <span className="text-[#CBD5E1]">·</span>
                          <span className="font-mono text-[#5F6B7A]">{item.ageLabel}</span>
                          <span className="text-[#CBD5E1]">·</span>
                          <span className="text-[#475467]">{item.buildingUnit}</span>
                          {item.agentBadge && (
                            <>
                              <span className="text-[#CBD5E1]">·</span>
                              <span className="font-semibold text-[#142B6F]">{item.agentBadge}</span>
                            </>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onNavigate(item.linkedPage, item.linkedEntityId)}
                          className="block truncate text-left text-sm font-bold text-[#101D35] hover:text-[#142B6F] hover:underline cursor-pointer"
                        >
                          {item.whatHappened}
                        </button>

                        {/* Line 2: Why in my queue + Who owns it next / Blocker */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
                          <span className="text-[#5F6B7A]">{item.whyInMyQueue}</span>
                          <span className="text-[#334155]">
                            Next: <strong className="font-semibold text-[#101D35]">{item.nextOwner}</strong>
                          </span>
                          {item.blockerLabel && (
                            <span className="font-semibold text-[#B45309]">{item.blockerLabel}</span>
                          )}
                        </div>
                      </div>

                      {/* Right: Amount + 1 Primary Button + Secondary Ellipsis */}
                      <div className="flex items-center justify-end gap-2 shrink-0">
                        {item.amountLabel && (
                          <span className="mr-1 font-mono text-xs font-bold text-[#101D35] tabular-nums">
                            {item.amountLabel}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => runQueuePrimary(item)}
                          className={`h-8 rounded-lg px-3.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            item.canExecuteDirectly
                              ? 'bg-[#F5B81D] text-[#101D35] hover:bg-[#E5A80F]'
                              : 'border border-[#DCE1EA] bg-white text-[#101D35] hover:border-[#142B6F]'
                          }`}
                        >
                          {item.primaryActionLabel}
                        </button>

                        <div className="relative">
                          <button
                            type="button"
                            aria-label="More item actions"
                            onClick={() => setOpenMenuId(openMenuId === item.id ? null : item.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE1EA] bg-white text-[#5F6B7A] hover:text-[#101D35] cursor-pointer"
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </button>
                          {openMenuId === item.id && (
                            <div className="absolute right-0 top-9 z-30 w-44 overflow-hidden rounded-xl border border-[#E0E0E0] bg-white py-1 shadow-lg">
                              {item.secondaryActions.map((sa) => (
                                <button
                                  key={sa.label}
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onNavigate(sa.page, sa.entityId);
                                  }}
                                  className="block w-full px-3 py-2 text-left text-xs font-medium text-[#101D35] hover:bg-[#F5F7FA] cursor-pointer"
                                >
                                  {sa.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Domain Event Handoffs Strip (shows cross-role event architecture) */}
            {teamMode && !isContractor && (
              <div className="overflow-hidden rounded-xl border border-[#E0E0E0] bg-white">
                <div className="flex items-center justify-between border-b border-[#E6E9EF] bg-[#FAFBFD] px-4 py-2.5">
                  <h3 className="text-xs font-bold text-[#101D35]">Cross-Role Event Handoffs</h3>
                  <span className="font-mono text-[11px] text-[#5F6B7A]">{recentEvents.length} recent</span>
                </div>
                <div className="divide-y divide-[#EEF1F6]">
                  {recentEvents.map((ev) => (
                    <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                      <div className="min-w-0 flex-1">
                        <span className="font-mono text-[11px] font-bold text-[#142B6F]">{ev.type}</span>
                        <span className="mx-1.5 text-[#CBD5E1]">·</span>
                        <span className="font-medium text-[#101D35]">{ev.summary}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-[11px] text-[#5F6B7A]">
                        <span>
                          Next: <strong className="text-[#101D35]">{formatRoleName(ev.nextOwnerRole)}</strong>
                        </span>
                        <span className="font-mono text-[#6B7686]">{ev.timestamp}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT 4 COLUMNS: Actionable Portfolio Pulse + Governed Agent System of Record */}
          <div className="lg:col-span-4 space-y-4">
            {/* Compact Portfolio Numbers (every row links directly to its workspace) */}
            <div className="overflow-hidden rounded-xl border border-[#E0E0E0] bg-white">
              <div className="border-b border-[#E6E9EF] bg-[#142B6F] px-4 py-3 text-white">
                <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-white/75">
                  {activeOrg.name}
                </p>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="font-mono text-xl font-bold tabular-nums">
                    {canFinance ? `${intel.collectionEfficiencyPct}%` : `${intel.openWorkOrdersCount} open`}
                  </span>
                  <span className="text-xs text-[#FFD601] font-semibold">
                    {canFinance ? `${formatCompactZar(intel.settledCollectedRent)} / ${formatCompactZar(intel.billedRentalIncome)}` : 'Maintenance'}
                  </span>
                </div>
              </div>

              <div className="divide-y divide-[#EEF1F6] text-xs">
                {!isContractor && (
                  <button
                    type="button"
                    onClick={() => onNavigate('property-register')}
                    className="flex w-full items-center justify-between px-4 py-2.5 hover:bg-[#FAFBFD] cursor-pointer"
                  >
                    <span className="text-[#475467]">Buildings & Occupancy</span>
                    <span className="font-mono font-bold text-[#101D35] tabular-nums">
                      {scoped.properties.length} · {intel.occupancyRatePct}%
                    </span>
                  </button>
                )}
                {canFinance && (
                  <>
                    <button
                      type="button"
                      onClick={() => onNavigate(hasPermission(activeUser.roleId, 'reconcile_payments') ? 'reconciliation-centre' : 'finance-overview')}
                      className="flex w-full items-center justify-between px-4 py-2.5 hover:bg-[#FAFBFD] cursor-pointer"
                    >
                      <span className="text-[#475467]">Needs Matching</span>
                      <span className="font-mono font-bold text-[#B45309] tabular-nums">
                        {formatCompactZar(intel.pendingSettlementAmount + intel.unallocatedAmount)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('arrears-management')}
                      className="flex w-full items-center justify-between px-4 py-2.5 hover:bg-[#FAFBFD] cursor-pointer"
                    >
                      <span className="text-[#475467]">Late Rent</span>
                      <span className="font-mono font-bold text-[#DC2626] tabular-nums">
                        {formatCompactZar(intel.totalArrears)}
                      </span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('work-order-register')}
                  className="flex w-full items-center justify-between px-4 py-2.5 hover:bg-[#FAFBFD] cursor-pointer"
                >
                  <span className="text-[#475467]">Open Maintenance</span>
                  <span className="font-mono font-bold text-[#101D35] tabular-nums">
                    {intel.openWorkOrdersCount} tickets
                  </span>
                </button>
                {!isContractor && (
                  <button
                    type="button"
                    onClick={() => onNavigate('lease-renewals')}
                    className="flex w-full items-center justify-between px-4 py-2.5 hover:bg-[#FAFBFD] cursor-pointer"
                  >
                    <span className="text-[#475467]">Expiring Leases</span>
                    <span className="font-mono font-bold text-[#142B6F] tabular-nums">
                      {state.leases.filter((l) => scoped.propertyIds.has(l.propertyId) && l.status === 'Expiring Soon').length}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Governed Agent System of Record (Team Mode only) */}
            {teamMode && !isContractor && (
              <div className="overflow-hidden rounded-xl border border-[#E0E0E0] bg-white">
                <div className="flex items-center justify-between border-b border-[#E6E9EF] bg-[#FAFBFD] px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#101D35]">
                    <ShieldCheck className="h-4 w-4 text-[#142B6F]" />
                    <span>Governed Agents</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectAgentAudit((v) => !v)}
                    className="text-[11px] font-semibold text-[#142B6F] hover:underline cursor-pointer"
                  >
                    {inspectAgentAudit ? 'Hide Audit' : 'Review Audit'}
                  </button>
                </div>

                <div className="divide-y divide-[#EEF1F6]">
                  {agentWorkers.map((ag) => (
                    <div key={ag.id} className="px-4 py-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#101D35]">{ag.name}</span>
                        {onToggleAgentWorker && (
                          <button
                            type="button"
                            onClick={() => onToggleAgentWorker(ag.id)}
                            className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[10px] font-bold cursor-pointer ${
                              ag.status === 'Active'
                                ? 'border-[#DCE1EA] bg-white text-[#15803D] hover:border-[#DC2626] hover:text-[#DC2626]'
                                : 'border-[#F5B81D] bg-[#FFFBEB] text-[#B45309]'
                            }`}
                          >
                            {ag.status === 'Active' ? (
                              <>
                                <Pause className="h-2.5 w-2.5" />
                                <span>Pause</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-2.5 w-2.5" />
                                <span>Resume</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-[#5F6B7A]">{ag.ruleSummary}</p>
                      <div className="mt-1.5 flex items-center gap-3 font-mono text-[10px] text-[#475467] tabular-nums">
                        <span>{ag.autoHandledCount} handled</span>
                        <span className="font-bold text-[#B45309]">{ag.awaitingReviewCount} awaiting review</span>
                        {ag.policyLimitZar > 0 && <span>Cap {formatCompactZar(ag.policyLimitZar)}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Single-Owner Mode Unlock Card */}
            {!teamMode && onToggleTeamMode && (
              <div className="rounded-xl border border-[#E0E0E0] bg-white p-4">
                <p className="text-xs font-bold text-[#101D35]">Single-Owner Mode Active</p>
                <p className="mt-1 text-[11px] text-[#5F6B7A]">
                  Managing as one portfolio owner. Enable Team Mode to unlock role hubs, approval limits, and governed agents.
                </p>
                <button
                  type="button"
                  onClick={() => onToggleTeamMode(true)}
                  className="mt-3 h-8 rounded-lg bg-[#142B6F] px-3 text-xs font-bold text-white hover:bg-[#101D35] cursor-pointer"
                >
                  Enable Team Mode
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Agent & Human Audit Trail Drawer */}
        {inspectAgentAudit && (
          <AuditHistoryTable events={state.auditTrail.slice(0, 12)} />
        )}
      </div>
    );
  }

  // 2. APPROVALS (with policy authority limits)
  if (route.page === 'my-approvals' || route.page === 'my-tasks' || route.page === 'task-details') {
    const pending = state.approvals.filter((a) => a.status === 'Pending');
    const history = state.approvals.filter((a) => a.status !== 'Pending');
    return (
      <div>
        <PageHeader title="Approvals" metaLine={`Authority: ${formatRoleName(activeUser.roleId)}`} />
        <MetricStrip
          columns={3}
          items={[
            { label: 'Waiting', value: String(pending.length), tone: 'warning' },
            { label: 'Total Amount', value: formatZar(pending.reduce((s, a) => s + a.amount, 0)) },
            { label: 'Decided', value: String(history.length), tone: 'success' },
          ]}
        />
        <div className="space-y-3">
          {pending.map((apr) => {
            const auth = evaluateApprovalAuthority(activeUser.roleId, apr.amount);
            return (
              <div key={apr.id} className="rounded-xl border border-[#E0E0E0] bg-white p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onNavigate(apr.linkedPage, apr.linkedEntityId)}
                      className="text-left text-sm font-bold text-[#142B6F] hover:underline cursor-pointer"
                    >
                      {apr.title}
                    </button>
                    <p className="mt-1 text-xs text-[#5F6B7A]">{apr.summary}</p>
                    <p className={`mt-1 text-[11px] font-semibold ${auth.canApprove ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                      {auth.blockerLabel}
                    </p>
                  </div>
                  <p className="font-mono text-lg font-bold text-[#101D35] tabular-nums shrink-0">{formatZar(apr.amount)}</p>
                </div>
                <div className="mt-3.5 flex flex-col gap-2 border-t border-[#F1F4F8] pt-3 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={approvalNotes[apr.id] ?? ''}
                    onChange={(e) => setApprovalNotes((prev) => ({ ...prev, [apr.id]: e.target.value }))}
                    placeholder="Decision note (recorded in audit trail)..."
                    className="h-8 flex-1 rounded-lg border border-[#DCE1EA] px-3 text-xs text-[#101D35] focus:border-[#142B6F] focus:outline-none"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={!auth.canApprove}
                      onClick={() => onDecideApproval(apr.id, 'Rejected', approvalNotes[apr.id] ?? '')}
                      className="h-8 rounded-lg border border-[#DC2626] bg-white px-3.5 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-40 cursor-pointer"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={!auth.canApprove}
                      onClick={() => onDecideApproval(apr.id, 'Approved', approvalNotes[apr.id] ?? '')}
                      className="h-8 rounded-lg bg-[#F5B81D] px-4 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] disabled:opacity-40 cursor-pointer"
                    >
                      {auth.canApprove ? 'Approve' : `Routed to ${formatRoleName(auth.nextOwnerRole)}`}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {pending.length === 0 && (
            <div className="rounded-xl border border-[#E0E0E0] bg-white p-8 text-center text-xs text-[#5F6B7A]">
              No approvals waiting.
            </div>
          )}
        </div>
      </div>
    );
  }

  // 3. NOTIFICATIONS
  if (route.page === 'notifications') {
    return (
      <div>
        <PageHeader title="Notifications" primaryAction={{ label: 'Mark All Read', onClick: onMarkAllRead }} />
        <SectionCard title="Recent" noPadding>
          <div className="divide-y divide-[#F1F4F8]">
            {state.notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  onMarkNotificationRead(n.id);
                  onNavigate(n.linkedPage, n.linkedEntityId);
                }}
                className={`flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[#FAFBFD] cursor-pointer ${
                  n.read ? 'bg-white' : 'bg-[#FFFDF5]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#101D35]">{n.title}</p>
                  <p className="mt-0.5 text-xs text-[#5F6B7A]">{n.message}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#94A3B8]" />
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  // 4. UPCOMING DATES
  return (
    <div>
      <PageHeader
        title="Upcoming Dates"
        primaryAction={{
          label: 'Schedule Inspection',
          icon: <CalendarIcon className="h-3.5 w-3.5" />,
          onClick: () => onOpenQuickAction('schedule-inspection'),
        }}
      />
      <DataTable
        rows={state.calendarEvents}
        searchPlaceholder="Search dates..."
        searchFields={(e) => [e.title, e.date, e.category]}
        onRowClick={(e) => onNavigate(e.linkedPage, e.linkedEntityId)}
        columns={[
          { key: 'date', header: 'Date', sortValue: (e) => e.date, render: (e) => <span className="font-mono font-semibold text-[#101D35]">{e.date}</span> },
          { key: 'time', header: 'Time', render: (e) => <span className="font-mono text-[#5F6B7A]">{e.time}</span> },
          { key: 'title', header: 'Event', sortValue: (e) => e.title, render: (e) => <span className="font-semibold text-[#142B6F]">{e.title}</span> },
          { key: 'prop', header: 'Building', render: (e) => state.properties.find((p) => p.id === e.propertyId)?.name ?? 'All Buildings' },
        ]}
      />
    </div>
  );
}
