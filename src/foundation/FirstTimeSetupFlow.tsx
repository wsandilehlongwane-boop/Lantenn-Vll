import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Layers,
  Plus,
  Rocket,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { LantennLogo } from '../components/LantennLogo';
import { Building, EnterpriseState, Property, Unit, UnitType } from '../enterprise/types';
import {
  DepartmentBlueprint,
  analyzeCustomDepartment,
} from './departmentEngine';
import { EmployeeAccessPanel } from './EmployeeAccessPanel';
import { ManagedEmployee } from './employeeAccess';
import { formatZar } from './navigation';
import { computeOnboardingProgress } from './onboardingProgress';
import {
  ManagementStructure,
  OrgSetupState,
  PortfolioScaleTier,
  SA_PROVINCES,
  addPropertyToEnterprise,
  generateBulkUnits,
} from './orgSetup';
import { FoundationCard, FoundationFooter } from './ReusableCards';

export type OnboardingStepId =
  | 'organisation'
  | 'properties'
  | 'buildings-units'
  | 'management'
  | 'departments'
  | 'team-access';

interface OnboardingStepMeta {
  id: OnboardingStepId;
  label: string;
  skippableInSolo?: boolean;
}

export const ONBOARDING_STEPS: OnboardingStepMeta[] = [
  { id: 'organisation', label: 'Organisation' },
  { id: 'properties', label: 'Properties' },
  { id: 'buildings-units', label: 'Buildings & Units' },
  { id: 'management', label: 'Management' },
  { id: 'departments', label: 'Departments', skippableInSolo: true },
  { id: 'team-access', label: 'Team & Access', skippableInSolo: true },
];

const PROPERTY_TYPES: Property['propertyType'][] = [
  'High-Rise Apartments',
  'Residential Complex',
  'Urban Precinct',
  'Mixed-Use Residential',
];

const UNIT_TYPES: UnitType[] = ['Studio', '1 Bed', '2 Bed', '3 Bed', 'Loft'];

interface FirstTimeSetupFlowProps {
  mode: 'onboarding' | 'settings';
  initialStep?: OnboardingStepId;
  setupState: OrgSetupState;
  enterpriseState: EnterpriseState;
  departments: DepartmentBlueprint[];
  employees: ManagedEmployee[];
  activeEmployeeId: string;
  onUpdateSetup: (updater: (prev: OrgSetupState) => OrgSetupState) => void;
  onUpdateEnterprise: (updater: (prev: EnterpriseState) => EnterpriseState) => void;
  onUpdateDepartments: (updater: (prev: DepartmentBlueprint[]) => DepartmentBlueprint[]) => void;
  onInviteEmployee: (emp: ManagedEmployee) => void;
  onActivateEmployee: (empId: string) => void;
  onRemoveEmployee: (empId: string) => void;
  onOpenEmployeeHome?: (empId: string) => void;
  onFinishOnboarding?: () => void;
}

