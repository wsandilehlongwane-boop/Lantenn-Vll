import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  History,
  Phone,
  Plus,
  Send,
  Star,
  User,
  Wrench,
} from 'lucide-react';
import { getScopedPortfolio } from '../analyticsEngine';
import { AuditHistoryTable, DocumentVaultTable, DualAxisProfile } from '../components/DualAxisProfile';
import { PageHeader, SectionCard, StatusLabel } from '../components/EnterpriseUI';
import { QuickActionKind } from '../components/QuickActionModals';
import {
  ProcessRibbonStage,
  WorkdayInPlaceTab,
  WorkdayWorkspace,
} from '../components/WorkdayGrid';
import { hasPermission } from '../permissions';
import { computeTicketAgeDays, formatTicketAge, formatZar } from '../service';
import {
  EnterpriseState,
  PageId,
  RouteState,
  TicketUpdate,
  WorkOrder,
  WorkOrderStatus,
} from '../types';
import {
  evaluateApprovalAuthority,
  formatRoleName,
  getWorkOrderBlockerInfo,
} from '../workflowEngine';

const PIPELINE_STEPS = ['Reported', 'Quotes', 'Approved', 'Booked', 'Fixed'] as const;

function getPipelineStepIndex(status: WorkOrderStatus): number {
  switch (status) {
    case 'Logged':
    case 'Triaged':
      return 0;
    case 'Awaiting Quotes':
      return 1;
    case 'Pending Approval':
      return 2;
    case 'Scheduled':
    case 'In Progress':
    case 'Awaiting Verification':
      return 3;
    case 'Completed':
    case 'Closed':
      return 4;
    default:
      return 0;
  }
}

