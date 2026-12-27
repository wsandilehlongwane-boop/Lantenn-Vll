import { Building, EnterpriseState, Property, Unit, UnitType } from '../enterprise/types';

export type SetupStepId =
  | 'organisation'
  | 'properties'
  | 'buildings-units'
  | 'management-model'
  | 'departments'
  | 'team-invites'
  | 'job-roles'
  | 'permissions'
  | 'integrations';

export type ManagementStructure = 'self_managed' | 'small_team' | 'enterprise';
export type PortfolioScaleTier = 'solo' | 'growing' | 'enterprise';
export type OAuthProviderKey = 'xero' | 'sage' | 'microsoft' | 'whatsapp';
export type PaymentProviderKey = 'yoco' | 'peach' | 'ozow' | 'paystack';

export interface OrganisationProfile {
  legalName: string;
  tradingName: string;
  registrationNumber: string;
  vatNumber: string;
  scaleTier: PortfolioScaleTier;
  province: string;
  contactEmail: string;
  contactPhone: string;
  currency: 'ZAR';
}

export interface SetupDepartment {
  id: string;
  name: string;
  summary: string;
  enabled: boolean;
  isCustom?: boolean;
}

export type SetupCapabilityId =
  | 'manage_properties'
  | 'manage_leases'
  | 'reconcile_payments'
  | 'approve_quotes'
  | 'send_notices'
  | 'view_reports'
  | 'manage_team'
  | 'manage_integrations';

export interface SetupCapabilityDef {
  id: SetupCapabilityId;
  label: string;
  shortLabel: string;
}

export interface SetupJobRole {
  id: string;
  name: string;
  description: string;
  approvalLimitZar: number;
  isOwnerRole?: boolean;
  isCustom?: boolean;
  capabilities: SetupCapabilityId[];
}

export interface InvitedEmployee {
  id: string;
  fullName: string;
  email: string;
  departmentId: string;
  roleId: string;
  assignedPropertyIds: string[];
  status: 'Active' | 'Invited';
  invitedAt: string;
}

export interface OAuthIntegrationPref {
  enabledInWorkspace: boolean;
  autoSyncInvoices?: boolean;
  autoSyncReceipts?: boolean;
  incomeAccountCode?: string;
  senderAddress?: string;
  autoRentReminders?: boolean;
  maintenanceUpdates?: boolean;
  calendarSync?: boolean;
}

export interface PaymentProviderPref {
  id: PaymentProviderKey;
  name: string;
  category: string;
  description: string;
  enabled: boolean;
  autoMatchEft: boolean;
  referencePrefix: string;
}

export interface OrgSetupState {
  organisation: OrganisationProfile;
  managementStructure: ManagementStructure;
  departments: SetupDepartment[];
  roles: SetupJobRole[];
  employees: InvitedEmployee[];
  oauthPrefs: Record<OAuthProviderKey, OAuthIntegrationPref>;
  paymentProviders: PaymentProviderPref[];
  completedSteps: SetupStepId[];
  setupPublishedAt: string | null;
}

export interface SetupStepDefinition {
  id: SetupStepId;
  number: number;
  label: string;
  shortLabel: string;
  skippableInSolo: boolean;
}

export const SETUP_STEPS: SetupStepDefinition[] = [
  { id: 'organisation', number: 1, label: 'Register Organisation', shortLabel: 'Organisation', skippableInSolo: false },
  { id: 'properties', number: 2, label: 'Add Properties', shortLabel: 'Properties', skippableInSolo: false },
  { id: 'buildings-units', number: 3, label: 'Buildings & Units', shortLabel: 'Buildings & Units', skippableInSolo: false },
  { id: 'management-model', number: 4, label: 'Management Structure', shortLabel: 'Management Model', skippableInSolo: false },
  { id: 'departments', number: 5, label: 'Departments', shortLabel: 'Departments', skippableInSolo: true },
  { id: 'team-invites', number: 6, label: 'Invite Employees', shortLabel: 'Invite Team', skippableInSolo: true },
  { id: 'job-roles', number: 7, label: 'Assign Job Roles', shortLabel: 'Job Roles', skippableInSolo: true },
  { id: 'permissions', number: 8, label: 'Configure Permissions', shortLabel: 'Permissions', skippableInSolo: true },
  { id: 'integrations', number: 9, label: 'Accounting, Email & Payments', shortLabel: 'Integrations', skippableInSolo: false },
];

