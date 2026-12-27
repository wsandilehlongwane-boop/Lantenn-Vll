export type RoleId =
  | 'portfolio_executive'
  | 'finance_manager'
  | 'property_manager'
  | 'maintenance_manager'
  | 'building_supervisor'
  | 'administrator'
  | 'external_contractor'
  | 'property_owner';

export type NavGroupId =
  | 'home'
  | 'my-work'
  | 'properties'
  | 'tenants'
  | 'leasing'
  | 'finance'
  | 'maintenance'
  | 'announcements'
  | 'analytics'
  | 'administration';

export type PageId =
  // Home & Workspace
  | 'home-dashboard'
  | 'my-tasks'
  | 'task-details'
  | 'my-approvals'
  | 'notifications'
  | 'calendar'
  | 'announcements'
  // Properties
  | 'property-overview'
  | 'property-register'
  | 'property-profile'
  | 'building-management'
  | 'unit-register'
  | 'unit-profile'
  | 'inspections'
  | 'inspection-details'
  | 'property-documents'
  // Tenants
  | 'tenant-directory'
  | 'tenant-profile'
  | 'tenant-onboarding'
  | 'tenant-applications'
  | 'tenant-communication'
  | 'complaints-queries'
  | 'tenant-portal'
  // Leasing
  | 'lease-register'
  | 'create-lease'
  | 'lease-profile'
  | 'lease-renewals'
  | 'rental-escalations'
  | 'move-in-out'
  | 'deposit-management'
  // Finance
  | 'finance-overview'
  | 'rental-income'
  | 'payment-register'
  | 'reconciliation-centre'
  | 'arrears-management'
  | 'tenant-statements'
  | 'deposit-ledger'
  | 'expenses'
  | 'budgets'
  | 'financial-reports'
  // Maintenance
  | 'maintenance-overview'
  | 'work-order-register'
  | 'work-order-details'
  | 'contractor-directory'
  | 'contractor-profile'
  | 'quotations-approvals'
  | 'preventative-maintenance'
  | 'asset-register'
  | 'maintenance-reports'
  // Analytics
  | 'analytics-overview'
  | 'revenue-intelligence'
  | 'occupancy-intelligence'
  | 'maintenance-intelligence'
  | 'tenant-intelligence'
  | 'operational-intelligence'
  | 'property-benchmarking'
  | 'forecasting'
  | 'opportunity-centre'
  // Administration
  | 'user-management'
  | 'roles-permissions'
  | 'organisation-structure'
  | 'approval-workflows'
  | 'audit-trail'
  | 'compliance-centre'
  | 'integrations'
  | 'system-settings';

export type PermissionKey =
  | 'view_portfolio_financials'
  | 'reconcile_payments'
  | 'approve_quotations'
  | 'approve_leases'
  | 'create_records'
  | 'view_tenant_pii'
  | 'manage_maintenance'
  | 'submit_contractor_quotes'
  | 'view_analytics'
  | 'manage_admin'
  | 'export_reports';

export interface RoleDefinition {
  id: RoleId;
  name: string;
  description: string;
  scopeSummary: string;
  permissions: PermissionKey[];
  allowedGroups: NavGroupId[];
}

export interface Organisation {
  id: string;
  name: string;
  region: string;
  registrationNumber: string;
  isDemo: boolean;
  currency: 'ZAR';
  parentId?: string;
}

export interface Employee {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  title: string;
  department: 'Executive' | 'Property Management' | 'Finance & Admin' | 'Maintenance' | 'Operations' | 'External';
  roleId: RoleId;
  organisationId: string;
  status: 'Active' | 'On Leave' | 'Inactive';
  assignedPropertyIds: string[];
  contractorId?: string;
  ownerPropertyIds?: string[];
  approvalLimitZar?: number;
}

export interface Property {
  id: string;
  code: string;
  name: string;
  organisationId: string;
  region: string;
  streetAddress: string;
  suburb: string;
  city: string;
  province: string;
  postalCode: string;
  propertyType: 'Residential Complex' | 'High-Rise Apartments' | 'Mixed-Use Residential' | 'Urban Precinct';
  managerId: string;
  ownerName: string;
  yearBuilt: number;
  status: 'Active' | 'Refurbishment' | 'Onboarding';
}

