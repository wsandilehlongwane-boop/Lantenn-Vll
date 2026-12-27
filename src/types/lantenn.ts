export type NavSection =
  | 'overview'
  | 'properties'
  | 'tenants'
  | 'rent'
  | 'finances'
  | 'maintenance'
  | 'analytics'
  | 'communication'
  | 'settings';

export type TenantsTab =
  | 'all'
  | 'leases'
  | 'pending'
  | 'moves'
  | 'archived';

export type RentTab = 'roll' | 'proofs';

export type MaintenanceTab =
  | 'open'
  | 'completed'
  | 'contractors';

export type CommunicationTab = 'inbox' | 'broadcasts';

export type QuickActionType =
  | 'add_property'
  | 'add_tenant'
  | 'log_expense'
  | 'generate_invoice'
  | 'log_maintenance'
  | 'send_announcement';

export type ExpenseCategory =
  | 'Rates & Levies'
  | 'Repairs'
  | 'Utilities'
  | 'Insurance'
  | 'Other';

export type VatTreatment = 'vat_inclusive' | 'vat_exclusive' | 'zero_rated' | 'exempt';

export type AccountCode =
  | '1000' // Bank: Operating Receiving Account
  | '1100' // Accounts Receivable (Trade Debtors)
  | '1200' // Tenant Deposits Held in Trust
  | '2000' // Accounts Payable (Trade Creditors)
  | '2100' // Tenant Deposits Liability
  | '2200' // SARS VAT Control Account
  | '4000' // Rental Income
  | '4100' // Ancillary & Fee Income
  | '5000' // Repairs & Maintenance Expense
  | '5100' // Municipal Rates & Levies Expense
  | '5200' // Utilities Expense
  | '5300' // Property Insurance Expense
  | '5900'; // General Operating Expense

export type UserRole = 'Owner' | 'Accountant' | 'Cashier';

export type PermissionKey =
  | 'view_bank_settings'
  | 'manage_bank_accounts'
  | 'export_tax_vat201'
  | 'view_audit_logs'
  | 'void_financial_records'
  | 'process_payments'
  | 'create_invoices'
  | 'manage_expenses'
  | 'manage_popia_exports'
  | 'manage_roles'
  | 'unmask_pii';

export interface StaffUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  active: boolean;
}

export interface PopiaConsentRecord {
  consented: boolean;
  consentedAt: string;
  consentVersion: string;
  marketingOptIn: boolean;
  retentionUntil: string;
  deletionRequestedAt?: string;
  anonymizedAt?: string;
}

export interface AccountingConfig {
  currency: 'ZAR';
  vatRegistered: boolean;
  vatRatePercent: number; // 15 for South Africa
  vatRegistrationNumber: string; // 10-digit SARS VAT number starting with 4
  supplierLegalName: string;
  supplierAddress: string;
  companyRegistrationNumber: string;
  nextInvoiceSequence: number;
  nextQuoteSequence: number;
  invoicePrefix: string;
  quotePrefix: string;
}

export interface FinancialQuoteLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  vatTreatment: VatTreatment;
}

export type QuoteStatus = 'Draft' | 'Sent' | 'Accepted' | 'Converted' | 'Expired' | 'Voided';

export interface FinancialQuote {
  id: string;
  quoteNumber: string;
  transactionRef: string; // TXN-ZA-...
  tenantId: string;
  propertyId: string;
  unitLabel: string;
  issueDate: string;
  validUntil: string;
  lineItems: FinancialQuoteLineItem[];
  vatTreatment: VatTreatment;
  netAmount: number;
  vatAmount: number;
  grossAmount: number;
  status: QuoteStatus;
  convertedInvoiceId?: string;
  voidReason?: string;
  createdByUserId: string;
}

export interface LedgerLineItem {
  id: string;
  journalEntryId: string;
  accountCode: AccountCode;
  accountName: string;
  debitCents: number;
  creditCents: number;
  debit: number;
  credit: number;
  timestamp: string;
  userId: string;
  reference: string;
  description: string;
}