export const SETUP_CAPABILITIES: SetupCapabilityDef[] = [
  { id: 'manage_properties', label: 'Manage Properties & Units', shortLabel: 'Properties' },
  { id: 'manage_leases', label: 'Leases & Tenant Onboarding', shortLabel: 'Leasing' },
  { id: 'reconcile_payments', label: 'Match Rent & Bank Deposits', shortLabel: 'Payments' },
  { id: 'approve_quotes', label: 'Approve Maintenance Quotes', shortLabel: 'Quotes' },
  { id: 'send_notices', label: 'Send Resident Notices', shortLabel: 'Notices' },
  { id: 'view_reports', label: 'View Portfolio Reports', shortLabel: 'Reports' },
  { id: 'manage_team', label: 'Invite Team & Edit Roles', shortLabel: 'Team' },
  { id: 'manage_integrations', label: 'Connect Accounting & Email', shortLabel: 'Integrations' },
];

export const SA_PROVINCES = [
  'Gauteng',
  'Western Cape',
  'KwaZulu-Natal',
  'Eastern Cape',
  'Free State',
  'Limpopo',
  'Mpumalanga',
  'North West',
  'Northern Cape',
];

export const LOGIN_GREETINGS = [
  'Welcome!',
  "Let's get started!",
  'Good to see you!',
  "Let's get the job done!",
  'Welcome back!',
] as const;

export function getLoginGreeting(visitIndex: number, firstName?: string): string {
  const safeIndex = Math.abs(visitIndex) % LOGIN_GREETINGS.length;
  const base = LOGIN_GREETINGS[safeIndex];
  if (base === 'Welcome back!' && firstName) {
    return `Welcome back, ${firstName}!`;
  }
  return base;
}

