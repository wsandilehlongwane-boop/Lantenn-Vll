import React, { useMemo, useState } from 'react';
import { FileSignature } from 'lucide-react';
import { getScopedPortfolio } from '../analyticsEngine';
import { DataTable, MetricStrip, PageHeader, SectionCard, StatusLabel } from '../components/EnterpriseUI';
import { QuickActionKind } from '../components/QuickActionModals';
import { formatZar } from '../service';
import { EnterpriseState, PageId, RouteState } from '../types';

export function LeasingViews({
  state,
  route,
  onNavigate,
  onOpenQuickAction,
  onCreateLease,
  onSendRenewalOffer,
  onApplyEscalation,
}: {
  state: EnterpriseState;
  route: RouteState;
  onNavigate: (page: PageId, entityId?: string, subTab?: string) => void;
  onOpenQuickAction: (kind: QuickActionKind) => void;
  onCreateLease: (input: {
    unitId: string;
    tenantId: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    depositAmount: number;
    escalationRatePct: number;
  }) => void;
  onSendRenewalOffer: (leaseId: string) => void;
  onApplyEscalation: (leaseId: string) => void;
}) {
  const scoped = useMemo(() => getScopedPortfolio(state), [state]);
  const scopedLeases = useMemo(
    () => state.leases.filter((l) => scoped.propertyIds.has(l.propertyId)),
    [state.leases, scoped.propertyIds]
  );

  // Create Lease guided wizard state
  const vacantUnits = useMemo(() => scoped.units.filter((u) => u.status === 'Vacant'), [scoped.units]);
  const initialUnit = (route.entityId && vacantUnits.find((u) => u.id === route.entityId)) || vacantUnits[0] || scoped.units[0];
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [unitId, setUnitId] = useState(initialUnit?.id ?? '');
  const [tenantId, setTenantId] = useState(state.tenants.find((t) => t.status === 'Applicant' || t.status === 'Past')?.id ?? state.tenants[0]?.id ?? '');
  const [startDate, setStartDate] = useState('2027-01-01');
  const [endDate, setEndDate] = useState('2027-12-31');
  const [monthlyRent, setMonthlyRent] = useState(String(initialUnit?.marketRent ?? 11500));
  const [depositAmount, setDepositAmount] = useState(String(Math.round((initialUnit?.marketRent ?? 11500) * 1.5)));
  const [escalationPct, setEscalationPct] = useState(String(state.systemSettings.escalationDefaultPct));
  const [formError, setFormError] = useState('');

  // 1. LEASE REGISTER
  if (route.page === 'lease-register') {
    const active = scopedLeases.filter((l) => l.status === 'Active' || l.status === 'Expiring Soon' || l.status === 'Renewal Offered' || l.status === 'Pending Signature');
    return (
      <div>
        <PageHeader
          title="Lease Register"
          subtitle={`Complete residential lease history across ${scopedLeases.length.toLocaleString('en-ZA')} current and historical contracts.`}
          primaryAction={{ label: 'Create Lease', icon: <FileSignature className="h-3.5 w-3.5" />, onClick: () => onNavigate('create-lease') }}
          secondaryActions={[{ label: 'Lease Renewals', onClick: () => onNavigate('lease-renewals') }]}
        />
        <MetricStrip
          items={[
            { label: 'Total Lease Records', value: scopedLeases.length.toLocaleString('en-ZA') },
            { label: 'Active Leases', value: active.length.toLocaleString('en-ZA'), tone: 'success' },
            { label: 'Expiring / Renewal Window', value: String(scopedLeases.filter((l) => l.status === 'Expiring Soon' || l.status === 'Renewal Offered').length), tone: 'warning', onClick: () => onNavigate('lease-renewals') },
            { label: 'Pending Signature', value: String(scopedLeases.filter((l) => l.status === 'Pending Signature').length), tone: 'blue' },
          ]}
        />
        <DataTable
          rows={scopedLeases}
          searchPlaceholder="Search lease #, unit #, or tenant name..."
          searchFields={(l) => [
            l.leaseNumber,
            state.units.find((u) => u.id === l.unitId)?.unitNumber ?? '',
            state.tenants.find((t) => t.id === l.tenantId)?.fullName ?? '',
          ]}
          filters={[
            { key: 'status', label: 'Status', options: ['Active', 'Expiring Soon', 'Renewal Offered', 'Pending Signature', 'Expired'], getValue: (l) => l.status },
          ]}
          onRowClick={(l) => onNavigate('lease-profile', l.id)}
          exportFileName="lantenn-lease-register"
          columns={[
            { key: 'num', header: 'Lease #', sortValue: (l) => l.leaseNumber, render: (l) => <span className="font-mono font-semibold text-[#3987DF]">{l.leaseNumber}</span> },
            { key: 'unit', header: 'Unit', render: (l) => <span className="font-mono">{state.units.find((u) => u.id === l.unitId)?.unitNumber}</span> },
            { key: 'ten', header: 'Tenant', render: (l) => state.tenants.find((t) => t.id === l.tenantId)?.fullName ?? '—' },
            { key: 'term', header: 'Lease Term', sortValue: (l) => l.endDate, render: (l) => <span className="font-mono">{l.startDate} → {l.endDate}</span> },
            { key: 'rent', header: 'Monthly Rent', align: 'right', sortValue: (l) => l.monthlyRent, render: (l) => <span className="font-mono font-semibold">{formatZar(l.monthlyRent)}</span> },
            { key: 'esc', header: 'Esc %', align: 'right', render: (l) => `${l.escalationRatePct}%` },
            { key: 'status', header: 'Status', sortValue: (l) => l.status, render: (l) => <StatusLabel label={l.status} /> },
          ]}
        />
      </div>
    );
  }

  // 2. CREATE LEASE (Guided 3-Step Workflow)
  if (route.page === 'create-lease') {
    const selectedUnit = state.units.find((u) => u.id === unitId);
    const selectedTenant = state.tenants.find((t) => t.id === tenantId);

    return (
      <div>
        <PageHeader
          title="New Lease"
          secondaryActions={[{ label: 'Back to Leases', onClick: () => onNavigate('lease-register') }]}
        />

        <div className="mb-5 grid grid-cols-3 gap-2">
          {[
            { s: 1 as const, label: '1. Unit & Tenant Selection' },
            { s: 2 as const, label: '2. Rental & Escalation Terms' },
            { s: 3 as const, label: '3. Review & Issue Draft' },
          ].map((item) => (
            <button
              key={item.s}
              type="button"
              onClick={() => setStep(item.s)}
              className={`rounded-[6px] border px-4 py-2.5 text-left text-xs font-semibold cursor-pointer ${
                step === item.s
                  ? 'border-[#3987DF] bg-[#EFF6FF] text-[#101D35]'
                  : 'border-[#E2E8F0] bg-white text-[#667085]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <SectionCard title={step === 1 ? 'Step 1: Select Unit & Tenant' : step === 2 ? 'Step 2: Financial Schedule & Escalation' : 'Step 3: Review & Confirm Lease Draft'}>
          {formError && <p className="mb-4 rounded-[6px] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]">{formError}</p>}

          {step === 1 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#334155]">Available Unit *</label>
                <select
                  value={unitId}
                  onChange={(e) => {
                    const nextU = state.units.find((u) => u.id === e.target.value);
                    setUnitId(e.target.value);
                    if (nextU) {
                      setMonthlyRent(String(nextU.marketRent));
                      setDepositAmount(String(Math.round(nextU.marketRent * 1.5)));
                    }
                  }}
                  className="mt-1 h-9 w-full rounded-[6px] border border-[#CBD5E1] px-3 text-xs"
                >
                  {vacantUnits.slice(0, 60).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.unitNumber} · {u.unitType} · Market {formatZar(u.marketRent)}/mo
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155]">Tenant / Applicant *</label>
                <select value={tenantId} onChange={(e) => setTenantId(e.target.value)} className="mt-1 h-9 w-full rounded-[6px] border border-[#CBD5E1] px-3 text-xs">
                  {state.tenants.slice(0, 80).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.accountCode} · {t.fullName} ({t.status})
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2 flex justify-end pt-2">
                <button type="button" onClick={() => setStep(2)} className="h-9 rounded-[6px] bg-[#3987DF] px-4 text-xs font-semibold text-white hover:bg-[#2C73C7] cursor-pointer">
                  Continue to Financial Terms
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-[#334155]">Lease Start Date *</label>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1 h-9 w-full rounded-[6px] border border-[#CBD5E1] px-3 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155]">Lease End Date *</label>
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1 h-9 w-full rounded-[6px] border border-[#CBD5E1] px-3 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155]">Annual Escalation (%)</label>
                <input type="number" step="0.5" value={escalationPct} onChange={(e) => setEscalationPct(e.target.value)} className="mt-1 h-9 w-full rounded-[6px] border border-[#CBD5E1] px-3 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155]">Monthly Rent (ZAR) *</label>
                <input type="number" min={1000} value={monthlyRent} onChange={(e) => setMonthlyRent(e.target.value)} className="mt-1 h-9 w-full rounded-[6px] border border-[#CBD5E1] px-3 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155]">Trust Deposit (ZAR) *</label>
                <input type="number" min={0} value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} className="mt-1 h-9 w-full rounded-[6px] border border-[#CBD5E1] px-3 text-xs" />
              </div>
              <div className="md:col-span-3 flex justify-between pt-2">
                <button type="button" onClick={() => setStep(1)} className="h-9 rounded-[6px] border border-[#CBD5E1] px-4 text-xs font-semibold text-[#101D35] cursor-pointer">
                  Back
                </button>
                <button type="button" onClick={() => setStep(3)} className="h-9 rounded-full bg-[#F5B81D] px-5 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer">
                  Review Summary
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <dl className="grid grid-cols-2 gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs sm:grid-cols-3">
                <div><dt className="text-[#667085]">Unit</dt><dd className="mt-0.5 font-mono font-semibold">{selectedUnit?.unitNumber}</dd></div>
                <div><dt className="text-[#667085]">Tenant</dt><dd className="mt-0.5 font-semibold">{selectedTenant?.fullName}</dd></div>
                <div><dt className="text-[#667085]">Lease Term</dt><dd className="mt-0.5 font-mono font-semibold">{startDate} → {endDate}</dd></div>
                <div><dt className="text-[#667085]">Monthly Rent</dt><dd className="mt-0.5 font-mono font-semibold">{formatZar(Number(monthlyRent) || 0)}</dd></div>
                <div><dt className="text-[#667085]">Deposit (Trust)</dt><dd className="mt-0.5 font-mono font-semibold">{formatZar(Number(depositAmount) || 0)}</dd></div>
                <div><dt className="text-[#667085]">Signing Mode</dt><dd className="mt-0.5 font-semibold text-[#B45309]">E-Sign Not Connected (Draft)</dd></div>
              </dl>
              <div className="flex justify-between">
                <button type="button" onClick={() => setStep(2)} className="h-9 rounded-[6px] border border-[#CBD5E1] px-4 text-xs font-semibold text-[#101D35] cursor-pointer">
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!unitId || !tenantId || Number(monthlyRent) <= 0 || startDate >= endDate) {
                      setFormError('Verify unit, tenant, valid dates (end after start), and positive monthly rent.');
                      return;
                    }
                    setFormError('');
                    onCreateLease({
                      unitId,
                      tenantId,
                      startDate,
                      endDate,
                      monthlyRent: Number(monthlyRent),
                      depositAmount: Number(depositAmount),
                      escalationRatePct: Number(escalationPct) || 7.5,
                    });
                  }}
                  className="h-9 rounded-full bg-[#F5B81D] px-5 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer"
                >
                  Create Lease Draft
                </button>
              </div>
            </div>
          )}
        </SectionCard>
      </div>
    );
  }

  // 3. LEASE PROFILE
  if (route.page === 'lease-profile') {
    const lease = state.leases.find((l) => l.id === route.entityId) ?? scopedLeases[0];
    const unit = state.units.find((u) => u.id === lease.unitId);
    const tenant = state.tenants.find((t) => t.id === lease.tenantId);
    const prop = state.properties.find((p) => p.id === lease.propertyId);
    const dep = state.deposits.find((d) => d.leaseId === lease.id);

    return (
      <div>
        <PageHeader
          title={`Lease ${lease.leaseNumber}`}
          subtitle={`${prop?.name} · Apartment ${unit?.unitNumber} · ${tenant?.fullName}`}
          primaryAction={
            lease.renewalStatus === 'Offer Pending' || lease.status === 'Expiring Soon'
              ? { label: 'Send Renewal Offer', onClick: () => onSendRenewalOffer(lease.id) }
              : { label: 'Apply Rent Increase', onClick: () => onApplyEscalation(lease.id) }
          }
          secondaryActions={[
            ...(tenant ? [{ label: 'View Tenant', onClick: () => onNavigate('tenant-profile', tenant.id) }] : []),
            { label: 'Back to Leases', onClick: () => onNavigate('lease-register') },
          ]}
        />
        <MetricStrip
          items={[
            { label: 'Lease Status', value: lease.status, tone: lease.status === 'Active' ? 'success' : 'warning' },
            { label: 'Monthly Rent', value: formatZar(lease.monthlyRent, true), tone: 'blue' },
            { label: 'Trust Deposit', value: formatZar(lease.depositAmount, true), helper: dep ? `+ ${formatZar(dep.accruedInterest)} interest` : undefined },
            { label: 'Escalation Rate', value: `${lease.escalationRatePct}%`, helper: `Next: ${lease.nextEscalationDate}` },
          ]}
        />
        <SectionCard title="Contract Terms & Signing Audit">
          <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
            <div><dt className="text-[#667085]">Lease Start</dt><dd className="mt-0.5 font-mono font-semibold">{lease.startDate}</dd></div>
            <div><dt className="text-[#667085]">Lease End</dt><dd className="mt-0.5 font-mono font-semibold">{lease.endDate}</dd></div>
            <div><dt className="text-[#667085]">Signing Verification</dt><dd className="mt-0.5 font-semibold">{lease.signingMethod}</dd></div>
            <div><dt className="text-[#667085]">Renewal Workflow</dt><dd className="mt-0.5 font-semibold">{lease.renewalStatus}</dd></div>
            <div><dt className="text-[#667085]">Next Escalation Rent</dt><dd className="mt-0.5 font-mono font-semibold">{formatZar(Math.round(lease.monthlyRent * (1 + lease.escalationRatePct / 100)))}</dd></div>
            <div><dt className="text-[#667085]">Trust Reference</dt><dd className="mt-0.5 font-mono font-semibold">{dep?.trustAccountRef ?? '—'}</dd></div>
          </dl>
        </SectionCard>
      </div>
    );
  }

  // 4. LEASE RENEWALS
  if (route.page === 'lease-renewals') {
    const renewalQueue = scopedLeases.filter((l) => l.status === 'Expiring Soon' || l.status === 'Renewal Offered' || l.renewalStatus !== 'Not Due');
    return (
      <div>
        <PageHeader
          title="Lease Renewals"
          subtitle="Proactive 60-day renewal pipeline to protect occupancy and capture annual rental escalations."
        />
        <DataTable
          rows={renewalQueue}
          searchPlaceholder="Search lease # or tenant..."
          searchFields={(l) => [l.leaseNumber, state.tenants.find((t) => t.id === l.tenantId)?.fullName ?? '']}
          onRowClick={(l) => onNavigate('lease-profile', l.id)}
          columns={[
            { key: 'num', header: 'Lease #', render: (l) => <span className="font-mono font-semibold text-[#3987DF]">{l.leaseNumber}</span> },
            { key: 'unit', header: 'Unit', render: (l) => <span className="font-mono">{state.units.find((u) => u.id === l.unitId)?.unitNumber}</span> },
            { key: 'ten', header: 'Tenant', render: (l) => state.tenants.find((t) => t.id === l.tenantId)?.fullName ?? '' },
            { key: 'end', header: 'Expiry Date', sortValue: (l) => l.endDate, render: (l) => <span className="font-mono">{l.endDate}</span> },
            { key: 'rent', header: 'Current Rent', align: 'right', render: (l) => <span className="font-mono">{formatZar(l.monthlyRent)}</span> },
            { key: 'prop', header: 'Proposed (+Esc)', align: 'right', render: (l) => <span className="font-mono font-semibold">{formatZar(Math.round(l.monthlyRent * (1 + l.escalationRatePct / 100)))}</span> },
            { key: 'ren', header: 'Renewal Status', render: (l) => <StatusLabel label={l.renewalStatus} /> },
            {
              key: 'act',
              header: 'Action',
              align: 'right',
              render: (l) =>
                l.renewalStatus === 'Offer Pending' ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSendRenewalOffer(l.id);
                    }}
                    className="h-7 rounded-full bg-[#F5B81D] px-3 text-[11px] font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer"
                  >
                    Send Offer
                  </button>
                ) : (
                  <span className="text-[11px] text-[#667085]">{l.renewalStatus}</span>
                ),
            },
          ]}
        />
      </div>
    );
  }

  // 5. RENTAL ESCALATIONS
  if (route.page === 'rental-escalations') {
    const activeLeases = scopedLeases.filter((l) => l.status !== 'Expired' && l.status !== 'Terminated');
    return (
      <div>
        <PageHeader title="Rent Increases" />
        <DataTable
          rows={activeLeases}
          searchPlaceholder="Search lease # or escalation date..."
          searchFields={(l) => [l.leaseNumber, l.nextEscalationDate]}
          columns={[
            { key: 'num', header: 'Lease #', render: (l) => <span className="font-mono font-semibold text-[#3987DF]">{l.leaseNumber}</span> },
            { key: 'unit', header: 'Unit', render: (l) => <span className="font-mono">{state.units.find((u) => u.id === l.unitId)?.unitNumber}</span> },
            { key: 'date', header: 'Escalation Date', sortValue: (l) => l.nextEscalationDate, render: (l) => <span className="font-mono">{l.nextEscalationDate}</span> },
            { key: 'cur', header: 'Current Rent', align: 'right', render: (l) => <span className="font-mono">{formatZar(l.monthlyRent)}</span> },
            { key: 'rate', header: 'Rate', align: 'right', render: (l) => <span className="font-mono">{l.escalationRatePct}%</span> },
            { key: 'new', header: 'Escalated Rent', align: 'right', render: (l) => <span className="font-mono font-semibold text-[#16A36A]">{formatZar(Math.round(l.monthlyRent * (1 + l.escalationRatePct / 100)))}</span> },
            {
              key: 'act',
              header: 'Execute',
              align: 'right',
              render: (l) => (
                <button
                  type="button"
                  onClick={() => onApplyEscalation(l.id)}
                  className="h-7 rounded-[5px] border border-[#CBD5E1] bg-white px-2.5 text-[11px] font-semibold text-[#101D35] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  Apply Escalation
                </button>
              ),
            },
          ]}
        />
      </div>
    );
  }

  // 6. MOVE-IN / MOVE-OUT
  if (route.page === 'move-in-out') {
    const handovers = state.inspections.filter((i) => i.type === 'Move-In' || i.type === 'Move-Out');
    return (
      <div>
        <PageHeader
          title="Move-In / Move-Out"
          primaryAction={{ label: 'Schedule Inspection', onClick: () => onOpenQuickAction('schedule-inspection') }}
        />
        <DataTable
          rows={handovers}
          onRowClick={(i) => onNavigate('inspection-details', i.id)}
          columns={[
            { key: 'ref', header: 'Inspection #', render: (i) => <span className="font-mono font-semibold text-[#3987DF]">{i.inspectionNumber}</span> },
            { key: 'type', header: 'Handover Type', render: (i) => <StatusLabel label={i.type} tone={i.type === 'Move-In' ? 'info' : 'warning'} /> },
            { key: 'unit', header: 'Unit', render: (i) => state.units.find((u) => u.id === i.unitId)?.unitNumber ?? 'Building' },
            { key: 'date', header: 'Date', render: (i) => <span className="font-mono">{i.scheduledDate}</span> },
            { key: 'status', header: 'Status', render: (i) => <StatusLabel label={i.status} /> },
          ]}
        />
      </div>
    );
  }

  // 7. DEPOSIT MANAGEMENT
  const scopedDeps = state.deposits.filter((d) => scoped.propertyIds.has(d.propertyId));
  return (
    <div>
      <PageHeader
        title="Deposits"
        secondaryActions={[{ label: 'All Deposits', onClick: () => onNavigate('deposit-ledger') }]}
      />
      <MetricStrip
        columns={3}
        items={[
          { label: 'Total Principal Held', value: formatZar(scopedDeps.reduce((s, d) => s + d.principalAmount, 0)), tone: 'blue' },
          { label: 'Accrued Trust Interest', value: formatZar(scopedDeps.reduce((s, d) => s + d.accruedInterest, 0)), tone: 'success' },
          { label: 'Pending Refunds', value: String(scopedDeps.filter((d) => d.status === 'Pending Refund').length), tone: 'warning' },
        ]}
      />
      <DataTable
        rows={scopedDeps}
        searchPlaceholder="Search trust ref or tenant..."
        searchFields={(d) => [d.trustAccountRef, state.tenants.find((t) => t.id === d.tenantId)?.fullName ?? '']}
        filters={[{ key: 'status', label: 'Status', options: ['Held in Trust', 'Pending Refund', 'Refunded'], getValue: (d) => d.status }]}
        columns={[
          { key: 'ref', header: 'Trust Ref', render: (d) => <span className="font-mono font-semibold">{d.trustAccountRef}</span> },
          { key: 'ten', header: 'Tenant', render: (d) => <button type="button" onClick={() => onNavigate('tenant-profile', d.tenantId)} className="font-semibold text-[#3987DF] hover:underline cursor-pointer">{state.tenants.find((t) => t.id === d.tenantId)?.fullName}</button> },
          { key: 'unit', header: 'Unit', render: (d) => <span className="font-mono">{state.units.find((u) => u.id === d.unitId)?.unitNumber}</span> },
          { key: 'prin', header: 'Principal', align: 'right', render: (d) => <span className="font-mono">{formatZar(d.principalAmount, true)}</span> },
          { key: 'int', header: 'Accrued Interest', align: 'right', render: (d) => <span className="font-mono text-[#16A36A]">{formatZar(d.accruedInterest, true)}</span> },
          { key: 'status', header: 'Status', render: (d) => <StatusLabel label={d.status} /> },
        ]}
      />
    </div>
  );
}