export interface Building {
  id: string;
  code: string;
  propertyId: string;
  name: string;
  floors: number;
  unitCount: number;
  supervisorId: string;
  accessType: 'Biometric & Tag' | '24h Guarded Gate' | 'Smart Intercom';
  complianceStatus: 'Compliant' | 'Renewal Due' | 'Action Required';
}

export type UnitType = 'Studio' | '1 Bed' | '2 Bed' | '3 Bed' | 'Loft';
export type UnitStatus = 'Occupied' | 'Vacant' | 'Notice Given' | 'Under Maintenance';

export interface Unit {
  id: string;
  unitNumber: string;
  buildingId: string;
  propertyId: string;
  floor: number;
  unitType: UnitType;
  bedrooms: number;
  bathrooms: number;
  sqm: number;
  marketRent: number;
  currentRent: number;
  status: UnitStatus;
  currentTenantId?: string;
  currentLeaseId?: string;
  daysVacant: number;
}

export type TenantStatus = 'Active' | 'Notice' | 'Past' | 'Applicant';

export interface Tenant {
  id: string;
  accountCode: string;
  fullName: string;
  email: string;
  phone: string;
  idNumberMasked: string;
  employer: string;
  emergencyContact: string;
  status: TenantStatus;
  currentUnitId?: string;
  currentPropertyId?: string;
  currentBuildingId?: string;
  moveInDate: string;
  moveOutDate?: string;
  paymentRating: 'Excellent' | 'Good' | 'Watch' | 'High Risk';
  accountBalance: number; // positive = owes arrears, 0 = current, negative = credit
  arrearsDays: number;
}

export type LeaseStatus = 'Active' | 'Expiring Soon' | 'Renewal Offered' | 'Pending Signature' | 'Expired' | 'Terminated';

export interface Lease {
  id: string;
  leaseNumber: string;
  unitId: string;
  buildingId: string;
  propertyId: string;
  tenantId: string;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  depositAmount: number;
  escalationRatePct: number;
  nextEscalationDate: string;
  status: LeaseStatus;
  signingMethod: 'Manual Signed Copy' | 'E-Sign Not Connected (Draft)';
  renewalStatus: 'Not Due' | 'Offer Pending' | 'Offer Sent' | 'Accepted' | 'Declined';
  moveInInspectionId?: string;
  moveOutInspectionId?: string;
}

export interface RentalCharge {
  id: string;
  leaseId: string;
  tenantId: string;
  unitId: string;
  propertyId: string;
  billingMonth: string; // YYYY-MM
  dueDate: string;
  category: 'Monthly Rent' | 'Utilities Recovery' | 'Parking' | 'Late Fee';
  amountDue: number;
  amountAllocated: number;
  status: 'Paid' | 'Partially Paid' | 'Overdue' | 'Due';
}

export type PaymentSettlementStatus =
  | 'Settled & Confirmed'
  | 'Pending Bank Settlement'
  | 'Unallocated'
  | 'Failed / Returned'
  | 'Exception Logged';

export interface Payment {
  id: string;
  reference: string;
  bankReference: string;
  tenantId?: string;
  propertyId?: string;
  unitId?: string;
  receivedDate: string;
  amount: number;
  allocatedAmount: number;
  method: 'EFT' | 'Debit Order' | 'Instant EFT' | 'Bank Deposit';
  settlementStatus: PaymentSettlementStatus;
  settlementConfirmedAt?: string;
  settlementConfirmedBy?: string;
  exceptionReason?: string;
}

export interface PaymentAllocation {
  id: string;
  paymentId: string;
  chargeId: string;
  tenantId: string;
  amount: number;
  allocatedAt: string;
  allocatedBy: string;
  notes?: string;
}

export interface DepositRecord {
  id: string;
  leaseId: string;
  tenantId: string;
  unitId: string;
  propertyId: string;
  principalAmount: number;
  accruedInterest: number;
  trustAccountRef: string;
  status: 'Held in Trust' | 'Pending Refund' | 'Refunded' | 'Deduction Approved';
  lastInterestCalcDate: string;
}

export interface Supplier {
  id: string;
  name: string;
  category: string;
  vatNumber: string;
  bankDetailsMasked: string;
  status: 'Approved' | 'Pending Review';
}

