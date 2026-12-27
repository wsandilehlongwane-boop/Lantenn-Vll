import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, Plus, ShieldCheck } from 'lucide-react';
import { computePortfolioIntelligence, getScopedPortfolio } from '../analyticsEngine';
import { DataTable, PageHeader, SectionCard, StatusLabel } from '../components/EnterpriseUI';
import { AuditHistoryTable } from '../components/DualAxisProfile';
import { QuickActionKind } from '../components/QuickActionModals';
import {
  ProcessRibbonStage,
  WorkdayInPlaceTab,
  WorkdayWorkspace,
} from '../components/WorkdayGrid';
import { hasPermission } from '../permissions';
import { formatCompactZar, formatZar } from '../service';
import { EnterpriseState, PageId, RouteState } from '../types';
import { buildPaymentProposals, PaymentProposal } from '../workflowEngine';

export function FinanceViews({
  state,
  route,
  onNavigate,
  onOpenQuickAction,
  onReconcilePayment,
  onFlagException,
  onApproveExpense,
}: {
  state: EnterpriseState;
  route: RouteState;
  onNavigate: (page: PageId, entityId?: string, subTab?: string) => void;
  onOpenQuickAction: (kind: QuickActionKind) => void;
  onReconcilePayment: (params: {
    paymentId: string;
    chargeId: string;
    amountToAllocate: number;
    confirmSettlement: boolean;
    notes?: string;
  }) => void;
  onFlagException: (paymentId: string, reason: string) => void;
  onApproveExpense: (expenseId: string, nextStatus: 'Approved' | 'Paid') => void;
}) {
  const activeUser = state.employees.find((e) => e.id === state.activeUserId) ?? state.employees[0];
  const activeOrg = state.organisations.find((o) => o.id === state.activeOrganisationId) ?? state.organisations[0];
  const canReconcile = hasPermission(activeUser.roleId, 'reconcile_payments');
  const scoped = useMemo(() => getScopedPortfolio(state), [state]);
  const intel = useMemo(() => computePortfolioIntelligence(state), [state]);

  const proposals = useMemo(() => buildPaymentProposals(state), [state]);
  const [stageFilter, setStageFilter] = useState<string>(
    route.page === 'arrears-management' ? 'late_1_30' : 'needs_matching'
  );
  useEffect(() => {
    if (route.page === 'arrears-management') setStageFilter('late_1_30');
    else if (route.page === 'reconciliation-centre' || route.page === 'finance-overview') {
      setStageFilter('needs_matching');
    }
  }, [route.page]);
  const [quickFilter, setQuickFilter] = useState<string>('all');
  const [agentAuditOpen, setAgentAuditOpen] = useState(false);
  const [statementTenantId, setStatementTenantId] = useState<string>(
    route.entityId || state.tenants.find((t) => t.accountBalance > 0)?.id || state.tenants[0]?.id || ''
  );

  // 1. EXPENSES (GL-sorted Supplier Invoices Pending Approval)
  if (route.page === 'expenses') {
    const scopedExp = state.expenses
      .filter((e) => scoped.propertyIds.has(e.propertyId))
      .sort((a, b) => (a.status === 'Pending Approval' ? -1 : 1) - (b.status === 'Pending Approval' ? -1 : 1) || a.category.localeCompare(b.category));

    return (
      <WorkdayWorkspace
        title="Supplier Invoices & AP"
        scopeLabel={activeOrg.name}
        primaryAction={{
          label: 'Payments Matching',
          onClick: () => onNavigate('finance-overview'),
        }}
        metrics={[
          { label: 'Total Expenses (Dec)', value: formatZar(scopedExp.reduce((s, e) => s + e.amount, 0)), tone: 'navy' },
          { label: 'Pending Approval', value: formatZar(scopedExp.filter((e) => e.status === 'Pending Approval').reduce((s, e) => s + e.amount, 0)), tone: 'warning' },
          { label: 'Approved / Ready', value: formatZar(scopedExp.filter((e) => e.status === 'Approved').reduce((s, e) => s + e.amount, 0)), tone: 'navy' },
          { label: 'Paid', value: formatZar(scopedExp.filter((e) => e.status === 'Paid').reduce((s, e) => s + e.amount, 0)), tone: 'success' },
        ]}
        rows={scopedExp}
        searchPlaceholder="Search invoice #, supplier, or GL category..."
        searchFields={(e) => [e.invoiceNumber, e.supplierName, e.category, e.description]}
        exportFileName="lantenn-expenses"
        getPinned={(e) => {
          const prop = state.properties.find((p) => p.id === e.propertyId);
          return {
            id: e.id,
            recordName: e.supplierName,
            recordSub: e.invoiceNumber,
            buildingUnit: `${prop?.name ?? ''} · ${e.category}`,
            stepDisposition: e.status,
            stepTone: e.status === 'Paid' ? 'success' : e.status === 'Pending Approval' ? 'warning' : 'navy',
            awaitingMeAction:
              e.status === 'Pending Approval'
                ? { label: 'Approve', primary: true, onClick: () => onApproveExpense(e.id, 'Approved') }
                : e.status === 'Approved'
                ? { label: 'Mark Paid', onClick: () => onApproveExpense(e.id, 'Paid') }
                : undefined,
            awaitingMeText: e.status === 'Paid' ? 'Settled' : undefined,
            awaitingActionCount: e.status === 'Pending Approval' ? 1 : 0,
          };
        }}
        inPlaceTabs={[
          {
            id: 'overview',
            label: 'Overview',
            columns: [
              { key: 'cat', header: 'GL Category', render: (e) => e.category, csvValue: (e) => e.category },
              { key: 'desc', header: 'Description', render: (e) => <span className="truncate">{e.description}</span>, csvValue: (e) => e.description },
              { key: 'due', header: 'Due Date', render: (e) => <span className="font-mono">{e.dueDate}</span>, csvValue: (e) => e.dueDate },
              { key: 'amt', header: 'Amount', align: 'right', render: (e) => <span className="font-mono font-bold">{formatZar(e.amount, true)}</span>, csvValue: (e) => e.amount },
            ],
          },
          {
            id: 'triage',
            label: 'Invoice Triage',
            columns: [
              { key: 'wo', header: 'Linked Work Order', render: (e) => <span className="font-mono text-[#142B6F]">{e.workOrderId ?? 'Recurring Contract'}</span>, csvValue: (e) => e.workOrderId ?? '' },
              { key: 'agent', header: 'Agent Check', render: () => <span className="font-semibold text-[#15803D]">Matched to GL & SLA</span>, csvValue: () => 'Matched' },
            ],
          },
        ]}
        bulkActions={[
          {
            id: 'bulk-approve-exp',
            label: 'Approve Selected Invoices',
            primary: true,
            onExecute: (ids) => ids.forEach((id) => onApproveExpense(id, 'Approved')),
          },
        ]}
      />
    );
  }

  // 2. TENANT STATEMENTS
  if (route.page === 'tenant-statements') {
    const selectedTenant = state.tenants.find((t) => t.id === statementTenantId) ?? state.tenants[0];
    const tCharges = state.charges.filter((c) => c.tenantId === selectedTenant.id);
    const tPays = state.payments.filter((p) => p.tenantId === selectedTenant.id);
    return (
      <div>
        <PageHeader
          title="Tenant Statements"
          primaryAction={{ label: 'Open Tenant Profile', onClick: () => onNavigate('tenant-profile', selectedTenant.id) }}
          secondaryActions={[{ label: 'Payments Matching', onClick: () => onNavigate('finance-overview') }]}
        />
        <div className="mb-4 rounded-xl border border-[#E0E0E0] bg-white p-4">
          <label className="block text-xs font-semibold text-[#334155]">Select Tenant Account</label>
          <select
            value={selectedTenant.id}
            onChange={(e) => setStatementTenantId(e.target.value)}
            className="mt-1 h-9 w-full max-w-lg rounded-lg border border-[#DCE1EA] px-3 text-xs"
          >
            {state.tenants.slice(0, 80).map((t) => (
              <option key={t.id} value={t.id}>
                {t.accountCode} · {t.fullName} — Balance {formatZar(t.accountBalance, true)}
              </option>
            ))}
          </select>
        </div>
        <SectionCard title={`${selectedTenant.fullName} · Balance ${formatZar(selectedTenant.accountBalance, true)}`}>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-bold text-[#101D35]">Billed Charges</h3>
              <div className="divide-y divide-[#F1F5F9] rounded-xl border border-[#E0E0E0]">
                {tCharges.map((c) => (
                  <div key={c.id} className="flex items-center justify-between px-3 py-2.5 text-xs">
                    <span>{c.billingMonth} · {c.category}</span>
                    <span className="font-mono font-semibold">{formatZar(c.amountDue, true)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="mb-2 text-xs font-bold text-[#101D35]">Recorded Payments</h3>
              <div className="divide-y divide-[#F1F5F9] rounded-xl border border-[#E0E0E0]">
                {tPays.length === 0 ? (
                  <p className="p-3 text-xs text-[#667085]">No payments recorded yet.</p>
                ) : (
                  tPays.map((p) => (
                    <div key={p.id} className="flex items-center justify-between px-3 py-2.5 text-xs">
                      <span>{p.receivedDate} · {p.reference} ({p.settlementStatus})</span>
                      <span className="font-mono font-semibold text-[#16A36A]">{formatZar(p.amount, true)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </SectionCard>
      </div>
    );
  }

  // 3. DEPOSIT LEDGER
  if (route.page === 'deposit-ledger') {
    const scopedDeps = state.deposits.filter((d) => scoped.propertyIds.has(d.propertyId));
    return (
      <div>
        <PageHeader
          title="Trust Deposit Ledger"
          secondaryActions={[{ label: 'Payments Matching', onClick: () => onNavigate('finance-overview') }]}
        />
        <DataTable
          rows={scopedDeps}
          searchPlaceholder="Search deposit ref or tenant..."
          searchFields={(d) => [d.trustAccountRef, state.tenants.find((t) => t.id === d.tenantId)?.fullName ?? '']}
          exportFileName="lantenn-deposits"
          columns={[
            { key: 'ref', header: 'Trust Ref', render: (d) => <span className="font-mono font-semibold">{d.trustAccountRef}</span> },
            { key: 'prop', header: 'Building', render: (d) => state.properties.find((p) => p.id === d.propertyId)?.name ?? '' },
            { key: 'ten', header: 'Tenant', render: (d) => state.tenants.find((t) => t.id === d.tenantId)?.fullName ?? '' },
            { key: 'prin', header: 'Principal', align: 'right', render: (d) => <span className="font-mono">{formatZar(d.principalAmount, true)}</span> },
            { key: 'int', header: 'Interest', align: 'right', render: (d) => <span className="font-mono text-[#15803D]">{formatZar(d.accruedInterest, true)}</span> },
            { key: 'tot', header: 'Total Held', align: 'right', render: (d) => <span className="font-mono font-bold">{formatZar(d.principalAmount + d.accruedInterest, true)}</span> },
            { key: 'st', header: 'Status', render: (d) => <StatusLabel label={d.status} /> },
          ]}
        />
      </div>
    );
  }

  // 4. LATE RENT AGING QUEUE (when viewing late buckets or arrears-management)
  const needsMatchingList = proposals.filter(
    (p) =>
      p.payment.settlementStatus === 'Unallocated' ||
      p.payment.settlementStatus === 'Pending Bank Settlement' ||
      p.payment.settlementStatus === 'Exception Logged' ||
      p.payment.settlementStatus === 'Failed / Returned'
  );
  const collectedList = proposals.filter((p) => p.payment.settlementStatus === 'Settled & Confirmed');
  const autoMatchedCount = collectedList.filter((p) => p.autoMatchedByAgent).length;

  const overdueTenants = state.tenants
    .filter((t) => (!t.currentPropertyId || scoped.propertyIds.has(t.currentPropertyId)) && t.accountBalance > 0)
    .sort((a, b) => b.accountBalance - a.accountBalance);

  const ribbonStages: ProcessRibbonStage[] = [
    { id: 'all', label: 'Expected', count: proposals.length, amountLabel: formatCompactZar(intel.billedRentalIncome), tone: 'default' },
    { id: 'collected', label: 'Collected', count: collectedList.length, amountLabel: formatCompactZar(intel.settledCollectedRent), tone: 'success' },
    { id: 'needs_matching', label: 'Needs Matching', count: needsMatchingList.length, amountLabel: formatCompactZar(intel.pendingSettlementAmount + intel.unallocatedAmount), tone: 'warning' },
    { id: 'late_1_30', label: 'Late 1–30d', count: intel.arrearsAgeing.days1to30.count, amountLabel: formatCompactZar(intel.arrearsAgeing.days1to30.amount), tone: 'warning' },
    { id: 'late_31_60', label: 'Late 31–60d', count: intel.arrearsAgeing.days31to60.count, amountLabel: formatCompactZar(intel.arrearsAgeing.days31to60.amount), tone: 'danger' },
    { id: 'late_61_plus', label: 'Late 61–90+', count: intel.arrearsAgeing.days61to90.count + intel.arrearsAgeing.days90Plus.count, amountLabel: formatCompactZar(intel.arrearsAgeing.days61to90.amount + intel.arrearsAgeing.days90Plus.amount), tone: 'danger' },
  ];

  // If user selects any Late aging stage on the Process Ribbon, render the Late Rent aging workspace in place
  if (stageFilter === 'late_1_30' || stageFilter === 'late_31_60' || stageFilter === 'late_61_plus') {
    const filteredOverdue = overdueTenants.filter((t) => {
      if (stageFilter === 'late_1_30') return t.arrearsDays <= 30;
      if (stageFilter === 'late_31_60') return t.arrearsDays > 30 && t.arrearsDays <= 60;
      return t.arrearsDays > 60;
    });

    return (
      <WorkdayWorkspace
        title="Payments & Arrears"
        scopeLabel={activeOrg.name}
        primaryAction={{
          label: 'Record Payment',
          icon: <Plus className="h-3.5 w-3.5" />,
          onClick: () => onOpenQuickAction('record-payment'),
        }}
        overflowActions={[
          { label: 'Supplier Invoices (AP)', onClick: () => onNavigate('expenses') },
          { label: 'Trust Deposits', onClick: () => onNavigate('deposit-ledger') },
          { label: 'Tenant Statements', onClick: () => onNavigate('tenant-statements') },
        ]}
        metrics={[
          { label: 'Rent Expected', value: formatCompactZar(intel.billedRentalIncome) },
          { label: 'Collected', value: formatCompactZar(intel.settledCollectedRent), helper: `${intel.collectionEfficiencyPct}%`, tone: 'success' },
          { label: 'Needs Matching', value: formatCompactZar(intel.pendingSettlementAmount + intel.unallocatedAmount), helper: `${needsMatchingList.length} deposits`, tone: 'warning', onClick: () => setStageFilter('needs_matching') },
          { label: 'Late Rent', value: formatCompactZar(intel.totalArrears), helper: `${overdueTenants.length} accounts`, tone: 'danger' },
        ]}
        ribbonStages={ribbonStages}
        activeStageId={stageFilter}
        onStageChange={setStageFilter}
        rows={filteredOverdue}
        onRowClick={(t) => onNavigate('tenant-profile', t.id, 'financial')}
        searchPlaceholder="Search overdue tenant or apartment..."
        searchFields={(t) => [t.fullName, t.accountCode, state.properties.find((p) => p.id === t.currentPropertyId)?.name ?? '']}
        exportFileName="lantenn-late-rent"
        getPinned={(t) => {
          const unit = state.units.find((u) => u.id === t.currentUnitId);
          const prop = state.properties.find((p) => p.id === t.currentPropertyId);
          return {
            id: t.id,
            recordName: t.fullName,
            recordSub: t.accountCode,
            buildingUnit: `${prop?.name ?? ''}${unit ? ` · ${unit.unitNumber}` : ''}`,
            stepDisposition: `${t.arrearsDays} days late`,
            stepTone: t.arrearsDays > 60 ? 'danger' : 'warning',
            awaitingMeAction: {
              label: 'Open Account',
              primary: true,
              onClick: () => onNavigate('tenant-profile', t.id, 'financial'),
            },
            awaitingActionCount: 1,
          };
        }}
        inPlaceTabs={[
          {
            id: 'overview',
            label: 'Overview',
            columns: [
              { key: 'bal', header: 'Arrears Balance', align: 'right', render: (t) => <span className="font-mono font-bold text-[#DC2626]">{formatZar(t.accountBalance, true)}</span>, csvValue: (t) => t.accountBalance },
              { key: 'rating', header: 'Risk Tier', render: (t) => <StatusLabel label={t.paymentRating} />, csvValue: (t) => t.paymentRating },
              { key: 'phone', header: 'Phone', render: (t) => <span className="font-mono text-[#5F6B7A]">{t.phone}</span>, csvValue: (t) => t.phone },
            ],
          },
          {
            id: 'escalation',
            label: 'Escalation',
            columns: [
              { key: 'bucket', header: 'Aging Bucket', render: (t) => (t.arrearsDays > 60 ? '61–90+ Legal Watch' : t.arrearsDays > 30 ? '31–60 Final Demand' : '1–30 Reminder'), csvValue: (t) => t.arrearsDays },
              { key: 'next', header: 'Next Action', render: (t) => (t.arrearsDays > 60 ? 'Issue Section 129 Notice' : 'Send EFT Settlement Link'), csvValue: () => 'Notice' },
            ],
          },
        ]}
      />
    );
  }

  // 5. PRIMARY FINANCE LANDING: PAYMENTS MATCHING WORKDAY WORKSPACE
  let visibleProposals = proposals;
  if (stageFilter === 'needs_matching') visibleProposals = needsMatchingList;
  else if (stageFilter === 'collected') visibleProposals = collectedList;

  if (quickFilter === 'awaiting') {
    visibleProposals = visibleProposals.filter((p) => p.payment.settlementStatus !== 'Settled & Confirmed');
  } else if (quickFilter === 'exceptions') {
    visibleProposals = visibleProposals.filter((p) => Boolean(p.exceptionNote));
  }

  type ProposalRow = PaymentProposal & { id: string };
  const proposalRows: ProposalRow[] = visibleProposals.map((p) => ({ ...p, id: p.payment.id }));

  const paymentTabs: WorkdayInPlaceTab<ProposalRow>[] = [
    {
      id: 'overview',
      label: 'Overview',
      columns: [
        { key: 'date', header: 'Received', render: (r) => <span className="font-mono">{r.payment.receivedDate}</span>, csvValue: (r) => r.payment.receivedDate },
        { key: 'method', header: 'Method', render: (r) => r.payment.method, csvValue: (r) => r.payment.method },
        {
          key: 'amt',
          header: 'Amount',
          align: 'right',
          render: (r) => <span className="font-mono font-bold text-[#101D35]">{formatZar(r.payment.amount, true)}</span>,
          csvValue: (r) => r.payment.amount,
        },
        {
          key: 'rem',
          header: 'Unallocated',
          align: 'right',
          render: (r) => (
            <span className={`font-mono font-semibold ${r.payment.amount - r.payment.allocatedAmount > 0 ? 'text-[#B45309]' : 'text-[#15803D]'}`}>
              {formatZar(r.payment.amount - r.payment.allocatedAmount, true)}
            </span>
          ),
          csvValue: (r) => r.payment.amount - r.payment.allocatedAmount,
        },
      ],
    },
    {
      id: 'proposed-match',
      label: 'Proposed Match',
      columns: [
        {
          key: 'tenant',
          header: 'Proposed Tenant',
          render: (r) =>
            r.proposedTenantId ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigate('tenant-profile', r.proposedTenantId, 'financial');
                }}
                className="font-semibold text-[#142B6F] hover:underline cursor-pointer"
              >
                {r.proposedTenantName}
              </button>
            ) : (
              <span className="text-[#B45309]">Unidentified</span>
            ),
          csvValue: (r) => r.proposedTenantName ?? 'Unidentified',
        },
        { key: 'unit', header: 'Unit', render: (r) => <span className="font-mono">{r.proposedUnitNumber ?? '—'}</span>, csvValue: (r) => r.proposedUnitNumber ?? '' },
        {
          key: 'conf',
          header: 'Agent Confidence',
          align: 'right',
          render: (r) => (
            <span
              className={`font-mono font-bold ${
                r.confidencePct >= 90 ? 'text-[#15803D]' : r.confidencePct >= 75 ? 'text-[#B45309]' : 'text-[#DC2626]'
              }`}
            >
              {r.confidencePct}%
            </span>
          ),
          csvValue: (r) => `${r.confidencePct}%`,
        },
        { key: 'reason', header: 'Agent Reasoning', render: (r) => <span className="text-[#5F6B7A]">{r.reasoning}</span>, csvValue: (r) => r.reasoning },
      ],
    },
    {
      id: 'exceptions',
      label: 'Exceptions',
      columns: [
        {
          key: 'exc',
          header: 'Exception Reason',
          render: (r) =>
            r.exceptionNote ? (
              <span className="font-semibold text-[#DC2626]">{r.exceptionNote}</span>
            ) : (
              <span className="text-[#15803D]">Clean</span>
            ),
          csvValue: (r) => r.exceptionNote ?? 'Clean',
        },
        {
          key: 'var',
          header: 'Variance',
          align: 'right',
          render: (r) => (
            <span className={`font-mono font-semibold ${r.varianceZar !== 0 ? 'text-[#B45309]' : 'text-[#5F6B7A]'}`}>
              {formatZar(r.varianceZar, true)}
            </span>
          ),
          csvValue: (r) => r.varianceZar,
        },
      ],
    },
    {
      id: 'audit',
      label: 'Audit',
      columns: [
        {
          key: 'mode',
          header: 'Matched By',
          render: (r) => (
            <span className="font-semibold text-[#142B6F]">
              {r.autoMatchedByAgent ? 'Smart Payment Matching (Agent)' : r.payment.settlementConfirmedBy ?? 'Pending Human Confirm'}
            </span>
          ),
          csvValue: (r) => (r.autoMatchedByAgent ? 'Autonomous Agent' : r.payment.settlementConfirmedBy ?? 'Pending'),
        },
        {
          key: 'confAt',
          header: 'Confirmed At',
          render: (r) => <span className="font-mono text-[#5F6B7A]">{r.payment.settlementConfirmedAt ?? '—'}</span>,
          csvValue: (r) => r.payment.settlementConfirmedAt ?? '',
        },
      ],
    },
  ];

  const agentMatchedBanner = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE1EA] bg-white px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#142B6F]" />
          <span className="font-semibold text-[#101D35]">
            {autoMatchedCount} payments matched by Smart Payment Matching Agent
          </span>
          <span className="text-[#5F6B7A]">· Exact reference ≤ R25k policy</span>
        </div>
        <button
          type="button"
          onClick={() => setAgentAuditOpen((o) => !o)}
          className="inline-flex items-center gap-1 font-semibold text-[#142B6F] hover:underline cursor-pointer"
        >
          {agentAuditOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          <span>{agentAuditOpen ? 'Hide Audit' : 'Review Audit'}</span>
        </button>
      </div>
      {agentAuditOpen && (
        <AuditHistoryTable
          events={state.auditTrail.filter((a) => a.module === 'Finance' || a.actorType === 'Autonomous Agent').slice(0, 8)}
        />
      )}
    </div>
  );

  return (
    <WorkdayWorkspace
      title="Payments Matching"
      scopeLabel={activeOrg.name}
      primaryAction={{
        label: 'Record Payment',
        icon: <Plus className="h-3.5 w-3.5" />,
        onClick: () => onOpenQuickAction('record-payment'),
      }}
      overflowActions={[
        { label: 'Supplier Invoices (AP)', onClick: () => onNavigate('expenses') },
        { label: 'Trust Deposits Ledger', onClick: () => onNavigate('deposit-ledger') },
        { label: 'Tenant Statements', onClick: () => onNavigate('tenant-statements') },
      ]}
      topBanner={agentMatchedBanner}
      metrics={[
        { label: 'Rent Expected', value: formatCompactZar(intel.billedRentalIncome) },
        { label: 'Collected', value: formatCompactZar(intel.settledCollectedRent), helper: `${intel.collectionEfficiencyPct}%`, tone: 'success' },
        { label: 'Needs Matching', value: formatCompactZar(intel.pendingSettlementAmount + intel.unallocatedAmount), helper: `${needsMatchingList.length} deposits`, tone: 'warning' },
        { label: 'Late Rent', value: formatCompactZar(intel.totalArrears), helper: `${overdueTenants.length} late`, tone: 'danger', onClick: () => setStageFilter('late_1_30') },
      ]}
      quickFilters={[
        { id: 'all', label: 'All Active', count: visibleProposals.length },
        { id: 'awaiting', label: 'Awaiting Action', count: needsMatchingList.length },
        { id: 'exceptions', label: 'Exceptions', count: needsMatchingList.filter((p) => Boolean(p.exceptionNote)).length },
      ]}
      activeQuickFilter={quickFilter}
      onQuickFilterChange={setQuickFilter}
      ribbonStages={ribbonStages}
      activeStageId={stageFilter}
      onStageChange={setStageFilter}
      rows={proposalRows}
      defaultTabId="proposed-match"
      searchPlaceholder="Search bank ref, payment ref, or proposed tenant..."
      searchFields={(r) => [
        r.payment.reference,
        r.payment.bankReference,
        r.proposedTenantName ?? '',
        r.proposedUnitNumber ?? '',
      ]}
      exportFileName="lantenn-payments-matching"
      getPinned={(r) => {
        const remaining = r.payment.amount - r.payment.allocatedAmount;
        const canMatchNow =
          canReconcile &&
          remaining > 0 &&
          r.payment.settlementStatus !== 'Failed / Returned' &&
          Boolean(r.proposedChargeId);

        return {
          id: r.id,
          recordName: r.payment.bankReference,
          recordSub: `${r.payment.reference} · ${formatZar(r.payment.amount)}`,
          buildingUnit: `${r.proposedBuildingName ?? 'Unmatched'}${r.proposedUnitNumber ? ` · ${r.proposedUnitNumber}` : ''}`,
          stepDisposition: r.payment.settlementStatus,
          stepTone:
            r.payment.settlementStatus === 'Settled & Confirmed'
              ? 'success'
              : r.payment.settlementStatus === 'Failed / Returned' || r.payment.settlementStatus === 'Exception Logged'
              ? 'danger'
              : 'warning',
          blockerNote: r.exceptionNote,
          awaitingMeAction: canMatchNow
            ? {
                label: 'Match',
                primary: true,
                onClick: () =>
                  onReconcilePayment({
                    paymentId: r.payment.id,
                    chargeId: r.proposedChargeId!,
                    amountToAllocate: remaining,
                    confirmSettlement: true,
                    notes: `Confirmed ${r.confidencePct}% Smart Payment Matching proposal`,
                  }),
              }
            : r.payment.settlementStatus === 'Failed / Returned' && r.proposedTenantId
            ? {
                label: 'Open Arrears',
                onClick: () => onNavigate('tenant-profile', r.proposedTenantId, 'financial'),
              }
            : undefined,
          awaitingMeText: r.payment.settlementStatus === 'Settled & Confirmed' ? 'Settled' : undefined,
          awaitingActionCount: r.payment.settlementStatus === 'Settled & Confirmed' ? 0 : 1,
        };
      }}
      inPlaceTabs={paymentTabs}
      bulkActions={
        canReconcile
          ? [
              {
                id: 'bulk-match',
                label: 'Confirm Selected Matches',
                primary: true,
                onExecute: (ids) => {
                  ids.forEach((id) => {
                    const row = proposalRows.find((r) => r.id === id);
                    if (!row || !row.proposedChargeId || row.payment.settlementStatus === 'Failed / Returned') return;
                    const rem = row.payment.amount - row.payment.allocatedAmount;
                    if (rem <= 0) return;
                    onReconcilePayment({
                      paymentId: row.payment.id,
                      chargeId: row.proposedChargeId,
                      amountToAllocate: rem,
                      confirmSettlement: true,
                      notes: 'Batch confirmed from Payments Matching workspace',
                    });
                  });
                },
              },
              {
                id: 'bulk-exception',
                label: 'Log Exception',
                onExecute: (ids) =>
                  ids.forEach((id) => onFlagException(id, 'Flagged in batch review — awaiting proof of payment')),
              },
            ]
          : undefined
      }
    />
  );
}