export function createInitialOrgSetupState(enterpriseState: EnterpriseState): OrgSetupState {
  const rootOrg = enterpriseState.organisations[0];
  const propertyIds = enterpriseState.properties.map((p) => p.id);

  return {
    organisation: {
      legalName: rootOrg?.name ?? 'Highveld Residential Group (Pty) Ltd',
      tradingName: 'Highveld Residential Group',
      registrationNumber: rootOrg?.registrationNumber ?? '2018/442819/07',
      vatNumber: '4720289145',
      scaleTier: 'growing',
      province: 'Gauteng',
      contactEmail: 'operations@highveldresidential.co.za',
      contactPhone: '+27 11 482 9100',
      currency: 'ZAR',
    },
    managementStructure: 'small_team',
    departments: [
      { id: 'dept-pm', name: 'Property Management', summary: 'Day-to-day residential portfolio and building oversight.', enabled: true },
      { id: 'dept-finance', name: 'Finance & Collections', summary: 'Rent billing, EFT deposit matching, and accounting sync.', enabled: true },
      { id: 'dept-maint', name: 'Maintenance & Facilities', summary: 'Resident repair requests, contractor quotes, and inspections.', enabled: true },
      { id: 'dept-leasing', name: 'Leasing & Resident Care', summary: 'Applications, lease renewals, and tenant communication.', enabled: true },
      { id: 'dept-ops', name: 'Building Operations', summary: 'On-site supervisors, access control, and compliance checks.', enabled: false },
      { id: 'dept-exec', name: 'Executive & Governance', summary: 'Portfolio reporting, owner approvals, and audit controls.', enabled: false },
    ],
    roles: [
      {
        id: 'role-owner',
        name: 'Organisation Owner',
        description: 'Full administrative control over organisation, team, and connected providers.',
        approvalLimitZar: 500000,
        isOwnerRole: true,
        capabilities: [
          'manage_properties',
          'manage_leases',
          'reconcile_payments',
          'approve_quotes',
          'send_notices',
          'view_reports',
          'manage_team',
          'manage_integrations',
        ],
      },
      {
        id: 'role-pm',
        name: 'Property Manager',
        description: 'Manages assigned residential buildings, leases, notices, and standard repairs.',
        approvalLimitZar: 25000,
        capabilities: [
          'manage_properties',
          'manage_leases',
          'approve_quotes',
          'send_notices',
          'view_reports',
        ],
      },
      {
        id: 'role-finance',
        name: 'Finance Controller',
        description: 'Reconciles rent payments, manages arrears, and syncs accounting ledgers.',
        approvalLimitZar: 75000,
        capabilities: ['reconcile_payments', 'view_reports', 'manage_integrations'],
      },
      {
        id: 'role-maint',
        name: 'Maintenance Coordinator',
        description: 'Logs repairs, obtains contractor quotes, and tracks job completion.',
        approvalLimitZar: 15000,
        capabilities: ['approve_quotes', 'send_notices'],
      },
      {
        id: 'role-supervisor',
        name: 'Building Supervisor',
        description: 'On-site apartment inspections, handovers, and resident escalations.',
        approvalLimitZar: 5000,
        capabilities: ['manage_properties', 'send_notices'],
      },
    ],
    employees: [
      {
        id: 'inv-1',
        fullName: 'Thabo Mokoena',
        email: 'thabo.mokoena@highveldresidential.co.za',
        departmentId: 'dept-pm',
        roleId: 'role-owner',
        assignedPropertyIds: propertyIds,
        status: 'Active',
        invitedAt: '2026-11-01',
      },
      {
        id: 'inv-2',
        fullName: 'Sandile Dlamini',
        email: 'sandile.dlamini@highveldresidential.co.za',
        departmentId: 'dept-pm',
        roleId: 'role-pm',
        assignedPropertyIds: propertyIds.slice(0, 3),
        status: 'Active',
        invitedAt: '2026-11-05',
      },
      {
        id: 'inv-3',
        fullName: 'Annelize Botha',
        email: 'annelize.botha@highveldresidential.co.za',
        departmentId: 'dept-finance',
        roleId: 'role-finance',
        assignedPropertyIds: propertyIds,
        status: 'Active',
        invitedAt: '2026-11-08',
      },
      {
        id: 'inv-4',
        fullName: 'Kagiso Sithole',
        email: 'kagiso.sithole@highveldresidential.co.za',
        departmentId: 'dept-maint',
        roleId: 'role-maint',
        assignedPropertyIds: propertyIds.slice(0, 4),
        status: 'Invited',
        invitedAt: '2026-12-20',
      },
    ],
    oauthPrefs: {
      xero: {
        enabledInWorkspace: false,
        autoSyncInvoices: true,
        autoSyncReceipts: true,
        incomeAccountCode: '4000 - Residential Rent Income',
      },
      sage: {
        enabledInWorkspace: false,
        autoSyncInvoices: true,
        autoSyncReceipts: true,
        incomeAccountCode: '1000 - Rental Revenue (ZAR)',
      },
      microsoft: {
        enabledInWorkspace: false,
        senderAddress: 'operations@highveldresidential.co.za',
        autoRentReminders: true,
        calendarSync: true,
      },
      whatsapp: {
        enabledInWorkspace: false,
        autoRentReminders: true,
        maintenanceUpdates: true,
      },
    },
    paymentProviders: [
      {
        id: 'ozow',
        name: 'Ozow Instant EFT',
        category: 'Instant EFT',
        description: 'Instant South African bank-to-bank rent settlement with unit reference validation.',
        enabled: true,
        autoMatchEft: true,
        referencePrefix: 'LNT-EFT',
      },
      {
        id: 'yoco',
        name: 'Yoco Payments',
        category: 'Card & Payment Links',
        description: 'Send mobile card payment links for deposits, late balances, and application fees.',
        enabled: false,
        autoMatchEft: true,
        referencePrefix: 'LNT-YOC',
      },
      {
        id: 'peach',
        name: 'Peach Payments',
        category: 'Enterprise DebiCheck & Card',
        description: 'Recurring rent debit orders and multi-building settlement routing.',
        enabled: false,
        autoMatchEft: true,
        referencePrefix: 'LNT-PCH',
      },
      {
        id: 'paystack',
        name: 'Paystack South Africa',
        category: 'Automated Rent Links',
        description: 'Automated online checkout links with instant payment notifications.',
        enabled: false,
        autoMatchEft: true,
        referencePrefix: 'LNT-PSK',
      },
    ],
    completedSteps: ['organisation', 'properties', 'buildings-units', 'management-model'],
    setupPublishedAt: null,
  };
}

