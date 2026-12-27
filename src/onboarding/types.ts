import { ManagementStructure, PortfolioScaleTier, SetupCapabilityId } from '../foundation/orgSetup';

export type OnboardingJourneyId = 'owner' | 'employee' | 'tenant';

export interface JourneyStepMeta {
  id: string;
  number: number;
  title: string;
  optional?: boolean;
}

/**
 * Shared platform account profile model used across all three journeys.
 * Authentication credentials and verification codes are captured in UI state
 * and explicitly flagged for backend identity service persistence.
 */
export interface SharedUserProfile {
  fullName: string;
  email: string;
  mobilePhone: string;
  passwordConfigured: boolean;
  identityVerified: boolean;
}

export interface PortfolioRecommendation {
  scaleTier: PortfolioScaleTier;
  recommendedStructure: ManagementStructure;
  structureLabel: string;
  recommendedDepartments: string[];
  summary: string;
  allowSkipTeamSetup: boolean;
}

export interface OwnerPortfolioPropertyDraft {
  id: string;
  name: string;
  propertyType: string;
  suburb: string;
  city: string;
  province: string;
  buildingCount: number;
  unitCount: number;
}

export interface OwnerPendingInviteDraft {
  id: string;
  fullName: string;
  email: string;
  department: string;
  jobPosition: string;
}

export interface OwnerJourneyData {
  account: SharedUserProfile & {
    jobTitle: string;
  };
  organisation: {
    tradingName: string;
    legalName: string;
    registrationNumber: string;
    province: string;
    contactEmail: string;
    contactPhone: string;
  };
  businessProfile: {
    scaleTier: PortfolioScaleTier;
    estimatedUnits: number;
    propertyFocus: 'Residential Apartments' | 'Mixed-Use Residential' | 'Student & Co-Living';
    acceptedRecommendation: boolean;
  };
  portfolioSetup: {
    properties: OwnerPortfolioPropertyDraft[];
    deferredToLater: boolean;
  };
  managementConfig: {
    managementStructure: ManagementStructure;
    enabledDepartments: string[];
    customDepartments: string[];
    pendingInvites: OwnerPendingInviteDraft[];
    deferredToLater: boolean;
  };
}

export interface EmployeeInvitationRecord {
  code: string;
  organisationName: string;
  organisationProvince: string;
  invitedBy: string;
  invitedAt: string;
  employeeName: string;
  workEmail: string;
  departmentId: string;
  departmentName: string;
  jobPosition: string;
  accessTemplateId: string;
  accessTemplateName: string;
  assignedPropertyIds: string[];
  assignedPropertyNames: string[];
  approvalLimitZar: number;
  permissions: SetupCapabilityId[];
  responsibilities: string[];
  linkedManagedEmployeeId?: string;
}

export interface EmployeeJourneyData {
  invitationCode: string;
  acceptedInvitation: EmployeeInvitationRecord | null;
  verification: {
    mobilePhone: string;
    otpCode: string;
    otpVerified: boolean;
    passwordConfigured: boolean;
  };
  organisationConfirmed: boolean;
  roleReviewed: boolean;
  profile: {
    preferredName: string;
    workPhone: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
    notificationPreference: 'Email and in-app' | 'In-app only' | 'Email only';
    deferredToLater: boolean;
  };
}

export interface TenantRegistrationRecord {
  referenceCode: string;
  leaseNumber: string;
  leaseStatus: 'signed' | 'pending_signature';
  organisationName: string;
  propertyName: string;
  buildingName: string;
  unitNumber: string;
  floor: number;
  unitType: string;
  streetAddress: string;
  suburb: string;
  city: string;
  monthlyRentZar: number;
  depositHeldZar: number;
  leaseStart: string;
  leaseEnd: string;
  dueDayOfMonth: number;
  currentBalanceZar: number;
  tenantName: string;
  tenantEmail: string;
  tenantPhone: string;
}

export interface TenantLeaseDocumentState {
  idNumber: string;
  emergencyContact: string;
  signed: boolean;
  signedAt: string | null;
  signerName: string;
  signatureDataUrl: string | null;
}

export interface TenantJourneyData {
  registrationReference: string;
  matchedRecord: TenantRegistrationRecord | null;
  verification: {
    fullName: string;
    idLastFour: string;
    email: string;
    mobilePhone: string;
    otpCode: string;
    otpVerified: boolean;
    passwordConfigured: boolean;
  };
  leaseDocument: TenantLeaseDocumentState;
  unitConfirmed: boolean;
  tenancyLinked: boolean;
  profile: {
    statementChannel: 'Email' | 'WhatsApp and Email' | 'Portal only';
    emergencyContactName: string;
    emergencyContactPhone: string;
    parkingBayNote: string;
    deferredToLater: boolean;
  };
}

export interface JourneyProgressState<TData> {
  journeyId: OnboardingJourneyId;
  started: boolean;
  currentStepIndex: number;
  completedStepIds: string[];
  skippedStepIds: string[];
  completedAt: string | null;
  updatedAt: string | null;
  data: TData;
}

export interface AllOnboardingState {
  activeJourney: OnboardingJourneyId | null;
  owner: JourneyProgressState<OwnerJourneyData>;
  employee: JourneyProgressState<EmployeeJourneyData>;
  tenant: JourneyProgressState<TenantJourneyData>;
}

export interface BackendRequirementItem {
  id: string;
  area: string;
  journeyScope: 'Shared platform' | 'Organisation Owner' | 'Employee' | 'Tenant';
  requirement: string;
  currentBehaviour: string;
}
