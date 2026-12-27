import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Layers,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Rocket,
  Shield,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { Building, EnterpriseState, Property, Unit, UnitType } from '../enterprise/types';
import { IntegrationsPanel } from './IntegrationsPanel';
import { FoundationSectionId, formatZar } from './navigation';
import {
  InvitedEmployee,
  ManagementStructure,
  OAuthIntegrationPref,
  OAuthProviderKey,
  OrgSetupState,
  PaymentProviderKey,
  PaymentProviderPref,
  PortfolioScaleTier,
  SA_PROVINCES,
  SETUP_CAPABILITIES,
  SETUP_STEPS,
  SetupCapabilityId,
  SetupStepId,
  addPropertyToEnterprise,
  generateBulkUnits,
  getNextActiveStep,
  getPrevActiveStep,
  getSetupProgress,
  isStepSkipped,
  markStepCompleted,
  toggleRoleCapability,
} from './orgSetup';
import { FoundationCard, FoundationFooter } from './ReusableCards';

interface OrgSetupViewProps {
  activeStep: SetupStepId;
  setupState: OrgSetupState;
  enterpriseState: EnterpriseState;
  onSelectStep: (step: SetupStepId) => void;
  onUpdateSetup: (updater: (prev: OrgSetupState) => OrgSetupState) => void;
  onUpdateEnterprise: (updater: (prev: EnterpriseState) => EnterpriseState) => void;
  onNavigate: (section: FoundationSectionId, subView?: string) => void;
}

const PROPERTY_TYPES: Property['propertyType'][] = [
  'High-Rise Apartments',
  'Residential Complex',
  'Urban Precinct',
  'Mixed-Use Residential',
];

const UNIT_TYPES: UnitType[] = ['Studio', '1 Bed', '2 Bed', '3 Bed', 'Loft'];