export interface Expense {
  id: string;
  invoiceNumber: string;
  propertyId: string;
  buildingId?: string;
  supplierId: string;
  supplierName: string;
  category: 'Maintenance' | 'Municipal Rates' | 'Security' | 'Cleaning' | 'Insurance' | 'Utilities' | 'Management';
  description: string;
  invoiceDate: string;
  dueDate: string;
  amount: number;
  status: 'Paid' | 'Approved' | 'Pending Approval' | 'Disputed';
  workOrderId?: string;
}

export interface BudgetLine {
  id: string;
  propertyId: string;
  fiscalYear: string;
  category: 'Rental Income' | 'Maintenance' | 'Security & Cleaning' | 'Municipal & Utilities' | 'Insurance & Compliance';
  annualBudget: number;
  ytdBudget: number;
  ytdActual: number;
}

export type TradeCategory =
  | 'Plumbing'
  | 'Electrical'
  | 'HVAC'
  | 'Lifts & Access'
  | 'Carpentry & Glazing'
  | 'Waterproofing'
  | 'Painting & General'
  | 'Fire & Safety';

export interface Contractor {
  id: string;
  code: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  trades: TradeCategory[];
  regions: string[];
  beeLevel: string;
  complianceVerified: boolean;
  insuranceExpiry: string;
  completedJobs: number;
  avgResolutionHours: number;
  slaCompliancePct: number;
  rating: number;
  status: 'Approved' | 'Preferred' | 'Suspended';
}

export type WorkOrderPriority = 'Emergency' | 'Urgent' | 'Standard' | 'Preventative';
export type WorkOrderStatus =
  | 'Logged'
  | 'Triaged'
  | 'Awaiting Quotes'
  | 'Pending Approval'
  | 'Scheduled'
  | 'In Progress'
  | 'Awaiting Verification'
  | 'Completed'
  | 'Closed';

export interface Quotation {
  id: string;
  workOrderId: string;
  contractorId: string;
  contractorName: string;
  quoteNumber: string;
  amount: number;
  submittedDate: string;
  validUntil: string;
  scopeSummary: string;
  status: 'Submitted' | 'Approved' | 'Rejected';
}

export interface TicketUpdate {
  id: string;
  sentAt: string;
  author: string;
  recipient: 'Tenant' | 'Owner' | 'Contractor' | 'Everyone';
  message: string;
}

export interface WorkOrder {
  id: string;
  workOrderNumber: string;
  propertyId: string;
  buildingId: string;
  unitId?: string;
  assetId?: string;
  tenantId?: string;
  title: string;
  description: string;
  category: TradeCategory;
  priority: WorkOrderPriority;
  status: WorkOrderStatus;
  assignedManagerId: string;
  contractorId?: string;
  createdAt: string;
  dueDate: string;
  scheduledDate?: string;
  completedAt?: string;
  estimatedCost: number;
  approvedAmount?: number;
  invoiceAmount?: number;
  invoiceNumber?: string;
  isRepeatIssue: boolean;
  repeatCount: number;
  evidenceNotes: string[];
  quotations: Quotation[];
  updates?: TicketUpdate[];
}

export interface PreventativeSchedule {
  id: string;
  propertyId: string;
  buildingId: string;
  assetId?: string;
  title: string;
  category: TradeCategory;
  frequency: 'Monthly' | 'Quarterly' | 'Bi-Annual' | 'Annual';
  contractorId: string;
  lastCompletedDate: string;
  nextDueDate: string;
  estimatedCost: number;
  status: 'On Track' | 'Due Soon' | 'Overdue';
}

export interface Asset {
  id: string;
  assetTag: string;
  name: string;
  category: 'Lift' | 'Heat Pump / Boiler' | 'Solar & Inverter' | 'Access Gate' | 'Fire Panel' | 'Booster Pump';
  propertyId: string;
  buildingId: string;
  manufacturer: string;
  installDate: string;
  warrantyUntil: string;
  condition: 'Good' | 'Fair' | 'Monitor' | 'Critical';
  replacementCost: number;
  ytdMaintenanceSpend: number;
  incidentCount12m: number;
}