export function isStepSkipped(
  stepId: SetupStepId,
  managementStructure: ManagementStructure
): boolean {
  if (managementStructure !== 'self_managed') return false;
  const def = SETUP_STEPS.find((s) => s.id === stepId);
  return Boolean(def?.skippableInSolo);
}

export function getSetupProgress(setup: OrgSetupState): {
  completedCount: number;
  activeTotal: number;
  skippedCount: number;
  percent: number;
} {
  const skippedSteps = SETUP_STEPS.filter((s) =>
    isStepSkipped(s.id, setup.managementStructure)
  );
  const activeSteps = SETUP_STEPS.filter(
    (s) => !isStepSkipped(s.id, setup.managementStructure)
  );
  const completedCount = activeSteps.filter((s) =>
    setup.completedSteps.includes(s.id)
  ).length;
  const activeTotal = activeSteps.length;
  const percent = activeTotal > 0 ? Math.round((completedCount / activeTotal) * 100) : 100;
  return {
    completedCount,
    activeTotal,
    skippedCount: skippedSteps.length,
    percent,
  };
}

export function getNextActiveStep(
  currentStepId: SetupStepId,
  managementStructure: ManagementStructure
): SetupStepId | null {
  const idx = SETUP_STEPS.findIndex((s) => s.id === currentStepId);
  if (idx < 0) return null;
  for (let i = idx + 1; i < SETUP_STEPS.length; i++) {
    if (!isStepSkipped(SETUP_STEPS[i].id, managementStructure)) {
      return SETUP_STEPS[i].id;
    }
  }
  return null;
}

export function getPrevActiveStep(
  currentStepId: SetupStepId,
  managementStructure: ManagementStructure
): SetupStepId | null {
  const idx = SETUP_STEPS.findIndex((s) => s.id === currentStepId);
  if (idx <= 0) return null;
  for (let i = idx - 1; i >= 0; i--) {
    if (!isStepSkipped(SETUP_STEPS[i].id, managementStructure)) {
      return SETUP_STEPS[i].id;
    }
  }
  return null;
}

export function markStepCompleted(
  setup: OrgSetupState,
  stepId: SetupStepId
): OrgSetupState {
  if (setup.completedSteps.includes(stepId)) return setup;
  return {
    ...setup,
    completedSteps: [...setup.completedSteps, stepId],
  };
}

export function toggleRoleCapability(
  roles: SetupJobRole[],
  roleId: string,
  capability: SetupCapabilityId
): SetupJobRole[] {
  return roles.map((role) => {
    if (role.id !== roleId) return role;
    // Safeguard: Organisation Owner cannot revoke team or integration administration
    if (
      role.isOwnerRole &&
      (capability === 'manage_team' || capability === 'manage_integrations')
    ) {
      return role;
    }
    const has = role.capabilities.includes(capability);
    return {
      ...role,
      capabilities: has
        ? role.capabilities.filter((c) => c !== capability)
        : [...role.capabilities, capability],
    };
  });
}

