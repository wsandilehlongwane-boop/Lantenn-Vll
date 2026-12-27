import { ManagementStructure, PortfolioScaleTier } from '../foundation/orgSetup';
import {
  AllOnboardingState,
  BackendRequirementItem,
  EmployeeInvitationRecord,
  EmployeeJourneyData,
  JourneyProgressState,
  JourneyStepMeta,
  OnboardingJourneyId,
  OwnerJourneyData,
  PortfolioRecommendation,
  TenantJourneyData,
  TenantRegistrationRecord,
} from './types';

export const ONBOARDING_STORAGE_KEY = 'lantenn_multi_journey_onboarding_v3';

export const OWNER_STEPS: JourneyStepMeta[] = [
  { id: 'personal-account', number: 1, title: 'Your account' },
  { id: 'organisation-details', number: 2, title: 'Organisation details' },
  { id: 'business-profile', number: 3, title: 'Portfolio size' },
  { id: 'portfolio-team', number: 4, title: 'Property details', optional: true },
  { id: 'review-launch', number: 5, title: 'Review and launch' },
];

export const EMPLOYEE_STEPS: JourneyStepMeta[] = [
  { id: 'accept-invitation', number: 1, title: 'Accept invitation' },
  { id: 'verify-identity', number: 2, title: 'Set up your account' },
  { id: 'confirm-role', number: 3, title: 'Confirm organisation & role' },
  { id: 'enter-workspace', number: 4, title: 'Enter workspace' },
];

export const TENANT_STEPS: JourneyStepMeta[] = [
  { id: 'accept-reference', number: 1, title: 'Enter reference' },
  { id: 'verify-identity', number: 2, title: 'Verify your account' },
  { id: 'confirm-unit', number: 3, title: 'Confirm and link residence' },
  { id: 'enter-portal', number: 4, title: 'Enter resident portal' },
];

export function getStepsForJourney(journeyId: OnboardingJourneyId): JourneyStepMeta[] {
  switch (journeyId) {
    case 'owner':
      return OWNER_STEPS;
    case 'employee':
      return EMPLOYEE_STEPS;
    case 'tenant':
      return TENANT_STEPS;
  }
}

export function getJourneyProgressPercent(
  currentStepIndex: number,
  totalSteps: number
): number {
  const safeTotal = Math.max(1, totalSteps);
  const clamped = Math.min(Math.max(0, currentStepIndex), safeTotal - 1);
  return Math.round(((clamped + 1) / safeTotal) * 100);
}

/**
 * Recommends an operational configuration based on portfolio size tier.
 * 1-50 units: Independent landlord
 * 50-500+ units: Multi-property owner or property group
 */
export function recommendConfigurationForPortfolio(
  scaleTier: PortfolioScaleTier
): PortfolioRecommendation {
  if (scaleTier === 'solo') {
    return {
      scaleTier,
      recommendedStructure: 'self_managed',
      structureLabel: 'Independent landlord (1 – 50 units)',
      recommendedDepartments: ['Buildings', 'Tenants', 'Finance', 'Maintenance'],
      summary: 'Direct owner workspace with optional team configuration deferred until your portfolio grows.',
      allowSkipTeamSetup: true,
    };
  }
  if (scaleTier === 'growing') {
    return {
      scaleTier,
      recommendedStructure: 'small_team',
      structureLabel: 'Multi-property owner or property group (50 – 500+ units)',
      recommendedDepartments: ['Buildings', 'Tenants', 'Finance', 'Maintenance', 'Notices', 'Reports'],
      summary: 'Department-scoped roles with role templates for finance, leasing, and maintenance staff.',
      allowSkipTeamSetup: false,
    };
  }
  return {
    scaleTier,
    recommendedStructure: 'enterprise',
    structureLabel: 'Multi-property owner or property group (50 – 500+ units)',
    recommendedDepartments: ['Buildings', 'Tenants', 'Finance', 'Maintenance', 'Notices', 'Reports'],
    summary: 'Multi-building governance with regional property scoping, approval limits, and custom departments.',
    allowSkipTeamSetup: false,
  };
}

/**
 * Seeded invitation records using the initials + 4-digit code format (e.g. TM-4821).
 */
