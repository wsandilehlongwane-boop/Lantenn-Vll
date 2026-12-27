import React, { useEffect, useMemo, useState } from 'react';
import {
  FileSignature,
  FileText,
  History,
  Landmark,
  Mail,
  Send,
  Shield,
  User,
  UserPlus,
  Wrench,
  Zap,
} from 'lucide-react';
import { getScopedPortfolio } from '../analyticsEngine';
import {
  AuditHistoryTable,
  DocumentVaultTable,
  DualAxisProfile,
  MonthlyTotalsBand,
  ServiceCoverageRow,
} from '../components/DualAxisProfile';
import { DataTable, PageHeader, SectionCard, StatusLabel } from '../components/EnterpriseUI';
import { QuickActionKind } from '../components/QuickActionModals';
import {
  ProcessRibbonStage,
  WorkdayInPlaceTab,
  WorkdayWorkspace,
} from '../components/WorkdayGrid';
import { formatZar } from '../service';
import { EnterpriseState, PageId, RouteState, Tenant, TenantApplication } from '../types';

export function TenantsViews({
  state,
  route,
  onNavigate,
  onOpenQuickAction,
  onAdvanceApplication,
  onResolveComplaint,
  onSendCommunication,
  onSendRenewalOffer,
  onBulkSendReminders,
  onBulkStartRenewals,
}: {
  state: EnterpriseState;
  route: RouteState;
  onNavigate: (page: PageId, entityId?: string, subTab?: string) => void;
  onOpenQuickAction: (kind: QuickActionKind) => void;
  onAdvanceApplication: (appId: string, stage: TenantApplication['stage']) => void;
  onResolveComplaint: (complaintId: string) => void;
  onSendCommunication: (tenantId: string, channel: 'Email' | 'SMS' | 'Portal Message', subject: string, summary: string) => void;
  onSendRenewalOffer?: (leaseId: string) => void;
  onBulkSendReminders?: (tenantIds: string[], subject: string) => void;
  onBulkStartRenewals?: (tenantIds: string[]) => void;
}) {
  const activeOrg = state.organisations.find((o) => o.id === state.activeOrganisationId) ?? state.organisations[0];
  const scoped = useMemo(() => getScopedPortfolio(state), [state]);
  const scopedTenants = useMemo(
    () => state.tenants.filter((t) => !t.currentPropertyId || scoped.propertyIds.has(t.currentPropertyId)),
    [state.tenants, scoped.propertyIds]
  );
  const scopedLeases = useMemo(
    () => state.leases.filter((l) => scoped.propertyIds.has(l.propertyId)),
    [state.leases, scoped.propertyIds]
  );

  // Dual-Axis Tenant Profile State
  const [profileSection, setProfileSection] = useState<string>(
    route.subTab === 'financial' ? 'financials' : route.subTab || 'financials'
  );
  const [financialSubTab, setFinancialSubTab] = useState<string>('rent-utilities');
  const [docSubTab, setDocSubTab] = useState<string>('documents');
  const [viewAsGrid, setViewAsGrid] = useState<boolean>(false);
  const [commChannel, setCommChannel] = useState<'Email' | 'SMS' | 'Portal Message'>('Email');
  const [commSubject, setCommSubject] = useState('');
  const [commBody, setCommBody] = useState('');

  // Workspace Stage & Filter State
  const initialStage =
    route.page === 'lease-renewals'
      ? 'expiring'
      : route.page === 'tenant-applications' || route.page === 'tenant-onboarding'
      ? 'applications'
      : 'all';

  const [stageFilter, setStageFilter] = useState<string>(initialStage);
  const [quickFilter, setQuickFilter] = useState<string>('all');
  const [savedFilter, setSavedFilter] = useState<string>('none');

  useEffect(() => {
    setStageFilter(initialStage);
  }, [initialStage]);

  // 1. WORKDAY DUAL-AXIS TENANT PROFILE ("Charmaine" pattern)
  if (route.page === 'tenant-profile') {
    const tenant = state.tenants.find((t) => t.id === route.entityId) ?? scopedTenants[0];
    const unit = state.units.find((u) => u.id === tenant.currentUnitId);
    const prop = state.properties.find((p) => p.id === tenant.currentPropertyId);
    const tenantLeases = state.leases.filter((l) => l.tenantId === tenant.id);
    const activeLease = tenantLeases[0];
    const tenantPayments = state.payments.filter((p) => p.tenantId === tenant.id);
    const tenantWOs = state.workOrders.filter((w) => w.tenantId === tenant.id || (unit && w.unitId === unit.id));
    const tenantComms = state.communications.filter((c) => c.tenantId === tenant.id);
    const tenantInspections = state.inspections.filter((i) => i.tenantId === tenant.id || (unit && i.unitId === unit.id));
    const tenantDocs = state.documents.filter(
      (d) => d.entityId === tenant.id || (prop && d.entityId === prop.id)
    );
    const tenantAudit = state.auditTrail.filter(
      (a) => a.entityId === tenant.id || a.entityId === activeLease?.id || a.module === 'Tenants' || a.module === 'Leasing'
    );

    const baseRent = activeLease?.monthlyRent ?? unit?.currentRent ?? 11200;
    const waterLevy = 640.5;
    const backupSolarFee = 485.0;
    const parkingBayFee = 550.0;
    const tenantMonthlyTotal = baseRent + waterLevy + backupSolarFee + parkingBayFee;
    const ownerBuildingCost = Math.round((baseRent * 0.28 + 1850) * 100) / 100;

    const services = [
      {
        id: 'svc-water',
        title: 'Water & Sanitation',
        provider: 'Johannesburg Water · Sub-metered',
        monthlyCostZar: waterLevy,
        ownerShareZar: 410.25,
        coverageSummary: 'Metered cold + hot water recovery · 14.2 kL avg',
        allocationDetail: 'Billed monthly in arrears from smart ultrasonic sub-meter reading on the 25th.',
        status: 'Active',
      },
      {
        id: 'svc-ins',
        title: 'Building Insurance & Cover',
        provider: 'Santam Commercial Residential',
        monthlyCostZar: 0,
        ownerShareZar: 1120.4,
        coverageSummary: 'Structural, geyser burst & common-area public liability',
        allocationDetail: '100% funded by Owner / Building levy. Tenant contents insurance remains tenant responsibility.',
        status: 'Covered',
      },
      {
        id: 'svc-solar',
        title: 'Backup Power / Solar & Parking',
        provider: 'Highveld Hybrid Inverter + Bay B2-14',
        monthlyCostZar: backupSolarFee + parkingBayFee,
        ownerShareZar: 890.0,
        coverageSummary: 'Uninterrupted Stage 6 backup + 1 covered basement bay',
        allocationDetail: 'Includes automated solar-battery failover and biometric basement access bay B2-14.',
        status: 'Active',
      },
    ];

    const initials = tenant.fullName
      .split(' ')
      .map((s) => s[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();

    const subTabsForSection =
      profileSection === 'financials'
        ? [
            { id: 'rent-utilities', label: 'Rent & Utilities' },
            { id: 'deposit-savings', label: 'Deposit & Trust' },
            { id: 'occupants', label: 'Occupants' },
            { id: 'emergency', label: 'Emergency Contacts' },
          ]
        : profileSection === 'documents'
        ? [
            { id: 'personal-info', label: 'Personal Information' },
            { id: 'ids', label: 'Names / IDs' },
            { id: 'documents', label: 'Documents', count: tenantDocs.length },
            { id: 'notices', label: 'Notices / Letters', count: tenantComms.length },
          ]
        : undefined;

    return (
      <DualAxisProfile
        entityName={tenant.fullName}
        entityIdLabel={`${tenant.accountCode}${unit ? ` · ${unit.unitNumber}` : ''}`}
        entitySubline={`${prop?.name ?? 'Unassigned'} · ${tenant.phone}`}
        initials={initials}
        statusLabel={`${tenant.status} · ${tenant.accountBalance > 0 ? `${formatZar(tenant.accountBalance)} late` : 'Account current'}`}
        backLabel="All Tenants"
        onBack={() => onNavigate('tenant-directory')}
        primaryAction={{ label: 'Record Payment', onClick: () => onOpenQuickAction('record-payment') }}
        overflowActions={[
          ...(activeLease ? [{ label: 'Open Lease Record', onClick: () => onNavigate('lease-profile', activeLease.id) }] : []),
          { label: 'View Statement', onClick: () => onNavigate('tenant-statements', tenant.id) },
          { label: 'Log Maintenance Ticket', onClick: () => onOpenQuickAction('create-work-order') },
        ]}
        sections={[
          { id: 'summary', label: 'Summary', icon: <User className="h-3.5 w-3.5" /> },
          { id: 'lease', label: 'Lease', count: tenantLeases.length, icon: <FileSignature className="h-3.5 w-3.5" /> },
          { id: 'financials', label: 'Payments / Financials', count: tenantPayments.length, icon: <Landmark className="h-3.5 w-3.5" /> },
          { id: 'maintenance', label: 'Maintenance', count: tenantWOs.length, icon: <Wrench className="h-3.5 w-3.5" /> },
          { id: 'utilities', label: 'Utilities & Services', count: services.length, icon: <Zap className="h-3.5 w-3.5" /> },
          { id: 'documents', label: 'Documents', count: tenantDocs.length, icon: <FileText className="h-3.5 w-3.5" /> },
          { id: 'communications', label: 'Communications', count: tenantComms.length, icon: <Mail className="h-3.5 w-3.5" /> },
          { id: 'inspections', label: 'Inspections', count: tenantInspections.length, icon: <Shield className="h-3.5 w-3.5" /> },
          { id: 'history', label: 'History', count: tenantAudit.length, icon: <History className="h-3.5 w-3.5" /> },
        ]}
        activeSectionId={profileSection}
        onSectionChange={(id) => setProfileSection(id)}
        subTabs={subTabsForSection}
        activeSubTabId={profileSection === 'financials' ? financialSubTab : docSubTab}
        onSubTabChange={(t) => {
          if (profileSection === 'financials') setFinancialSubTab(t);
          else setDocSubTab(t);
        }}
      >
        {/* SECTION: PAYMENTS / FINANCIALS (Workday Benefits & Totals pattern) */}
        {profileSection === 'financials' && (
          <div className="space-y-4">
            <MonthlyTotalsBand
              leftLabel="Tenant Monthly Cost"
              leftAmountZar={tenantMonthlyTotal}
              rightLabel="Owner / Building Cost"
              rightAmountZar={ownerBuildingCost}
              viewAsGrid={viewAsGrid}
              onToggleView={() => setViewAsGrid((v) => !v)}
            />

            {financialSubTab === 'rent-utilities' && (
              <>
                <ServiceCoverageRow items={services} asGrid={viewAsGrid} />
                <div className="pt-2">
                  <h3 className="mb-2.5 text-xs font-bold uppercase tracking-[0.04em] text-[#5F6B7A]">
                    Recent Payments ({tenantPayments.length})
                  </h3>
                  <DataTable
                    rows={tenantPayments}
                    columns={[
                      { key: 'date', header: 'Date', render: (p) => <span className="font-mono">{p.receivedDate}</span> },
                      { key: 'bank', header: 'Bank Ref', render: (p) => <span className="font-mono text-[#5F6B7A]">{p.bankReference}</span> },
                      { key: 'method', header: 'Method', render: (p) => p.method },
                      { key: 'amt', header: 'Amount', align: 'right', render: (p) => <span className="font-mono font-semibold">{formatZar(p.amount, true)}</span> },
                      { key: 'status', header: 'Settlement', render: (p) => <StatusLabel label={p.settlementStatus} /> },
                    ]}
                  />
                </div>
              </>
            )}

            {financialSubTab === 'deposit-savings' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-[#E0E0E0] p-4">
                  <p className="text-[11px] font-semibold text-[#5F6B7A]">Deposit Held in Trust</p>
                  <p className="mt-1 font-mono text-xl font-bold text-[#101D35] tabular-nums">
                    {formatZar(activeLease?.depositAmount ?? 0, true)}
                  </p>
                  <p className="mt-1 text-xs text-[#15803D]">PPRA Trust Compliant</p>
                </div>
                <div className="rounded-xl border border-[#E0E0E0] p-4">
                  <p className="text-[11px] font-semibold text-[#5F6B7A]">Accrued Interest (YTD)</p>
                  <p className="mt-1 font-mono text-xl font-bold text-[#15803D] tabular-nums">
                    {formatZar(Math.round((activeLease?.depositAmount ?? 15000) * 0.062), true)}
                  </p>
                  <p className="mt-1 text-xs text-[#5F6B7A]">6.2% p.a. interest-bearing trust</p>
                </div>
                <div className="rounded-xl border border-[#E0E0E0] p-4">
                  <p className="text-[11px] font-semibold text-[#5F6B7A]">Current Arrears</p>
                  <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${tenant.accountBalance > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'}`}>
                    {formatZar(tenant.accountBalance, true)}
                  </p>
                  <p className="mt-1 text-xs text-[#5F6B7A]">{tenant.arrearsDays > 0 ? `${tenant.arrearsDays} days overdue` : 'No arrears'}</p>
                </div>
              </div>
            )}

            {financialSubTab === 'occupants' && (
              <div className="rounded-xl border border-[#E0E0E0] p-4 text-xs">
                <p className="font-bold text-[#101D35]">Primary Leaseholder</p>
                <p className="mt-1 text-[#475467]">{tenant.fullName} · Verified ID {tenant.idNumberMasked} · Employer: {tenant.employer}</p>
              </div>
            )}

            {financialSubTab === 'emergency' && (
              <div className="rounded-xl border border-[#E0E0E0] p-4 text-xs">
                <p className="font-bold text-[#101D35]">Emergency & Next-of-Kin Contact</p>
                <p className="mt-1 font-mono text-[#101D35]">{tenant.emergencyContact}</p>
              </div>
            )}
          </div>
        )}

        {/* SECTION: DOCUMENTS (Workday Personal Documents Vault) */}
        {profileSection === 'documents' && (
          <div className="space-y-4">
            {docSubTab === 'documents' && (
              <DocumentVaultTable documents={tenantDocs} exportFileName={`lantenn-${tenant.accountCode}-docs`} />
            )}
            {docSubTab === 'personal-info' && (
              <dl className="grid grid-cols-2 gap-4 rounded-xl border border-[#E0E0E0] p-4 text-xs">
                <div><dt className="text-[#5F6B7A]">Full Name</dt><dd className="mt-0.5 font-semibold text-[#101D35]">{tenant.fullName}</dd></div>
                <div><dt className="text-[#5F6B7A]">Email</dt><dd className="mt-0.5 font-semibold text-[#101D35]">{tenant.email}</dd></div>
                <div><dt className="text-[#5F6B7A]">Phone</dt><dd className="mt-0.5 font-mono font-semibold text-[#101D35]">{tenant.phone}</dd></div>
                <div><dt className="text-[#5F6B7A]">Employer</dt><dd className="mt-0.5 font-semibold text-[#101D35]">{tenant.employer}</dd></div>
              </dl>
            )}
            {docSubTab === 'ids' && (
              <dl className="grid grid-cols-2 gap-4 rounded-xl border border-[#E0E0E0] p-4 text-xs">
                <div><dt className="text-[#5F6B7A]">Account Code</dt><dd className="mt-0.5 font-mono font-bold text-[#101D35]">{tenant.accountCode}</dd></div>
                <div><dt className="text-[#5F6B7A]">SA Identity Number (Masked)</dt><dd className="mt-0.5 font-mono font-semibold text-[#101D35]">{tenant.idNumberMasked}</dd></div>
              </dl>
            )}
            {docSubTab === 'notices' && (
              <DataTable
                rows={tenantComms}
                columns={[
                  { key: 'date', header: 'Sent', render: (c) => <span className="font-mono">{c.sentAt}</span> },
                  { key: 'ch', header: 'Channel', render: (c) => c.channel },
                  { key: 'sub', header: 'Subject', render: (c) => <span className="font-semibold">{c.subject}</span> },
                  { key: 'sum', header: 'Summary', render: (c) => c.summary },
                ]}
              />
            )}
          </div>
        )}

        {/* SECTION: SUMMARY */}
        {profileSection === 'summary' && (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-4 rounded-xl border border-[#E0E0E0] p-4 text-xs md:grid-cols-4">
              <div><dt className="text-[#5F6B7A]">Building</dt><dd className="mt-0.5 font-semibold text-[#101D35]">{prop?.name ?? '—'}</dd></div>
              <div><dt className="text-[#5F6B7A]">Apartment</dt><dd className="mt-0.5 font-mono font-semibold text-[#101D35]">{unit?.unitNumber ?? '—'}</dd></div>
              <div><dt className="text-[#5F6B7A]">Monthly Rent</dt><dd className="mt-0.5 font-mono font-semibold text-[#101D35]">{formatZar(baseRent)}</dd></div>
              <div><dt className="text-[#5F6B7A]">Lease Ends</dt><dd className="mt-0.5 font-mono font-semibold text-[#101D35]">{activeLease?.endDate ?? '—'}</dd></div>
              <div><dt className="text-[#5F6B7A]">Move-In</dt><dd className="mt-0.5 font-mono text-[#101D35]">{tenant.moveInDate}</dd></div>
              <div><dt className="text-[#5F6B7A]">Payment Rating</dt><dd className="mt-0.5"><StatusLabel label={tenant.paymentRating} /></dd></div>
              <div><dt className="text-[#5F6B7A]">Employer</dt><dd className="mt-0.5 text-[#101D35]">{tenant.employer}</dd></div>
              <div><dt className="text-[#5F6B7A]">Balance</dt><dd className={`mt-0.5 font-mono font-bold ${tenant.accountBalance > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'}`}>{formatZar(tenant.accountBalance)}</dd></div>
            </dl>
            <ServiceCoverageRow items={services} />
          </div>
        )}

        {/* SECTION: LEASE */}
        {profileSection === 'lease' && (
          <DataTable
            rows={tenantLeases}
            onRowClick={(l) => onNavigate('lease-profile', l.id)}
            columns={[
              { key: 'num', header: 'Lease #', render: (l) => <span className="font-mono font-semibold text-[#142B6F]">{l.leaseNumber}</span> },
              { key: 'dates', header: 'Term', render: (l) => <span className="font-mono">{l.startDate} → {l.endDate}</span> },
              { key: 'rent', header: 'Monthly Rent', align: 'right', render: (l) => <span className="font-mono">{formatZar(l.monthlyRent)}</span> },
              { key: 'esc', header: 'Escalation', align: 'right', render: (l) => <span className="font-mono">{l.escalationRatePct}%</span> },
              { key: 'status', header: 'Status', render: (l) => <StatusLabel label={l.status} /> },
              { key: 'ren', header: 'Renewal', render: (l) => l.renewalStatus },
            ]}
          />
        )}

        {/* SECTION: UTILITIES */}
        {profileSection === 'utilities' && (
          <div className="space-y-4">
            <MonthlyTotalsBand
              leftLabel="Tenant Utilities & Bays"
              leftAmountZar={waterLevy + backupSolarFee + parkingBayFee}
              rightLabel="Building Coverage Share"
              rightAmountZar={410.25 + 1120.4 + 890.0}
              viewAsGrid={viewAsGrid}
              onToggleView={() => setViewAsGrid((v) => !v)}
            />
            <ServiceCoverageRow items={services} asGrid={viewAsGrid} />
          </div>
        )}

        {/* SECTION: MAINTENANCE */}
        {profileSection === 'maintenance' && (
          <DataTable
            rows={tenantWOs}
            onRowClick={(w) => onNavigate('work-order-details', w.id)}
            emptyTitle="No maintenance tickets for this tenant"
            columns={[
              { key: 'num', header: 'Ticket #', render: (w) => <span className="font-mono font-semibold text-[#142B6F]">{w.workOrderNumber}</span> },
              { key: 'title', header: 'Issue', render: (w) => <span className="font-semibold text-[#101D35]">{w.title}</span> },
              { key: 'prio', header: 'Urgency', render: (w) => <StatusLabel label={w.priority} /> },
              { key: 'status', header: 'Status', render: (w) => <StatusLabel label={w.status} /> },
            ]}
          />
        )}

        {/* SECTION: COMMUNICATIONS */}
        {profileSection === 'communications' && (
          <div className="space-y-4">
            <form
              className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#E0E0E0] bg-[#FAFBFD] p-4 sm:grid-cols-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!commSubject.trim()) return;
                onSendCommunication(tenant.id, commChannel, commSubject, commBody || 'Sent from tenant profile.');
                setCommSubject('');
                setCommBody('');
              }}
            >
              <select
                value={commChannel}
                onChange={(e) => setCommChannel(e.target.value as 'Email' | 'SMS' | 'Portal Message')}
                className="h-9 rounded-lg border border-[#DCE1EA] bg-white px-3 text-xs"
              >
                <option>Email</option>
                <option>SMS</option>
                <option>Portal Message</option>
              </select>
              <input
                value={commSubject}
                onChange={(e) => setCommSubject(e.target.value)}
                placeholder="Subject..."
                className="h-9 rounded-lg border border-[#DCE1EA] bg-white px-3 text-xs sm:col-span-3"
              />
              <input
                value={commBody}
                onChange={(e) => setCommBody(e.target.value)}
                placeholder="Message..."
                className="h-9 rounded-lg border border-[#DCE1EA] bg-white px-3 text-xs sm:col-span-3"
              />
              <button
                type="submit"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#F5B81D] px-4 text-xs font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </form>
            <DataTable
              rows={tenantComms}
              columns={[
                { key: 'date', header: 'Sent', render: (c) => <span className="font-mono">{c.sentAt}</span> },
                { key: 'ch', header: 'Channel', render: (c) => c.channel },
                { key: 'sub', header: 'Subject', render: (c) => <span className="font-semibold">{c.subject}</span> },
                { key: 'sum', header: 'Message', render: (c) => c.summary },
              ]}
            />
          </div>
        )}

        {/* SECTION: INSPECTIONS */}
        {profileSection === 'inspections' && (
          <DataTable
            rows={tenantInspections}
            onRowClick={(i) => onNavigate('inspection-details', i.id)}
            emptyTitle="No inspections scheduled for this apartment"
            columns={[
              { key: 'num', header: 'Ref', render: (i) => <span className="font-mono font-semibold text-[#142B6F]">{i.inspectionNumber}</span> },
              { key: 'type', header: 'Type', render: (i) => i.type },
              { key: 'date', header: 'Scheduled', render: (i) => <span className="font-mono">{i.scheduledDate}</span> },
              { key: 'status', header: 'Status', render: (i) => <StatusLabel label={i.status} /> },
            ]}
          />
        )}

        {/* SECTION: AUDIT HISTORY */}
        {profileSection === 'history' && <AuditHistoryTable events={tenantAudit} />}
      </DualAxisProfile>
    );
  }

  // 2. COMPLAINTS / QUESTIONS
  if (route.page === 'complaints-queries') {
    return (
      <div>
        <PageHeader
          title="Tenant Questions"
          secondaryActions={[{ label: 'All Tenants', onClick: () => onNavigate('tenant-directory') }]}
        />
        <DataTable
          rows={state.complaints}
          searchPlaceholder="Search questions..."
          searchFields={(c) => [c.reference, c.subject, c.category]}
          columns={[
            { key: 'ten', header: 'Tenant', render: (c) => <button type="button" onClick={() => onNavigate('tenant-profile', c.tenantId)} className="font-semibold text-[#142B6F] hover:underline cursor-pointer">{state.tenants.find((t) => t.id === c.tenantId)?.fullName}</button> },
            { key: 'sub', header: 'Question', render: (c) => c.subject },
            { key: 'status', header: 'Status', render: (c) => <StatusLabel label={c.status} /> },
            {
              key: 'act',
              header: 'Action',
              align: 'right',
              render: (c) =>
                c.status !== 'Resolved' ? (
                  <button type="button" onClick={() => onResolveComplaint(c.id)} className="h-7 rounded-lg bg-[#F5B81D] px-3 text-[11px] font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer">
                    Resolve
                  </button>
                ) : (
                  <span className="text-[11px] text-[#667085]">Closed</span>
                ),
            },
          ]}
        />
      </div>
    );
  }

  // 3. APPLICATIONS WORKDAY PERSISTENT GRID (when stageFilter === 'applications')
  const activeTenants = scopedTenants.filter((t) => t.status === 'Active' || t.status === 'Notice');
  const leaseByTenantId = new Map<string, (typeof scopedLeases)[0]>();
  for (const l of scopedLeases) {
    if (!leaseByTenantId.has(l.tenantId)) leaseByTenantId.set(l.tenantId, l);
  }

  const expiringTenants = scopedTenants.filter((t) => {
    const l = leaseByTenantId.get(t.id);
    return l && (l.status === 'Expiring Soon' || l.status === 'Renewal Offered' || l.renewalStatus !== 'Not Due');
  });
  const lateTenants = scopedTenants.filter((t) => t.accountBalance > 0);
  const activeLeasesCount = scopedLeases.filter((l) => l.status === 'Active' || l.status === 'Expiring Soon').length;

  const ribbonStages: ProcessRibbonStage[] = [
    { id: 'all', label: 'All Active', count: activeTenants.length, tone: 'default' },
    { id: 'expiring', label: 'Expiring Soon', count: expiringTenants.length, tone: 'warning' },
    { id: 'late', label: 'Late Rent', count: lateTenants.length, tone: 'danger' },
    { id: 'applications', label: 'Applications', count: state.applications.length, tone: 'success' },
  ];

  if (stageFilter === 'applications') {
    const appTabs: WorkdayInPlaceTab<TenantApplication>[] = [
      {
        id: 'overview',
        label: 'Overview',
        columns: [
          { key: 'ref', header: 'Application #', render: (a) => <span className="font-mono text-[#5F6B7A]">{a.applicationRef}</span>, csvValue: (a) => a.applicationRef },
          { key: 'sub', header: 'Submitted', render: (a) => <span className="font-mono">{a.submittedDate}</span>, csvValue: (a) => a.submittedDate },
          { key: 'credit', header: 'Screening', render: (a) => a.creditCheckStatus, csvValue: (a) => a.creditCheckStatus },
        ],
      },
      {
        id: 'contact',
        label: 'Contact',
        columns: [
          { key: 'email', header: 'Email', render: (a) => a.email, csvValue: (a) => a.email },
          { key: 'phone', header: 'Phone', render: (a) => <span className="font-mono">{a.phone}</span>, csvValue: (a) => a.phone },
        ],
      },
      {
        id: 'answers',
        label: 'Application Answers',
        columns: [
          { key: 'movein', header: 'Target Move-In', render: () => <span className="font-mono">2027-01-01</span>, csvValue: () => '2027-01-01' },
          { key: 'term', header: 'Requested Term', render: () => '12 Months', csvValue: () => '12 Months' },
          { key: 'pets', header: 'Occupants / Pets', render: () => '1 Adult · No Pets', csvValue: () => '1 Adult · No Pets' },
        ],
      },
      {
        id: 'affordability',
        label: 'Affordability',
        columns: [
          { key: 'inc', header: 'Monthly Income', align: 'right', render: (a) => <span className="font-mono font-semibold">{formatZar(a.monthlyIncome)}</span>, csvValue: (a) => a.monthlyIncome },
          { key: 'ratio', header: 'Rent / Income', align: 'right', render: (a) => <span className="font-mono font-bold text-[#15803D]">{a.affordabilityRatioPct}%</span>, csvValue: (a) => `${a.affordabilityRatioPct}%` },
        ],
      },
      {
        id: 'docs',
        label: 'Documents',
        columns: [
          { key: 'fica', header: 'SA ID & FICA', render: (a) => <span className="font-semibold text-[#15803D]">{a.creditCheckStatus === 'Pending Docs' ? 'Awaiting Payslip' : 'Verified'}</span>, csvValue: (a) => a.creditCheckStatus },
          { key: 'bank', header: '3-Mo Bank Statements', render: () => 'Uploaded', csvValue: () => 'Uploaded' },
        ],
      },
    ];

    return (
      <WorkdayWorkspace
        title="Tenants & Leasing"
        scopeLabel={activeOrg.name}
        primaryAction={{
          label: 'New Lease',
          icon: <FileSignature className="h-3.5 w-3.5" />,
          onClick: () => onNavigate('create-lease'),
        }}
        overflowActions={[
          { label: 'Add Tenant', onClick: () => onOpenQuickAction('add-tenant') },
          { label: 'Tenant Questions', onClick: () => onNavigate('complaints-queries') },
        ]}
        metrics={[
          { label: 'Active Tenants', value: String(activeTenants.length), tone: 'success' },
          { label: 'Active Leases', value: String(activeLeasesCount), tone: 'navy' },
          { label: 'Expiring Soon', value: String(expiringTenants.length), tone: 'warning', onClick: () => setStageFilter('expiring') },
          { label: 'Applications', value: String(state.applications.length), tone: 'navy' },
        ]}
        ribbonStages={ribbonStages}
        activeStageId={stageFilter}
        onStageChange={setStageFilter}
        rows={state.applications}
        searchPlaceholder="Search applicant name or ref..."
        searchFields={(a) => [a.applicantName, a.applicationRef, a.email]}
        exportFileName="lantenn-applications"
        getPinned={(a) => {
          const unit = state.units.find((u) => u.id === a.targetUnitId);
          const prop = state.properties.find((p) => p.id === a.targetPropertyId);
          const needsDecision = a.stage !== 'Approved' && a.stage !== 'Declined';
          return {
            id: a.id,
            recordName: a.applicantName,
            recordSub: a.applicationRef,
            buildingUnit: `${prop?.name ?? ''} · ${unit?.unitNumber ?? ''}`,
            stepDisposition: a.stage,
            stepTone: a.stage === 'Approved' ? 'success' : a.stage === 'Declined' ? 'danger' : 'warning',
            awaitingMeAction: needsDecision
              ? {
                  label: 'Approve',
                  primary: true,
                  onClick: () => onAdvanceApplication(a.id, 'Approved'),
                }
              : undefined,
            awaitingMeText: needsDecision ? undefined : a.stage,
            awaitingActionCount: needsDecision ? 1 : 0,
          };
        }}
        inPlaceTabs={appTabs}
        bulkActions={[
          {
            id: 'bulk-approve-apps',
            label: 'Approve Selected',
            primary: true,
            onExecute: (ids) => ids.forEach((id) => onAdvanceApplication(id, 'Approved')),
          },
          {
            id: 'bulk-decline-apps',
            label: 'Decline',
            onExecute: (ids) => ids.forEach((id) => onAdvanceApplication(id, 'Declined')),
          },
        ]}
      />
    );
  }

  // 4. TENANTS PERSISTENT WORKDAY WORKSPACE (Overview | Lease | Financials | Maintenance | Documents)
  let visibleTenants = scopedTenants;
  if (quickFilter === 'active') visibleTenants = visibleTenants.filter((t) => t.status === 'Active' || t.status === 'Notice');
  else if (quickFilter === 'awaiting') {
    visibleTenants = visibleTenants.filter((t) => {
      const l = leaseByTenantId.get(t.id);
      return t.accountBalance > 0 || (l && l.status === 'Expiring Soon' && l.renewalStatus === 'Offer Pending');
    });
  } else if (quickFilter === 'inactive') visibleTenants = visibleTenants.filter((t) => t.status === 'Past');

  if (stageFilter === 'expiring') {
    visibleTenants = visibleTenants.filter((t) => {
      const l = leaseByTenantId.get(t.id);
      return l && (l.status === 'Expiring Soon' || l.status === 'Renewal Offered' || l.renewalStatus !== 'Not Due');
    });
  } else if (stageFilter === 'late') {
    visibleTenants = visibleTenants.filter((t) => t.accountBalance > 0);
  }

  if (savedFilter === 'high-risk') visibleTenants = visibleTenants.filter((t) => t.paymentRating === 'High Risk' || t.arrearsDays >= 30);
  if (savedFilter === 'meridian') visibleTenants = visibleTenants.filter((t) => t.currentPropertyId === 'prop-1');

  const tenantInPlaceTabs: WorkdayInPlaceTab<Tenant>[] = [
    {
      id: 'overview',
      label: 'Overview',
      columns: [
        { key: 'phone', header: 'Phone', render: (t) => <span className="font-mono text-[#5F6B7A]">{t.phone}</span>, csvValue: (t) => t.phone },
        { key: 'rating', header: 'Payment Rating', render: (t) => <StatusLabel label={t.paymentRating} />, csvValue: (t) => t.paymentRating },
        { key: 'movein', header: 'Move-In', render: (t) => <span className="font-mono">{t.moveInDate}</span>, csvValue: (t) => t.moveInDate },
        {
          key: 'bal',
          header: 'Balance',
          align: 'right',
          render: (t) => (
            <span className={`font-mono font-bold ${t.accountBalance > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'}`}>
              {formatZar(t.accountBalance)}
            </span>
          ),
          csvValue: (t) => t.accountBalance,
        },
      ],
    },
    {
      id: 'lease',
      label: 'Lease',
      columns: [
        {
          key: 'lnum',
          header: 'Lease #',
          render: (t) => <span className="font-mono text-[#142B6F]">{leaseByTenantId.get(t.id)?.leaseNumber ?? '—'}</span>,
          csvValue: (t) => leaseByTenantId.get(t.id)?.leaseNumber ?? '',
        },
        {
          key: 'end',
          header: 'Lease End',
          render: (t) => <span className="font-mono">{leaseByTenantId.get(t.id)?.endDate ?? '—'}</span>,
          csvValue: (t) => leaseByTenantId.get(t.id)?.endDate ?? '',
        },
        {
          key: 'rent',
          header: 'Monthly Rent',
          align: 'right',
          render: (t) => <span className="font-mono font-semibold">{formatZar(leaseByTenantId.get(t.id)?.monthlyRent ?? 0)}</span>,
          csvValue: (t) => leaseByTenantId.get(t.id)?.monthlyRent ?? 0,
        },
        {
          key: 'esc',
          header: 'Escalation',
          align: 'right',
          render: (t) => <span className="font-mono">{leaseByTenantId.get(t.id)?.escalationRatePct ?? 0}%</span>,
          csvValue: (t) => leaseByTenantId.get(t.id)?.escalationRatePct ?? 0,
        },
        {
          key: 'ren',
          header: 'Renewal Stage',
          render: (t) => leaseByTenantId.get(t.id)?.renewalStatus ?? 'Not Due',
          csvValue: (t) => leaseByTenantId.get(t.id)?.renewalStatus ?? '',
        },
      ],
    },
    {
      id: 'financials',
      label: 'Financials',
      columns: [
        {
          key: 'bal',
          header: 'Arrears Balance',
          align: 'right',
          render: (t) => (
            <span className={`font-mono font-bold ${t.accountBalance > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'}`}>
              {formatZar(t.accountBalance, true)}
            </span>
          ),
          csvValue: (t) => t.accountBalance,
        },
        {
          key: 'days',
          header: 'Days Late',
          align: 'right',
          render: (t) => <span className="font-mono">{t.arrearsDays > 0 ? `${t.arrearsDays}d` : '0d'}</span>,
          csvValue: (t) => t.arrearsDays,
        },
        {
          key: 'dep',
          header: 'Deposit Held',
          align: 'right',
          render: (t) => <span className="font-mono">{formatZar(leaseByTenantId.get(t.id)?.depositAmount ?? 0)}</span>,
          csvValue: (t) => leaseByTenantId.get(t.id)?.depositAmount ?? 0,
        },
      ],
    },
    {
      id: 'maintenance',
      label: 'Maintenance',
      columns: [
        {
          key: 'openwo',
          header: 'Open Tickets',
          align: 'right',
          render: (t) => {
            const c = state.workOrders.filter((w) => (w.tenantId === t.id || (t.currentUnitId && w.unitId === t.currentUnitId)) && w.status !== 'Completed' && w.status !== 'Closed').length;
            return <span className={`font-mono font-semibold ${c > 0 ? 'text-[#B45309]' : 'text-[#6B7686]'}`}>{c}</span>;
          },
          csvValue: (t) => state.workOrders.filter((w) => w.tenantId === t.id).length,
        },
        {
          key: 'lastwo',
          header: 'Latest Issue',
          render: (t) => {
            const wo = state.workOrders.find((w) => w.tenantId === t.id || (t.currentUnitId && w.unitId === t.currentUnitId));
            return wo ? <span className="truncate">{wo.title}</span> : <span className="text-[#94A3B8]">None</span>;
          },
          csvValue: (t) => state.workOrders.find((w) => w.tenantId === t.id)?.title ?? '',
        },
      ],
    },
    {
      id: 'documents',
      label: 'Documents',
      columns: [
        {
          key: 'leaseDoc',
          header: 'Signed Lease',
          render: (t) => <span className="font-semibold text-[#15803D]">{leaseByTenantId.get(t.id) ? 'On File' : 'Pending'}</span>,
          csvValue: (t) => (leaseByTenantId.get(t.id) ? 'On File' : 'Pending'),
        },
        {
          key: 'fica',
          header: 'FICA / ID',
          render: (t) => <span className="font-mono text-[#5F6B7A]">{t.idNumberMasked}</span>,
          csvValue: (t) => t.idNumberMasked,
        },
        {
          key: 'employer',
          header: 'Employer Verified',
          render: (t) => t.employer,
          csvValue: (t) => t.employer,
        },
      ],
    },
  ];

  return (
    <WorkdayWorkspace
      title="Tenants"
      scopeLabel={activeOrg.name}
      primaryAction={{
        label: 'Add Tenant',
        icon: <UserPlus className="h-3.5 w-3.5" />,
        onClick: () => onOpenQuickAction('add-tenant'),
      }}
      overflowActions={[
        { label: 'New Lease', onClick: () => onNavigate('create-lease') },
        { label: 'Tenant Questions', onClick: () => onNavigate('complaints-queries') },
        { label: 'View Deposit Ledger', onClick: () => onNavigate('deposit-ledger') },
      ]}
      metrics={[
        { label: 'Active Tenants', value: String(activeTenants.length), tone: 'success' },
        { label: 'Active Leases', value: String(activeLeasesCount), tone: 'navy' },
        { label: 'Expiring Soon', value: String(expiringTenants.length), tone: 'warning', onClick: () => setStageFilter('expiring') },
        { label: 'Late Rent', value: String(lateTenants.length), tone: 'danger', onClick: () => setStageFilter('late') },
      ]}
      quickFilters={[
        { id: 'all', label: 'All Active', count: scopedTenants.length },
        { id: 'awaiting', label: 'Awaiting Action', count: lateTenants.length + expiringTenants.filter((t) => leaseByTenantId.get(t.id)?.renewalStatus === 'Offer Pending').length },
        { id: 'inactive', label: 'Inactive', count: scopedTenants.filter((t) => t.status === 'Past').length },
      ]}
      activeQuickFilter={quickFilter}
      onQuickFilterChange={setQuickFilter}
      ribbonStages={ribbonStages}
      activeStageId={stageFilter}
      onStageChange={setStageFilter}
      savedFilters={[
        { id: 'high-risk', label: 'High Risk / 30+ Days Late' },
        { id: 'meridian', label: 'The Meridian Precinct Only' },
      ]}
      activeSavedFilter={savedFilter}
      onSavedFilterChange={setSavedFilter}
      rows={visibleTenants}
      onRowClick={(t) => onNavigate('tenant-profile', t.id)}
      searchPlaceholder="Search tenant name, code, or apartment..."
      searchFields={(t) => [
        t.fullName,
        t.accountCode,
        t.email,
        state.units.find((u) => u.id === t.currentUnitId)?.unitNumber ?? '',
        state.properties.find((p) => p.id === t.currentPropertyId)?.name ?? '',
      ]}
      exportFileName="lantenn-tenants"
      getPinned={(t) => {
        const unit = state.units.find((u) => u.id === t.currentUnitId);
        const prop = state.properties.find((p) => p.id === t.currentPropertyId);
        const lease = leaseByTenantId.get(t.id);
        const needsRenewalOffer = lease && lease.status === 'Expiring Soon' && lease.renewalStatus === 'Offer Pending';
        const isLate = t.accountBalance > 0;
        const actionCount = (isLate ? 1 : 0) + (needsRenewalOffer ? 1 : 0);

        return {
          id: t.id,
          recordName: t.fullName,
          recordSub: t.accountCode,
          buildingUnit: `${prop?.name ?? 'Past Tenant'}${unit ? ` · ${unit.unitNumber}` : ''}`,
          stepDisposition: isLate
            ? `Late ${t.arrearsDays}d`
            : needsRenewalOffer
            ? 'Expiring Soon'
            : lease?.status ?? t.status,
          stepTone: isLate ? 'danger' : needsRenewalOffer ? 'warning' : t.status === 'Active' ? 'success' : 'default',
          awaitingMeAction: isLate
            ? {
                label: 'Send Reminder',
                primary: true,
                onClick: () =>
                  onSendCommunication(
                    t.id,
                    'Email',
                    'December Rent Payment Reminder',
                    `Automated balance notice for ${formatZar(t.accountBalance)}.`
                  ),
              }
            : needsRenewalOffer && lease && onSendRenewalOffer
            ? {
                label: 'Send Offer',
                primary: true,
                onClick: () => onSendRenewalOffer(lease.id),
              }
            : {
                label: 'Open Profile',
                onClick: () => onNavigate('tenant-profile', t.id),
              },
          awaitingActionCount: actionCount,
        };
      }}
      inPlaceTabs={tenantInPlaceTabs}
      bulkActions={[
        {
          id: 'bulk-remind',
          label: 'Send Rent Reminder',
          primary: true,
          onExecute: (ids) => onBulkSendReminders?.(ids, 'December Rent Settlement Reminder'),
        },
        {
          id: 'bulk-renew',
          label: 'Start Renewals',
          onExecute: (ids) => onBulkStartRenewals?.(ids),
        },
      ]}
    />
  );
}
