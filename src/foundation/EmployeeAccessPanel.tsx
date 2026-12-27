import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { Property } from '../enterprise/types';
import { DepartmentBlueprint } from './departmentEngine';
import {
  ACCESS_TEMPLATES,
  ManagedEmployee,
  recommendAccessTemplate,
} from './employeeAccess';
import { SETUP_CAPABILITIES, SetupCapabilityId } from './orgSetup';
import { FoundationCard } from './ReusableCards';

interface EmployeeAccessPanelProps {
  departments: DepartmentBlueprint[];
  properties: Property[];
  employees: ManagedEmployee[];
  activeEmployeeId: string;
  singleCard?: boolean;
  onInviteEmployee: (employee: ManagedEmployee) => void;
  onActivateEmployee: (employeeId: string) => void;
  onRemoveEmployee: (employeeId: string) => void;
  onOpenEmployeeHome?: (employeeId: string) => void;
}

export function EmployeeAccessPanel({
  departments,
  properties,
  employees,
  activeEmployeeId,
  singleCard = false,
  onInviteEmployee,
  onActivateEmployee,
  onRemoveEmployee,
  onOpenEmployeeHome,
}: EmployeeAccessPanelProps) {
  const enabledDepts = useMemo(
    () => departments.filter((d) => d.enabled),
    [departments]
  );

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [departmentId, setDepartmentId] = useState<string>(
    enabledDepts.find((d) => d.name === 'Finance')?.id ?? enabledDepts[0]?.id ?? 'dept-finance'
  );
  const [jobPosition, setJobPosition] = useState('Credit Controller');
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(
    properties[0]?.id ?? 'all'
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('tpl-credit-controller');
  const [selectedPermissions, setSelectedPermissions] = useState<SetupCapabilityId[]>(
    ACCESS_TEMPLATES[1].permissions
  );
  const [approvalLimitZar, setApprovalLimitZar] = useState<number>(50000);
  const [reviewingEmployeeId, setReviewingEmployeeId] = useState<string | null>(null);
  const [flashMessage, setFlashMessage] = useState<string | null>(null);
  const [onboardingTab, setOnboardingTab] = useState<'invite' | 'team'>('invite');

  const selectedDept = useMemo(
    () => enabledDepts.find((d) => d.id === departmentId) ?? enabledDepts[0],
    [enabledDepts, departmentId]
  );

  // Automatically load recommended access template & permissions whenever department or job position changes
  useEffect(() => {
    if (!selectedDept) return;
    const rec = recommendAccessTemplate(selectedDept.name, jobPosition);
    setSelectedTemplateId(rec.id);
    setSelectedPermissions([...rec.permissions]);
    setApprovalLimitZar(rec.approvalLimitZar);
  }, [selectedDept, jobPosition]);

  const handleTemplateSelect = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const tpl = ACCESS_TEMPLATES.find((t) => t.id === templateId);
    if (tpl) {
      setSelectedPermissions([...tpl.permissions]);
      setApprovalLimitZar(tpl.approvalLimitZar);
    }
  };

  const togglePermission = (cap: SetupCapabilityId) => {
    setSelectedPermissions((prev) =>
      prev.includes(cap) ? prev.filter((p) => p !== cap) : [...prev, cap]
    );
  };

  const handleSubmitInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !selectedDept) return;

    const cleanName = fullName.trim();
    const generatedEmail =
      email.trim() ||
      `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@highveldresidential.co.za`;

    const activeTemplate =
      ACCESS_TEMPLATES.find((t) => t.id === selectedTemplateId) ??
      recommendAccessTemplate(selectedDept.name, jobPosition);

    const created: ManagedEmployee = {
      id: `emp-${Date.now()}`,
      fullName: cleanName,
      email: generatedEmail,
      departmentId: selectedDept.id,
      departmentName: selectedDept.name,
      jobPosition: jobPosition.trim() || selectedDept.suggestedPositions[0] || 'Coordinator',
      assignedPropertyIds: selectedPropertyId === 'all' ? [] : [selectedPropertyId],
      accessTemplateId: activeTemplate.id,
      accessTemplateName: activeTemplate.name,
      permissions: [...selectedPermissions],
      approvalLimitZar,
      status: 'Pending Activation',
      invitedAt: new Date().toISOString().slice(0, 10),
    };

    onInviteEmployee(created);
    setReviewingEmployeeId(created.id);
    if (singleCard) setOnboardingTab('team');
    setFullName('');
    setEmail('');
    setFlashMessage(`Invitation created for ${created.fullName}.`);
    window.setTimeout(() => setFlashMessage(null), 4000);
  };

  const pendingEmployees = employees.filter((e) => e.status === 'Pending Activation');
  const activeEmployees = employees.filter((e) => e.status === 'Active');

  const getPropertyLabel = (ids: string[]) => {
    if (ids.length === 0) return 'All Properties';
    return ids
      .map((id) => properties.find((p) => p.id === id)?.name)
      .filter(Boolean)
      .join(', ');
  };

  const showInviteSection = !singleCard || onboardingTab === 'invite';
  const showTeamSection = !singleCard || onboardingTab === 'team';

  return (
    <div className={singleCard ? 'space-y-5' : 'space-y-6'}>
      {singleCard && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-full border border-[#DCE1E8] bg-[#F5F6F8] p-1">
            <button
              type="button"
              data-testid="team-tab-invite"
              onClick={() => setOnboardingTab('invite')}
              className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors ${
                onboardingTab === 'invite'
                  ? 'bg-white text-[#142B6F] shadow-sm'
                  : 'text-[#5B6777] hover:text-[#1D2533]'
              }`}
            >
              Invite employee
            </button>
            <button
              type="button"
              data-testid="team-tab-directory"
              onClick={() => setOnboardingTab('team')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors ${
                onboardingTab === 'team'
                  ? 'bg-white text-[#142B6F] shadow-sm'
                  : 'text-[#5B6777] hover:text-[#1D2533]'
              }`}
            >
              <span>Team &amp; activations</span>
              {pendingEmployees.length > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#142B6F] px-1 text-[10px] font-bold text-white tabular-nums">
                  {pendingEmployees.length}
                </span>
              )}
            </button>
          </div>
          {flashMessage && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-[12px] font-semibold text-[#166534]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {flashMessage}
            </span>
          )}
        </div>
      )}

      {/* New Employee Invitation Card */}
      {showInviteSection && (
        <div className={singleCard ? '' : 'rounded-2xl border border-[#DCE1E8] bg-white p-6'}>
          {!singleCard && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-[#142B6F]" />
                <h2 className="font-display text-[16px] font-bold text-[#1D2533]">
                  New employee invitation
                </h2>
              </div>
              {flashMessage && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-[12px] font-semibold text-[#166534]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {flashMessage}
                </span>
              )}
            </div>
          )}

        <form onSubmit={handleSubmitInvite} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-[12.5px] font-semibold text-[#333F4F]">
                Employee name
              </label>
              <input
                type="text"
                required
                data-testid="invite-employee-name"
                placeholder="e.g. Thabo Mthembu"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 text-[14px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#333F4F]">
                Work email
              </label>
              <input
                type="email"
                data-testid="invite-employee-email"
                placeholder="name@company.co.za"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 text-[14px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#333F4F]">
                Department
              </label>
              <select
                data-testid="invite-employee-dept"
                value={selectedDept?.id ?? ''}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setDepartmentId(nextId);
                  const dept = enabledDepts.find((d) => d.id === nextId);
                  if (dept?.suggestedPositions[0]) {
                    setJobPosition(dept.suggestedPositions[0]);
                  }
                }}
                className="mt-1.5 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 text-[14px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
              >
                {enabledDepts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#333F4F]">
                Job position
              </label>
              <input
                type="text"
                list="position-suggestions"
                data-testid="invite-employee-position"
                value={jobPosition}
                onChange={(e) => setJobPosition(e.target.value)}
                placeholder="e.g. Credit Controller"
                className="mt-1.5 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 text-[14px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
              />
              <datalist id="position-suggestions">
                {(selectedDept?.suggestedPositions ?? []).map((pos) => (
                  <option key={pos} value={pos} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#333F4F]">
                Property assignment
              </label>
              <select
                data-testid="invite-employee-property"
                value={selectedPropertyId}
                onChange={(e) => setSelectedPropertyId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 text-[14px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
              >
                <option value="all">All Properties</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#333F4F]">
                Access template
              </label>
              <select
                data-testid="invite-employee-template"
                value={selectedTemplateId}
                onChange={(e) => handleTemplateSelect(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 text-[14px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
              >
                {ACCESS_TEMPLATES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Recommended Permissions Loaded Automatically */}
          <div className="rounded-xl border border-[#E8ECF2] bg-[#F8F9FB] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13px] font-bold text-[#1D2533]">
                <ShieldCheck className="h-4 w-4 text-[#142B6F]" />
                <span>Recommended permissions</span>
              </div>
              <span className="text-[12px] font-medium text-[#5B6777] tabular-nums">
                {selectedPermissions.length} active
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SETUP_CAPABILITIES.map((cap) => {
                const enabled = selectedPermissions.includes(cap.id);
                return (
                  <button
                    key={cap.id}
                    type="button"
                    onClick={() => togglePermission(cap.id)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-[12.5px] font-medium transition-colors ${
                      enabled
                        ? 'border-[#142B6F] bg-[#EEF5FF] text-[#142B6F]'
                        : 'border-[#DCE1E8] bg-white text-[#5B6777] hover:border-[#B6C4D8]'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        enabled
                          ? 'border-[#142B6F] bg-[#142B6F] text-white'
                          : 'border-[#CBD5E1] bg-white'
                      }`}
                    >
                      {enabled && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    <span className="truncate">{cap.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              data-testid="submit-employee-invite"
              className="rounded-full bg-[#142B6F] px-6 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#0C1A4B]"
            >
              Send Invitation
            </button>
          </div>
        </form>
        </div>
      )}

      {/* Pending Activation Queue */}
      {showTeamSection && pendingEmployees.length > 0 && (
        <FoundationCard padding="none">
          <div className="flex items-center justify-between border-b border-[#E8ECF2] px-6 py-4">
            <h3 className="font-display text-[15px] font-bold text-[#1D2533]">
              Pending review &amp; activation
            </h3>
            <span className="rounded-full bg-[#EEF5FF] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#142B6F] tabular-nums">
              {pendingEmployees.length}
            </span>
          </div>

          <div className="divide-y divide-[#E8ECF2]">
            {pendingEmployees.map((emp) => {
              const isReviewing = reviewingEmployeeId === emp.id;
              return (
                <div key={emp.id} className="px-6 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-[15px] font-bold text-[#1D2533]">
                          {emp.fullName}
                        </span>
                        <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E]">
                          Pending Activation
                        </span>
                      </div>
                      <div className="mt-1 text-[13px] text-[#5B6777]">
                        {emp.departmentName} · {emp.jobPosition} ·{' '}
                        {getPropertyLabel(emp.assignedPropertyIds)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid={`review-activate-${emp.id}`}
                        onClick={() =>
                          setReviewingEmployeeId(isReviewing ? null : emp.id)
                        }
                        className="rounded-full border border-[#142B6F] bg-white px-4 py-1.5 text-[12.5px] font-semibold text-[#142B6F] hover:bg-[#EEF5FF]"
                      >
                        {isReviewing ? 'Hide Review' : 'Review & Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveEmployee(emp.id)}
                        aria-label={`Remove ${emp.fullName}`}
                        className="rounded-lg p-1.5 text-[#7C8798] hover:bg-[#F5F6F8] hover:text-[#D92D20]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isReviewing && (
                    <div
                      data-testid={`activation-review-box-${emp.id}`}
                      className="mt-4 rounded-xl border border-[#C8E0FF] bg-[#F5F9FF] p-4"
                    >
                      <div className="grid grid-cols-1 gap-3 text-[13px] sm:grid-cols-3">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7C8798]">
                            Access Template
                          </div>
                          <div className="mt-0.5 font-semibold text-[#1D2533]">
                            {emp.accessTemplateName}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7C8798]">
                            Assigned Property
                          </div>
                          <div className="mt-0.5 font-semibold text-[#1D2533]">
                            {getPropertyLabel(emp.assignedPropertyIds)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7C8798]">
                            Permissions
                          </div>
                          <div className="mt-0.5 font-semibold text-[#1D2533]">
                            {emp.permissions
                              .map(
                                (p) =>
                                  SETUP_CAPABILITIES.find((c) => c.id === p)?.shortLabel ?? p
                              )
                              .join(', ')}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setReviewingEmployeeId(null)}
                          className="rounded-full border border-[#DCE1E8] bg-white px-4 py-1.5 text-[12.5px] font-semibold text-[#5B6777]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          data-testid={`confirm-activate-${emp.id}`}
                          onClick={() => {
                            onActivateEmployee(emp.id);
                            setReviewingEmployeeId(null);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#16A34A] px-5 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#15803D]"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          Activate Account
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </FoundationCard>
      )}

      {/* Active Team Accounts */}
      {showTeamSection && (
        <FoundationCard padding="none">
          <div className="flex items-center justify-between border-b border-[#E8ECF2] px-6 py-4">
            <h3 className="font-display text-[15px] font-bold text-[#1D2533]">
              Active team accounts
            </h3>
            <span className="text-[12px] font-medium text-[#5B6777] tabular-nums">
              {activeEmployees.length} active
            </span>
          </div>

          <div className="divide-y divide-[#E8ECF2]">
            {activeEmployees.map((emp) => {
              const isCurrent = emp.id === activeEmployeeId;
              return (
                <div
                  key={emp.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 hover:bg-[#F8F9FB]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-[14.5px] font-bold text-[#1D2533]">
                        {emp.fullName}
                      </span>
                      <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#166534]">
                        Active
                      </span>
                      {isCurrent && (
                        <span className="rounded-full bg-[#EEF5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#142B6F]">
                          Current View
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[13px] text-[#5B6777]">
                      {emp.departmentName} · {emp.jobPosition} ·{' '}
                      {getPropertyLabel(emp.assignedPropertyIds)}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {onOpenEmployeeHome && (
                      <button
                        type="button"
                        data-testid={`open-home-${emp.id}`}
                        onClick={() => onOpenEmployeeHome(emp.id)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE1E8] bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[#1D2533] hover:border-[#142B6F] hover:text-[#142B6F]"
                      >
                        <span>Open Home Page</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {!emp.isOwner && (
                      <button
                        type="button"
                        onClick={() => onRemoveEmployee(emp.id)}
                        aria-label={`Remove ${emp.fullName}`}
                        className="rounded-lg p-1.5 text-[#7C8798] hover:bg-white hover:text-[#D92D20]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </FoundationCard>
      )}
    </div>
  );
}