export const PREVIEW_EMPLOYEE_INVITATIONS: EmployeeInvitationRecord[] = [
  {
    code: 'TM-4821',
    organisationName: 'Highveld Residential Group',
    organisationProvince: 'Gauteng',
    invitedBy: 'Thabo Mokoena (Organisation Owner)',
    invitedAt: '2026-12-24',
    employeeName: 'Thabo Mthembu',
    workEmail: 'thabo.mthembu@highveldresidential.co.za',
    departmentId: 'dept-finance',
    departmentName: 'Finance',
    jobPosition: 'Credit Controller',
    accessTemplateId: 'tpl-credit-controller',
    accessTemplateName: 'Credit Controller — Standard',
    assignedPropertyIds: ['prop-houghton'],
    assignedPropertyNames: ['The Houghton Residences'],
    approvalLimitZar: 50000,
    permissions: ['reconcile_payments', 'send_notices', 'view_reports'],
    responsibilities: [
      'Match incoming EFT rent deposits for assigned residential buildings',
      'Monitor overdue accounts and issue approved rent reminders',
      'Prepare monthly collection and arrears statements',
    ],
    linkedManagedEmployeeId: 'emp-credit-1',
  },
  {
    code: 'KS-3109',
    organisationName: 'Highveld Residential Group',
    organisationProvince: 'Gauteng',
    invitedBy: 'Thabo Mokoena (Organisation Owner)',
    invitedAt: '2026-12-22',
    employeeName: 'Kagiso Sithole',
    workEmail: 'kagiso.sithole@highveldresidential.co.za',
    departmentId: 'dept-maintenance',
    departmentName: 'Maintenance',
    jobPosition: 'Maintenance Coordinator',
    accessTemplateId: 'tpl-maintenance',
    accessTemplateName: 'Maintenance Coordinator — Standard',
    assignedPropertyIds: [],
    assignedPropertyNames: ['All 6 Residential Buildings'],
    approvalLimitZar: 15000,
    permissions: ['approve_quotes', 'send_notices', 'view_reports'],
    responsibilities: [
      'Triage logged apartment repair tickets by age and urgency',
      'Request and approve contractor quotes up to R15,000',
      'Keep residents updated on scheduled repair attendance',
    ],
    linkedManagedEmployeeId: 'emp-maint-1',
  },
];

/**
 * Resident registration records covering both existing residents (signed lease)
 * and new residents (lease pending signature).
 */
export const PREVIEW_TENANT_REFERENCES: TenantRegistrationRecord[] = [
  {
    referenceCode: 'LN-4021',
    leaseNumber: 'LSE-2026-0402',
    leaseStatus: 'signed',
    organisationName: 'Highveld Residential Group',
    propertyName: 'The Houghton Residences',
    buildingName: 'Block A',
    unitNumber: '402',
    floor: 4,
    unitType: '2 Bed Apartment',
    streetAddress: '18 Osborn Road',
    suburb: 'Houghton Estate',
    city: 'Johannesburg',
    monthlyRentZar: 14500,
    depositHeldZar: 21750,
    leaseStart: '2026-03-01',
    leaseEnd: '2027-02-28',
    dueDayOfMonth: 1,
    currentBalanceZar: 0,
    tenantName: 'Lerato Ndlovu',
    tenantEmail: 'lerato.ndlovu@example.co.za',
    tenantPhone: '+27 82 614 3920',
  },
  {
    referenceCode: 'DM-2084',
    leaseNumber: 'LSE-2026-0208',
    leaseStatus: 'pending_signature',
    organisationName: 'Highveld Residential Group',
    propertyName: 'Claremont Quarter',
    buildingName: 'North Wing',
    unitNumber: '208',
    floor: 2,
    unitType: '1 Bed Apartment',
    streetAddress: '44 Imam Haron Road',
    suburb: 'Claremont',
    city: 'Cape Town',
    monthlyRentZar: 11800,
    depositHeldZar: 17700,
    leaseStart: '2026-06-01',
    leaseEnd: '2027-05-31',
    dueDayOfMonth: 1,
    currentBalanceZar: 0,
    tenantName: 'Daniel Meyer',
    tenantEmail: 'daniel.meyer@example.co.za',
    tenantPhone: '+27 83 402 8814',
  },
];

const INITIALS_CODE_PATTERN = /^([A-Z]{2,3})-?(\d{4})$/;