export interface BulkUnitSpec {
  propertyId: string;
  buildingId: string;
  startFloor: number;
  floorCount: number;
  unitsPerFloor: number;
  unitType: UnitType;
  monthlyRent: number;
  sqm: number;
  prefix?: string;
}

export function generateBulkUnits(
  spec: BulkUnitSpec,
  existingUnits: Unit[]
): Unit[] {
  const created: Unit[] = [];
  const existingNumbers = new Set(
    existingUnits
      .filter((u) => u.buildingId === spec.buildingId)
      .map((u) => u.unitNumber.toLowerCase())
  );

  const bedrooms =
    spec.unitType === 'Studio'
      ? 0
      : spec.unitType === '1 Bed' || spec.unitType === 'Loft'
      ? 1
      : spec.unitType === '2 Bed'
      ? 2
      : 3;

  const bathrooms = bedrooms >= 2 ? 2 : 1;
  const safeFloors = Math.max(1, Math.min(spec.floorCount, 40));
  const safePerFloor = Math.max(1, Math.min(spec.unitsPerFloor, 20));
  const prefix = (spec.prefix ?? '').trim().toUpperCase();

  for (let f = 0; f < safeFloors; f++) {
    const floor = spec.startFloor + f;
    for (let u = 1; u <= safePerFloor; u++) {
      const code = `${prefix}${floor}${String(u).padStart(2, '0')}`;
      if (existingNumbers.has(code.toLowerCase())) continue;
      existingNumbers.add(code.toLowerCase());
      created.push({
        id: `unit-gen-${spec.buildingId}-${code}-${Date.now()}-${created.length}`,
        unitNumber: code,
        buildingId: spec.buildingId,
        propertyId: spec.propertyId,
        floor,
        unitType: spec.unitType,
        bedrooms,
        bathrooms,
        sqm: Math.max(24, spec.sqm),
        marketRent: Math.max(2500, spec.monthlyRent),
        currentRent: Math.max(2500, spec.monthlyRent),
        status: 'Vacant',
        daysVacant: 0,
      });
    }
  }

  return created;
}

export function addPropertyToEnterprise(
  state: EnterpriseState,
  input: {
    name: string;
    streetAddress: string;
    suburb: string;
    city: string;
    province: string;
    propertyType: Property['propertyType'];
    ownerName: string;
  }
): { nextState: EnterpriseState; createdProperty: Property; createdBuilding: Building } {
  const index = state.properties.length + 1;
  const cityCode = input.city.slice(0, 3).toUpperCase() || 'RSA';
  const propertyId = `prop-custom-${Date.now()}`;
  const createdProperty: Property = {
    id: propertyId,
    code: `PRP-${cityCode}-${String(index).padStart(2, '0')}`,
    name: input.name.trim(),
    organisationId: state.organisations[0]?.id ?? 'org-root',
    region: input.province,
    streetAddress: input.streetAddress.trim(),
    suburb: input.suburb.trim(),
    city: input.city.trim(),
    province: input.province,
    postalCode: '2196',
    propertyType: input.propertyType,
    managerId: state.employees[0]?.id ?? 'emp-exec-1',
    ownerName: input.ownerName.trim() || state.organisations[0]?.name || 'Portfolio Owner',
    yearBuilt: 2024,
    status: 'Active',
  };

  const createdBuilding: Building = {
    id: `bld-custom-${Date.now()}`,
    code: `BLD-${String(state.buildings.length + 1).padStart(2, '0')}A`,
    propertyId,
    name: 'Block A',
    floors: 4,
    unitCount: 0,
    supervisorId: state.employees[0]?.id ?? 'emp-exec-1',
    accessType: 'Biometric & Tag',
    complianceStatus: 'Compliant',
  };

  return {
    createdProperty,
    createdBuilding,
    nextState: {
      ...state,
      properties: [...state.properties, createdProperty],
      buildings: [...state.buildings, createdBuilding],
    },
  };
}