export function FirstTimeSetupFlow({
  mode,
  initialStep = 'organisation',
  setupState,
  enterpriseState,
  departments,
  employees,
  activeEmployeeId,
  onUpdateSetup,
  onUpdateEnterprise,
  onUpdateDepartments,
  onInviteEmployee,
  onActivateEmployee,
  onRemoveEmployee,
  onOpenEmployeeHome,
  onFinishOnboarding,
}: FirstTimeSetupFlowProps) {
  const [step, setStep] = useState<OnboardingStepId>(initialStep);
  const [flash, setFlash] = useState<string | null>(null);

  React.useEffect(() => {
    if (mode === 'settings' && initialStep) {
      setStep(initialStep);
    }
  }, [mode, initialStep]);

  // Step 2: Property form
  const [showAddProperty, setShowAddProperty] = useState(false);
  const [propName, setPropName] = useState('');
  const [propStreet, setPropStreet] = useState('');
  const [propSuburb, setPropSuburb] = useState('');
  const [propCity, setPropCity] = useState('Johannesburg');
  const [propProvince, setPropProvince] = useState('Gauteng');
  const [propType, setPropType] = useState<Property['propertyType']>('High-Rise Apartments');

  // Step 3: Buildings & Bulk Units
  const [selectedPropId, setSelectedPropId] = useState<string>(
    enterpriseState.properties[0]?.id ?? ''
  );
  const [buildingName, setBuildingName] = useState('');
  const [buildingFloors, setBuildingFloors] = useState(5);
  const [bulkBuildingId, setBulkBuildingId] = useState('');
  const [bulkPrefix, setBulkPrefix] = useState('A');
  const [bulkStartFloor, setBulkStartFloor] = useState(1);
  const [bulkFloors, setBulkFloors] = useState(3);
  const [bulkUnitsPerFloor, setBulkUnitsPerFloor] = useState(4);
  const [bulkUnitType, setBulkUnitType] = useState<UnitType>('2 Bed');
  const [bulkRent, setBulkRent] = useState(11500);

  // Step 5: Custom Department
  const [customDeptInput, setCustomDeptInput] = useState('');

  const isSolo = setupState.managementStructure === 'self_managed';
  const activeSteps = useMemo(
    () => ONBOARDING_STEPS.filter((s) => !(isSolo && s.skippableInSolo)),
    [isSolo]
  );
  const currentIndex = Math.max(
    0,
    activeSteps.findIndex((s) => s.id === step)
  );
  const prevStepMeta = currentIndex > 0 ? activeSteps[currentIndex - 1] : null;
  const nextStepMeta =
    currentIndex < activeSteps.length - 1 ? activeSteps[currentIndex + 1] : null;

  const progressPercent = computeOnboardingProgress(currentIndex, activeSteps.length);

  const activePropId = enterpriseState.properties.some((p) => p.id === selectedPropId)
    ? selectedPropId
    : enterpriseState.properties[0]?.id ?? '';

  const propBuildings = useMemo(
    () => enterpriseState.buildings.filter((b) => b.propertyId === activePropId),
    [enterpriseState.buildings, activePropId]
  );

  const propUnits = useMemo(
    () => enterpriseState.units.filter((u) => u.propertyId === activePropId),
    [enterpriseState.units, activePropId]
  );

  const activeBulkBuildingId = propBuildings.some((b) => b.id === bulkBuildingId)
    ? bulkBuildingId
    : propBuildings[0]?.id ?? '';

  const previewCustomBlueprint = useMemo(
    () => (customDeptInput.trim().length >= 2 ? analyzeCustomDepartment(customDeptInput) : null),
    [customDeptInput]
  );

  const notify = (msg: string) => {
    setFlash(msg);
    window.setTimeout(() => setFlash((c) => (c === msg ? null : c)), 3200);
  };

  const handleAddProperty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!propName.trim() || !propSuburb.trim()) return;
    let createdId = '';
    onUpdateEnterprise((prev) => {
      const res = addPropertyToEnterprise(prev, {
        name: propName,
        streetAddress: propStreet || '10 Main Boulevard',
        suburb: propSuburb,
        city: propCity || 'Johannesburg',
        province: propProvince,
        propertyType: propType,
        ownerName: setupState.organisation.tradingName,
      });
      createdId = res.createdProperty.id;
      return res.nextState;
    });
    if (createdId) setSelectedPropId(createdId);
    setPropName('');
    setPropStreet('');
    setPropSuburb('');
    setShowAddProperty(false);
    notify('Property added.');
  };

  const handleAddBuilding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePropId || !buildingName.trim()) return;
    const newBld: Building = {
      id: `bld-custom-${Date.now()}`,
      code: `BLD-${String(enterpriseState.buildings.length + 1).padStart(2, '0')}`,
      propertyId: activePropId,
      name: buildingName.trim(),
      floors: Math.max(1, buildingFloors),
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
    setBuildingName('');
    notify(`${newBld.name} added.`);
  };

  const handleBulkUnits = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePropId || !activeBulkBuildingId) return;
    const generated: Unit[] = generateBulkUnits(
      {
        propertyId: activePropId,
        buildingId: activeBulkBuildingId,
        startFloor: bulkStartFloor,
        floorCount: bulkFloors,
        unitsPerFloor: bulkUnitsPerFloor,
        unitType: bulkUnitType,
        monthlyRent: bulkRent,
        sqm: bulkUnitType === 'Studio' ? 34 : bulkUnitType === '1 Bed' ? 48 : 74,
        prefix: bulkPrefix,
      },
      enterpriseState.units
    );
    if (generated.length === 0) {
      notify('Apartment numbers already exist — try a different prefix or floor.');
      return;
    }
    onUpdateEnterprise((prev) => ({
      ...prev,
      units: [...prev.units, ...generated],
      buildings: prev.buildings.map((b) =>
        b.id === activeBulkBuildingId ? { ...b, unitCount: b.unitCount + generated.length } : b
      ),
    }));
    notify(`Generated ${generated.length} apartments.`);
  };

  const handleCreateCustomDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customDeptInput.trim()) return;
    const blueprint = analyzeCustomDepartment(customDeptInput);
    onUpdateDepartments((prev) => {
      if (prev.some((d) => d.name.toLowerCase() === blueprint.name.toLowerCase())) {
        return prev;
      }
      return [...prev, blueprint];
    });
    setCustomDeptInput('');
    notify(`${blueprint.name} added to sidebar.`);
  };

  const coreDepartments = departments.filter((d) => d.isCore);
  const customDepartments = departments.filter((d) => !d.isCore);

  const stepHeading =
    step === 'organisation'
      ? 'Register organisation'
      : step === 'properties'
      ? 'Properties'
      : step === 'buildings-units'
      ? 'Buildings & units'
      : step === 'management'
      ? 'Management structure'
      : step === 'departments'
      ? 'Departments'
      : 'Employee access & permissions';

  const isOnboarding = mode === 'onboarding';

  // Inner step body — unified cleanly for single-card onboarding AND modular Settings view
  const renderStepBody = () => {
    if (step === 'organisation') {
      return (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[12.5px] font-semibold text-[#333F4F]">
                Organisation name
              </label>
              <input
                type="text"
                data-testid="setup-org-name"
                value={setupState.organisation.tradingName}
                onChange={(e) =>
                  onUpdateSetup((prev) => ({
                    ...prev,
                    organisation: {
                      ...prev.organisation,
                      tradingName: e.target.value,
                      legalName: e.target.value,
                    },
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 text-[14px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#333F4F]">
                Registration number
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
                Province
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
                Contact email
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

          <div className="border-t border-[#E8ECF2] pt-6">
            <h2 className="font-display text-[14.5px] font-bold text-[#1D2533]">
              Portfolio size
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  { id: 'solo', title: '1 – 20 units', sub: 'Independent landlord' },
                  { id: 'growing', title: '21 – 150 units', sub: 'Growing portfolio' },
                  { id: 'enterprise', title: '150 – 500+ units', sub: 'Large development' },
                ] as Array<{ id: PortfolioScaleTier; title: string; sub: string }>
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
                    className={`rounded-xl border px-4 py-3.5 text-left transition-all ${
                      selected
                        ? 'border-[#142B6F] bg-[#EEF5FF] ring-1 ring-[#142B6F]'
                        : 'border-[#DCE1E8] bg-white hover:border-[#B6C4D8]'
                    }`}
                  >
                    <div className="font-display text-[14.5px] font-bold text-[#1D2533]">
                      {tier.title}
                    </div>
                    <div className="mt-0.5 text-[12.5px] text-[#5B6777]">{tier.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (step === 'properties') {
      return (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#5B6777] tabular-nums">
              {enterpriseState.properties.length} properties
            </span>
            <button
              type="button"
              data-testid="add-property-toggle"
              onClick={() => setShowAddProperty((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#142B6F] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#0C1A4B]"
            >
              <Plus className="h-4 w-4" />
              Add property
            </button>
          </div>

          {showAddProperty && (
            <form
              onSubmit={handleAddProperty}
              className="grid grid-cols-1 gap-3.5 rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] p-4 sm:grid-cols-2"
            >
              <div>
                <label className="block text-[12px] font-semibold text-[#333F4F]">
                  Property name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Riverside Development"
                  value={propName}
                  onChange={(e) => setPropName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-white px-3.5 py-2 text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333F4F]">Type</label>
                <select
                  value={propType}
                  onChange={(e) => setPropType(e.target.value as Property['propertyType'])}
                  className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-white px-3.5 py-2 text-[14px]"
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
                  Street address
                </label>
                <input
                  type="text"
                  placeholder="e.g. 12 River Road"
                  value={propStreet}
                  onChange={(e) => setPropStreet(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-white px-3.5 py-2 text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333F4F]">Suburb</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sandton"
                  value={propSuburb}
                  onChange={(e) => setPropSuburb(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-white px-3.5 py-2 text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333F4F]">City</label>
                <input
                  type="text"
                  value={propCity}
                  onChange={(e) => setPropCity(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-white px-3.5 py-2 text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333F4F]">Province</label>
                <select
                  value={propProvince}
                  onChange={(e) => setPropProvince(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-white px-3.5 py-2 text-[14px]"
                >
                  {SA_PROVINCES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowAddProperty(false)}
                  className="rounded-full border border-[#DCE1E8] bg-white px-4 py-1.5 text-[13px] font-semibold text-[#5B6777]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#142B6F] px-5 py-1.5 text-[13px] font-semibold text-white"
                >
                  Save property
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-[#E8ECF2] overflow-hidden rounded-xl border border-[#E8ECF2]">
            {enterpriseState.properties.map((prop) => {
              const count = enterpriseState.units.filter((u) => u.propertyId === prop.id).length;
              return (
                <div
                  key={prop.id}
                  className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-[#F8F9FB]"
                >
                  <div className="min-w-0">
                    <div className="font-display text-[14.5px] font-bold text-[#1D2533]">
                      {prop.name}
                    </div>
                    <div className="mt-0.5 text-[12.5px] text-[#5B6777]">
                      {prop.suburb}, {prop.city} · {prop.propertyType}
                    </div>
                  </div>
                  <span className="shrink-0 text-[13px] font-semibold text-[#333F4F] tabular-nums">
                    {count} units
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (step === 'buildings-units') {
      return (
        <div className="space-y-6">
          <div>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-[220px] flex-1">
                <label className="block text-[12px] font-semibold text-[#333F4F]">Property</label>
                <select
                  value={activePropId}
                  onChange={(e) => setSelectedPropId(e.target.value)}
                  className="mt-1.5 w-full max-w-md rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2.5 text-[14px] font-semibold text-[#1D2533]"
                >
                  {enterpriseState.properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="text-[13px] font-semibold text-[#333F4F] tabular-nums">
                {propBuildings.length} blocks · {propUnits.length} apartments
              </div>
            </div>

            <form
              onSubmit={handleAddBuilding}
              className="mt-4 flex flex-wrap items-end gap-3"
            >
              <div className="min-w-[180px] flex-1">
                <label className="block text-[12px] font-semibold text-[#333F4F]">
                  New block name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Block B"
                  value={buildingName}
                  onChange={(e) => setBuildingName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div className="w-24">
                <label className="block text-[12px] font-semibold text-[#333F4F]">Floors</label>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={buildingFloors}
                  onChange={(e) => setBuildingFloors(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3.5 py-2 text-[13.5px] tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="rounded-full border border-[#142B6F] bg-white px-4 py-2 text-[13px] font-semibold text-[#142B6F] hover:bg-[#EEF5FF]"
              >
                + Add block
              </button>
            </form>
          </div>

          <div className="border-t border-[#E8ECF2] pt-6">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#142B6F]" />
              <h2 className="font-display text-[14.5px] font-bold text-[#1D2533]">
                Bulk apartment generator
              </h2>
            </div>

            <form
              onSubmit={handleBulkUnits}
              className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
            >
              <div className="col-span-2 lg:col-span-2">
                <label className="block text-[12px] font-semibold text-[#333F4F]">Block</label>
                <select
                  value={activeBulkBuildingId}
                  onChange={(e) => setBulkBuildingId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13px]"
                >
                  {propBuildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333F4F]">Prefix</label>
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
                  Start floor
                </label>
                <input
                  type="number"
                  min={1}
                  value={bulkStartFloor}
                  onChange={(e) => setBulkStartFloor(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13px] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333F4F]">Floors</label>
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
                <label className="block text-[12px] font-semibold text-[#333F4F]">Per floor</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={bulkUnitsPerFloor}
                  onChange={(e) => setBulkUnitsPerFloor(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13px] tabular-nums"
                />
              </div>
              <div className="col-span-1 lg:col-span-2">
                <label className="block text-[12px] font-semibold text-[#333F4F]">Type</label>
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
              <div className="col-span-1 lg:col-span-2">
                <label className="block text-[12px] font-semibold text-[#333F4F]">
                  Monthly rent (ZAR)
                </label>
                <input
                  type="number"
                  min={2500}
                  step={500}
                  value={bulkRent}
                  onChange={(e) => setBulkRent(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-3 py-2 text-[13px] tabular-nums"
                />
              </div>
              <div className="col-span-2 flex items-end lg:col-span-2">
                <button
                  type="submit"
                  className="w-full rounded-full bg-[#142B6F] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#0C1A4B]"
                >
                  Generate {Math.max(1, bulkFloors) * Math.max(1, bulkUnitsPerFloor)} units
                </button>
              </div>
            </form>

            {propUnits.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {propUnits.slice(0, 8).map((u) => (
                  <div
                    key={u.id}
                    className="rounded-xl border border-[#E8ECF2] bg-[#F8F9FB] px-3 py-2 text-[12px]"
                  >
                    <span className="font-mono font-bold text-[#1D2533]">Unit {u.unitNumber}</span>
                    <span className="ml-1.5 text-[#5B6777]">{formatZar(u.marketRent)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    if (step === 'management') {
      return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {(
            [
              {
                id: 'self_managed',
                title: 'Self-managed',
                tag: 'Skips team setup',
                body: 'Manage everything yourself.',
              },
              {
                id: 'small_team',
                title: 'Property team',
                tag: '2 – 15 staff',
                body: 'Departments, roles, and permissions.',
              },
              {
                id: 'enterprise',
                title: 'Enterprise group',
                tag: '150 – 500+ units',
                body: 'Full multi-building structure.',
              },
            ] as Array<{
              id: ManagementStructure;
              title: string;
              tag: string;
              body: string;
            }>
          ).map((item) => {
            const selected = setupState.managementStructure === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`mgmt-${item.id}`}
                onClick={() =>
                  onUpdateSetup((prev) => ({
                    ...prev,
                    managementStructure: item.id,
                  }))
                }
                className={`rounded-xl border p-5 text-left transition-all ${
                  selected
                    ? 'border-[#142B6F] bg-[#EEF5FF] ring-1 ring-[#142B6F]'
                    : 'border-[#DCE1E8] bg-white hover:border-[#B6C4D8]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full border border-[#DCE1E8] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#142B6F]">
                    {item.tag}
                  </span>
                  {selected && <CheckCircle2 className="h-5 w-5 text-[#142B6F]" />}
                </div>
                <h2 className="mt-4 font-display text-[16px] font-bold text-[#1D2533]">
                  {item.title}
                </h2>
                <p className="mt-1 text-[13px] text-[#5B6777]">{item.body}</p>
              </button>
            );
          })}
        </div>
      );
    }

    if (step === 'departments') {
      return (
        <div className="space-y-6">
          <div>
            <h2 className="font-display text-[14.5px] font-bold text-[#1D2533]">
              Core departments
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {coreDepartments.map((dept) => (
                <button
                  key={dept.id}
                  type="button"
                  data-testid={`dept-toggle-${dept.id}`}
                  onClick={() =>
                    onUpdateDepartments((prev) =>
                      prev.map((d) => (d.id === dept.id ? { ...d, enabled: !d.enabled } : d))
                    )
                  }
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                    dept.enabled
                      ? 'border-[#142B6F] bg-[#EEF5FF]'
                      : 'border-[#DCE1E8] bg-white hover:border-[#B6C4D8]'
                  }`}
                >
                  <span className="font-display text-[14px] font-bold text-[#1D2533]">
                    {dept.name}
                  </span>
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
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
          </div>

          <div className="border-t border-[#E8ECF2] pt-6">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#142B6F]" />
              <h2 className="font-display text-[14.5px] font-bold text-[#1D2533]">
                Add custom department
              </h2>
            </div>

            <form onSubmit={handleCreateCustomDepartment} className="mt-3 flex flex-wrap gap-3">
              <input
                type="text"
                data-testid="custom-dept-input"
                placeholder="e.g. Cleaning, Security, Concierge, Parking"
                value={customDeptInput}
                onChange={(e) => setCustomDeptInput(e.target.value)}
                className="min-w-[220px] flex-1 rounded-xl border border-[#DCE1E8] bg-[#F8F9FB] px-4 py-2.5 text-[14px] text-[#1D2533] focus:border-[#142B6F] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                data-testid="add-custom-dept-btn"
                className="rounded-full bg-[#142B6F] px-5 py-2.5 text-[13.5px] font-semibold text-white hover:bg-[#0C1A4B]"
              >
                Add to sidebar
              </button>
            </form>

            {previewCustomBlueprint && (
              <div
                data-testid="custom-dept-preview"
                className="mt-4 rounded-xl border border-[#C8E0FF] bg-[#F5F9FF] px-4 py-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-[13.5px] font-bold text-[#142B6F]">
                    {previewCustomBlueprint.name} workspace tabs
                  </span>
                  <span className="text-[12px] font-medium text-[#5B6777]">
                    Auto-added to sidebar
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {previewCustomBlueprint.subNav.map((tab) => (
                    <span
                      key={tab.id}
                      className="rounded-full border border-[#C8E0FF] bg-white px-3 py-1 text-[12px] font-semibold text-[#1D2533]"
                    >
                      {tab.label}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {customDepartments.length > 0 && (
              <div className="mt-4 divide-y divide-[#E8ECF2] rounded-xl border border-[#E8ECF2]">
                {customDepartments.map((dept) => (
                  <div
                    key={dept.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div>
                      <div className="font-display text-[14px] font-bold text-[#1D2533]">
                        {dept.name}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {dept.subNav.map((t) => (
                          <span
                            key={t.id}
                            className="rounded-md bg-[#F5F6F8] px-2 py-0.5 text-[11.5px] font-medium text-[#5B6777]"
                          >
                            {t.label}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDepartments((prev) => prev.filter((d) => d.id !== dept.id))
                      }
                      aria-label={`Remove ${dept.name}`}
                      className="rounded-lg p-1.5 text-[#7C8798] hover:bg-[#F5F6F8] hover:text-[#D92D20]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <EmployeeAccessPanel
        departments={departments}
        properties={enterpriseState.properties}
        employees={employees}
        activeEmployeeId={activeEmployeeId}
        singleCard={isOnboarding}
        onInviteEmployee={onInviteEmployee}
        onActivateEmployee={onActivateEmployee}
        onRemoveEmployee={onRemoveEmployee}
        onOpenEmployeeHome={onOpenEmployeeHome}
      />
    );
  };

  // Settings mode renders directly inside the Settings hub workspace
  if (!isOnboarding) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-[24px] font-bold tracking-tight text-[#1D2533]">
            {stepHeading}
          </h1>
          {flash && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3.5 py-1.5 text-[12.5px] font-semibold text-[#166534]">
              <CheckCircle2 className="h-4 w-4" />
              {flash}
            </span>
          )}
        </div>
        {step === 'team-access' ? (
          renderStepBody()
        ) : (
          <FoundationCard>{renderStepBody()}</FoundationCard>
        )}
      </div>
    );
  }

  // First-time Onboarding Mode: Clean single centered card at a time + continuous progress bar (no step words/numbers)
  const cardWidthClass = step === 'team-access' ? 'max-w-[820px]' : 'max-w-[680px]';

  return (
    <div
      data-testid="first-time-setup-screen"
      className="flex h-full w-full flex-col overflow-hidden bg-[#F5F6F8] text-[#1D2533]"
    >
      {/* Clean Top Bar: Logo + Continuous Progress Bar (starts pre-filled at 20%, no words or numbers) + Skip */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-6 border-b border-[#DCE1E8] bg-white px-5 sm:px-8">
        <LantennLogo variant="black" className="h-[22px] shrink-0" />

        <div className="flex flex-1 justify-center">
          <div
            role="progressbar"
            aria-label="Setup progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
            data-testid="onboarding-progress-bar"
            className="h-2 w-full max-w-[360px] overflow-hidden rounded-full bg-[#E6EAF2]"
          >
            <div
              data-testid="onboarding-progress-fill"
              className="h-full rounded-full bg-[#142B6F] transition-all duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          data-testid="onboarding-skip-btn"
          onClick={onFinishOnboarding}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#DCE1E8] bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[#5B6777] hover:border-[#142B6F] hover:text-[#142B6F]"
        >
          <Building2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Enter workspace</span>
          <span className="sm:hidden">Skip</span>
        </button>
      </header>

      {/* Main Centered Single-Card Onboarding Canvas */}
      <div className="flex-1 overflow-y-auto">
        <div
          className={`mx-auto flex min-h-[calc(100%-120px)] w-full flex-col justify-center px-4 py-10 sm:px-6 ${cardWidthClass}`}
        >
          <section
            data-testid={`onboarding-card-${step}`}
            className="rounded-2xl border border-[#DCE1E8] bg-white p-6 shadow-[0_2px_16px_rgba(20,43,111,0.04)] sm:p-8"
          >
            {/* Card Header */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-display text-[23px] font-bold tracking-tight text-[#1D2533]">
                {stepHeading}
              </h1>
              {flash && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-[12px] font-semibold text-[#166534]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {flash}
                </span>
              )}
            </div>

            {/* Single Card Body */}
            {renderStepBody()}

            {/* Anchored Card Footer Navigation */}
            <div className="mt-8 flex items-center justify-between border-t border-[#E8ECF2] pt-6">
              <div>
                {prevStepMeta ? (
                  <button
                    type="button"
                    data-testid="onboarding-back-btn"
                    onClick={() => setStep(prevStepMeta.id)}
                    className="inline-flex items-center gap-2 rounded-full border border-[#DCE1E8] bg-white px-5 py-2.5 text-[13.5px] font-semibold text-[#1D2533] hover:border-[#142B6F]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Back</span>
                  </button>
                ) : (
                  <span />
                )}
              </div>

              {nextStepMeta ? (
                <button
                  type="button"
                  data-testid="onboarding-next-btn"
                  onClick={() => setStep(nextStepMeta.id)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#142B6F] px-6 py-2.5 text-[13.5px] font-semibold text-white hover:bg-[#0C1A4B]"
                >
                  <span>Continue</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="onboarding-launch-btn"
                  onClick={onFinishOnboarding}
                  className="inline-flex items-center gap-2 rounded-full bg-[#142B6F] px-6 py-2.5 text-[13.5px] font-semibold text-white hover:bg-[#0C1A4B]"
                >
                  <Rocket className="h-4 w-4" />
                  <span>Launch Lantenn</span>
                </button>
              )}
            </div>
          </section>
        </div>

        <FoundationFooter />
      </div>
    </div>
  );
}