export function lookupEmployeeInvitation(code: string): EmployeeInvitationRecord | null {
  const normalized = code.trim().toUpperCase().replace(/\s+/g, '');
  if (!normalized) return null;

  const match = normalized.match(INITIALS_CODE_PATTERN);
  if (!match) return null;

  const formattedCode = `${match[1]}-${match[2]}`;
  const seeded = PREVIEW_EMPLOYEE_INVITATIONS.find(
    (inv) => inv.code.toUpperCase() === formattedCode
  );
  if (seeded) return seeded;

  // Support any valid initials + 4-digit invitation code cleanly
  const initials = match[1];
  const digits = match[2];
  return {
    code: formattedCode,
    organisationName: 'Highveld Residential Group',
    organisationProvince: 'Gauteng',
    invitedBy: 'Organisation Owner',
    invitedAt: '2026-12-25',
    employeeName: `Team Member (${initials})`,
    workEmail: `${initials.toLowerCase()}.${digits}@highveldresidential.co.za`,
    departmentId: 'dept-finance',
    departmentName: 'Operations',
    jobPosition: 'Property Coordinator',
    accessTemplateId: 'tpl-operations',
    accessTemplateName: 'Operations — Standard',
    assignedPropertyIds: ['prop-houghton'],
    assignedPropertyNames: ['The Houghton Residences'],
    approvalLimitZar: 15000,
    permissions: ['send_notices', 'view_reports'],
    responsibilities: [
      'Coordinate resident communications and unit onboarding',
      'Track scheduled building inspections and notices',
    ],
  };
}

export function lookupTenantReference(reference: string): TenantRegistrationRecord | null {
  const normalized = reference.trim().toUpperCase().replace(/\s+/g, '');
  if (!normalized) return null;

  const seededByLegacy = PREVIEW_TENANT_REFERENCES.find(
    (rec) =>
      rec.referenceCode.toUpperCase() === normalized ||
      rec.leaseNumber.toUpperCase() === normalized ||
      (normalized === 'TEN-HV-402' && rec.unitNumber === '402') ||
      (normalized === 'TEN-CL-208' && rec.unitNumber === '208')
  );
  if (seededByLegacy) return seededByLegacy;

  const match = normalized.match(INITIALS_CODE_PATTERN);
  if (!match) return null;

  const formattedCode = `${match[1]}-${match[2]}`;
  const seededByInitials = PREVIEW_TENANT_REFERENCES.find(
    (rec) => rec.referenceCode.toUpperCase() === formattedCode
  );
  if (seededByInitials) return seededByInitials;

  // Resolve other valid initials + 4-digit references as a new resident awaiting lease signature
  const initials = match[1];
  const digits = match[2];
  return {
    referenceCode: formattedCode,
    leaseNumber: `LSE-2026-${digits}`,
    leaseStatus: 'pending_signature',
    organisationName: 'Highveld Residential Group',
    propertyName: 'Claremont Quarter',
    buildingName: 'North Wing',
    unitNumber: digits.slice(-3),
    floor: Math.max(1, Number(digits[0]) % 5 || 2),
    unitType: '2 Bed Apartment',
    streetAddress: '44 Imam Haron Road',
    suburb: 'Claremont',
    city: 'Cape Town',
    monthlyRentZar: 12500,
    depositHeldZar: 18750,
    leaseStart: '2027-01-01',
    leaseEnd: '2027-12-31',
    dueDayOfMonth: 1,
    currentBalanceZar: 0,
    tenantName: '',
    tenantEmail: `${initials.toLowerCase()}@example.co.za`,
    tenantPhone: '+27 82 000 0000',
  };
}

