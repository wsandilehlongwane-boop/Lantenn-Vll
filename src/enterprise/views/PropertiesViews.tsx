import React, { useMemo, useState } from 'react';
import {
  Building2,
  ClipboardCheck,
  FileSignature,
  FileText,
  History,
  Home,
  Plus,
  Wrench,
  Zap,
} from 'lucide-react';
import { computePortfolioIntelligence, getScopedPortfolio } from '../analyticsEngine';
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
import { hasPermission } from '../permissions';
import { formatCompactZar, formatZar } from '../service';
import { EnterpriseState, PageId, RouteState } from '../types';

export function PropertiesViews({
  state,
  route,
  onNavigate,
  onOpenQuickAction,
  onCompleteInspection,
}: {
  state: EnterpriseState;
  route: RouteState;
  onNavigate: (page: PageId, entityId?: string, subTab?: string) => void;
  onOpenQuickAction: (kind: QuickActionKind) => void;
  onCompleteInspection: (inspectionId: string) => void;
}) {
  const activeUser = state.employees.find((e) => e.id === state.activeUserId) ?? state.employees[0];
  const activeOrg = state.organisations.find((o) => o.id === state.activeOrganisationId) ?? state.organisations[0];
  const canFinance = hasPermission(activeUser.roleId, 'view_portfolio_financials');
  const canPii = hasPermission(activeUser.roleId, 'view_tenant_pii');
  const canCreate = hasPermission(activeUser.roleId, 'create_records');

  const scoped = useMemo(() => getScopedPortfolio(state), [state]);
  const intel = useMemo(() => computePortfolioIntelligence(state), [state]);

  // Buildings register stage filter
  const [buildingStage, setBuildingStage] = useState<string>('all');
  const [unitStage, setUnitStage] = useState<string>('all');

  // Dual-axis profile state
  const [profileSection, setProfileSection] = useState<string>(route.subTab || 'summary');
  const [unitSection, setUnitSection] = useState<string>('summary');
  const [viewAsGrid, setViewAsGrid] = useState<boolean>(false);

  // 1. BUILDINGS WORKDAY WORKSPACE (property-overview / property-register / building-management)
  if (
    route.page === 'property-overview' ||
    route.page === 'property-register' ||
    route.page === 'building-management'
  ) {
    const rows = intel.propertyRows.map((r) => {
      const prop = state.properties.find((p) => p.id === r.propertyId);
      const propLeases = state.leases.filter((l) => l.propertyId === r.propertyId);
      const expiringCount = propLeases.filter((l) => l.status === 'Expiring Soon').length;
      const docsCount = state.documents.filter((d) => d.entityId === r.propertyId).length;
      const urgentWos = state.workOrders.filter(
        (w) =>
          w.propertyId === r.propertyId &&
          w.status !== 'Completed' &&
          w.status !== 'Closed' &&
          (w.priority === 'Emergency' || w.priority === 'Urgent')
      ).length;
      const scopeText =
        activeUser.roleId === 'property_owner'
          ? 'Owned Portfolio'
          : `Assigned · ${r.managerName}`;

      return {
        ...r,
        id: r.propertyId,
        suburb: prop?.suburb ?? '',
        code: prop?.code ?? '',
        status: prop?.status ?? 'Active',
        expiringCount,
        docsCount,
        urgentWos,
        scopeText,
      };
    });

    type BuildingRow = (typeof rows)[number];

    const vacantBuildings = rows.filter((r) => r.vacantUnits > 0);
    const openTicketsBuildings = rows.filter((r) => r.openWorkOrders > 0);
    const expiringBuildings = rows.filter((r) => r.expiringCount > 0);

    const visibleRows = rows.filter((r) => {
      if (buildingStage === 'vacant') return r.vacantUnits > 0;
      if (buildingStage === 'maintenance') return r.openWorkOrders > 0;
      if (buildingStage === 'expiring') return r.expiringCount > 0;
      return true;
    });

    const ribbonStages: ProcessRibbonStage[] = [
      { id: 'all', label: 'All Buildings', count: rows.length },
      {
        id: 'vacant',
        label: 'Has Available Units',
        count: vacantBuildings.length,
        amountLabel: `${intel.vacantUnits} units`,
        tone: intel.vacantUnits > 0 ? 'warning' : 'success',
      },
      {
        id: 'expiring',
        label: 'Leases Expiring',
        count: expiringBuildings.length,
        amountLabel: `${intel.expiring60DaysCount} leases`,
        tone: 'warning',
      },
      {
        id: 'maintenance',
        label: 'Open Tickets',
        count: openTicketsBuildings.length,
        amountLabel: `${intel.openWorkOrdersCount} open`,
        tone: intel.openWorkOrdersCount > 0 ? 'danger' : 'default',
      },
    ];

    const inPlaceTabs: WorkdayInPlaceTab<BuildingRow>[] = [
      {
        id: 'overview',
        label: 'Overview',
        columns: [
          {
            key: 'scope',
            header: 'Scope',
            minWidthClass: 'min-w-[165px]',
            render: (r) => <span className="text-[#334155] font-medium">{r.scopeText}</span>,
            csvValue: (r) => r.scopeText,
          },
          {
            key: 'area',
            header: 'Area',
            minWidthClass: 'min-w-[140px]',
            render: (r) => <span className="text-[#5F6B7A]">{r.suburb}, {r.city}</span>,
            csvValue: (r) => `${r.suburb}, ${r.city}`,
          },
          {
            key: 'occ',
            header: 'Occupied',
            align: 'right',
            render: (r) => (
              <span className={`font-mono font-semibold ${r.occupancyPct >= 95 ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                {r.occupancyPct}%
              </span>
            ),
            csvValue: (r) => `${r.occupancyPct}%`,
          },
          ...(canFinance
            ? [
                {
                  key: 'col',
                  header: 'Rent Collected',
                  align: 'right' as const,
                  render: (r: BuildingRow) => (
                    <span className="font-mono font-semibold text-[#101D35]">
                      {r.collectionEfficiencyPct}%
                    </span>
                  ),
                  csvValue: (r: BuildingRow) => `${r.collectionEfficiencyPct}%`,
                },
              ]
            : []),
        ],
      },
      {
        id: 'apartments',
        label: 'Apartments',
        count: intel.totalUnits,
        columns: [
          {
            key: 'total',
            header: 'Total',
            align: 'right',
            render: (r) => <span className="font-mono font-semibold">{r.totalUnits}</span>,
            csvValue: (r) => r.totalUnits,
          },
          {
            key: 'occUnits',
            header: 'Occupied',
            align: 'right',
            render: (r) => <span className="font-mono text-[#15803D]">{r.occupiedUnits}</span>,
            csvValue: (r) => r.occupiedUnits,
          },
          {
            key: 'vacUnits',
            header: 'Available',
            align: 'right',
            render: (r) => (
              <span className={`font-mono font-semibold ${r.vacantUnits > 0 ? 'text-[#B45309]' : 'text-[#6B7686]'}`}>
                {r.vacantUnits}
              </span>
            ),
            csvValue: (r) => r.vacantUnits,
          },
          {
            key: 'openUnits',
            header: 'Drill Down',
            render: (r) => (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigate('property-profile', r.propertyId, 'apartments');
                }}
                className="text-xs font-semibold text-[#142B6F] hover:underline cursor-pointer"
              >
                View {r.totalUnits} units →
              </button>
            ),
          },
        ],
      },
      {
        id: 'occupancy-leases',
        label: 'Occupancy & Leases',
        columns: [
          {
            key: 'exp',
            header: 'Expiring ≤ 60d',
            align: 'right',
            render: (r) => (
              <span className={`font-mono font-semibold ${r.expiringCount > 0 ? 'text-[#B45309]' : 'text-[#6B7686]'}`}>
                {r.expiringCount}
              </span>
            ),
            csvValue: (r) => r.expiringCount,
          },
          ...(canFinance
            ? [
                {
                  key: 'gpr',
                  header: 'Expected Rent',
                  align: 'right' as const,
                  render: (r: BuildingRow) => <span className="font-mono">{formatCompactZar(r.grossPotentialRent)}</span>,
                  csvValue: (r: BuildingRow) => r.grossPotentialRent,
                },
                {
                  key: 'arr',
                  header: 'Late Rent',
                  align: 'right' as const,
                  render: (r: BuildingRow) => (
                    <span className={`font-mono font-semibold ${r.arrearsTotal > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'}`}>
                      {formatZar(r.arrearsTotal)}
                    </span>
                  ),
                  csvValue: (r: BuildingRow) => r.arrearsTotal,
                },
              ]
            : []),
        ],
      },
      {
        id: 'maintenance-tickets',
        label: 'Maintenance Tickets',
        count: intel.openWorkOrdersCount,
        columns: [
          {
            key: 'openWo',
            header: 'Open Tickets',
            align: 'right',
            render: (r) => <span className="font-mono font-semibold">{r.openWorkOrders}</span>,
            csvValue: (r) => r.openWorkOrders,
          },
          {
            key: 'urgentWo',
            header: 'Emergency / Urgent',
            align: 'right',
            render: (r) => (
              <span className={`font-mono font-semibold ${r.urgentWos > 0 ? 'text-[#DC2626]' : 'text-[#6B7686]'}`}>
                {r.urgentWos}
              </span>
            ),
            csvValue: (r) => r.urgentWos,
          },
          {
            key: 'manager',
            header: 'Manager',
            render: (r) => <span className="text-[#334155]">{r.managerName}</span>,
            csvValue: (r) => r.managerName,
          },
        ],
      },
      {
        id: 'documents',
        label: 'Documents',
        columns: [
          {
            key: 'docs',
            header: 'Vault Files',
            align: 'right',
            render: (r) => <span className="font-mono font-semibold">{r.docsCount}</span>,
            csvValue: (r) => r.docsCount,
          },
          {
            key: 'status',
            header: 'Compliance',
            render: (r) => <span className="font-semibold text-[#15803D]">{r.status}</span>,
            csvValue: (r) => r.status,
          },
          {
            key: 'vault',
            header: 'Vault',
            render: (r) => (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigate('property-profile', r.propertyId, 'documents');
                }}
                className="text-xs font-semibold text-[#142B6F] hover:underline cursor-pointer"
              >
                Open Vault →
              </button>
            ),
          },
        ],
      },
    ];

    const vacancyBanner = intel.vacantUnits > 0 ? (
      <div className="flex flex-col gap-3 rounded-xl border border-[#F5B81D] bg-[#FFFBEB] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#101D35]">
            {intel.vacantUnits} available apartments — {intel.avgVacancyDays} avg days vacant —{' '}
            <span className="font-mono">{formatCompactZar(intel.monthlyVacancyCost)}</span> monthly lost rent
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('unit-register')}
            className="h-8 rounded-lg border border-[#D4B45A] bg-white px-3 text-xs font-semibold text-[#101D35] hover:bg-[#FAFBFD] cursor-pointer"
          >
            View Available
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={() => onNavigate('create-lease')}
              className="h-8 rounded-lg bg-[#142B6F] px-3.5 text-xs font-bold text-white hover:bg-[#101D35] cursor-pointer"
            >
              Start Leasing
            </button>
          )}
        </div>
      </div>
    ) : undefined;

    return (
      <WorkdayWorkspace
        title="Buildings"
        scopeLabel={`${activeOrg.name} · ${rows.length} buildings`}
        primaryAction={
          canCreate
            ? {
                label: 'Add Building',
                icon: <Plus className="h-3.5 w-3.5" />,
                onClick: () => onOpenQuickAction('register-property'),
              }
            : undefined
        }
        overflowActions={[
          { label: 'All Apartments', onClick: () => onNavigate('unit-register') },
          { label: 'Inspections Register', onClick: () => onNavigate('inspections') },
          { label: 'Portfolio Documents', onClick: () => onNavigate('property-documents') },
        ]}
        topBanner={vacancyBanner}
        metrics={[
          { label: 'Buildings', value: String(scoped.properties.length), tone: 'navy' },
          {
            label: 'Apartments',
            value: String(intel.totalUnits),
            helper: `${intel.occupiedUnits} occupied`,
            tone: 'navy',
            onClick: () => onNavigate('unit-register'),
          },
          {
            label: 'Occupied',
            value: `${intel.occupancyRatePct}%`,
            tone: 'success',
          },
          {
            label: 'Available',
            value: String(intel.vacantUnits),
            helper: `${formatCompactZar(intel.monthlyVacancyCost)}/mo cost`,
            tone: intel.vacantUnits > 0 ? 'warning' : 'success',
            onClick: () => onNavigate('unit-register'),
          },
        ]}
        ribbonStages={ribbonStages}
        activeStageId={buildingStage}
        onStageChange={setBuildingStage}
        rows={visibleRows}
        onRowClick={(r) => onNavigate('property-profile', r.propertyId)}
        searchPlaceholder="Search building name, suburb, city, or manager..."
        searchFields={(r) => [r.propertyName, r.suburb, r.city, r.managerName, r.code]}
        exportFileName="lantenn-buildings"
        getPinned={(r) => ({
          id: r.id,
          recordName: r.propertyName,
          recordSub: r.code,
          buildingUnit: `${r.totalUnits} apartments · ${r.suburb}`,
          stepDisposition:
            r.vacantUnits > 0
              ? `${r.vacantUnits} Available`
              : r.openWorkOrders > 0
              ? `${r.openWorkOrders} Open Tickets`
              : 'Fully Occupied',
          stepTone: r.vacantUnits > 0 ? 'warning' : r.openWorkOrders > 0 ? 'navy' : 'success',
          awaitingMeAction:
            r.vacantUnits > 0 && canCreate
              ? {
                  label: 'Start Leasing',
                  primary: true,
                  onClick: () => onNavigate('create-lease'),
                }
              : {
                  label: 'Open Profile',
                  onClick: () => onNavigate('property-profile', r.propertyId),
                },
          awaitingActionCount: r.vacantUnits + r.openWorkOrders,
        })}
        inPlaceTabs={inPlaceTabs}
      />
    );
  }

  // 2. DUAL-AXIS BUILDING PROFILE (Workday Worker Profile Pattern)
  if (route.page === 'property-profile') {
    const property = scoped.properties.find((p) => p.id === route.entityId) ?? scoped.properties[0];
    const perf = intel.propertyRows.find((r) => r.propertyId === property.id);
    const propBuildings = state.buildings.filter((b) => b.propertyId === property.id);
    const propUnits = state.units.filter((u) => u.propertyId === property.id);
    const propLeases = state.leases.filter((l) => l.propertyId === property.id);
    const propWOs = state.workOrders.filter((w) => w.propertyId === property.id);
    const propInsp = state.inspections.filter((i) => i.propertyId === property.id);
    const propDocs = state.documents.filter((d) => d.entityId === property.id);
    const propAudit = state.auditTrail.filter(
      (a) => a.entityId === property.id || a.details.toLowerCase().includes(property.name.toLowerCase())
    );
    const manager = state.employees.find((e) => e.id === property.managerId);
    const initials = property.name
      .split(' ')
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();

    const tenantRecoveries = propUnits.length * 1450;
    const ownerBuildingCost = propUnits.length * 2380;

    return (
      <DualAxisProfile
        entityName={property.name}
        entityIdLabel={`${property.code} · ${property.suburb}, ${property.city}`}
        entitySubline={`Manager: ${manager?.fullName ?? 'Unassigned'} · ${propUnits.length} apartments`}
        initials={initials}
        statusLabel={`${perf?.occupancyPct ?? 0}% Occupied · ${perf?.vacantUnits ?? 0} Available`}
        backLabel="All Buildings"
        onBack={() => onNavigate('property-register')}
        primaryAction={
          canCreate
            ? { label: 'Schedule Inspection', onClick: () => onOpenQuickAction('schedule-inspection') }
            : undefined
        }
        overflowActions={[
          { label: 'Log Maintenance Ticket', onClick: () => onOpenQuickAction('create-work-order') },
          { label: 'Create New Lease', onClick: () => onNavigate('create-lease') },
          { label: 'Send Building Notice', onClick: () => onNavigate('announcements') },
        ]}
        sections={[
          { id: 'summary', label: 'Summary', icon: <Building2 className="h-3.5 w-3.5" /> },
          { id: 'apartments', label: 'Apartments', count: propUnits.length, icon: <Home className="h-3.5 w-3.5" /> },
          { id: 'leases', label: 'Leases & Occupancy', count: propLeases.length, icon: <FileSignature className="h-3.5 w-3.5" /> },
          { id: 'maintenance', label: 'Maintenance', count: propWOs.length, icon: <Wrench className="h-3.5 w-3.5" /> },
          { id: 'utilities', label: 'Utilities & Services', icon: <Zap className="h-3.5 w-3.5" /> },
          { id: 'documents', label: 'Documents', count: propDocs.length, icon: <FileText className="h-3.5 w-3.5" /> },
          { id: 'inspections', label: 'Inspections', count: propInsp.length, icon: <ClipboardCheck className="h-3.5 w-3.5" /> },
          { id: 'history', label: 'History', count: propAudit.length, icon: <History className="h-3.5 w-3.5" /> },
        ]}
        activeSectionId={profileSection}
        onSectionChange={setProfileSection}
      >
        {profileSection === 'summary' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-xl border border-[#E0E0E0] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5F6B7A]">Occupancy</p>
                <p className="mt-1 font-mono text-xl font-bold text-[#15803D] tabular-nums">{perf?.occupancyPct ?? 0}%</p>
                <p className="text-[11px] text-[#6B7686]">{perf?.occupiedUnits ?? 0} of {propUnits.length} units</p>
              </div>
              <div className="rounded-xl border border-[#E0E0E0] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5F6B7A]">Available</p>
                <p className="mt-1 font-mono text-xl font-bold text-[#B45309] tabular-nums">{perf?.vacantUnits ?? 0}</p>
                <p className="text-[11px] text-[#6B7686]">Ready to lease</p>
              </div>
              {canFinance ? (
                <>
                  <div className="rounded-xl border border-[#E0E0E0] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5F6B7A]">Expected Rent</p>
                    <p className="mt-1 font-mono text-xl font-bold text-[#142B6F] tabular-nums">
                      {formatCompactZar(perf?.grossPotentialRent ?? 0)}
                    </p>
                    <p className="text-[11px] text-[#6B7686]">{perf?.collectionEfficiencyPct ?? 0}% collected</p>
                  </div>
                  <div className="rounded-xl border border-[#E0E0E0] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5F6B7A]">Late Rent</p>
                    <p className="mt-1 font-mono text-xl font-bold text-[#DC2626] tabular-nums">
                      {formatZar(perf?.arrearsTotal ?? 0)}
                    </p>
                    <p className="text-[11px] text-[#6B7686]">Outstanding balance</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-xl border border-[#E0E0E0] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5F6B7A]">Open Tickets</p>
                    <p className="mt-1 font-mono text-xl font-bold text-[#101D35] tabular-nums">{perf?.openWorkOrders ?? 0}</p>
                  </div>
                  <div className="rounded-xl border border-[#E0E0E0] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5F6B7A]">Inspections</p>
                    <p className="mt-1 font-mono text-xl font-bold text-[#101D35] tabular-nums">{propInsp.length}</p>
                  </div>
                </>
              )}
            </div>

            <DataTable
              rows={propBuildings}
              searchPlaceholder="Search block or building code..."
              searchFields={(b) => [b.code, b.name]}
              onRowClick={() => setProfileSection('apartments')}
              columns={[
                { key: 'code', header: 'Code', render: (b) => <span className="font-mono font-semibold">{b.code}</span> },
                { key: 'name', header: 'Block / Wing', render: (b) => <span className="font-semibold text-[#142B6F]">{b.name}</span> },
                { key: 'floors', header: 'Floors', align: 'right', render: (b) => b.floors },
                { key: 'units', header: 'Apartments', align: 'right', render: (b) => b.unitCount },
                { key: 'sup', header: 'Supervisor', render: (b) => state.employees.find((e) => e.id === b.supervisorId)?.fullName ?? 'Unassigned' },
                { key: 'comp', header: 'Compliance', render: (b) => <StatusLabel label={b.complianceStatus} /> },
              ]}
            />
          </div>
        )}

        {profileSection === 'apartments' && (
          <DataTable
            rows={propUnits}
            searchPlaceholder="Search apartment number or status..."
            searchFields={(u) => [u.unitNumber, u.unitType, u.status]}
            filters={[
              { key: 'status', label: 'Status', options: ['Occupied', 'Vacant', 'Notice Given', 'Under Maintenance'], getValue: (u) => u.status },
            ]}
            onRowClick={(u) => onNavigate('unit-profile', u.id)}
            columns={[
              { key: 'num', header: 'Apartment', sortValue: (u) => u.unitNumber, render: (u) => <span className="font-mono font-semibold text-[#142B6F]">{u.unitNumber}</span> },
              { key: 'type', header: 'Type', render: (u) => `${u.unitType} · ${u.sqm}m²` },
              { key: 'status', header: 'Status', render: (u) => <StatusLabel label={u.status} /> },
              ...(canPii
                ? [{ key: 'tenant', header: 'Tenant', render: (u: typeof propUnits[0]) => state.tenants.find((t) => t.id === u.currentTenantId)?.fullName ?? 'Available' }]
                : []),
              ...(canFinance
                ? [{ key: 'rent', header: 'Monthly Rent', align: 'right' as const, sortValue: (u: typeof propUnits[0]) => u.currentRent, render: (u: typeof propUnits[0]) => <span className="font-mono">{formatZar(u.currentRent)}</span> }]
                : []),
            ]}
          />
        )}

        {profileSection === 'leases' && (
          <DataTable
            rows={propLeases}
            onRowClick={(l) => onNavigate('lease-profile', l.id)}
            columns={[
              { key: 'num', header: 'Lease #', render: (l) => <span className="font-mono font-semibold text-[#142B6F]">{l.leaseNumber}</span> },
              { key: 'unit', header: 'Apartment', render: (l) => state.units.find((u) => u.id === l.unitId)?.unitNumber ?? '' },
              ...(canPii
                ? [{ key: 'ten', header: 'Tenant', render: (l: typeof propLeases[0]) => state.tenants.find((t) => t.id === l.tenantId)?.fullName ?? '' }]
                : []),
              { key: 'end', header: 'Ends', render: (l) => <span className="font-mono">{l.endDate}</span> },
              { key: 'status', header: 'Status', render: (l) => <StatusLabel label={l.status} /> },
              ...(canFinance
                ? [{ key: 'rent', header: 'Rent', align: 'right' as const, render: (l: typeof propLeases[0]) => <span className="font-mono">{formatZar(l.monthlyRent)}</span> }]
                : []),
            ]}
          />
        )}

        {profileSection === 'maintenance' && (
          <DataTable
            rows={propWOs}
            onRowClick={(w) => onNavigate('work-order-details', w.id)}
            columns={[
              { key: 'num', header: 'Ticket #', render: (w) => <span className="font-mono font-semibold text-[#142B6F]">{w.workOrderNumber}</span> },
              { key: 'title', header: 'Issue', render: (w) => w.title },
              { key: 'cat', header: 'Trade', render: (w) => w.category },
              { key: 'prio', header: 'Priority', render: (w) => <StatusLabel label={w.priority} /> },
              { key: 'status', header: 'Status', render: (w) => <StatusLabel label={w.status} /> },
              { key: 'cost', header: 'Cost', align: 'right', render: (w) => <span className="font-mono">{formatZar(w.invoiceAmount ?? w.approvedAmount ?? w.estimatedCost)}</span> },
            ]}
          />
        )}

        {profileSection === 'utilities' && (
          <div>
            <MonthlyTotalsBand
              leftLabel="Tenant Utilities & Recoveries"
              leftAmountZar={tenantRecoveries}
              rightLabel="Owner / Building Operating Cost"
              rightAmountZar={ownerBuildingCost}
              viewAsGrid={viewAsGrid}
              onToggleView={() => setViewAsGrid((v) => !v)}
            />
            <ServiceCoverageRow
              asGrid={viewAsGrid}
              items={[
                {
                  id: 'svc-municipal',
                  title: 'Municipal Water & Electricity',
                  provider: 'Bulk Smart Sub-Metering',
                  monthlyCostZar: Math.round(tenantRecoveries * 0.62),
                  ownerShareZar: Math.round(ownerBuildingCost * 0.25),
                  coverageSummary: `Automated meter reads across ${propUnits.length} apartments`,
                  allocationDetail: 'Common-area lighting & borehole pump allocated to owner opex; unit usage billed to tenants.',
                  status: 'Active',
                },
                {
                  id: 'svc-security',
                  title: 'Access Control & Security SLA',
                  provider: 'Fidelity ADT Residential',
                  monthlyCostZar: Math.round(tenantRecoveries * 0.18),
                  ownerShareZar: Math.round(ownerBuildingCost * 0.45),
                  coverageSummary: '24/7 biometric gate, CCTV monitoring & armed response',
                  allocationDetail: 'Contract auto-renews annually with 60-day review notice.',
                  status: 'Compliant',
                },
                {
                  id: 'svc-insurance',
                  title: 'Building Insurance & Lift SLA',
                  provider: 'Santam Sectional Title / Otis',
                  monthlyCostZar: Math.round(tenantRecoveries * 0.2),
                  ownerShareZar: Math.round(ownerBuildingCost * 0.3),
                  coverageSummary: 'Comprehensive structure, geyser burst & statutory lift cover',
                  allocationDetail: 'Annual certificate stored in Document Vault with renewal reminder.',
                  status: 'Verified',
                },
              ]}
            />
          </div>
        )}

        {profileSection === 'documents' && (
          <DocumentVaultTable
            documents={propDocs.length > 0 ? propDocs : state.documents.slice(0, 6)}
            exportFileName={`lantenn-${property.code.toLowerCase()}-docs`}
          />
        )}

        {profileSection === 'inspections' && (
          <DataTable
            rows={propInsp}
            onRowClick={(i) => onNavigate('inspection-details', i.id)}
            columns={[
              { key: 'num', header: 'Ref', render: (i) => <span className="font-mono font-semibold text-[#142B6F]">{i.inspectionNumber}</span> },
              { key: 'type', header: 'Type', render: (i) => i.type },
              { key: 'date', header: 'Date', render: (i) => <span className="font-mono">{i.scheduledDate}</span> },
              { key: 'status', header: 'Status', render: (i) => <StatusLabel label={i.status} /> },
              { key: 'findings', header: 'Findings', align: 'right', render: (i) => i.findingsCount },
            ]}
          />
        )}

        {profileSection === 'history' && (
          <AuditHistoryTable events={propAudit.length > 0 ? propAudit : state.auditTrail.slice(0, 10)} />
        )}
      </DualAxisProfile>
    );
  }

  // 3. APARTMENTS WORKDAY WORKSPACE
  if (route.page === 'unit-register') {
    const visibleUnits = scoped.units.filter((u) => {
      if (unitStage === 'occupied') return u.status === 'Occupied';
      if (unitStage === 'vacant') return u.status === 'Vacant' || u.status === 'Under Maintenance';
      if (unitStage === 'notice') return u.status === 'Notice Given';
      return true;
    });

    type UnitRow = (typeof scoped.units)[number];

    return (
      <WorkdayWorkspace
        title="Apartments"
        scopeLabel={`${activeOrg.name} · ${scoped.units.length} apartments`}
        primaryAction={canCreate ? { label: 'Create Lease', onClick: () => onNavigate('create-lease') } : undefined}
        overflowActions={[
          { label: 'Back to Buildings', onClick: () => onNavigate('property-register') },
          { label: 'Inspections', onClick: () => onNavigate('inspections') },
        ]}
        ribbonStages={[
          { id: 'all', label: 'All Apartments', count: scoped.units.length },
          { id: 'occupied', label: 'Occupied', count: scoped.units.filter((u) => u.status === 'Occupied').length, tone: 'success' },
          { id: 'notice', label: 'Notice Given', count: scoped.units.filter((u) => u.status === 'Notice Given').length, tone: 'warning' },
          {
            id: 'vacant',
            label: 'Available',
            count: scoped.units.filter((u) => u.status === 'Vacant' || u.status === 'Under Maintenance').length,
            tone: 'danger',
          },
        ]}
        activeStageId={unitStage}
        onStageChange={setUnitStage}
        rows={visibleUnits}
        onRowClick={(u) => onNavigate('unit-profile', u.id)}
        searchPlaceholder="Search apartment number, type, or building..."
        searchFields={(u) => [
          u.unitNumber,
          u.unitType,
          u.status,
          state.properties.find((p) => p.id === u.propertyId)?.name ?? '',
        ]}
        exportFileName="lantenn-apartments"
        getPinned={(u) => {
          const prop = state.properties.find((p) => p.id === u.propertyId);
          return {
            id: u.id,
            recordName: `Apartment ${u.unitNumber}`,
            recordSub: `${u.unitType} · ${u.sqm}m²`,
            buildingUnit: `${prop?.name ?? ''} · Floor ${u.floor}`,
            stepDisposition: u.status,
            stepTone:
              u.status === 'Occupied'
                ? 'success'
                : u.status === 'Notice Given'
                ? 'warning'
                : 'danger',
            awaitingMeAction:
              u.status === 'Vacant' && canCreate
                ? {
                    label: 'Start Leasing',
                    primary: true,
                    onClick: () => onNavigate('create-lease', u.id),
                  }
                : {
                    label: 'Open Unit',
                    onClick: () => onNavigate('unit-profile', u.id),
                  },
            awaitingActionCount: u.status === 'Vacant' ? 1 : 0,
          };
        }}
        inPlaceTabs={[
          {
            id: 'overview',
            label: 'Overview',
            columns: [
              ...(canPii
                ? [
                    {
                      key: 'tenant',
                      header: 'Tenant',
                      render: (u: UnitRow) => state.tenants.find((t) => t.id === u.currentTenantId)?.fullName ?? 'Available',
                      csvValue: (u: UnitRow) => state.tenants.find((t) => t.id === u.currentTenantId)?.fullName ?? 'Available',
                    },
                  ]
                : []),
              ...(canFinance
                ? [
                    {
                      key: 'rent',
                      header: 'Current Rent',
                      align: 'right' as const,
                      render: (u: UnitRow) => <span className="font-mono font-semibold">{formatZar(u.currentRent)}</span>,
                      csvValue: (u: UnitRow) => u.currentRent,
                    },
                    {
                      key: 'mkt',
                      header: 'Market Rent',
                      align: 'right' as const,
                      render: (u: UnitRow) => <span className="font-mono text-[#5F6B7A]">{formatZar(u.marketRent)}</span>,
                      csvValue: (u: UnitRow) => u.marketRent,
                    },
                  ]
                : []),
              {
                key: 'vac',
                header: 'Days Vacant',
                align: 'right',
                render: (u) => <span className="font-mono">{u.daysVacant}d</span>,
                csvValue: (u) => u.daysVacant,
              },
            ],
          },
          {
            id: 'specs',
            label: 'Specifications',
            columns: [
              { key: 'beds', header: 'Beds / Baths', render: (u) => `${u.bedrooms} Bed / ${u.bathrooms} Bath` },
              { key: 'sqm', header: 'Area', align: 'right', render: (u) => `${u.sqm} m²` },
              { key: 'floor', header: 'Floor', align: 'right', render: (u) => `Floor ${u.floor}` },
            ],
          },
        ]}
      />
    );
  }

  // 4. DUAL-AXIS UNIT PROFILE
  if (route.page === 'unit-profile') {
    const unit = scoped.units.find((u) => u.id === route.entityId) ?? scoped.units[0];
    const prop = state.properties.find((p) => p.id === unit.propertyId);
    const bld = state.buildings.find((b) => b.id === unit.buildingId);
    const tenant = unit.currentTenantId ? state.tenants.find((t) => t.id === unit.currentTenantId) : undefined;
    const lease = unit.currentLeaseId ? state.leases.find((l) => l.id === unit.currentLeaseId) : undefined;
    const unitWOs = state.workOrders.filter((w) => w.unitId === unit.id);
    const unitInsp = state.inspections.filter((i) => i.unitId === unit.id);

    return (
      <DualAxisProfile
        entityName={`Apartment ${unit.unitNumber}`}
        entityIdLabel={`${prop?.name ?? ''} · ${bld?.name ?? ''}`}
        entitySubline={`Floor ${unit.floor} · ${unit.unitType} (${unit.bedrooms}B/${unit.bathrooms}Ba · ${unit.sqm}m²)`}
        initials={unit.unitNumber.slice(0, 3)}
        statusLabel={unit.status}
        backLabel="All Apartments"
        onBack={() => onNavigate('unit-register')}
        primaryAction={
          unit.status === 'Vacant'
            ? { label: 'Start Leasing', onClick: () => onNavigate('create-lease', unit.id) }
            : { label: 'Log Maintenance', onClick: () => onOpenQuickAction('create-work-order') }
        }
        overflowActions={[
          ...(tenant && canPii ? [{ label: 'Open Tenant Profile', onClick: () => onNavigate('tenant-profile', tenant.id) }] : []),
          ...(lease ? [{ label: 'Open Lease Record', onClick: () => onNavigate('lease-profile', lease.id) }] : []),
          ...(prop ? [{ label: 'Open Building Profile', onClick: () => onNavigate('property-profile', prop.id) }] : []),
        ]}
        sections={[
          { id: 'summary', label: 'Summary', icon: <Home className="h-3.5 w-3.5" /> },
          { id: 'maintenance', label: 'Maintenance', count: unitWOs.length, icon: <Wrench className="h-3.5 w-3.5" /> },
          { id: 'inspections', label: 'Inspections', count: unitInsp.length, icon: <ClipboardCheck className="h-3.5 w-3.5" /> },
        ]}
        activeSectionId={unitSection}
        onSectionChange={setUnitSection}
      >
        {unitSection === 'summary' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-xl border border-[#E0E0E0] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5F6B7A]">Occupancy</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#101D35]">{unit.status}</p>
              </div>
              {canFinance && (
                <>
                  <div className="rounded-xl border border-[#E0E0E0] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5F6B7A]">Current Rent</p>
                    <p className="mt-1 font-mono text-lg font-bold text-[#142B6F] tabular-nums">{formatZar(unit.currentRent)}</p>
                    <p className="text-[11px] text-[#6B7686]">Market {formatZar(unit.marketRent)}</p>
                  </div>
                  <div className="rounded-xl border border-[#E0E0E0] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5F6B7A]">Balance Due</p>
                    <p className="mt-1 font-mono text-lg font-bold text-[#DC2626] tabular-nums">{formatZar(tenant?.accountBalance ?? 0)}</p>
                  </div>
                </>
              )}
              <div className="rounded-xl border border-[#E0E0E0] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5F6B7A]">Days Vacant</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#101D35] tabular-nums">{unit.daysVacant}d</p>
              </div>
            </div>

            <div className="rounded-xl border border-[#E0E0E0] p-4">
              <dl className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-[#5F6B7A]">Current Tenant</dt>
                  <dd className="mt-0.5">
                    {tenant && canPii ? (
                      <button
                        type="button"
                        onClick={() => onNavigate('tenant-profile', tenant.id)}
                        className="font-semibold text-[#142B6F] hover:underline cursor-pointer"
                      >
                        {tenant.fullName}
                      </button>
                    ) : (
                      <span className="text-[#5F6B7A]">{tenant ? 'Restricted' : 'Available'}</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#5F6B7A]">Active Lease</dt>
                  <dd className="mt-0.5">
                    {lease ? (
                      <button
                        type="button"
                        onClick={() => onNavigate('lease-profile', lease.id)}
                        className="font-mono font-semibold text-[#142B6F] hover:underline cursor-pointer"
                      >
                        {lease.leaseNumber} (ends {lease.endDate})
                      </button>
                    ) : (
                      <span className="text-[#5F6B7A]">None</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#5F6B7A]">Size</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-[#101D35]">{unit.sqm} m²</dd>
                </div>
              </dl>
            </div>
          </div>
        )}

        {unitSection === 'maintenance' && (
          <DataTable
            rows={unitWOs}
            onRowClick={(w) => onNavigate('work-order-details', w.id)}
            columns={[
              { key: 'num', header: 'Ticket #', render: (w) => <span className="font-mono font-semibold text-[#142B6F]">{w.workOrderNumber}</span> },
              { key: 'title', header: 'Issue', render: (w) => w.title },
              { key: 'status', header: 'Status', render: (w) => <StatusLabel label={w.status} /> },
              { key: 'cost', header: 'Cost', align: 'right', render: (w) => <span className="font-mono">{formatZar(w.invoiceAmount ?? w.approvedAmount ?? w.estimatedCost)}</span> },
            ]}
          />
        )}

        {unitSection === 'inspections' && (
          <DataTable
            rows={unitInsp}
            onRowClick={(i) => onNavigate('inspection-details', i.id)}
            columns={[
              { key: 'num', header: 'Ref', render: (i) => <span className="font-mono font-semibold text-[#142B6F]">{i.inspectionNumber}</span> },
              { key: 'type', header: 'Type', render: (i) => i.type },
              { key: 'date', header: 'Date', render: (i) => <span className="font-mono">{i.scheduledDate}</span> },
              { key: 'status', header: 'Status', render: (i) => <StatusLabel label={i.status} /> },
            ]}
          />
        )}
      </DualAxisProfile>
    );
  }

  // 5. INSPECTIONS
  if (route.page === 'inspections') {
    const scopedInsp = state.inspections.filter((i) => scoped.propertyIds.has(i.propertyId));
    return (
      <div className="space-y-4">
        <PageHeader
          title="Inspections"
          primaryAction={
            canCreate
              ? {
                  label: 'Schedule Inspection',
                  icon: <ClipboardCheck className="h-3.5 w-3.5" />,
                  onClick: () => onOpenQuickAction('schedule-inspection'),
                }
              : undefined
          }
          secondaryActions={[{ label: 'All Buildings', onClick: () => onNavigate('property-register') }]}
        />
        <DataTable
          rows={scopedInsp}
          searchPlaceholder="Search inspection ref, type, or building..."
          searchFields={(i) => [i.inspectionNumber, i.type, state.buildings.find((b) => b.id === i.buildingId)?.name ?? '']}
          filters={[
            { key: 'type', label: 'Type', options: ['Move-In', 'Move-Out', 'Quarterly Routine', 'Statutory Compliance'], getValue: (i) => i.type },
            { key: 'status', label: 'Status', options: ['Scheduled', 'In Progress', 'Completed', 'Follow-up Required'], getValue: (i) => i.status },
          ]}
          onRowClick={(i) => onNavigate('inspection-details', i.id)}
          columns={[
            { key: 'ref', header: 'Inspection #', render: (i) => <span className="font-mono font-semibold text-[#142B6F]">{i.inspectionNumber}</span> },
            { key: 'type', header: 'Type', render: (i) => i.type },
            { key: 'prop', header: 'Building', render: (i) => `${state.properties.find((p) => p.id === i.propertyId)?.name} · ${state.buildings.find((b) => b.id === i.buildingId)?.name}` },
            { key: 'date', header: 'Date', render: (i) => <span className="font-mono">{i.scheduledDate}</span> },
            { key: 'score', header: 'Score', align: 'right', render: (i) => (i.overallScore ? `${i.overallScore}/100` : '—') },
            { key: 'status', header: 'Status', render: (i) => <StatusLabel label={i.status} /> },
          ]}
        />
      </div>
    );
  }

  // 6. INSPECTION DETAILS
  if (route.page === 'inspection-details') {
    const insp = state.inspections.find((i) => i.id === route.entityId) ?? state.inspections[0];
    const prop = state.properties.find((p) => p.id === insp.propertyId);
    const bld = state.buildings.find((b) => b.id === insp.buildingId);
    return (
      <div>
        <PageHeader
          title={`${insp.inspectionNumber} · ${insp.type} Inspection`}
          subtitle={`${prop?.name} · ${bld?.name} · Scheduled ${insp.scheduledDate}`}
          primaryAction={
            insp.status !== 'Completed'
              ? { label: 'Mark Completed', onClick: () => onCompleteInspection(insp.id) }
              : undefined
          }
          secondaryActions={[
            { label: 'Create Work Order', onClick: () => onOpenQuickAction('create-work-order') },
            { label: 'All Inspections', onClick: () => onNavigate('inspections') },
          ]}
        />
        <SectionCard title="Room & Compliance Checklist" subtitle={`Status: ${insp.status} · ${insp.findingsCount} findings`} noPadding>
          <div className="divide-y divide-[#F1F5F9]">
            {insp.checklist.map((row) => (
              <div key={row.area} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between text-xs">
                <div>
                  <p className="font-semibold text-[#101D35]">{row.area}</p>
                  <p className="text-[#5F6B7A]">{row.notes}</p>
                </div>
                <StatusLabel label={row.condition} />
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  // 7. PORTFOLIO DOCUMENT VAULT
  return (
    <div className="space-y-4">
      <PageHeader
        title="Document Vault"
        secondaryActions={[{ label: 'All Buildings', onClick: () => onNavigate('property-register') }]}
      />
      <DocumentVaultTable documents={state.documents} exportFileName="lantenn-portfolio-documents" />
    </div>
  );
}