export function MaintenanceViews({
  state,
  route,
  onNavigate,
  onOpenQuickAction,
  onUpdateWorkOrderStatus,
  onApproveQuotation,
  onLogTicketUpdate,
  onRequestQuotes,
  onCreateTicketFromInspection,
}: {
  state: EnterpriseState;
  route: RouteState;
  onNavigate: (page: PageId, entityId?: string) => void;
  onOpenQuickAction: (kind: QuickActionKind) => void;
  onUpdateWorkOrderStatus: (woId: string, status: WorkOrderStatus, note?: string) => void;
  onApproveQuotation: (woId: string, quoteId: string) => void;
  onLogTicketUpdate: (woId: string, recipient: TicketUpdate['recipient'], message: string) => void;
  onRequestQuotes: (woId: string, contractorIds: string[]) => void;
  onCreateTicketFromInspection: (inspectionId: string) => void;
  onTriggerPreventativeWo?: (scheduleId: string) => void;
}) {
  const activeUser = state.employees.find((e) => e.id === state.activeUserId) ?? state.employees[0];
  const activeOrg = state.organisations.find((o) => o.id === state.activeOrganisationId) ?? state.organisations[0];
  const isContractor = activeUser.roleId === 'external_contractor';
  const canManage = hasPermission(activeUser.roleId, 'manage_maintenance');
  const canApproveQuotes = hasPermission(activeUser.roleId, 'approve_quotations');
  const scoped = useMemo(() => getScopedPortfolio(state), [state]);

  const [stageFilter, setStageFilter] = useState<string>(
    route.page === 'quotations-approvals' ? 'needs_approval' : 'open'
  );
  useEffect(() => {
    if (route.page === 'quotations-approvals') setStageFilter('needs_approval');
    else if (route.page === 'work-order-register' || route.page === 'maintenance-overview') {
      setStageFilter('open');
    }
  }, [route.page]);
  const [quickFilter, setQuickFilter] = useState<string>('all');
  const [savedFilter, setSavedFilter] = useState<string>('none');
  const [vendorSection, setVendorSection] = useState<string>('jobs');

  // Detail view states
  const [updateRecipient, setUpdateRecipient] = useState<TicketUpdate['recipient']>('Tenant');
  const [updateText, setUpdateText] = useState('');
  const [selectedProviderIds, setSelectedProviderIds] = useState<string[]>([]);

  const visibleWOs = useMemo(() => {
    const list = isContractor
      ? state.workOrders.filter((w) => w.contractorId === activeUser.contractorId)
      : state.workOrders.filter((w) => scoped.propertyIds.has(w.propertyId));

    return [...list].sort((a, b) => {
      const aDone = a.status === 'Completed' || a.status === 'Closed' ? 1 : 0;
      const bDone = b.status === 'Completed' || b.status === 'Closed' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      const aEmerg = a.priority === 'Emergency' ? 0 : a.priority === 'Urgent' ? 1 : 2;
      const bEmerg = b.priority === 'Emergency' ? 0 : b.priority === 'Urgent' ? 1 : 2;
      if (aEmerg !== bEmerg) return aEmerg - bEmerg;
      return computeTicketAgeDays(b.createdAt) - computeTicketAgeDays(a.createdAt);
    });
  }, [state.workOrders, isContractor, activeUser.contractorId, scoped.propertyIds]);

  // 1. SINGLE WORK ORDER DETAIL VIEW (Preserves RedRabbit 5-Step Progress + Approval Limit Routing)
  if (route.page === 'work-order-details') {
    const wo = visibleWOs.find((w) => w.id === route.entityId) ?? visibleWOs[0] ?? state.workOrders[0];
    const prop = state.properties.find((p) => p.id === wo.propertyId);
    const bld = state.buildings.find((b) => b.id === wo.buildingId);
    const unit = wo.unitId ? state.units.find((u) => u.id === wo.unitId) : undefined;
    const ctr = state.contractors.find((c) => c.id === wo.contractorId);
    const ageDays = computeTicketAgeDays(wo.createdAt);
    const stepIdx = getPipelineStepIndex(wo.status);
    const blockerInfo = getWorkOrderBlockerInfo(wo, activeUser.roleId);

    const matchingProviders = state.contractors.filter((c) => c.trades.includes(wo.category));
    const providerPool = matchingProviders.length > 0 ? matchingProviders : state.contractors.slice(0, 4);

    const nextStageMap: Partial<Record<WorkOrderStatus, { next: WorkOrderStatus; label: string }>> = {
      Logged: { next: 'Awaiting Quotes', label: 'Request Quotes' },
      Triaged: { next: 'Awaiting Quotes', label: 'Request Quotes' },
      'Awaiting Quotes': { next: 'Pending Approval', label: 'Route for Approval' },
      'Pending Approval': { next: 'Scheduled', label: 'Approve & Book' },
      Scheduled: { next: 'In Progress', label: 'Start Work' },
      'In Progress': { next: 'Completed', label: 'Mark Fixed / Billing-Ready' },
      'Awaiting Verification': { next: 'Completed', label: 'Confirm Fixed' },
    };
    const nextAction = nextStageMap[wo.status];

    return (
      <div className="space-y-5">
        <PageHeader
          title={wo.title}
          subtitle={`${wo.workOrderNumber} · ${prop?.name ?? ''} · ${unit ? `Apt ${unit.unitNumber}` : bld?.name ?? ''} · ${wo.category}`}
          primaryAction={
            nextAction
              ? {
                  label: nextAction.label,
                  icon: <CheckCircle2 className="h-4 w-4" />,
                  onClick: () => onUpdateWorkOrderStatus(wo.id, nextAction.next, `Stage advanced to ${nextAction.next}`),
                }
              : undefined
          }
          secondaryActions={[{ label: 'All Maintenance', onClick: () => onNavigate('work-order-register') }]}
        />

        {/* 5-Step Progress Bar + Blocker Banner */}
        <div className="rounded-xl border border-[#E0E0E0] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF1F6] pb-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span
                className={`inline-flex items-center gap-1 font-mono font-bold ${
                  wo.status === 'Completed' || wo.status === 'Closed'
                    ? 'text-[#15803D]'
                    : ageDays >= 7 || wo.priority === 'Emergency'
                    ? 'text-[#DC2626]'
                    : 'text-[#B45309]'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {wo.status === 'Completed' || wo.status === 'Closed' ? 'Fixed / Billing-Ready' : formatTicketAge(wo.createdAt)}
              </span>
              <span className="text-[#CBD5E1]">·</span>
              <StatusLabel label={wo.priority} />
              {blockerInfo.blockerText && (
                <>
                  <span className="text-[#CBD5E1]">·</span>
                  <span className="font-semibold text-[#B45309]">{blockerInfo.blockerText}</span>
                </>
              )}
            </div>
            <span className="font-mono text-sm font-bold text-[#101D35] tabular-nums">
              {formatZar(wo.approvedAmount ?? wo.estimatedCost)}
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-5 gap-2">
            {PIPELINE_STEPS.map((step, idx) => {
              const done = idx <= stepIdx;
              const current = idx === stepIdx;
              return (
                <div key={step} className="text-center">
                  <div className={`h-1.5 rounded-full ${done ? 'bg-[#F5B81D]' : 'bg-[#EAEDF2]'}`} />
                  <p className={`mt-1.5 text-[11px] ${current ? 'font-bold text-[#142B6F]' : done ? 'font-medium text-[#334155]' : 'text-[#94A3B8]'}`}>
                    {step}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <SectionCard title="Quotes & Approval Authority">
              {wo.quotations.length > 0 ? (
                <div className="divide-y divide-[#EEF1F6] rounded-xl border border-[#E0E0E0]">
                  {wo.quotations.map((q) => {
                    const auth = evaluateApprovalAuthority(activeUser.roleId, q.amount);
                    return (
                      <div key={q.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#101D35]">{q.contractorName}</p>
                          <p className="mt-0.5 text-xs text-[#5F6B7A]">{q.scopeSummary}</p>
                          {q.status === 'Submitted' && (
                            <p className={`mt-1 text-[11px] font-semibold ${auth.canApprove ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                              {auth.blockerLabel}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-sm font-bold text-[#101D35] tabular-nums">
                            {formatZar(q.amount)}
                          </span>
                          {q.status === 'Submitted' && canApproveQuotes ? (
                            <button
                              type="button"
                              disabled={!auth.canApprove}
                              onClick={() => onApproveQuotation(wo.id, q.id)}
                              className="h-8 rounded-lg bg-[#F5B81D] px-3.5 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] disabled:opacity-45 cursor-pointer"
                            >
                              {auth.canApprove ? 'Approve Quote' : `Route to ${formatRoleName(auth.nextOwnerRole)}`}
                            </button>
                          ) : (
                            <StatusLabel label={q.status} />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#5F6B7A]">No quotes submitted yet.</p>
              )}

              {!isContractor && wo.status !== 'Completed' && wo.status !== 'Closed' && (
                <div className="mt-4 border-t border-[#EEF1F6] pt-4">
                  <p className="text-xs font-bold text-[#101D35]">Request Quotes ({wo.category})</p>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {providerPool.map((p) => {
                      const alreadyQuoted = wo.quotations.some((q) => q.contractorId === p.id);
                      const checked = selectedProviderIds.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-xs ${
                            alreadyQuoted
                              ? 'border-[#EEF1F6] bg-[#F8FAFC] opacity-60'
                              : checked
                              ? 'border-[#142B6F] bg-[#F8FAFC] cursor-pointer'
                              : 'border-[#E0E0E0] bg-white hover:border-[#142B6F] cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              disabled={alreadyQuoted}
                              checked={checked}
                              onChange={() =>
                                setSelectedProviderIds((prev) =>
                                  prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                                )
                              }
                              className="h-3.5 w-3.5 accent-[#142B6F]"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#101D35]">{p.companyName}</p>
                              <p className="text-[11px] text-[#5F6B7A]">
                                {p.rating.toFixed(1)} ★ · {p.completedJobs} jobs · {p.slaCompliancePct}% on-time
                              </p>
                            </div>
                          </div>
                          {alreadyQuoted && <span className="text-[11px] font-semibold text-[#15803D]">Quoted</span>}
                        </label>
                      );
                    })}
                  </div>
                  {selectedProviderIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onRequestQuotes(wo.id, selectedProviderIds);
                        setSelectedProviderIds([]);
                      }}
                      className="mt-3 h-8 rounded-lg bg-[#F5B81D] px-4 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer"
                    >
                      Request {selectedProviderIds.length} Quote{selectedProviderIds.length > 1 ? 's' : ''}
                    </button>
                  )}
                </div>
              )}
            </SectionCard>

            <SectionCard title="Stakeholder Updates">
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {(['Tenant', 'Owner', 'Contractor', 'Everyone'] as TicketUpdate['recipient'][]).map((rec) => (
                    <button
                      key={rec}
                      type="button"
                      onClick={() => setUpdateRecipient(rec)}
                      className={`h-7 rounded-lg px-3 text-xs font-semibold cursor-pointer ${
                        updateRecipient === rec
                          ? 'bg-[#142B6F] text-white'
                          : 'border border-[#DCE1EA] bg-white text-[#475467]'
                      }`}
                    >
                      To {rec}
                    </button>
                  ))}
                </div>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!updateText.trim()) return;
                    onLogTicketUpdate(wo.id, updateRecipient, updateText);
                    setUpdateText('');
                  }}
                >
                  <input
                    value={updateText}
                    onChange={(e) => setUpdateText(e.target.value)}
                    placeholder={`Write update for ${updateRecipient.toLowerCase()}...`}
                    className="h-9 flex-1 rounded-lg border border-[#DCE1EA] px-3 text-xs text-[#101D35] focus:border-[#142B6F] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#F5B81D] px-4 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </button>
                </form>

                <div className="space-y-2">
                  {(wo.updates ?? []).map((u) => (
                    <div key={u.id} className="rounded-lg border border-[#EEF1F6] bg-[#FAFBFD] p-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#101D35]">
                          {u.author} → {u.recipient}
                        </span>
                        <span className="font-mono text-[#6B7686]">{u.sentAt}</span>
                      </div>
                      <p className="mt-1 text-xs text-[#334155]">{u.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </SectionCard>
          </div>

          <div className="space-y-5 lg:col-span-4">
            <SectionCard title="Record Summary">
              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between border-b border-[#F1F4F8] pb-2">
                  <dt className="text-[#5F6B7A]">Ticket #</dt>
                  <dd className="font-mono font-bold text-[#101D35]">{wo.workOrderNumber}</dd>
                </div>
                <div className="flex justify-between border-b border-[#F1F4F8] pb-2">
                  <dt className="text-[#5F6B7A]">Building</dt>
                  <dd className="font-semibold text-[#101D35]">{prop?.name}</dd>
                </div>
                {unit && (
                  <div className="flex justify-between border-b border-[#F1F4F8] pb-2">
                    <dt className="text-[#5F6B7A]">Apartment</dt>
                    <dd className="font-mono font-semibold text-[#101D35]">{unit.unitNumber}</dd>
                  </div>
                )}
                <div className="flex justify-between border-b border-[#F1F4F8] pb-2">
                  <dt className="text-[#5F6B7A]">Next Owner</dt>
                  <dd className="font-semibold text-[#142B6F]">{blockerInfo.nextOwner}</dd>
                </div>
                <div className="flex justify-between border-b border-[#F1F4F8] pb-2">
                  <dt className="text-[#5F6B7A]">Vendor</dt>
                  <dd>
                    {ctr && !isContractor ? (
                      <button type="button" onClick={() => onNavigate('contractor-profile', ctr.id)} className="font-semibold text-[#142B6F] hover:underline cursor-pointer">
                        {ctr.companyName}
                      </button>
                    ) : (
                      <span className="font-semibold text-[#101D35]">{ctr?.companyName ?? 'Unassigned'}</span>
                    )}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5F6B7A]">Booked Slot</dt>
                  <dd className="font-mono text-[#101D35]">{wo.scheduledDate ?? 'Not booked'}</dd>
                </div>
              </dl>
            </SectionCard>
          </div>
        </div>
      </div>
    );
  }

  // 2. VENDOR / CONTRACTOR DUAL-AXIS PROFILE
  if (route.page === 'contractor-profile') {
    const ctr = state.contractors.find((c) => c.id === route.entityId) ?? state.contractors[0];
    const ctrWOs = state.workOrders.filter((w) => w.contractorId === ctr.id);
    const ctrDocs = state.documents.filter((d) => d.category === 'Contractor SLA');
    const ctrAudit = state.auditTrail.filter((a) => a.module === 'Maintenance');

    return (
      <DualAxisProfile
        entityName={ctr.companyName}
        entityIdLabel={`${ctr.code} · ${ctr.trades.join(', ')}`}
        entitySubline={`${ctr.contactName} · ${ctr.phone} · BEE ${ctr.beeLevel}`}
        initials={ctr.companyName.slice(0, 2).toUpperCase()}
        statusLabel={`${ctr.status} · ${ctr.slaCompliancePct}% On-Time · ${ctr.rating.toFixed(1)} ★`}
        backLabel="All Maintenance"
        onBack={() => onNavigate('work-order-register')}
        sections={[
          { id: 'jobs', label: 'Assigned Jobs', count: ctrWOs.length, icon: <Wrench className="h-3.5 w-3.5" /> },
          { id: 'summary', label: 'Vendor Details', icon: <User className="h-3.5 w-3.5" /> },
          { id: 'documents', label: 'Compliance & SLA', count: ctrDocs.length, icon: <FileText className="h-3.5 w-3.5" /> },
          { id: 'history', label: 'History', count: ctrAudit.length, icon: <History className="h-3.5 w-3.5" /> },
        ]}
        activeSectionId={vendorSection}
        onSectionChange={setVendorSection}
      >
        {vendorSection === 'jobs' && (
          <div className="divide-y divide-[#EEF1F6] rounded-xl border border-[#E0E0E0]">
            {ctrWOs.map((w) => (
              <div
                key={w.id}
                onClick={() => onNavigate('work-order-details', w.id)}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-[#FAFBFD] cursor-pointer text-xs"
              >
                <div>
                  <p className="font-bold text-[#142B6F]">{w.workOrderNumber} · {w.title}</p>
                  <p className="mt-0.5 text-[#5F6B7A]">{formatTicketAge(w.createdAt)} · {w.status}</p>
                </div>
                <span className="font-mono font-bold text-[#101D35]">{formatZar(w.approvedAmount ?? w.estimatedCost)}</span>
              </div>
            ))}
          </div>
        )}
        {vendorSection === 'summary' && (
          <dl className="grid grid-cols-2 gap-4 rounded-xl border border-[#E0E0E0] p-4 text-xs md:grid-cols-4">
            <div><dt className="text-[#5F6B7A]">Contact</dt><dd className="mt-0.5 font-semibold">{ctr.contactName}</dd></div>
            <div><dt className="text-[#5F6B7A]">Phone</dt><dd className="mt-0.5 font-mono">{ctr.phone}</dd></div>
            <div><dt className="text-[#5F6B7A]">Jobs Completed</dt><dd className="mt-0.5 font-mono font-bold">{ctr.completedJobs}</dd></div>
            <div><dt className="text-[#5F6B7A]">Insurance Expiry</dt><dd className="mt-0.5 font-mono">{ctr.insuranceExpiry}</dd></div>
          </dl>
        )}
        {vendorSection === 'documents' && <DocumentVaultTable documents={ctrDocs} exportFileName="lantenn-vendor-docs" />}
        {vendorSection === 'history' && <AuditHistoryTable events={ctrAudit} />}
      </DualAxisProfile>
    );
  }

  // 3. SERVICE PROVIDERS DIRECTORY (accessible from Maintenance overflow menu)
  if (route.page === 'contractor-directory' && !isContractor) {
    return (
      <div>
        <PageHeader
          title="Service Providers"
          secondaryActions={[{ label: 'Maintenance Tickets', onClick: () => onNavigate('work-order-register') }]}
        />
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {state.contractors.map((c) => (
            <div
              key={c.id}
              onClick={() => onNavigate('contractor-profile', c.id)}
              className="rounded-xl border border-[#E0E0E0] bg-white p-4 hover:border-[#142B6F] cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#142B6F]">{c.companyName}</h3>
                  <p className="mt-0.5 text-xs text-[#5F6B7A]">{c.trades.join(' · ')}</p>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#101D35]">
                  <Star className="h-3 w-3 fill-[#F5B81D] text-[#F5B81D]" />
                  {c.rating.toFixed(1)}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[#F1F4F8] pt-2.5 text-xs text-[#5F6B7A]">
                <span className="inline-flex items-center gap-1 font-mono"><Phone className="h-3 w-3" />{c.phone}</span>
                <span className="font-mono font-semibold text-[#101D35]">{c.slaCompliancePct}% on-time</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 4. MAIN WORKDAY MAINTENANCE PERSISTENT WORKSPACE
  const openWOs = visibleWOs.filter((w) => w.status !== 'Completed' && w.status !== 'Closed');
  const over7Count = openWOs.filter((w) => computeTicketAgeDays(w.createdAt) >= 7).length;
  const needsQuoteWOs = openWOs.filter((w) => getWorkOrderBlockerInfo(w, activeUser.roleId).stageKey === 'needs_quote');
  const needsApprovalWOs = openWOs.filter((w) => getWorkOrderBlockerInfo(w, activeUser.roleId).stageKey === 'needs_approval');
  const bookedWOs = openWOs.filter((w) => getWorkOrderBlockerInfo(w, activeUser.roleId).stageKey === 'booked');
  const inProgressWOs = openWOs.filter((w) => getWorkOrderBlockerInfo(w, activeUser.roleId).stageKey === 'in_progress');
  const fixedWOs = visibleWOs.filter((w) => w.status === 'Completed' || w.status === 'Closed');

  const pendingQuotesCount = visibleWOs.reduce(
    (s, w) => s + w.quotations.filter((q) => q.status === 'Submitted').length,
    0
  );

  const ribbonStages: ProcessRibbonStage[] = [
    { id: 'open', label: 'Open Tickets', count: openWOs.length, tone: 'default' },
    { id: 'needs_quote', label: 'Needs Quote', count: needsQuoteWOs.length, tone: 'warning' },
    { id: 'needs_approval', label: 'Needs Approval', count: needsApprovalWOs.length, tone: 'warning' },
    { id: 'booked', label: 'Booked', count: bookedWOs.length, tone: 'default' },
    { id: 'in_progress', label: 'In Progress', count: inProgressWOs.length, tone: 'default' },
    { id: 'fixed', label: 'Fixed / Billing', count: fixedWOs.length, tone: 'success' },
  ];

  let filteredWOs = visibleWOs;
  if (stageFilter === 'open') filteredWOs = openWOs;
  else if (stageFilter === 'needs_quote') filteredWOs = needsQuoteWOs;
  else if (stageFilter === 'needs_approval') filteredWOs = needsApprovalWOs;
  else if (stageFilter === 'booked') filteredWOs = bookedWOs;
  else if (stageFilter === 'in_progress') filteredWOs = inProgressWOs;
  else if (stageFilter === 'fixed') filteredWOs = fixedWOs;

  if (quickFilter === 'emergency') filteredWOs = filteredWOs.filter((w) => w.priority === 'Emergency' || w.priority === 'Urgent');
  else if (quickFilter === 'aged') filteredWOs = filteredWOs.filter((w) => computeTicketAgeDays(w.createdAt) >= 7);

  if (savedFilter === 'over-limit') {
    filteredWOs = filteredWOs.filter((w) => {
      const q = w.quotations.find((x) => x.status === 'Submitted');
      return !evaluateApprovalAuthority(activeUser.roleId, q?.amount ?? w.estimatedCost).canApprove;
    });
  }
  if (savedFilter === 'plumbing') filteredWOs = filteredWOs.filter((w) => w.category === 'Plumbing');

  const maintenanceTabs: WorkdayInPlaceTab<WorkOrder>[] = [
    {
      id: 'overview',
      label: 'Overview',
      columns: [
        {
          key: 'age',
          header: 'Age',
          render: (w) => {
            const days = computeTicketAgeDays(w.createdAt);
            const done = w.status === 'Completed' || w.status === 'Closed';
            return (
              <span className={`font-mono font-bold ${done ? 'text-[#15803D]' : days >= 7 ? 'text-[#DC2626]' : 'text-[#334155]'}`}>
                {done ? 'Fixed' : formatTicketAge(w.createdAt)}
              </span>
            );
          },
          csvValue: (w) => formatTicketAge(w.createdAt),
        },
        { key: 'prio', header: 'Urgency', render: (w) => <StatusLabel label={w.priority} />, csvValue: (w) => w.priority },
        {
          key: 'prog',
          header: '5-Step Progress',
          render: (w) => {
            const stepIdx = getPipelineStepIndex(w.status);
            return (
              <div className="w-24">
                <div className="grid grid-cols-5 gap-0.5">
                  {PIPELINE_STEPS.map((s, idx) => (
                    <span key={s} className={`h-1.5 rounded-full ${idx <= stepIdx ? 'bg-[#F5B81D]' : 'bg-[#EAEDF2]'}`} />
                  ))}
                </div>
              </div>
            );
          },
          csvValue: (w) => `${getPipelineStepIndex(w.status) + 1}/5`,
        },
        {
          key: 'next',
          header: 'Next Owner',
          render: (w) => <span className="font-medium text-[#334155]">{getWorkOrderBlockerInfo(w, activeUser.roleId).nextOwner}</span>,
          csvValue: (w) => getWorkOrderBlockerInfo(w, activeUser.roleId).nextOwner,
        },
      ],
    },
    {
      id: 'quotes',
      label: 'Quotes & Costs',
      columns: [
        {
          key: 'vendor',
          header: 'Service Provider',
          render: (w) => state.contractors.find((c) => c.id === w.contractorId)?.companyName ?? (w.quotations[0]?.contractorName ?? 'Unassigned'),
          csvValue: (w) => state.contractors.find((c) => c.id === w.contractorId)?.companyName ?? '',
        },
        {
          key: 'qcount',
          header: 'Quotes',
          align: 'right',
          render: (w) => <span className="font-mono">{w.quotations.length}</span>,
          csvValue: (w) => w.quotations.length,
        },
        {
          key: 'cost',
          header: 'Quote / Cost',
          align: 'right',
          render: (w) => {
            const amt = w.quotations.find((q) => q.status === 'Submitted')?.amount ?? w.approvedAmount ?? w.estimatedCost;
            return <span className="font-mono font-bold text-[#101D35]">{formatZar(amt)}</span>;
          },
          csvValue: (w) => w.approvedAmount ?? w.estimatedCost,
        },
        {
          key: 'limit',
          header: 'Approval Policy',
          render: (w) => {
            const amt = w.quotations.find((q) => q.status === 'Submitted')?.amount ?? w.approvedAmount ?? w.estimatedCost;
            const auth = evaluateApprovalAuthority(activeUser.roleId, amt);
            return (
              <span className={`text-[11px] font-semibold ${auth.canApprove ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                {auth.blockerLabel}
              </span>
            );
          },
          csvValue: (w) => evaluateApprovalAuthority(activeUser.roleId, w.estimatedCost).policyLabel,
        },
      ],
    },
    {
      id: 'schedule',
      label: 'Schedule',
      columns: [
        { key: 'created', header: 'Logged', render: (w) => <span className="font-mono">{w.createdAt}</span>, csvValue: (w) => w.createdAt },
        { key: 'due', header: 'SLA Due', render: (w) => <span className="font-mono">{w.dueDate}</span>, csvValue: (w) => w.dueDate },
        { key: 'booked', header: 'Booked Slot', render: (w) => <span className="font-mono text-[#142B6F]">{w.scheduledDate ?? 'Not booked'}</span>, csvValue: (w) => w.scheduledDate ?? '' },
      ],
    },
    {
      id: 'notes',
      label: 'Photos / Notes',
      columns: [
        { key: 'trade', header: 'Trade', render: (w) => w.category, csvValue: (w) => w.category },
        {
          key: 'note',
          header: 'Latest Note',
          render: (w) => <span className="truncate max-w-[260px] block text-[#5F6B7A]">{w.updates?.[0]?.message ?? w.evidenceNotes[0] ?? w.description}</span>,
          csvValue: (w) => w.updates?.[0]?.message ?? w.description,
        },
      ],
    },
    {
      id: 'audit',
      label: 'Audit',
      columns: [
        { key: 'rep', header: 'Repeat Issue', render: (w) => (w.isRepeatIssue ? <span className="font-semibold text-[#DC2626]">Repeat ({w.repeatCount}×)</span> : 'First report'), csvValue: (w) => (w.isRepeatIssue ? 'Yes' : 'No') },
        { key: 'inv', header: 'Invoice #', render: (w) => <span className="font-mono text-[#5F6B7A]">{w.invoiceNumber ?? 'Pending'}</span>, csvValue: (w) => w.invoiceNumber ?? '' },
      ],
    },
  ];

  return (
    <WorkdayWorkspace
      title="Maintenance"
      scopeLabel={isContractor ? 'Assigned Work Orders Only' : activeOrg.name}
      primaryAction={
        canManage
          ? {
              label: 'Log Ticket',
              icon: <Plus className="h-3.5 w-3.5" />,
              onClick: () => onOpenQuickAction('create-work-order'),
            }
          : undefined
      }
      overflowActions={
        !isContractor
          ? [
              { label: 'Service Providers', onClick: () => onNavigate('contractor-directory') },
              { label: 'Inspections', onClick: () => onNavigate('inspections') },
              { label: 'Log Ticket from Inspection', onClick: () => state.inspections[0] && onCreateTicketFromInspection(state.inspections[0].id) },
            ]
          : undefined
      }
      metrics={[
        { label: 'Open Tickets', value: String(openWOs.length), tone: 'navy' },
        { label: 'Open 7+ Days', value: String(over7Count), tone: over7Count > 0 ? 'danger' : 'success', onClick: () => setQuickFilter('aged') },
        { label: 'Quotes Waiting', value: String(pendingQuotesCount), tone: pendingQuotesCount > 0 ? 'warning' : 'default', onClick: () => setStageFilter('needs_approval') },
        { label: 'Fixed / Billing-Ready', value: String(fixedWOs.length), tone: 'success', onClick: () => setStageFilter('fixed') },
      ]}
      quickFilters={[
        { id: 'all', label: 'All Active', count: visibleWOs.length },
        { id: 'emergency', label: 'Emergency / Urgent', count: openWOs.filter((w) => w.priority === 'Emergency' || w.priority === 'Urgent').length },
        { id: 'aged', label: 'Open 7+ Days', count: over7Count },
      ]}
      activeQuickFilter={quickFilter}
      onQuickFilterChange={setQuickFilter}
      ribbonStages={ribbonStages}
      activeStageId={stageFilter}
      onStageChange={setStageFilter}
      savedFilters={[
        { id: 'over-limit', label: 'Exceeds My Approval Limit' },
        { id: 'plumbing', label: 'Plumbing Trade Only' },
      ]}
      activeSavedFilter={savedFilter}
      onSavedFilterChange={setSavedFilter}
      rows={filteredWOs}
      onRowClick={(w) => onNavigate('work-order-details', w.id)}
      searchPlaceholder="Search ticket #, issue, trade, or building..."
      searchFields={(w) => [
        w.workOrderNumber,
        w.title,
        w.category,
        state.properties.find((p) => p.id === w.propertyId)?.name ?? '',
      ]}
      exportFileName="lantenn-maintenance"
      getPinned={(w) => {
        const prop = state.properties.find((p) => p.id === w.propertyId);
        const unit = w.unitId ? state.units.find((u) => u.id === w.unitId) : undefined;
        const blocker = getWorkOrderBlockerInfo(w, activeUser.roleId);
        const pendingQuote = w.quotations.find((q) => q.status === 'Submitted');
        const amount = pendingQuote?.amount ?? w.approvedAmount ?? w.estimatedCost;
        const auth = evaluateApprovalAuthority(activeUser.roleId, amount);
        const isDone = w.status === 'Completed' || w.status === 'Closed';

        return {
          id: w.id,
          recordName: w.title,
          recordSub: `${w.workOrderNumber} · ${w.category}`,
          buildingUnit: `${prop?.name ?? ''}${unit ? ` · ${unit.unitNumber}` : ''}`,
          stepDisposition: blocker.label,
          stepTone: isDone ? 'success' : blocker.stageKey === 'needs_approval' ? 'warning' : w.priority === 'Emergency' ? 'danger' : 'navy',
          blockerNote: blocker.blockerText,
          awaitingMeAction:
            pendingQuote && canApproveQuotes && auth.canApprove
              ? {
                  label: 'Approve Quote',
                  primary: true,
                  onClick: () => onApproveQuotation(w.id, pendingQuote.id),
                }
              : !isDone && w.status === 'In Progress'
              ? {
                  label: 'Mark Fixed',
                  primary: true,
                  onClick: () => onUpdateWorkOrderStatus(w.id, 'Completed', 'Marked fixed & billing-ready'),
                }
              : {
                  label: 'Open',
                  onClick: () => onNavigate('work-order-details', w.id),
                },
          awaitingActionCount: isDone ? 0 : 1,
        };
      }}
      inPlaceTabs={maintenanceTabs}
      bulkActions={[
        {
          id: 'bulk-update',
          label: 'Notify Tenants',
          primary: true,
          onExecute: (ids) =>
            ids.forEach((id) =>
              onLogTicketUpdate(id, 'Tenant', 'Your maintenance ticket has been prioritized in today’s dispatch run.')
            ),
        },
        {
          id: 'bulk-complete',
          label: 'Mark Fixed / Billing-Ready',
          onExecute: (ids) =>
            ids.forEach((id) => onUpdateWorkOrderStatus(id, 'Completed', 'Batch marked fixed & billing-ready')),
        },
      ]}
    />
  );
}