export function OrgSetupView({
  activeStep,
  setupState,
  enterpriseState,
  onSelectStep,
  onUpdateSetup,
  onUpdateEnterprise,
  onNavigate,
}: OrgSetupViewProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  // Step 2: Add property form
  const [showAddProperty, setShowAddProperty] = useState(false);
  const [newPropName, setNewPropName] = useState('');
  const [newPropStreet, setNewPropStreet] = useState('');
  const [newPropSuburb, setNewPropSuburb] = useState('');
  const [newPropCity, setNewPropCity] = useState('Johannesburg');
  const [newPropProvince, setNewPropProvince] = useState('Gauteng');
  const [newPropType, setNewPropType] = useState<Property['propertyType']>('High-Rise Apartments');

  // Step 3: Buildings & Bulk unit generator
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(
    enterpriseState.properties[0]?.id ?? ''
  );
  const [newBuildingName, setNewBuildingName] = useState('');
  const [newBuildingFloors, setNewBuildingFloors] = useState(5);
  const [bulkBuildingId, setBulkBuildingId] = useState<string>('');
  const [bulkStartFloor, setBulkStartFloor] = useState(1);
  const [bulkFloors, setBulkFloors] = useState(3);
  const [bulkUnitsPerFloor, setBulkUnitsPerFloor] = useState(4);
  const [bulkUnitType, setBulkUnitType] = useState<UnitType>('2 Bed');
  const [bulkMonthlyRent, setBulkMonthlyRent] = useState(11500);
  const [bulkPrefix, setBulkPrefix] = useState('A');

  // Step 5: Custom department
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptSummary, setNewDeptSummary] = useState('');

  // Step 6: Invite employee
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteDeptId, setInviteDeptId] = useState(setupState.departments[0]?.id ?? 'dept-pm');
  const [inviteRoleId, setInviteRoleId] = useState('role-pm');

  // Step 7: Create custom job role
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleLimit, setNewRoleLimit] = useState(15000);

  const progress = useMemo(() => getSetupProgress(setupState), [setupState]);
  const currentStepDef =
    SETUP_STEPS.find((s) => s.id === activeStep) ?? SETUP_STEPS[0];
  const prevStep = getPrevActiveStep(activeStep, setupState.managementStructure);
  const nextStep = getNextActiveStep(activeStep, setupState.managementStructure);
  const isCurrentSkipped = isStepSkipped(activeStep, setupState.managementStructure);

  const activePropertyId =
    enterpriseState.properties.some((p) => p.id === selectedPropertyId)
      ? selectedPropertyId
      : enterpriseState.properties[0]?.id ?? '';

  const buildingsForProperty = useMemo(
    () => enterpriseState.buildings.filter((b) => b.propertyId === activePropertyId),
    [enterpriseState.buildings, activePropertyId]
  );

  const unitsForProperty = useMemo(
    () => enterpriseState.units.filter((u) => u.propertyId === activePropertyId),
    [enterpriseState.units, activePropertyId]
  );

  const activeBulkBuildingId =
    buildingsForProperty.some((b) => b.id === bulkBuildingId)
      ? bulkBuildingId
      : buildingsForProperty[0]?.id ?? '';

  const showFlash = (msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => setStatusToast((c) => (c === msg ? null : c)), 3200);
  };

  const handleSaveAndContinue = () => {
    onUpdateSetup((prev) => markStepCompleted(prev, activeStep));
    if (nextStep) {
      onSelectStep(nextStep);
    } else {
      onUpdateSetup((prev) => ({
        ...markStepCompleted(prev, activeStep),
        setupPublishedAt: new Date().toISOString(),
      }));
      showFlash('Organisation setup saved and applied to your workspace.');
    }
  };

  const handleAddProperty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPropName.trim() || !newPropSuburb.trim()) return;
    let createdPropId = '';
    onUpdateEnterprise((prev) => {
      const result = addPropertyToEnterprise(prev, {
        name: newPropName,
        streetAddress: newPropStreet || '10 Main Boulevard',
        suburb: newPropSuburb,
        city: newPropCity || 'Johannesburg',
        province: newPropProvince,
        propertyType: newPropType,
        ownerName: setupState.organisation.tradingName,
      });
      createdPropId = result.createdProperty.id;
      return result.nextState;
    });
    if (createdPropId) {
      setSelectedPropertyId(createdPropId);
    }
    setNewPropName('');
    setNewPropStreet('');
    setNewPropSuburb('');
    setShowAddProperty(false);
    onUpdateSetup((prev) => markStepCompleted(prev, 'properties'));
    showFlash('Residential property added to your portfolio.');
  };

  const handleAddBuilding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePropertyId || !newBuildingName.trim()) return;
    const newBld: Building = {
      id: `bld-custom-${Date.now()}`,
      code: `BLD-${String(enterpriseState.buildings.length + 1).padStart(2, '0')}`,
      propertyId: activePropertyId,
      name: newBuildingName.trim(),
      floors: Math.max(1, newBuildingFloors),
      unitCount: 0,
      supervisorId: enterpriseState.employees[0]?.id ?? 'emp-exec-1',
      accessType: 'Biometric & Tag',
      complianceStatus: 'Compliant',
    };
    onUpdateEnterprise((prev) => ({
      ...prev,
      buildings: [...prev.buildings, newBld],
    }));
    setBulkBuildingId(newBld.id);
    setNewBuildingName('');
    onUpdateSetup((prev) => markStepCompleted(prev, 'buildings-units'));
    showFlash(`Added ${newBld.name}.`);
  };

  const handleGenerateBulkUnits = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePropertyId || !activeBulkBuildingId) return;
    const generated: Unit[] = generateBulkUnits(
      {
        propertyId: activePropertyId,
        buildingId: activeBulkBuildingId,
        startFloor: bulkStartFloor,
        floorCount: bulkFloors,
        unitsPerFloor: bulkUnitsPerFloor,
        unitType: bulkUnitType,
        monthlyRent: bulkMonthlyRent,
        sqm: bulkUnitType === 'Studio' ? 34 : bulkUnitType === '1 Bed' ? 48 : bulkUnitType === '2 Bed' ? 74 : 98,
        prefix: bulkPrefix,
      },
      enterpriseState.units
    );
    if (generated.length === 0) {
      showFlash('Those apartment numbers already exist in this building. Try a new prefix or floor.');
      return;
    }
    onUpdateEnterprise((prev) => ({
      ...prev,
      units: [...prev.units, ...generated],
      buildings: prev.buildings.map((b) =>
        b.id === activeBulkBuildingId
          ? { ...b, unitCount: b.unitCount + generated.length }
          : b
      ),
    }));
    onUpdateSetup((prev) => markStepCompleted(prev, 'buildings-units'));
    showFlash(`Generated ${generated.length} apartments.`);
  };

  const handleSelectManagementStructure = (model: ManagementStructure) => {
    onUpdateSetup((prev) =>
      markStepCompleted(
        {
          ...prev,
          managementStructure: model,
        },
        'management-model'
      )
    );
    if (model === 'self_managed') {
      showFlash('Solo mode active — team, roles, and permission steps are automatically skipped.');
    }
  };

  const handleAddDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeptName.trim()) return;
    onUpdateSetup((prev) =>
      markStepCompleted(
        {
          ...prev,
          departments: [
            ...prev.departments,
            {
              id: `dept-custom-${Date.now()}`,
              name: newDeptName.trim(),
              summary: newDeptSummary.trim() || 'Custom operational department.',
              enabled: true,
              isCustom: true,
            },
          ],
        },
        'departments'
      )
    );
    setNewDeptName('');
    setNewDeptSummary('');
    showFlash('Department added.');
  };

  const handleInviteEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteEmail.trim()) return;
    const newInvite: InvitedEmployee = {
      id: `inv-${Date.now()}`,
      fullName: inviteName.trim(),
      email: inviteEmail.trim().toLowerCase(),
      departmentId: inviteDeptId,
      roleId: inviteRoleId,
      assignedPropertyIds: enterpriseState.properties.map((p) => p.id),
      status: 'Invited',
      invitedAt: new Date().toISOString().slice(0, 10),
    };
    onUpdateSetup((prev) =>
      markStepCompleted(
        {
          ...prev,
          employees: [...prev.employees, newInvite],
        },
        'team-invites'
      )
    );
    setInviteName('');
    setInviteEmail('');
    showFlash(`Invitation prepared for ${newInvite.fullName}.`);
  };

  const handleCreateRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    onUpdateSetup((prev) =>
      markStepCompleted(
        {
          ...prev,
          roles: [
            ...prev.roles,
            {
              id: `role-custom-${Date.now()}`,
              name: newRoleName.trim(),
              description: 'Custom organisation role.',
              approvalLimitZar: Math.max(0, newRoleLimit),
              isCustom: true,
              capabilities: ['view_reports', 'send_notices'],
            },
          ],
        },
        'job-roles'
      )
    );
    setNewRoleName('');
    showFlash('Job role created.');
  };

  const handleUpdateOAuthPref = (
    provider: OAuthProviderKey,
    patch: Partial<OAuthIntegrationPref>
  ) => {
    onUpdateSetup((prev) =>
      markStepCompleted(
        {
          ...prev,
          oauthPrefs: {
            ...prev.oauthPrefs,
            [provider]: {
              ...prev.oauthPrefs[provider],
              ...patch,
            },
          },
        },
        'integrations'
      )
    );
  };

  const handleUpdatePaymentProvider = (
    providerId: PaymentProviderKey,
    patch: Partial<PaymentProviderPref>
  ) => {
    onUpdateSetup((prev) =>
      markStepCompleted(
        {
          ...prev,
          paymentProviders: prev.paymentProviders.map((p) =>
            p.id === providerId ? { ...p, ...patch } : p
          ),
        },
        'integrations'
      )
    );
  };

  const renderSoloSkippedNotice = (title: string) => (
    <FoundationCard className="py-10 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF5FF] text-[#142B6F]">
        <CheckCircle2 className="h-6 w-6" />
      </div>
      <h3 className="mt-4 font-display text-[17px] font-bold text-[#1D2533]">
        {title} skipped for Self-Managed Landlord
      </h3>
      <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-[#5B6777]">
        Because you selected Self-Managed Landlord, you manage everything yourself with full owner access. You can add a team later whenever your portfolio grows.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => onSelectStep('integrations')}
          className="rounded-full bg-[#142B6F] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#0C1A4B]"
        >
          Continue to Integrations
        </button>
        <button
          type="button"
          onClick={() => handleSelectManagementStructure('small_team')}
          className="rounded-full border border-[#DCE1E8] bg-white px-5 py-2 text-[13px] font-semibold text-[#1D2533] hover:border-[#142B6F]"
        >
          Switch to Team Structure
        </button>
      </div>
    </FoundationCard>
  );

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden bg-[#F8F9FB]">
      {/* Workday Collapsible Secondary Left Checklist Sidebar */}
      {sidebarOpen ? (
        <aside
          data-testid="org-setup-sidebar"
          className="hidden w-[256px] shrink-0 flex-col border-r border-[#DCE1E8] bg-white lg:flex"
        >
          <div className="border-b border-[#E8ECF2] px-4 py-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF5FF] text-[#142B6F]">
                  <SlidersHorizontal className="h-4 w-4" />
                </span>
                <span className="truncate font-display text-[15px] font-bold text-[#1D2533]">
                  Organisation Setup
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Collapse setup checklist"
                className="rounded-lg p-1.5 text-[#5B6777] hover:bg-[#F5F6F8]"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between text-[12px] font-medium text-[#5B6777] tabular-nums">
                <span>
                  {progress.completedCount} of {progress.activeTotal} steps ready
                </span>
                <span className="font-semibold text-[#142B6F]">{progress.percent}%</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E8ECF2]">
                <div
                  className="h-full rounded-full bg-[#142B6F] transition-all duration-300"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto px-2 py-3">
            <div className="space-y-1">
              {SETUP_STEPS.map((step) => {
                const isSelected = activeStep === step.id;
                const skipped = isStepSkipped(step.id, setupState.managementStructure);
                const completed = setupState.completedSteps.includes(step.id) && !skipped;
                return (
                  <button
                    key={step.id}
                    type="button"
                    data-testid={`setup-step-${step.id}`}
                    onClick={() => onSelectStep(step.id)}
                    className={`relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-[#EEF5FF] text-[#142B6F]'
                        : skipped
                        ? 'text-[#7C8798] hover:bg-[#F8F9FB]'
                        : 'text-[#333F4F] hover:bg-[#F5F6F8]'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r-full bg-[#142B6F]" />
                    )}
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                        completed
                          ? 'bg-[#16A34A] text-white'
                          : isSelected
                          ? 'bg-[#142B6F] text-white'
                          : skipped
                          ? 'border border-dashed border-[#CBD5E1] text-[#94A3B8]'
                          : 'border border-[#CBD5E1] bg-white text-[#5B6777]'
                      }`}
                    >
                      {completed ? <Check className="h-3 w-3" strokeWidth={3} /> : step.number}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`truncate text-[13px] ${
                          isSelected ? 'font-semibold' : 'font-medium'
                        }`}
                      >
                        {step.shortLabel}
                      </div>
                      {skipped && (
                        <div className="text-[10.5px] text-[#94A3B8]">Skipped · Solo</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="border-t border-[#E8ECF2] p-3">
            <button
              type="button"
              onClick={() => onNavigate('buildings', 'overview')}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[12.5px] font-semibold text-[#1D2533] hover:border-[#142B6F] hover:bg-white hover:text-[#142B6F]"
            >
              <Building2 className="h-4 w-4" />
              <span>Preview Live Buildings</span>
            </button>
          </div>
        </aside>
      ) : (
        <div className="hidden border-r border-[#DCE1E8] bg-white px-2 py-4 lg:block">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Expand setup checklist"
            className="rounded-lg p-2 text-[#5B6777] hover:bg-[#F5F6F8]"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Focused Step Workspace */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[920px] px-4 py-6 sm:px-6 lg:px-8">
          {/* Mobile Step Pill Strip */}
          <div className="mb-5 flex items-center gap-2 overflow-x-auto pb-1 lg:hidden">
            {SETUP_STEPS.map((step) => {
              const isSelected = activeStep === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onSelectStep(step.id)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-semibold ${
                    isSelected
                      ? 'bg-[#142B6F] text-white'
                      : 'border border-[#DCE1E8] bg-white text-[#333F4F]'
                  }`}
                >
                  {step.number}. {step.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Step Title Header */}
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-[12px] font-semibold uppercase tracking-wider text-[#142B6F] tabular-nums">
                Step {currentStepDef.number} of 9 · Organisation Owner Setup
              </div>
              <h1 className="mt-1 font-display text-[23px] font-bold tracking-tight text-[#1D2533]">
                {currentStepDef.label}
              </h1>
            </div>

            {statusToast && (
              <div className="inline-flex items-center gap-2 rounded-full bg-[#DCFCE7] px-3.5 py-1.5 text-[12.5px] font-semibold text-[#166534]">
                <CheckCircle2 className="h-4 w-4" />
                <span>{statusToast}</span>
              </div>
            )}
          </div>

          {/* STEP 1: REGISTER ORGANISATION */}
          {activeStep === 'organisation' && (
            <div className="space-y-6">
              <FoundationCard>
                <h2 className="font-display text-[16px] font-bold text-[#1D2533]">
                  Organisation Details
                </h2>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#333F4F]">
                      Registered Legal Name
                    </label>
                    <input
                      type="text"
                      value={setupState.organisation.legalName}
                      onChange={(e) =>
                        onUpdateSetup((prev) => ({
                          ...prev,
                          organisation: { ...prev.organisation, legalName: e.target.value },
                        }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 text-[14px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#333F4F]">
                      Trading Name
                    </label>
                    <input
                      type="text"
                      value={setupState.organisation.tradingName}
                      onChange={(e) =>
                        onUpdateSetup((prev) => ({
                          ...prev,
                          organisation: { ...prev.organisation, tradingName: e.target.value },
                        }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 text-[14px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#333F4F]">
                      CIPC Registration Number
                    </label>
                    <input
                      type="text"
                      value={setupState.organisation.registrationNumber}
                      onChange={(e) =>
                        onUpdateSetup((prev) => ({
                          ...prev,
                          organisation: {
                            ...prev.organisation,
                            registrationNumber: e.target.value,
                          },
                        }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 font-mono text-[13.5px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#333F4F]">
                      VAT Number (Optional)
                    </label>
                    <input
                      type="text"
                      value={setupState.organisation.vatNumber}
                      onChange={(e) =>
                        onUpdateSetup((prev) => ({
                          ...prev,
                          organisation: { ...prev.organisation, vatNumber: e.target.value },
                        }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 font-mono text-[13.5px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#333F4F]">
                      Primary Province
                    </label>
                    <select
                      value={setupState.organisation.province}
                      onChange={(e) =>
                        onUpdateSetup((prev) => ({
                          ...prev,
                          organisation: { ...prev.organisation, province: e.target.value },
                        }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 text-[14px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    >
                      {SA_PROVINCES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#333F4F]">
                      Operations Email
                    </label>
                    <input
                      type="email"
                      value={setupState.organisation.contactEmail}
                      onChange={(e) =>
                        onUpdateSetup((prev) => ({
                          ...prev,
                          organisation: { ...prev.organisation, contactEmail: e.target.value },
                        }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 text-[14px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </FoundationCard>

              <FoundationCard>
                <h2 className="font-display text-[16px] font-bold text-[#1D2533]">
                  Portfolio Scale
                </h2>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(
                    [
                      {
                        id: 'solo',
                        title: 'Independent Landlord',
                        range: '1 – 20 apartments',
                        desc: 'Simple single-owner setup with zero admin overhead.',
                      },
                      {
                        id: 'growing',
                        title: 'Growing Portfolio',
                        range: '21 – 150 apartments',
                        desc: 'Multi-building operations with lean staff roles.',
                      },
                      {
                        id: 'enterprise',
                        title: 'Large Development',
                        range: '150 – 500+ apartments',
                        desc: 'Full departments, approval limits, and accounting sync.',
                      },
                    ] as Array<{
                      id: PortfolioScaleTier;
                      title: string;
                      range: string;
                      desc: string;
                    }>
                  ).map((tier) => {
                    const selected = setupState.organisation.scaleTier === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() =>
                          onUpdateSetup((prev) => ({
                            ...prev,
                            organisation: { ...prev.organisation, scaleTier: tier.id },
                          }))
                        }
                        className={`rounded-xl border p-4 text-left transition-all ${
                          selected
                            ? 'border-[#142B6F] bg-[#EEF5FF]/60 ring-1 ring-[#142B6F]'
                            : 'border-[#DCE1E8] bg-white hover:border-[#B6C4D8]'
                        }`}
                      >
                        <div className="font-display text-[14px] font-bold text-[#1D2533]">
                          {tier.title}
                        </div>
                        <div className="mt-0.5 text-[12px] font-semibold text-[#142B6F]">
                          {tier.range}
                        </div>
                        <p className="mt-2 text-[12.5px] leading-relaxed text-[#5B6777]">
                          {tier.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </FoundationCard>
            </div>
          )}

          {/* STEP 2: ADD PROPERTIES */}
          {activeStep === 'properties' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[14px] text-[#5B6777]">
                  {enterpriseState.properties.length} residential properties configured in{' '}
                  {setupState.organisation.tradingName}.
                </p>
                <button
                  type="button"
                  data-testid="toggle-add-property-btn"
                  onClick={() => setShowAddProperty((o) => !o)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#142B6F] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#0C1A4B]"
                >
                  <Plus className="h-4 w-4" />
                  Add Property
                </button>
              </div>

              {showAddProperty && (
                <FoundationCard>
                  <h3 className="font-display text-[15px] font-bold text-[#1D2533]">
                    New Residential Property
                  </h3>
                  <form onSubmit={handleAddProperty} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[12px] font-semibold text-[#333F4F]">
                        Property Name
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Melrose Arch Lofts"
                        value={newPropName}
                        onChange={(e) => setNewPropName(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 text-[14px] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#333F4F]">
                        Residential Type
                      </label>
                      <select
                        value={newPropType}
                        onChange={(e) =>
                          setNewPropType(e.target.value as Property['propertyType'])
                        }
                        className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 text-[14px] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                      >
                        {PROPERTY_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#333F4F]">
                        Street Address
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 24 Corlett Drive"
                        value={newPropStreet}
                        onChange={(e) => setNewPropStreet(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 text-[14px] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#333F4F]">
                        Suburb
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Melrose"
                        value={newPropSuburb}
                        onChange={(e) => setNewPropSuburb(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 text-[14px] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#333F4F]">
                        City
                      </label>
                      <input
                        type="text"
                        value={newPropCity}
                        onChange={(e) => setNewPropCity(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 text-[14px] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#333F4F]">
                        Province
                      </label>
                      <select
                        value={newPropProvince}
                        onChange={(e) => setNewPropProvince(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 text-[14px] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                      >
                        {SA_PROVINCES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center justify-end gap-2 sm:col-span-2">
                      <button
                        type="button"
                        onClick={() => setShowAddProperty(false)}
                        className="rounded-full border border-[#DCE1E8] px-4 py-2 text-[13px] font-semibold text-[#5B6777]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        data-testid="submit-new-property-btn"
                        className="rounded-full bg-[#142B6F] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#0C1A4B]"
                      >
                        Save Property
                      </button>
                    </div>
                  </form>
                </FoundationCard>
              )}

              <FoundationCard padding="none">
                <div className="divide-y divide-[#E8ECF2]">
                  {enterpriseState.properties.map((prop) => {
                    const unitCount = enterpriseState.units.filter(
                      (u) => u.propertyId === prop.id
                    ).length;
                    const buildingCount = enterpriseState.buildings.filter(
                      (b) => b.propertyId === prop.id
                    ).length;
                    return (
                      <div
                        key={prop.id}
                        className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 hover:bg-[#F8F9FB]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-[15px] font-bold text-[#1D2533]">
                              {prop.name}
                            </span>
                            <span className="font-mono text-[11.5px] text-[#7C8798]">
                              {prop.code}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[13px] text-[#5B6777]">
                            {prop.streetAddress}, {prop.suburb}, {prop.city} · {prop.propertyType}
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="text-[12.5px] font-medium text-[#333F4F] tabular-nums">
                            {buildingCount} block{buildingCount === 1 ? '' : 's'} · {unitCount} units
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPropertyId(prop.id);
                              onSelectStep('buildings-units');
                            }}
                            className="text-[12.5px] font-semibold text-[#142B6F] hover:underline"
                          >
                            Manage Units
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </FoundationCard>
            </div>
          )}

          {/* STEP 3: BUILDINGS & UNITS */}
          {activeStep === 'buildings-units' && (
            <div className="space-y-6">
              <FoundationCard>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="flex-1">
                    <label className="block text-[12px] font-semibold uppercase tracking-wider text-[#7C8798]">
                      Select Residential Property
                    </label>
                    <select
                      value={activePropertyId}
                      onChange={(e) => setSelectedPropertyId(e.target.value)}
                      className="mt-1.5 w-full max-w-md rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 text-[14px] font-semibold text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    >
                      {enterpriseState.properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.suburb})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-4 text-[13px] font-semibold text-[#333F4F] tabular-nums">
                    <span>{buildingsForProperty.length} Buildings</span>
                    <span className="text-[#CBD5E1]">|</span>
                    <span>{unitsForProperty.length} Apartments</span>
                  </div>
                </div>

                {/* Add Building inline */}
                <form
                  onSubmit={handleAddBuilding}
                  className="mt-5 flex flex-wrap items-end gap-3 border-t border-[#E8ECF2] pt-5"
                >
                  <div className="min-w-[200px] flex-1">
                    <label className="block text-[12px] font-semibold text-[#333F4F]">
                      Add Building / Block
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. North Tower"
                      value={newBuildingName}
                      onChange={(e) => setNewBuildingName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 text-[13.5px] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="w-28">
                    <label className="block text-[12px] font-semibold text-[#333F4F]">
                      Floors
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={40}
                      value={newBuildingFloors}
                      onChange={(e) => setNewBuildingFloors(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13.5px] tabular-nums focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-full border border-[#142B6F] bg-white px-4 py-2 text-[13px] font-semibold text-[#142B6F] hover:bg-[#EEF5FF]"
                  >
                    + Add Block
                  </button>
                </form>
              </FoundationCard>

              {/* Bulk Apartment Generator */}
              <FoundationCard>
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#142B6F]" />
                  <h3 className="font-display text-[15px] font-bold text-[#1D2533]">
                    Bulk Apartment Generator
                  </h3>
                </div>
                <p className="mt-1 text-[13px] text-[#5B6777]">
                  Add floors of apartments in seconds for medium or 500-unit residential developments.
                </p>

                <form
                  onSubmit={handleGenerateBulkUnits}
                  className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
                >
                  <div className="col-span-2 sm:col-span-1 lg:col-span-2">
                    <label className="block text-[12px] font-semibold text-[#333F4F]">
                      Building
                    </label>
                    <select
                      value={activeBulkBuildingId}
                      onChange={(e) => setBulkBuildingId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13px]"
                    >
                      {buildingsForProperty.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#333F4F]">
                      Prefix
                    </label>
                    <input
                      type="text"
                      maxLength={3}
                      value={bulkPrefix}
                      onChange={(e) => setBulkPrefix(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 font-mono text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#333F4F]">
                      Start Floor
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={bulkStartFloor}
                      onChange={(e) => setBulkStartFloor(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13px] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#333F4F]">
                      Floors
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={25}
                      value={bulkFloors}
                      onChange={(e) => setBulkFloors(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13px] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#333F4F]">
                      Units / Floor
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={bulkUnitsPerFloor}
                      onChange={(e) => setBulkUnitsPerFloor(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13px] tabular-nums"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-1 lg:col-span-2">
                    <label className="block text-[12px] font-semibold text-[#333F4F]">
                      Unit Type
                    </label>
                    <select
                      value={bulkUnitType}
                      onChange={(e) => setBulkUnitType(e.target.value as UnitType)}
                      className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13px]"
                    >
                      {UNIT_TYPES.map((ut) => (
                        <option key={ut} value={ut}>
                          {ut}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-1 sm:col-span-1 lg:col-span-2">
                    <label className="block text-[12px] font-semibold text-[#333F4F]">
                      Monthly Rent (ZAR)
                    </label>
                    <input
                      type="number"
                      min={2500}
                      step={500}
                      value={bulkMonthlyRent}
                      onChange={(e) => setBulkMonthlyRent(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13px] tabular-nums"
                    />
                  </div>
                  <div className="col-span-2 flex items-end justify-end lg:col-span-2">
                    <button
                      type="submit"
                      data-testid="generate-bulk-units-btn"
                      className="w-full rounded-full bg-[#142B6F] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#0C1A4B]"
                    >
                      Generate {Math.max(1, bulkFloors) * Math.max(1, bulkUnitsPerFloor)} Units
                    </button>
                  </div>
                </form>
              </FoundationCard>

              {/* Current Units Snapshot */}
              <FoundationCard padding="none">
                <div className="flex items-center justify-between border-b border-[#E8ECF2] px-6 py-4">
                  <h3 className="font-display text-[15px] font-bold text-[#1D2533]">
                    Apartments in Selected Property
                  </h3>
                  <span className="text-[12px] font-medium text-[#5B6777] tabular-nums">
                    Showing {Math.min(unitsForProperty.length, 12)} of {unitsForProperty.length}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3 md:grid-cols-4">
                  {unitsForProperty.slice(0, 12).map((unit) => (
                    <div
                      key={unit.id}
                      className="rounded-xl border border-[#E8ECF2] bg-[#F8F9FB] px-3.5 py-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[13px] font-bold text-[#1D2533]">
                          Unit {unit.unitNumber}
                        </span>
                        <span className="text-[11px] font-medium text-[#5B6777]">
                          {unit.unitType}
                        </span>
                      </div>
                      <div className="mt-1 text-[12px] text-[#5B6777] tabular-nums">
                        {formatZar(unit.marketRent)}/mo · {unit.status}
                      </div>
                    </div>
                  ))}
                </div>
              </FoundationCard>
            </div>
          )}

          {/* STEP 4: MANAGEMENT STRUCTURE */}
          {activeStep === 'management-model' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {(
                [
                  {
                    id: 'self_managed',
                    title: 'Self-Managed Landlord',
                    badge: 'Skips steps 5–8',
                    desc: 'Manage buildings, rent, and maintenance yourself. Team invites, departments, and roles are skipped automatically.',
                  },
                  {
                    id: 'small_team',
                    title: 'Small Property Team',
                    badge: '2 – 10 staff',
                    desc: 'Share operations across a lean team with clear roles for leasing, finance, and maintenance.',
                  },
                  {
                    id: 'enterprise',
                    title: 'Full Enterprise Structure',
                    badge: '500+ units ready',
                    desc: 'Establish dedicated departments, multi-property staff assignments, approval limits, and granular permissions.',
                  },
                ] as Array<{
                  id: ManagementStructure;
                  title: string;
                  badge: string;
                  desc: string;
                }>
              ).map((option) => {
                const selected = setupState.managementStructure === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    data-testid={`model-${option.id}`}
                    onClick={() => handleSelectManagementStructure(option.id)}
                    className={`flex flex-col justify-between rounded-2xl border p-6 text-left transition-all ${
                      selected
                        ? 'border-[#142B6F] bg-[#EEF5FF]/60 ring-1 ring-[#142B6F]'
                        : 'border-[#DCE1E8] bg-white hover:border-[#B6C4D8]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#142B6F] border border-[#DCE1E8]">
                          {option.badge}
                        </span>
                        {selected && <CheckCircle2 className="h-5 w-5 text-[#142B6F]" />}
                      </div>
                      <h3 className="mt-4 font-display text-[17px] font-bold text-[#1D2533]">
                        {option.title}
                      </h3>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-[#5B6777]">
                        {option.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* STEP 5: DEPARTMENTS */}
          {activeStep === 'departments' &&
            (isCurrentSkipped ? (
              renderSoloSkippedNotice('Departments')
            ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {setupState.departments.map((dept) => (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() =>
                        onUpdateSetup((prev) =>
                          markStepCompleted(
                            {
                              ...prev,
                              departments: prev.departments.map((d) =>
                                d.id === dept.id ? { ...d, enabled: !d.enabled } : d
                              ),
                            },
                            'departments'
                          )
                        )
                      }
                      className={`flex items-start justify-between gap-4 rounded-2xl border p-5 text-left transition-colors ${
                        dept.enabled
                          ? 'border-[#142B6F] bg-[#EEF5FF]/40'
                          : 'border-[#DCE1E8] bg-white hover:border-[#B6C4D8]'
                      }`}
                    >
                      <div>
                        <h3 className="font-display text-[15px] font-bold text-[#1D2533]">
                          {dept.name}
                        </h3>
                        <p className="mt-1 text-[13px] text-[#5B6777]">{dept.summary}</p>
                      </div>
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          dept.enabled
                            ? 'border-[#142B6F] bg-[#142B6F] text-white'
                            : 'border-[#CBD5E1] bg-white'
                        }`}
                      >
                        {dept.enabled && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                    </button>
                  ))}
                </div>

                <FoundationCard>
                  <h3 className="font-display text-[15px] font-bold text-[#1D2533]">
                    Create Custom Department
                  </h3>
                  <form onSubmit={handleAddDepartment} className="mt-3 flex flex-wrap gap-3">
                    <input
                      type="text"
                      placeholder="Department name (e.g. Legal & Compliance)"
                      value={newDeptName}
                      onChange={(e) => setNewDeptName(e.target.value)}
                      className="min-w-[220px] flex-1 rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 text-[13.5px] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Short focus area"
                      value={newDeptSummary}
                      onChange={(e) => setNewDeptSummary(e.target.value)}
                      className="min-w-[220px] flex-1 rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 text-[13.5px] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-full bg-[#142B6F] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#0C1A4B]"
                    >
                      Add Department
                    </button>
                  </form>
                </FoundationCard>
              </div>
            ))}

          {/* STEP 6: INVITE EMPLOYEES */}
          {activeStep === 'team-invites' &&
            (isCurrentSkipped ? (
              renderSoloSkippedNotice('Team Invites')
            ) : (
              <div className="space-y-6">
                <FoundationCard>
                  <div className="flex items-center gap-2">
                    <UserPlus className="h-4 w-4 text-[#142B6F]" />
                    <h3 className="font-display text-[15px] font-bold text-[#1D2533]">
                      Invite Team Member
                    </h3>
                  </div>
                  <form
                    onSubmit={handleInviteEmployee}
                    className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
                  >
                    <input
                      type="text"
                      required
                      placeholder="Full name"
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      className="rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 text-[13.5px] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Work email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 text-[13.5px] focus:border-[#142B6F] focus:bg-white focus:outline-none"
                    />
                    <select
                      value={inviteDeptId}
                      onChange={(e) => setInviteDeptId(e.target.value)}
                      className="rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13.5px]"
                    >
                      {setupState.departments
                        .filter((d) => d.enabled)
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                    </select>
                    <div className="flex gap-2">
                      <select
                        value={inviteRoleId}
                        onChange={(e) => setInviteRoleId(e.target.value)}
                        className="min-w-0 flex-1 rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13.5px]"
                      >
                        {setupState.roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        data-testid="send-invite-btn"
                        className="shrink-0 rounded-full bg-[#142B6F] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#0C1A4B]"
                      >
                        Invite
                      </button>
                    </div>
                  </form>
                </FoundationCard>

                <FoundationCard padding="none">
                  <div className="divide-y divide-[#E8ECF2]">
                    {setupState.employees.map((emp) => {
                      const dept = setupState.departments.find((d) => d.id === emp.departmentId);
                      const role = setupState.roles.find((r) => r.id === emp.roleId);
                      return (
                        <div
                          key={emp.id}
                          className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 hover:bg-[#F8F9FB]"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-display text-[14.5px] font-bold text-[#1D2533]">
                                {emp.fullName}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  emp.status === 'Active'
                                    ? 'bg-[#DCFCE7] text-[#166534]'
                                    : 'bg-[#EEF5FF] text-[#142B6F]'
                                }`}
                              >
                                {emp.status}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[13px] text-[#5B6777]">
                              {emp.email} · {dept?.name ?? 'General'} · {role?.name ?? 'Staff'}
                            </div>
                          </div>
                          {!role?.isOwnerRole && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSetup((prev) => ({
                                  ...prev,
                                  employees: prev.employees.filter((e) => e.id !== emp.id),
                                }))
                              }
                              aria-label={`Remove ${emp.fullName}`}
                              className="rounded-lg p-2 text-[#7C8798] hover:bg-white hover:text-[#D92D20]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </FoundationCard>
              </div>
            ))}

          {/* STEP 7: ASSIGN JOB ROLES */}
          {activeStep === 'job-roles' &&
            (isCurrentSkipped ? (
              renderSoloSkippedNotice('Job Roles')
            ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {setupState.roles.map((role) => {
                    const count = setupState.employees.filter((e) => e.roleId === role.id).length;
                    return (
                      <FoundationCard key={role.id} className="p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="font-display text-[15px] font-bold text-[#1D2533]">
                              {role.name}
                            </h3>
                            <p className="mt-1 text-[13px] text-[#5B6777]">{role.description}</p>
                          </div>
                          <span className="shrink-0 rounded-full bg-[#EEF5FF] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#142B6F] tabular-nums">
                            {count} assigned
                          </span>
                        </div>
                        <div className="mt-4 flex items-center justify-between border-t border-[#E8ECF2] pt-3">
                          <span className="text-[12.5px] font-medium text-[#5B6777]">
                            Quote Approval Limit (ZAR)
                          </span>
                          <input
                            type="number"
                            min={0}
                            step={5000}
                            value={role.approvalLimitZar}
                            onChange={(e) =>
                              onUpdateSetup((prev) =>
                                markStepCompleted(
                                  {
                                    ...prev,
                                    roles: prev.roles.map((r) =>
                                      r.id === role.id
                                        ? { ...r, approvalLimitZar: Math.max(0, Number(e.target.value)) }
                                        : r
                                    ),
                                  },
                                  'job-roles'
                                )
                              )
                            }
                            className="w-32 rounded-lg border border-[#DCE1E8] bg-[#F8F9FB] px-2.5 py-1 text-right font-mono text-[13px] text-[#1D2533] tabular-nums focus:border-[#142B6F] focus:bg-white focus:outline-none"
                          />
                        </div>
                      </FoundationCard>
                    );
                  })}
                </div>

                <FoundationCard>
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#142B6F]" />
                    <h3 className="font-display text-[15px] font-bold text-[#1D2533]">
                      Add Custom Job Role
                    </h3>
                  </div>
                  <form onSubmit={handleCreateRole} className="mt-3 flex flex-wrap gap-3">
                    <input
                      type="text"
                      placeholder="Role title (e.g. Regional Leasing Lead)"
                      value={newRoleName}
                      onChange={(e) => setNewRoleName(e.target.value)}
                      className="min-w-[220px] flex-1 rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 text-[13.5px]"
                    />
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={newRoleLimit}
                      onChange={(e) => setNewRoleLimit(Number(e.target.value))}
                      className="w-40 rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 font-mono text-[13.5px] tabular-nums"
                    />
                    <button
                      type="submit"
                      className="rounded-full bg-[#142B6F] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#0C1A4B]"
                    >
                      Create Role
                    </button>
                  </form>
                </FoundationCard>
              </div>
            ))}

          {/* STEP 8: CONFIGURE PERMISSIONS */}
          {activeStep === 'permissions' &&
            (isCurrentSkipped ? (
              renderSoloSkippedNotice('Permissions')
            ) : (
              <FoundationCard padding="none">
                <div className="flex items-center justify-between border-b border-[#E8ECF2] px-6 py-4">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-[#142B6F]" />
                    <h3 className="font-display text-[15px] font-bold text-[#1D2533]">
                      Role Access Matrix
                    </h3>
                  </div>
                  <span className="text-[12px] text-[#7C8798]">
                    Owner admin permissions are locked for safety
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-[13px]">
                    <thead className="border-b border-[#E8ECF2] bg-[#F8F9FB] text-[11.5px] font-semibold uppercase tracking-wider text-[#5B6777]">
                      <tr>
                        <th className="px-5 py-3">Job Role</th>
                        {SETUP_CAPABILITIES.map((cap) => (
                          <th key={cap.id} className="px-2.5 py-3 text-center">
                            {cap.shortLabel}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8ECF2]">
                      {setupState.roles.map((role) => (
                        <tr key={role.id} className="hover:bg-[#F8F9FB]">
                          <td className="px-5 py-3.5 font-semibold text-[#1D2533]">
                            {role.name}
                          </td>
                          {SETUP_CAPABILITIES.map((cap) => {
                            const checked = role.capabilities.includes(cap.id);
                            const locked =
                              Boolean(role.isOwnerRole) &&
                              (cap.id === 'manage_team' || cap.id === 'manage_integrations');
                            return (
                              <td key={cap.id} className="px-2.5 py-3.5 text-center">
                                <button
                                  type="button"
                                  disabled={locked}
                                  aria-label={`${role.name}: ${cap.label}`}
                                  onClick={() =>
                                    onUpdateSetup((prev) =>
                                      markStepCompleted(
                                        {
                                          ...prev,
                                          roles: toggleRoleCapability(
                                            prev.roles,
                                            role.id,
                                            cap.id as SetupCapabilityId
                                          ),
                                        },
                                        'permissions'
                                      )
                                    )
                                  }
                                  className={`inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors ${
                                    locked
                                      ? 'border-[#C8E0FF] bg-[#EEF5FF] text-[#142B6F] cursor-not-allowed'
                                      : checked
                                      ? 'border-[#142B6F] bg-[#142B6F] text-white'
                                      : 'border-[#CBD5E1] bg-white hover:border-[#142B6F]'
                                  }`}
                                >
                                  {locked ? (
                                    <Lock className="h-3 w-3" />
                                  ) : checked ? (
                                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                                  ) : null}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </FoundationCard>
            ))}

          {/* STEP 9: INTEGRATIONS (XERO, SAGE, MICROSOFT 365, WHATSAPP, PAYMENTS) */}
          {activeStep === 'integrations' && (
            <IntegrationsPanel
              oauthPrefs={setupState.oauthPrefs}
              paymentProviders={setupState.paymentProviders}
              onUpdateOAuthPref={handleUpdateOAuthPref}
              onUpdatePaymentProvider={handleUpdatePaymentProvider}
            />
          )}

          {/* Consistent Bottom Navigation Bar */}
          <div className="mt-8 flex items-center justify-between border-t border-[#DCE1E8] pt-5">
            <div>
              {prevStep ? (
                <button
                  type="button"
                  onClick={() => onSelectStep(prevStep)}
                  className="inline-flex items-center gap-2 rounded-full border border-[#DCE1E8] bg-white px-5 py-2.5 text-[13.5px] font-semibold text-[#1D2533] hover:border-[#142B6F] hover:text-[#142B6F]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Previous Step
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('home', 'overview')}
                  className="inline-flex items-center gap-2 rounded-full border border-[#DCE1E8] bg-white px-5 py-2.5 text-[13.5px] font-semibold text-[#5B6777] hover:border-[#142B6F] hover:text-[#1D2533]"
                >
                  Back to Home
                </button>
              )}
            </div>

            <button
              type="button"
              data-testid="setup-continue-btn"
              onClick={handleSaveAndContinue}
              className="inline-flex items-center gap-2 rounded-full bg-[#142B6F] px-6 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#0C1A4B]"
            >
              {nextStep ? (
                <>
                  <span>Save &amp; Continue</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              ) : (
                <>
                  <Rocket className="h-4 w-4" />
                  <span>Complete &amp; Save Setup</span>
                </>
              )}
            </button>
          </div>
        </div>

        <FoundationFooter />
      </div>
    </div>
  );
}