export const BACKEND_REQUIREMENTS: BackendRequirementItem[] = [
  {
    id: 'be-auth',
    area: 'Authentication & Identity',
    journeyScope: 'Shared platform',
    requirement: 'Account creation, password hashing, session issuance, and email/SMS OTP verification.',
    currentBehaviour: 'Validated locally in browser state; credentials are not sent to an auth server yet.',
  },
  {
    id: 'be-org-provisioning',
    area: 'Organisation & Portfolio Persistence',
    journeyScope: 'Organisation Owner',
    requirement: 'Persist organisation profile, property hierarchy, and initial department settings in a database.',
    currentBehaviour: 'Saved in browser storage so onboarding progress can be resumed locally.',
  },
  {
    id: 'be-employee-invites',
    area: 'Invitation Tokens & Server-Enforced RBAC',
    journeyScope: 'Employee',
    requirement: 'Signed single-use invitation links, server-side role binding, and API permission enforcement.',
    currentBehaviour: 'Preview invitation codes demonstrate read-only role review; live token dispatch pending.',
  },
  {
    id: 'be-tenancy-linking',
    area: 'Tenancy Verification & Scoped Tenant API',
    journeyScope: 'Tenant',
    requirement: 'Verify lease reference against landlord ledger and issue tenancy-scoped access tokens.',
    currentBehaviour: 'Preview tenancy references demonstrate strict single-unit linking; live KYC/ledger API pending.',
  },
];

export function createInitialOnboardingState(): AllOnboardingState {
  const defaultRec = recommendConfigurationForPortfolio('solo');

  const ownerData: OwnerJourneyData = {
    account: {
      fullName: '',
      email: '',
      mobilePhone: '',
      jobTitle: 'Organisation Owner',
      passwordConfigured: false,
      identityVerified: false,
    },
    organisation: {
      tradingName: '',
      legalName: '',
      registrationNumber: '',
      province: 'Gauteng',
      contactEmail: '',
      contactPhone: '',
    },
    businessProfile: {
      scaleTier: 'solo',
      estimatedUnits: 12,
      propertyFocus: 'Residential Apartments',
      acceptedRecommendation: true,
    },
    portfolioSetup: {
      properties: [],
      deferredToLater: false,
    },
    managementConfig: {
      managementStructure: defaultRec.recommendedStructure,
      enabledDepartments: [...defaultRec.recommendedDepartments],
      customDepartments: [],
      pendingInvites: [],
      deferredToLater: false,
    },
  };

  const employeeData: EmployeeJourneyData = {
    invitationCode: '',
    acceptedInvitation: null,
    verification: {
      mobilePhone: '',
      otpCode: '',
      otpVerified: true,
      passwordConfigured: false,
    },
    organisationConfirmed: false,
    roleReviewed: false,
    profile: {
      preferredName: '',
      workPhone: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      notificationPreference: 'Email and in-app',
      deferredToLater: false,
    },
  };

  const tenantData: TenantJourneyData = {
    registrationReference: '',
    matchedRecord: null,
    verification: {
      fullName: '',
      idLastFour: '',
      email: '',
      mobilePhone: '',
      otpCode: '',
      otpVerified: true,
      passwordConfigured: false,
    },
    leaseDocument: {
      idNumber: '',
      emergencyContact: '',
      signed: false,
      signedAt: null,
      signerName: '',
      signatureDataUrl: null,
    },
    unitConfirmed: false,
    tenancyLinked: false,
    profile: {
      statementChannel: 'Email',
      emergencyContactName: '',
      emergencyContactPhone: '',
      parkingBayNote: '',
      deferredToLater: false,
    },
  };

  return {
    activeJourney: null,
    owner: {
      journeyId: 'owner',
      started: false,
      currentStepIndex: 0,
      completedStepIds: [],
      skippedStepIds: [],
      completedAt: null,
      updatedAt: null,
      data: ownerData,
    },
    employee: {
      journeyId: 'employee',
      started: false,
      currentStepIndex: 0,
      completedStepIds: [],
      skippedStepIds: [],
      completedAt: null,
      updatedAt: null,
      data: employeeData,
    },
    tenant: {
      journeyId: 'tenant',
      started: false,
      currentStepIndex: 0,
      completedStepIds: [],
      skippedStepIds: [],
      completedAt: null,
      updatedAt: null,
      data: tenantData,
    },
  };
}

export function validateOwnerStep(stepIndex: number, data: OwnerJourneyData): string | null {
  if (stepIndex === 0) {
    if (!data.account.fullName.trim()) return 'Enter your full name.';
    if (!data.account.email.trim() || !data.account.email.includes('@')) {
      return 'Enter a valid work email address.';
    }
    if (!data.account.passwordConfigured) return 'Set a password (minimum 8 characters).';
    return null;
  }
  if (stepIndex === 1) {
    if (!data.organisation.tradingName.trim()) return 'Enter your organisation name.';
    return null;
  }
  if (stepIndex === 2) {
    if (!data.businessProfile.scaleTier) return 'Select your portfolio size.';
    return null;
  }
  // Step 4 (property details) is optional
  return null;
}