export interface Inspection {
  id: string;
  inspectionNumber: string;
  propertyId: string;
  buildingId: string;
  unitId?: string;
  tenantId?: string;
  type: 'Move-In' | 'Move-Out' | 'Quarterly Routine' | 'Statutory Compliance';
  scheduledDate: string;
  completedDate?: string;
  inspectorId: string;
  status: 'Scheduled' | 'In Progress' | 'Completed' | 'Follow-up Required';
  overallScore?: number;
  findingsCount: number;
  checklist: { area: string; condition: 'Good' | 'Minor Wear' | 'Repair Needed'; notes: string }[];
}

export interface TenantApplication {
  id: string;
  applicationRef: string;
  applicantName: string;
  email: string;
  phone: string;
  targetPropertyId: string;
  targetUnitId: string;
  monthlyIncome: number;
  creditCheckStatus: 'Not Connected (Manual Review)' | 'Verified Manually' | 'Pending Docs';
  affordabilityRatioPct: number;
  submittedDate: string;
  stage: 'New' | 'Documents Verified' | 'Approved' | 'Lease Drafted' | 'Declined';
}

export interface ComplaintQuery {
  id: string;
  reference: string;
  tenantId: string;
  propertyId: string;
  unitId: string;
  category: 'Billing Query' | 'Noise / Conduct' | 'Security / Access' | 'Maintenance Delay' | 'Lease Question';
  subject: string;
  description: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'Open' | 'Investigating' | 'Resolved' | 'Escalated';
  assignedToId: string;
  createdAt: string;
  slaDueDate: string;
}

export interface CommunicationEntry {
  id: string;
  tenantId: string;
  propertyId: string;
  channel: 'Email' | 'SMS' | 'Portal Message' | 'Phone Note';
  direction: 'Outbound' | 'Inbound';
  subject: string;
  summary: string;
  sentAt: string;
  sentBy: string;
}

export interface DocumentRecord {
  id: string;
  title: string;
  category: 'Lease Agreement' | 'Inspection Report' | 'Compliance Certificate' | 'FICA / ID' | 'Statement' | 'Insurance Policy' | 'Contractor SLA';
  entityType: 'Property' | 'Unit' | 'Tenant' | 'Lease' | 'WorkOrder';
  entityId: string;
  uploadedAt: string;
  uploadedBy: string;
  fileSize: string;
  expiryDate?: string;
  status: 'Verified' | 'Expiring Soon' | 'Pending Review';
  businessProcess?: string;
  comment?: string;
  fileName?: string;
  reviewed?: boolean;
}

export interface TaskItem {
  id: string;
  taskNumber: string;
  title: string;
  description: string;
  category: 'Leasing' | 'Finance' | 'Maintenance' | 'Inspection' | 'Compliance' | 'Tenant Relations';
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  status: 'Open' | 'In Progress' | 'Completed' | 'Overdue';
  assigneeId: string;
  dueDate: string;
  linkedPage: PageId;
  linkedEntityId?: string;
  propertyId?: string;
  checklist: { id: string; label: string; done: boolean }[];
}

export interface ApprovalItem {
  id: string;
  approvalRef: string;
  type: 'Maintenance Quotation' | 'Lease Renewal' | 'Expense Invoice' | 'Deposit Refund' | 'Rental Escalation';
  title: string;
  summary: string;
  amount: number;
  requestedById: string;
  approverRole: RoleId;
  propertyId: string;
  linkedPage: PageId;
  linkedEntityId: string;
  submittedAt: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  decisionNotes?: string;
  decidedBy?: string;
  decidedAt?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  category: 'Finance' | 'Maintenance' | 'Leasing' | 'Compliance' | 'System';
  createdAt: string;
  read: boolean;
  linkedPage: PageId;
  linkedEntityId?: string;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: RoleId;
  action: string;
  module: string;
  entityType: string;
  entityId: string;
  details: string;
  severity: 'Standard' | 'Sensitive';
  actorType?: 'Human' | 'Autonomous Agent' | 'Delegated Human';
  agentName?: string;
  delegatedBy?: string;
  toolUsed?: string;
  policyName?: string;
}

export type DomainEventType =
  | 'PaymentSettled'
  | 'QuoteSubmitted'
  | 'QuoteApproved'
  | 'WorkOrderCompleted'
  | 'ApprovalRequested'
  | 'LeaseExpiring'
  | 'NoticeSent';

