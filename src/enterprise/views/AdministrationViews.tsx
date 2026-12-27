import React, { useState } from 'react';
import { RotateCcw, ShieldCheck } from 'lucide-react';
import { DataTable, MetricStrip, PageHeader, SectionCard, StatusLabel } from '../components/EnterpriseUI';
import { ROLE_DEFINITIONS } from '../permissions';
import { formatZar } from '../service';
import { EnterpriseState, PageId, PermissionKey, RoleId, RouteState } from '../types';

const ALL_PERMISSIONS: Array<{ key: PermissionKey; label: string }> = [
  { key: 'view_portfolio_financials', label: 'View Financials' },
  { key: 'reconcile_payments', label: 'Reconcile Payments' },
  { key: 'approve_quotations', label: 'Approve Quotes' },
  { key: 'approve_leases', label: 'Approve Leases' },
  { key: 'create_records', label: 'Create Records' },
  { key: 'view_tenant_pii', label: 'View Tenant PII' },
  { key: 'manage_maintenance', label: 'Manage Maintenance' },
  { key: 'submit_contractor_quotes', label: 'Contractor Portal' },
  { key: 'view_analytics', label: 'View Analytics' },
  { key: 'manage_admin', label: 'System Admin' },
];

export function AdministrationViews({
  state,
  route,
  onNavigate,
  onSwitchUser,
  onToggleApprovalRule,
  onMarkComplianceCompliant,
  onUpdateSettings,
  onResetDemoData,
}: {
  state: EnterpriseState;
  route: RouteState;
  onNavigate: (page: PageId, entityId?: string) => void;
  onSwitchUser: (employeeId: string) => void;
  onToggleApprovalRule: (ruleId: string) => void;
  onMarkComplianceCompliant: (complianceId: string) => void;
  onUpdateSettings: (patch: Partial<EnterpriseState['systemSettings']>) => void;
  onResetDemoData: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);

  // 1. USER MANAGEMENT
  if (route.page === 'user-management') {
    const pmCount = state.employees.filter((e) => e.department === 'Property Management').length;
    const finCount = state.employees.filter((e) => e.department === 'Finance & Admin').length;
    return (
      <div>
        <PageHeader
          title="User Management"
          subtitle="Manage internal staff, external contractors, and property owner accounts across the organisation."
          secondaryActions={[{ label: 'Roles & Permissions', onClick: () => onNavigate('roles-permissions') }]}
        />
        <MetricStrip
          items={[
            { label: 'Total Accounts', value: String(state.employees.length) },
            { label: 'Property Managers', value: String(pmCount), tone: 'blue' },
            { label: 'Finance & Admin Staff', value: String(finCount), tone: 'success' },
            { label: 'External / Owner Accounts', value: String(state.employees.filter((e) => e.department === 'External').length) },
          ]}
        />
        <DataTable
          rows={state.employees}
          searchPlaceholder="Search employee name, email, or department..."
          searchFields={(e) => [e.fullName, e.email, e.title, e.department]}
          filters={[
            { key: 'dept', label: 'Department', options: ['Executive', 'Property Management', 'Finance & Admin', 'Maintenance', 'Operations', 'External'], getValue: (e) => e.department },
          ]}
          columns={[
            { key: 'name', header: 'Name', sortValue: (e) => e.fullName, render: (e) => <span className="font-semibold text-[#101D35]">{e.fullName}</span> },
            { key: 'title', header: 'Title', render: (e) => e.title },
            { key: 'dept', header: 'Department', render: (e) => e.department },
            { key: 'role', header: 'Assigned Role', render: (e) => ROLE_DEFINITIONS[e.roleId].name },
            { key: 'email', header: 'Email', render: (e) => <span className="font-mono text-[11px] text-[#667085]">{e.email}</span> },
            { key: 'st', header: 'Status', render: (e) => <StatusLabel label={e.status} /> },
            {
              key: 'act',
              header: 'Workspace',
              align: 'right',
              render: (e) => (
                <button
                  type="button"
                  onClick={() => onSwitchUser(e.id)}
                  className="h-7 rounded-[5px] border border-[#CBD5E1] bg-white px-2.5 text-[11px] font-semibold text-[#3987DF] hover:bg-[#EFF6FF] cursor-pointer"
                >
                  {e.id === state.activeUserId ? 'Active' : 'Preview Role'}
                </button>
              ),
            },
          ]}
        />
      </div>
    );
  }

  // 2. ROLES & PERMISSIONS
  if (route.page === 'roles-permissions') {
    const roleIds = Object.keys(ROLE_DEFINITIONS) as RoleId[];
    return (
      <div>
        <PageHeader
          title="Roles & Permissions Matrix"
          subtitle="Strict role-based access control protecting tenant PII, financial ledgers, and administrative controls."
        />
        <SectionCard title="Enterprise Role Permission Matrix (8 Roles)" noPadding>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#475569]">
                  <th className="px-4 py-3">Role</th>
                  {ALL_PERMISSIONS.map((p) => (
                    <th key={p.key} className="px-2.5 py-3 text-center whitespace-nowrap">{p.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {roleIds.map((rid) => {
                  const def = ROLE_DEFINITIONS[rid];
                  return (
                    <tr key={rid} className="hover:bg-[#FAFBFC]">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#101D35]">{def.name}</p>
                        <p className="text-[11px] text-[#667085]">{def.scopeSummary}</p>
                      </td>
                      {ALL_PERMISSIONS.map((p) => {
                        const allowed = def.permissions.includes(p.key);
                        return (
                          <td key={p.key} className="px-2.5 py-3 text-center">
                            <span className={`font-mono text-xs font-bold ${allowed ? 'text-[#16A36A]' : 'text-[#CBD5E1]'}`}>
                              {allowed ? 'YES' : '—'}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    );
  }

  // 3. ORGANISATION STRUCTURE
  if (route.page === 'organisation-structure') {
    return (
      <div>
        <PageHeader
          title="Organisation Structure"
          subtitle="Multi-entity South African portfolio hierarchy from group holding level to regional divisions, properties, and buildings."
        />
        <div className="space-y-4">
          {state.organisations.map((org) => {
            const orgProps = state.properties.filter((p) => org.id === 'org-root' || p.organisationId === org.id);
            const orgUnitCount = state.units.filter((u) => orgProps.some((p) => p.id === u.propertyId)).length;
            return (
              <SectionCard
                key={org.id}
                title={`${org.name} ${org.isDemo ? '(Demonstration Entity)' : ''}`}
                subtitle={`Reg: ${org.registrationNumber} · Region: ${org.region} · ${orgProps.length} Properties · ${orgUnitCount.toLocaleString('en-ZA')} Units`}
              >
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {orgProps.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onNavigate('property-profile', p.id)}
                      className="rounded-[6px] border border-[#E2E8F0] p-3 text-left hover:border-[#3987DF] hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <p className="font-mono text-[11px] text-[#667085]">{p.code}</p>
                      <p className="mt-0.5 text-xs font-bold text-[#101D35]">{p.name}</p>
                      <p className="mt-0.5 text-[11px] text-[#667085]">
                        {state.buildings.filter((b) => b.propertyId === p.id).length} buildings · {state.units.filter((u) => u.propertyId === p.id).length} units
                      </p>
                    </button>
                  ))}
                </div>
              </SectionCard>
            );
          })}
        </div>
      </div>
    );
  }

  // 4. APPROVAL WORKFLOWS
  if (route.page === 'approval-workflows') {
    return (
      <div>
        <PageHeader
          title="Approval Workflows & Delegation Rules"
          subtitle="Configure financial and operational authorisation thresholds routed automatically into My Approvals."
        />
        <DataTable
          rows={state.approvalRules}
          columns={[
            { key: 'name', header: 'Rule Name', render: (r) => <span className="font-semibold text-[#101D35]">{r.name}</span> },
            { key: 'cat', header: 'Category', render: (r) => r.category },
            { key: 'thr', header: 'Threshold (ZAR)', align: 'right', render: (r) => <span className="font-mono font-semibold">{formatZar(r.thresholdZar)}</span> },
            { key: 'role', header: 'Approver Role', render: (r) => ROLE_DEFINITIONS[r.approverRole].name },
            { key: 'esc', header: 'SLA Escalation', align: 'right', render: (r) => `${r.escalationHours}h` },
            { key: 'st', header: 'Status', render: (r) => <StatusLabel label={r.active ? 'Active' : 'Inactive'} tone={r.active ? 'success' : 'neutral'} /> },
            {
              key: 'act',
              header: 'Toggle',
              align: 'right',
              render: (r) => (
                <button
                  type="button"
                  onClick={() => onToggleApprovalRule(r.id)}
                  className="h-7 rounded-[5px] border border-[#CBD5E1] px-2.5 text-[11px] font-semibold text-[#101D35] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  {r.active ? 'Pause' : 'Activate'}
                </button>
              ),
            },
          ]}
        />
      </div>
    );
  }

  // 5. AUDIT TRAIL
  if (route.page === 'audit-trail') {
    return (
      <div>
        <PageHeader
          title="Immutable Audit Trail"
          subtitle="Complete timestamped history of financial reconciliations, approvals, record creations, and permission actions."
        />
        <DataTable
          rows={state.auditTrail}
          searchPlaceholder="Search actor, action, module, or details..."
          searchFields={(a) => [a.actorName, a.action, a.module, a.details, a.entityId]}
          filters={[
            { key: 'mod', label: 'Module', options: ['Finance', 'Maintenance', 'Leasing', 'Properties', 'Tenants', 'My Work', 'Administration'], getValue: (a) => a.module },
            { key: 'sev', label: 'Sensitivity', options: ['Sensitive', 'Standard'], getValue: (a) => a.severity },
          ]}
          exportFileName="lantenn-audit-trail"
          columns={[
            { key: 'ts', header: 'Timestamp', sortValue: (a) => a.timestamp, render: (a) => <span className="font-mono text-[11px]">{a.timestamp}</span> },
            { key: 'actor', header: 'User', render: (a) => <span className="font-semibold">{a.actorName}</span> },
            { key: 'role', header: 'Role', render: (a) => ROLE_DEFINITIONS[a.actorRole].name },
            { key: 'mod', header: 'Module', render: (a) => a.module },
            { key: 'act', header: 'Event', render: (a) => <span className="font-mono text-[11px] text-[#3987DF]">{a.action}</span> },
            { key: 'det', header: 'Audit Details', render: (a) => a.details },
            { key: 'sev', header: 'Tier', render: (a) => <StatusLabel label={a.severity} tone={a.severity === 'Sensitive' ? 'warning' : 'neutral'} /> },
          ]}
        />
      </div>
    );
  }

  // 6. COMPLIANCE CENTRE
  if (route.page === 'compliance-centre') {
    return (
      <div>
        <PageHeader
          title="Compliance Centre"
          subtitle="South African statutory registers covering POPIA, PPRA Trust Audits, SANS 1545 Lifts, Fire Safety, and Electrical COCs."
        />
        <DataTable
          rows={state.compliance}
          columns={[
            { key: 'req', header: 'Statutory Requirement', render: (c) => <span className="font-semibold text-[#101D35]">{c.requirement}</span> },
            { key: 'prop', header: 'Property', render: (c) => state.properties.find((p) => p.id === c.propertyId)?.name ?? '' },
            { key: 'auth', header: 'Regulatory Authority', render: (c) => c.authority },
            { key: 'exp', header: 'Expiry Date', sortValue: (c) => c.expiryDate, render: (c) => <span className="font-mono">{c.expiryDate}</span> },
            { key: 'st', header: 'Status', render: (c) => <StatusLabel label={c.status} /> },
            {
              key: 'act',
              header: 'Action',
              align: 'right',
              render: (c) =>
                c.status !== 'Compliant' ? (
                  <button
                    type="button"
                    onClick={() => onMarkComplianceCompliant(c.id)}
                    className="h-7 rounded-full bg-[#F5B81D] px-3 text-[11px] font-bold text-[#101D35] hover:bg-[#E5A80F] cursor-pointer"
                  >
                    Log Renewal
                  </button>
                ) : (
                  <span className="text-[11px] text-[#16A36A] font-semibold">Verified</span>
                ),
            },
          ]}
        />
      </div>
    );
  }

  // 7. INTEGRATIONS (Honest Not-Connected / Sandbox Disclosure)
  if (route.page === 'integrations') {
    return (
      <div>
        <PageHeader
          title="External Integrations"
          subtitle="Prototype service abstraction layer ready for live South African banking, accounting, credit bureau, and e-signing APIs."
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {state.integrations.map((intg) => (
            <SectionCard key={intg.id} title={intg.name} subtitle={`${intg.category} · ${intg.provider}`}>
              <p className="text-xs text-[#475569]">{intg.description}</p>
              <div className="mt-3 flex items-center justify-between border-t border-[#F1F5F9] pt-3 text-xs">
                <StatusLabel label={intg.connectionStatus} tone="warning" />
                <span className="text-[11px] text-[#667085]">{intg.lastSyncNote}</span>
              </div>
            </SectionCard>
          ))}
        </div>
      </div>
    );
  }

  // 8. SYSTEM SETTINGS
  return (
    <div>
      <PageHeader
        title="System Settings"
        subtitle="Enterprise financial controls, escalation defaults, POPIA retention policies, and demonstration session controls."
        primaryAction={{
          label: 'Reset Demo Dataset',
          icon: <RotateCcw className="h-3.5 w-3.5" />,
          onClick: () => setConfirmReset(true),
        }}
      />

      {confirmReset && (
        <div className="mb-5 flex flex-col gap-3 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-4 sm:flex-row sm:items-center sm:justify-between text-xs">
          <span className="font-semibold text-[#B91C1C]">
            Reset all session changes and restore the original 96-unit demonstration dataset?
          </span>
          <div className="flex gap-2 shrink-0">
            <button type="button" onClick={() => setConfirmReset(false)} className="h-8 rounded-[6px] border border-[#CBD5E1] bg-white px-3 font-semibold text-[#101D35] cursor-pointer">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onResetDemoData();
                setConfirmReset(false);
              }}
              className="h-8 rounded-[6px] bg-[#D64545] px-3 font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
            >
              Confirm Reset
            </button>
          </div>
        </div>
      )}

      <SectionCard title="Operational & Governance Configuration">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
          <div>
            <label className="block font-semibold text-[#334155]">Default Annual Rental Escalation (%)</label>
            <input
              type="number"
              step="0.5"
              value={state.systemSettings.escalationDefaultPct}
              onChange={(e) => onUpdateSettings({ escalationDefaultPct: Number(e.target.value) || 7.5 })}
              className="mt-1 h-9 w-full rounded-[6px] border border-[#CBD5E1] px-3 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#334155]">Arrears Grace Period (Days)</label>
            <input
              type="number"
              value={state.systemSettings.arrearsGraceDays}
              onChange={(e) => onUpdateSettings({ arrearsGraceDays: Number(e.target.value) || 7 })}
              className="mt-1 h-9 w-full rounded-[6px] border border-[#CBD5E1] px-3 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#334155]">POPIA Financial Record Retention (Years)</label>
            <input
              type="number"
              value={state.systemSettings.popiaRetentionYears}
              onChange={(e) => onUpdateSettings({ popiaRetentionYears: Number(e.target.value) || 5 })}
              className="mt-1 h-9 w-full rounded-[6px] border border-[#CBD5E1] px-3 font-mono"
            />
          </div>
          <div className="flex items-center gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <ShieldCheck className="h-5 w-5 text-[#16A36A] shrink-0" />
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={state.systemSettings.requireTwoStepSettlement}
                onChange={(e) => onUpdateSettings({ requireTwoStepSettlement: e.target.checked })}
                className="h-4 w-4 accent-[#3987DF]"
              />
              <span className="font-semibold text-[#101D35]">Enforce explicit bank settlement confirmation</span>
            </label>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