export function validateEmployeeStep(stepIndex: number, data: EmployeeJourneyData): string | null {
  if (stepIndex === 0) {
    if (!data.acceptedInvitation) {
      return 'Enter your initials followed by a 4-digit invitation code (e.g. TM-4821) and click Verify.';
    }
    return null;
  }
  if (stepIndex === 1) {
    if (!data.verification.mobilePhone.trim()) return 'Enter your mobile number.';
    if (!data.verification.passwordConfigured) return 'Set a password (minimum 8 characters).';
    return null;
  }
  if (stepIndex === 2) {
    if (!data.organisationConfirmed || !data.roleReviewed) {
      return 'Confirm your organisation and assigned role to continue.';
    }
    return null;
  }
  return null;
}

export function validateTenantStep(stepIndex: number, data: TenantJourneyData): string | null {
  if (stepIndex === 0) {
    if (!data.matchedRecord) {
      return 'Enter your initials and 4-digit reference code (e.g. LN-4021) and click Verify.';
    }
    return null;
  }
  if (stepIndex === 1) {
    if (!data.verification.fullName.trim()) return 'Enter your full name.';
    if (!data.verification.email.trim() || !data.verification.email.includes('@')) {
      return 'Enter a valid email address.';
    }
    if (!data.verification.passwordConfigured) return 'Set a password (minimum 8 characters).';
    return null;
  }
  if (stepIndex === 2) {
    if (
      data.matchedRecord?.leaseStatus === 'pending_signature' &&
      !data.leaseDocument.signed
    ) {
      return 'View and sign your lease agreement before continuing.';
    }
    if (!data.unitConfirmed || !data.tenancyLinked) {
      return 'Confirm and link your residence to continue.';
    }
    return null;
  }
  return null;
}

export function validateSignInCredentials(email: string, password: string): string | null {
  const trimmedEmail = email.trim();
  if (!trimmedEmail || !trimmedEmail.includes('@')) {
    return 'Enter a valid email address.';
  }
  if (password.trim().length < 6) {
    return 'Enter your password.';
  }
  return null;
}

export function hasCompletedAnyOnboarding(state: AllOnboardingState): boolean {
  return Boolean(
    state.owner.completedAt || state.employee.completedAt || state.tenant.completedAt
  );
}

export function advanceJourneyStep<TData>(
  progress: JourneyProgressState<TData>,
  steps: JourneyStepMeta[],
  options?: { skipped?: boolean }
): JourneyProgressState<TData> {
  const currentStep = steps[progress.currentStepIndex];
  const isSkipped = Boolean(options?.skipped && currentStep?.optional);
  const nextIndex = Math.min(steps.length - 1, progress.currentStepIndex + 1);

  const completedStepIds = currentStep
    ? isSkipped
      ? progress.completedStepIds.filter((id) => id !== currentStep.id)
      : progress.completedStepIds.includes(currentStep.id)
      ? progress.completedStepIds
      : [...progress.completedStepIds, currentStep.id]
    : progress.completedStepIds;

  const skippedStepIds = currentStep
    ? isSkipped
      ? progress.skippedStepIds.includes(currentStep.id)
        ? progress.skippedStepIds
        : [...progress.skippedStepIds, currentStep.id]
      : progress.skippedStepIds.filter((id) => id !== currentStep.id)
    : progress.skippedStepIds;

  return {
    ...progress,
    started: true,
    currentStepIndex: nextIndex,
    completedStepIds,
    skippedStepIds,
    updatedAt: new Date().toISOString(),
  };
}

export function stepBackJourney<TData>(
  progress: JourneyProgressState<TData>
): JourneyProgressState<TData> {
  return {
    ...progress,
    currentStepIndex: Math.max(0, progress.currentStepIndex - 1),
    updatedAt: new Date().toISOString(),
  };
}