export type LedgerSourceType =
  | 'invoice'
  | 'payment'
  | 'expense'
  | 'maintenance'
  | 'reconciliation'
  | 'void_reversal'
  | 'quote_conversion';

export interface LedgerJournalEntry {
  id: string;
  transactionRef: string; // TXN-ZA-...
  idempotencyKey?: string;
  timestamp: string;
  userId: string;
  userRole: UserRole;
  sourceType: LedgerSourceType;
  sourceId: string;
  description: string;
  lines: LedgerLineItem[];
  totalDebitCents: number;
  totalCreditCents: number;
  isVoided: boolean;
  voidedByEntryId?: string;
  reversesEntryId?: string;
  voidReason?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userId: string;
  userRole: UserRole;
  action: string;
  entityType:
    | 'invoice'
    | 'payment'
    | 'expense'
    | 'quote'
    | 'bank_account'
    | 'tenant'
    | 'ledger'
    | 'tax_export'
    | 'security'
    | 'popia';
  entityId: string;
  transactionRef?: string;
  outcome: 'ALLOWED' | 'DENIED' | 'DUPLICATE_BLOCKED' | 'VOIDED';
  reason?: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface IdempotencyRecord {
  key: string;
  transactionRef: string;
  action: string;
  resourceId: string;
  processedAt: string;
}

export interface PropertyExpense {
  id: string;
  propertyId: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  date: string;
  month: string;
  taxDeductible: boolean;
  vatTreatment?: VatTreatment;
  netAmount?: number;
  vatAmount?: number;
  accountCode?: AccountCode;
  transactionRef?: string;
  journalEntryId?: string;
  status?: 'Posted' | 'Voided';
  voidReason?: string;
  voidedAt?: string;
  voidedByUserId?: string;
  reversalJournalEntryId?: string;
}

export interface MonthlyFinanceRecord {
  month: string;
  shortLabel: string;
  income: number;
  expenses: number;
}

export interface PropertyUnit {
  id: string;
  label: string;
  bedrooms: number;
  monthlyRent: number;
  occupied: boolean;
  tenantId?: string;
}

export interface Property {
  id: string;
  name: string;
  address: string;
  suburb: string;
  city: string;
  imageUrl: string;
  bankAccountId: string;
  units: PropertyUnit[];
  documents: { id: string; title: string; date: string; type: string }[];
}

export type LeaseStatus = 'Active' | 'Pending Signature' | 'Expiring Soon' | 'Ended';
export type DepositStatus = 'Held Safely' | 'Pending Payment' | 'Refunded';
export type TenantLifecycle = 'Active' | 'Move-in Scheduled' | 'Move-out Notice' | 'Archived';

export interface TenantDocument {
  id: string;
  name: string;
  category: 'Lease' | 'Inspection' | 'ID Verification' | 'Statement';
  date: string;
  source?: 'Uploaded' | 'Generated';
  fileSize?: string;
}

export interface TenantPaymentRecord {
  monthShort: string;
  daysOffset: number; // 0 or negative = on time, positive = days late
}

export interface Tenant {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  saIdNumber?: string;
  popiaConsent?: PopiaConsentRecord;
  propertyId: string;
  unitId: string;
  unitLabel: string;
  monthlyRent: number;
  depositAmount: number;
  depositStatus: DepositStatus;
  leaseStart: string;
  leaseEnd: string;
  leaseStatus: LeaseStatus;
  lifecycle: TenantLifecycle;
  moveDate?: string;
  moveInInspectionComplete: boolean;
  onTimeMonths: number;
  totalMonths: number;
  recentPayments?: TenantPaymentRecord[];
  renewalReminderDaysBefore?: number;
  renewalReminderSent?: boolean;
  documents: TenantDocument[];
}

export type InvoiceStatus = 'Paid' | 'Unpaid' | 'Overdue' | 'Partial' | 'Voided';

export interface RentInvoice {
  id: string;
  invoiceNumber: string;
  transactionRef?: string; // TXN-ZA-...
  quoteId?: string;
  tenantId: string;
  propertyId: string;
  unitLabel: string;
  month: string;
  dueDate: string;
  amount: number;
  amountPaid: number;
  status: InvoiceStatus;
  reference: string;
  reminderSent?: boolean;
  vatTreatment?: VatTreatment;
  netAmount?: number;
  vatAmount?: number;
  isTaxInvoice?: boolean;
  supplierVatNumber?: string;
  supplierLegalName?: string;
  journalEntryId?: string;
  voidReason?: string;
  voidedAt?: string;
}

export interface RentPayment {
  id: string;
  transactionRef?: string; // TXN-ZA-...
  idempotencyKey?: string;
  invoiceId: string;
  tenantId: string;
  propertyId: string;
  date: string;
  amount: number;
  method: 'EFT' | 'Instant EFT' | 'Debit Order' | 'Yoco Payout' | 'Paystack';
  reference: string;
  verified: boolean;
  journalEntryId?: string;
  status?: 'Settled' | 'Reversed';
  reversalReason?: string;
}

export type ProofOfPaymentStatus = 'Pending Review' | 'Approved' | 'Declined';

export interface ProofOfPayment {
  id: string;
  invoiceId: string;
  tenantId: string;
  propertyId: string;
  unitLabel: string;
  amount: number;
  bankName: string;
  reference: string;
  paymentDate: string;
  paymentTime?: string;
  transactionCode?: string;
  fromAccountMask?: string;
  submittedAt: string;
  fileName: string;
  status: ProofOfPaymentStatus;
  note?: string;
}

export interface PaymentChannelSettings {
  ozowEnabled: boolean;
  xeroExportFormat: boolean;
  yocoEnabled?: boolean;
  paystackEnabled?: boolean;
}

export interface LandlordPayout {
  id: string;
  date: string;
  period: string;
  grossCollected: number;
  lantennFee: number;
  netPayout: number;
  status: 'Transferred' | 'Scheduled';
  bankAccountMask: string;
}

export interface BankStatementRow {
  id: string;
  date: string;
  description: string;
  reference: string;
  amount: number;
  provider?: 'EFT' | 'Yoco' | 'Paystack' | 'Ozow';
}

export interface ReconciliationMatch {
  row: BankStatementRow;
  matchedInvoiceId?: string;
  tenantName?: string;
  propertyName?: string;
  status: 'Exact Match' | 'Partial Match' | 'Unmatched';
}

export interface ReconciliationHistoryItem {
  id: string;
  transactionRef?: string;
  date: string;
  period: string;
  matchedCount: number;
  totalAmount: number;
  status: 'Reconciled' | 'Needs Review';
}

export type MaintenanceStage =
  | 'Reported'
  | 'Acknowledged'
  | 'Awaiting assignment'
  | 'Contractor assigned'
  | 'Awaiting landlord approval'
  | 'Scheduled'
  | 'In progress'
  | 'Completed'
  | 'Closed';

export type MaintenancePriority = 'Emergency' | 'Urgent' | 'Normal' | 'Low';

export type MaintenanceCategory =
  | 'Air Conditioning'
  | 'Plumbing'
  | 'Electrical & Geyser'
  | 'Doors & Windows'
  | 'Security & Access'
  | 'General';

export type ServiceCategory =
  | 'Plumbing'
  | 'Electrical'
  | 'Painting'
  | 'General maintenance and repairs'
  | 'Cleaning'
  | 'Pest control'
  | 'Locksmiths'
  | 'Appliance repairs'
  | 'Other';

export type MaintenanceQuoteStatus = 'None' | 'Pending Approval' | 'Approved' | 'Declined';

export type ContractorDispatchStatus =
  | 'Sent'
  | 'Responded'
  | 'Declined by Contractor'
  | 'Accepted'
  | 'Declined by Landlord'
  | 'Not Selected';

export interface ContractorDispatch {
  id: string;
  requestId: string;
  contractorId: string;
  sentAt: string; // ISO-8601
  sentBy: string;
  landlordMessage?: string;
  shareTenantContactAuthorized: boolean;
  shareAccessNotesAuthorized: boolean;
  status: ContractorDispatchStatus;
  interested?: boolean;
  available?: boolean;
  estimatedAttendance?: string;
  quotedAmount?: number;
  contractorNotes?: string;
  respondedAt?: string;
  decisionAt?: string;
  landlordUnreadResponse?: boolean;
}

export type MaintenancePaymentStatus =
  | 'Pending Completion'
  | 'Ready for Ozow Settlement'
  | 'Settled'
  | 'Cancelled';

export interface MaintenancePaymentAgreement {
  id: string;
  requestId: string;
  contractorId: string;
  agreedAmountCents: number;
  agreedAmount: number;
  commissionRatePercent: number; // 10%
  lantennCommissionCents: number;
  lantennCommission: number;
  contractorNetPayoutCents: number;
  contractorNetPayout: number;
  landlordApprovedBy: string;
  landlordApprovedAt: string;
  paymentStatus: MaintenancePaymentStatus;
  provider: 'Ozow';
  transactionReference?: string;
}

export interface ContractorVerificationDoc {
  id: string;
  title: string;
  documentType:
    | 'CIPC Registration'
    | 'Trade Certificate'
    | 'Public Liability Insurance'
    | 'ID Verification';
  verifiedAt: string;
}

export interface ContractorReview {
  id: string;
  contractorId: string;
  maintenanceRequestId: string;
  propertyName: string;
  jobTitle: string;
  landlordName: string;
  overallRating: number; // 1-5
  qualityRating: number; // 1-5
  communicationRating: number; // 1-5
  reliabilityRating: number; // 1-5
  comment?: string;
  createdAt: string;
}

export interface MaintenanceTimestamps {
  reportedAt: string; // ISO-8601
  acknowledgedAt?: string;
  assignedAt?: string;
  contractorAcceptedAt?: string;
  scheduledFor?: string; // ISO-8601 or appointment string
  actualAttendanceAt?: string;
  completedAt?: string;
  closedAt?: string;
}

export type MaintenanceActivityType =
  | 'submission'
  | 'status_change'
  | 'assignment'
  | 'comment'
  | 'contractor_update'
  | 'quote'
  | 'approval'
  | 'notification'
  | 'escalation';

export interface MaintenanceActivityItem {
  id: string;
  timestamp: string; // ISO-8601
  actorName: string;
  actorRole: 'Tenant' | 'Landlord' | 'Contractor' | 'System';
  type: MaintenanceActivityType;
  summary: string;
  detail?: string;
}

export interface MaintenanceMediaItem {
  id: string;
  url: string;
  caption?: string;
  kind: 'photo' | 'video';
  uploadedAt: string;
  uploadedBy?: string;
}

export interface PrioritySlaTarget {
  acknowledgeHours: number;
  assignHours: number;
  resolveHours: number;
}

export interface MaintenanceSlaConfig {
  targets: Record<MaintenancePriority, PrioritySlaTarget>;
  escalateUnassigned: boolean;
  escalateUnacceptedAssignment: boolean;
  escalateMissedSchedule: boolean;
  escalateLongInProgress: boolean;
  autoNotifyTenant: boolean;
}

export interface MaintenanceRequest {
  id: string;
  title: string;
  description: string;
  category?: MaintenanceCategory;
  serviceCategory?: ServiceCategory;
  isStandaloneJob?: boolean;
  preferredDate?: string;
  propertyId: string;
  unitLabel: string;
  tenantId?: string;
  reportedDate: string;
  submittedAt?: string; // ISO-8601 submission timestamp
  priority: MaintenancePriority;
  stage: MaintenanceStage;
  contractorId?: string;
  contractorAccepted?: boolean;
  scheduledVisitLabel?: string;
  quotedAmount?: number;
  approvedAmount?: number;
  actualCost?: number;
  quoteStatus?: MaintenanceQuoteStatus;
  quoteApprovedAt?: string;
  quoteDecisionBy?: string;
  quoteNote?: string;
  invoiceRef?: string;
  paymentApproved?: boolean;
  vatTreatment?: VatTreatment;
  photoUrl?: string;
  photoCaption?: string;
  media?: MaintenanceMediaItem[];
  completionNotes?: string;
  completionPhotoUrl?: string;
  additionalNotes?: string;
  timestamps?: MaintenanceTimestamps;
  activityLog?: MaintenanceActivityItem[];
  lastUpdatedAt?: string;
  dispatches?: ContractorDispatch[];
  paymentAgreement?: MaintenancePaymentAgreement;
  reviewId?: string;
}

export interface Contractor {
  id: string;
  name: string;
  businessName?: string;
  trade: string;
  serviceCategories?: ServiceCategory[];
  bio?: string;
  photoUrl?: string;
  availabilityStatus?: string;
  phone: string;
  email: string;
  area: string;
  areasServiced?: string[];
  jobsCompleted: number;
  rating: string;
  verified: boolean;
  verificationDocs?: ContractorVerificationDoc[];
  avgResponseHours?: number;
}

export interface MessageItem {
  id: string;
  sender: 'landlord' | 'tenant' | 'auto';
  text: string;
  timestamp: string;
  channel?: 'whatsapp' | 'portal';
  deliveredToWhatsapp?: boolean;
}

export interface InboxThread {
  id: string;
  tenantId: string;
  propertyId: string;
  unitLabel: string;
  unread: boolean;
  needsLandlordReply?: boolean;
  lastUpdated: string;
  messages: MessageItem[];
}

export interface BroadcastAnnouncement {
  id: string;
  title: string;
  audience: string;
  body: string;
  sentAt: string;
  recipientsCount: number;
}

export interface ActivityEvent {
  id: string;
  title: string;
  subtitle: string;
  valueLabel: string;
  tone: 'positive' | 'attention' | 'neutral';
  timestamp: string;
  targetSection: NavSection;
  targetId?: string;
}

export interface AutomationWorkflow {
  id: string;
  trigger: string;
  outcome: string;
  enabled: boolean;
}

export interface BankAccountDetails {
  id: string;
  label: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  branchCode: string;
  accountType: string;
  isDefault?: boolean;
  status?: 'Active' | 'Archived';
}

export interface AutomationSettings {
  autoInvoiceEnabled: boolean;
  autoInvoiceDay: number;
  rentReminderEnabled: boolean;
  rentReminderDay: number;
  reminderChannels: {
    whatsapp: boolean;
    email: boolean;
    sms: boolean;
  };
  lateFollowUpEnabled: boolean;
  lateFollowUpDays: number;
  leaseRenewalNoticeDays: number;
  notifyOnReceiptUpload: boolean;
  flagRecurringMaintenance: boolean;
  rentReminderSetupComplete: boolean;
  afterHoursAutoReplyEnabled: boolean;
  afterHoursModeActive: boolean;
  officeHoursLabel: string;
  maintenanceSla?: MaintenanceSlaConfig;
}

export interface LantennState {
  landlordName: string;
  landlordEmail: string;
  landlordPhone: string;
  currentMonthLabel: string;
  activeUser: StaffUser;
  teamMembers: StaffUser[];
  accountingConfig: AccountingConfig;
  quotes: FinancialQuote[];
  ledgerEntries: LedgerJournalEntry[];
  auditTrail: AuditLogEntry[];
  processedIdempotencyKeys: Record<string, IdempotencyRecord>;
  properties: Property[];
  tenants: Tenant[];
  invoices: RentInvoice[];
  payments: RentPayment[];
  proofsOfPayment: ProofOfPayment[];
  paymentChannels: PaymentChannelSettings;
  automationSettings: AutomationSettings;
  expenses: PropertyExpense[];
  monthlyHistory: MonthlyFinanceRecord[];
  payouts: LandlordPayout[];
  reconciliationHistory: ReconciliationHistoryItem[];
  maintenanceRequests: MaintenanceRequest[];
  contractors: Contractor[];
  contractorReviews: ContractorReview[];
  inboxThreads: InboxThread[];
  broadcasts: BroadcastAnnouncement[];
  workflows: AutomationWorkflow[];
  bankAccounts: BankAccountDetails[];
}