export interface DomainEvent {
  id: string;
  type: DomainEventType;
  timestamp: string;
  propertyId?: string;
  unitId?: string;
  entityType: string;
  entityId: string;
  amountZar?: number;
  summary: string;
  sourceRole: RoleId | 'agent';
  nextOwnerRole: RoleId;
  authorityLimitZar?: number;
  policyNote?: string;
  status: 'Open' | 'Resolved';
}

export type AgentWorkerId =
  | 'smart_payment_matching'
  | 'invoice_triage'
  | 'document_chase'
  | 'renewal_prep';

export interface AgentWorker {
  id: AgentWorkerId;
  name: string;
  scope: string;
  policyLimitZar: number;
  status: 'Active' | 'Paused';
  autoHandledCount: number;
  awaitingReviewCount: number;
  lastRunAt: string;
  ruleSummary: string;
}

export interface ComplianceItem {
  id: string;
  propertyId: string;
  requirement: 'Fire Safety Certificate' | 'Electrical COC' | 'Lift Inspection (SANS 1545)' | 'POPIA Information Officer' | 'PPRA Trust Account Audit' | 'Municipal Zoning & Rates Clearance';
  authority: string;
  expiryDate: string;
  status: 'Compliant' | 'Expiring Soon' | 'Overdue';
  responsibleId: string;
  lastAuditedDate: string;
}

export interface ApprovalRule {
  id: string;
  name: string;
  category: 'Maintenance Quotation' | 'Expense Invoice' | 'Lease Concession' | 'Deposit Deduction';
  thresholdZar: number;
  approverRole: RoleId;
  escalationHours: number;
  active: boolean;
}

export interface IntegrationItem {
  id: string;
  name: string;
  category: 'Banking & Feeds' | 'Electronic Signing' | 'Accounting ERP' | 'Credit Bureau' | 'Messaging';
  provider: string;
  connectionStatus: 'Not Connected (Demo Mode)' | 'Sandbox Configured';
  description: string;
  lastSyncNote: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  category: 'Inspection' | 'Lease Expiry' | 'Maintenance' | 'Finance Cutoff' | 'Compliance';
  propertyId?: string;
  linkedPage: PageId;
  linkedEntityId?: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  audience: 'All Tenants' | 'Specific Building' | 'Overdue Tenants';
  propertyId?: string;
  propertyName?: string;
  channel: 'Email & SMS' | 'WhatsApp & Email' | 'SMS Only';
  recipientCount: number;
  sentAt: string;
  sentBy: string;
  category: 'General Notice' | 'Water / Power' | 'Maintenance' | 'Rent Reminder';
}

export interface RouteState {
  page: PageId;
  entityId?: string;
  subTab?: string;
  filterPreset?: string;
}

export interface EnterpriseState {
  version: number;
  activeOrganisationId: string;
  activeUserId: string;
  organisations: Organisation[];
  employees: Employee[];
  properties: Property[];
  buildings: Building[];
  units: Unit[];
  tenants: Tenant[];
  leases: Lease[];
  charges: RentalCharge[];
  payments: Payment[];
  allocations: PaymentAllocation[];
  deposits: DepositRecord[];
  suppliers: Supplier[];
  expenses: Expense[];
  budgets: BudgetLine[];
  contractors: Contractor[];
  workOrders: WorkOrder[];
  preventativeSchedules: PreventativeSchedule[];
  assets: Asset[];
  inspections: Inspection[];
  applications: TenantApplication[];
  complaints: ComplaintQuery[];
  communications: CommunicationEntry[];
  documents: DocumentRecord[];
  tasks: TaskItem[];
  approvals: ApprovalItem[];
  notifications: NotificationItem[];
  auditTrail: AuditEvent[];
  compliance: ComplianceItem[];
  approvalRules: ApprovalRule[];
  integrations: IntegrationItem[];
  calendarEvents: CalendarEvent[];
  announcements: Announcement[];
  domainEvents?: DomainEvent[];
  agentWorkers?: AgentWorker[];
  teamModeEnabled?: boolean;
  systemSettings: {
    escalationDefaultPct: number;
    billingDayOfMonth: number;
    arrearsGraceDays: number;
    popiaRetentionYears: number;
    requireTwoStepSettlement: boolean;
    demoBannerVisible: boolean;
  };
}