export function completeJourney<TData>(
  progress: JourneyProgressState<TData>,
  steps: JourneyStepMeta[]
): JourneyProgressState<TData> {
  const lastStep = steps[steps.length - 1];
  const completedStepIds =
    lastStep && !progress.completedStepIds.includes(lastStep.id)
      ? [...progress.completedStepIds, lastStep.id]
      : progress.completedStepIds;
  const now = new Date().toISOString();
  return {
    ...progress,
    started: true,
    completedStepIds,
    completedAt: now,
    updatedAt: now,
  };
}

export function applyPortfolioScaleRecommendation(
  data: OwnerJourneyData,
  scaleTier: PortfolioScaleTier
): OwnerJourneyData {
  const rec = recommendConfigurationForPortfolio(scaleTier);
  const estimatedUnits = scaleTier === 'solo' ? 12 : scaleTier === 'growing' ? 60 : 240;
  return {
    ...data,
    businessProfile: {
      ...data.businessProfile,
      scaleTier,
      estimatedUnits,
      acceptedRecommendation: true,
    },
    managementConfig: {
      ...data.managementConfig,
      managementStructure: rec.recommendedStructure,
      enabledDepartments: [...rec.recommendedDepartments],
    },
  };
}

export function getResumeSummary(
  progress: JourneyProgressState<unknown>,
  steps: JourneyStepMeta[]
): {
  canResume: boolean;
  isCompleted: boolean;
  stepNumber: number;
  totalSteps: number;
  skippedCount: number;
} {
  const totalSteps = steps.length;
  const stepNumber = Math.min(totalSteps, progress.currentStepIndex + 1);
  return {
    canResume: progress.started && !progress.completedAt,
    isCompleted: Boolean(progress.completedAt),
    stepNumber,
    totalSteps,
    skippedCount: progress.skippedStepIds.length,
  };
}

export function loadOnboardingState(): AllOnboardingState {
  const initial = createInitialOnboardingState();
  if (typeof window === 'undefined') return initial;
  try {
    const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return initial;
    const parsed = JSON.parse(raw) as Partial<AllOnboardingState>;
    return {
      activeJourney: parsed.activeJourney ?? null,
      owner: parsed.owner
        ? {
            ...initial.owner,
            ...parsed.owner,
            data: {
              ...initial.owner.data,
              ...(parsed.owner.data ?? {}),
              account: {
                ...initial.owner.data.account,
                ...(parsed.owner.data?.account ?? {}),
              },
              organisation: {
                ...initial.owner.data.organisation,
                ...(parsed.owner.data?.organisation ?? {}),
              },
              businessProfile: {
                ...initial.owner.data.businessProfile,
                ...(parsed.owner.data?.businessProfile ?? {}),
              },
              portfolioSetup: {
                ...initial.owner.data.portfolioSetup,
                ...(parsed.owner.data?.portfolioSetup ?? {}),
              },
              managementConfig: {
                ...initial.owner.data.managementConfig,
                ...(parsed.owner.data?.managementConfig ?? {}),
              },
            },
          }
        : initial.owner,
      employee: parsed.employee
        ? {
            ...initial.employee,
            ...parsed.employee,
            data: {
              ...initial.employee.data,
              ...(parsed.employee.data ?? {}),
              verification: {
                ...initial.employee.data.verification,
                ...(parsed.employee.data?.verification ?? {}),
              },
              profile: {
                ...initial.employee.data.profile,
                ...(parsed.employee.data?.profile ?? {}),
              },
            },
          }
        : initial.employee,
      tenant: parsed.tenant
        ? {
            ...initial.tenant,
            ...parsed.tenant,
            data: {
              ...initial.tenant.data,
              ...(parsed.tenant.data ?? {}),
              verification: {
                ...initial.tenant.data.verification,
                ...(parsed.tenant.data?.verification ?? {}),
              },
              leaseDocument: {
                ...initial.tenant.data.leaseDocument,
                ...(parsed.tenant.data?.leaseDocument ?? {}),
              },
              profile: {
                ...initial.tenant.data.profile,
                ...(parsed.tenant.data?.profile ?? {}),
              },
            },
          }
        : initial.tenant,
    };
  } catch {
    return initial;
  }
}

export function saveOnboardingState(state: AllOnboardingState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatManagementStructureLabel(structure: ManagementStructure): string {
  if (structure === 'self_managed') return 'Self-managed landlord';
  if (structure === 'small_team') return 'Property management team';
  return 'Enterprise property group';
}
