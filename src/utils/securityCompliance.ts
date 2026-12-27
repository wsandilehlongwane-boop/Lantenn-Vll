import {
  AuditLogEntry,
  IdempotencyRecord,
  LantennState,
  PermissionKey,
  PopiaConsentRecord,
  StaffUser,
  Tenant,
  UserRole,
} from '../types/lantenn';

/**
 * Yoco/Xero-grade Role-Based Access Control (RBAC) permission matrix.
 * - Owner: full administrative, banking, tax, audit, POPIA, and financial control.
 * - Accountant: financial ledger, voiding/reversals, SARS VAT201 & Xero exports, audit logs (NO bank mutations or role management).
 * - Cashier: day-to-day collections, invoices/quotes, receipt confirmation (NO bank settings, tax exports, audit logs, voiding, or unmasked PII).
 */
export const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<PermissionKey>> = {
  Owner: new Set<PermissionKey>([
    'view_bank_settings',
    'manage_bank_accounts',
    'export_tax_vat201',
    'view_audit_logs',
    'void_financial_records',
    'process_payments',
    'create_invoices',
    'manage_expenses',
    'manage_popia_exports',
    'manage_roles',
    'unmask_pii',
  ]),
  Accountant: new Set<PermissionKey>([
    'export_tax_vat201',
    'view_audit_logs',
    'void_financial_records',
    'process_payments',
    'create_invoices',
    'manage_expenses',
  ]),
  Cashier: new Set<PermissionKey>(['process_payments', 'create_invoices']),
};

export function hasPermission(role: UserRole, permission: PermissionKey): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function createAuditEntry(params: {
  actor: Pick<StaffUser, 'id' | 'role'>;
  action: string;
  entityType: AuditLogEntry['entityType'];
  entityId: string;
  outcome: AuditLogEntry['outcome'];
  transactionRef?: string;
  reason?: string;
  metadata?: Record<string, string | number | boolean>;
  timestamp?: string;
}): AuditLogEntry {
  const ts = params.timestamp ?? new Date().toISOString();
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: ts,
    userId: params.actor.id,
    userRole: params.actor.role,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    transactionRef: params.transactionRef,
    outcome: params.outcome,
    reason: params.reason,
    metadata: params.metadata,
  };
}

export function authorizeAction(
  actor: StaffUser,
  permission: PermissionKey,
  context: {
    action: string;
    entityType: AuditLogEntry['entityType'];
    entityId: string;
  }
): { allowed: true } | { allowed: false; error: string; auditEntry: AuditLogEntry } {
  if (actor.active && hasPermission(actor.role, permission)) {
    return { allowed: true };
  }

  const error = `Access denied: role "${actor.role}" does not have permission "${permission}".`;
  return {
    allowed: false,
    error,
    auditEntry: createAuditEntry({
      actor,
      action: context.action,
      entityType: context.entityType,
      entityId: context.entityId,
      outcome: 'DENIED',
      reason: error,
    }),
  };
}

// ============================================================================
// IDEMPOTENCY & FRAUD PREVENTION (TXN-ZA-...)
// ============================================================================

let txnCounter = 0;

/**
 * Generates a unique, collision-resistant South African transaction reference ID:
 * Format: TXN-ZA-YYYYMMDD-XXXXXXXX
 */
export function generateTransactionRef(now = new Date()): string {
  txnCounter = (txnCounter + 1) % 65536;
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');

  let hex = '';
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(4);
    cryptoObj.getRandomValues(bytes);
    hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  } else {
    hex = `${Date.now().toString(16).slice(-4)}${txnCounter.toString(16).padStart(4, '0')}`.toUpperCase();
  }

  return `TXN-ZA-${y}${m}${d}-${hex}`;
}

export function checkIdempotency(
  processedKeys: Record<string, IdempotencyRecord> | undefined,
  idempotencyKey: string
): { duplicate: true; existing: IdempotencyRecord } | { duplicate: false } {
  if (!idempotencyKey || !processedKeys) return { duplicate: false };
  const existing = processedKeys[idempotencyKey];
  if (existing) {
    return { duplicate: true, existing };
  }
  return { duplicate: false };
}

export function recordIdempotencyKey(
  processedKeys: Record<string, IdempotencyRecord> | undefined,
  record: IdempotencyRecord
): Record<string, IdempotencyRecord> {
  return {
    ...(processedKeys ?? {}),
    [record.key]: record,
  };
}

// ============================================================================
// POPIA DATA PROTECTION (SOUTH AFRICA) — MASKING, CONSENT, DSAR & ERASURE
// ============================================================================

/**
 * Masks a 13-digit South African ID number for standard UI views:
 * e.g. "9001015800084" -> "900101••••084"
 */
export function maskSaIdNumber(idNumber: string | undefined): string {
  if (!idNumber) return '•••••••••••••';
  const digits = idNumber.replace(/\D/g, '');
  if (digits.length < 9) return '•••••••••••••';
  return `${digits.slice(0, 6)}••••${digits.slice(-3)}`;
}

/**
 * Masks a South African bank account number for standard UI views:
 * e.g. "6281 4902 4821" -> "•••• •••• 4821"
 */
export function maskBankAccountNumber(accountNumber: string): string {
  const digits = accountNumber.replace(/\s+/g, '');
  if (digits.length <= 4) return '••••';
  return `•••• •••• ${digits.slice(-4)}`;
}

/**
 * Masks a South African phone number for standard UI views:
 * e.g. "+27 83 512 4019" -> "+27 •• ••• 4019"
 */
export function maskPhoneNumber(phone: string): string {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 4) return '••• ••••';
  const last4 = digits.slice(-4);
  if (trimmed.startsWith('+27') || digits.startsWith('27')) {
    return `+27 •• ••• ${last4}`;
  }
  if (digits.startsWith('0')) {
    return `0•• ••• ${last4}`;
  }
  return `•••• ${last4}`;
}

/**
 * Masks an email address for POPIA-minimized displays:
 * e.g. "naledi.khumalo@gmail.com" -> "n•••••@gmail.com"
 */
export function maskEmailAddress(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '••••@••••';
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}••••@${domain}`;
}

export function createDefaultPopiaConsent(consentedAt = '2026-01-15T09:00:00.000Z'): PopiaConsentRecord {
  return {
    consented: true,
    consentedAt,
    consentVersion: 'POPIA-ZA-2026.1',
    marketingOptIn: false,
    retentionUntil: '2031-12-31T23:59:59.000Z', // 5-year SARS & POPIA statutory retention
  };
}

export interface PopiaDataSubjectExport {
  exportedAt: string;
  exportedByUserId: string;
  regulation: 'POPIA (Act 4 of 2013 - South Africa)';
  subjectId: string;
  consent: PopiaConsentRecord;
  profile: {
    fullName: string;
    email: string;
    phoneMasked: string;
    saIdMasked: string;
    unitLabel: string;
    leaseStart: string;
    leaseEnd: string;
  };
  invoiceCount: number;
  paymentCount: number;
  documentNames: string[];
}

/**
 * Builds a POPIA Data Subject Access Request (DSAR) export package for a tenant.
 * Requires Owner role (`manage_popia_exports`).
 */
export function exportTenantPopiaPackage(
  state: LantennState,
  tenantId: string
): { ok: true; data: PopiaDataSubjectExport; auditEntry: AuditLogEntry } | { ok: false; error: string; auditEntry: AuditLogEntry } {
  const auth = authorizeAction(state.activeUser, 'manage_popia_exports', {
    action: 'POPIA_EXPORT_DATA_SUBJECT',
    entityType: 'popia',
    entityId: tenantId,
  });
  if (!auth.allowed) {
    return { ok: false, error: auth.error, auditEntry: auth.auditEntry };
  }

  const tenant = state.tenants.find((t) => t.id === tenantId);
  if (!tenant) {
    return {
      ok: false,
      error: `Tenant ${tenantId} not found.`,
      auditEntry: createAuditEntry({
        actor: state.activeUser,
        action: 'POPIA_EXPORT_DATA_SUBJECT',
        entityType: 'popia',
        entityId: tenantId,
        outcome: 'DENIED',
        reason: 'Tenant not found',
      }),
    };
  }

  const exportedAt = new Date().toISOString();
  const data: PopiaDataSubjectExport = {
    exportedAt,
    exportedByUserId: state.activeUser.id,
    regulation: 'POPIA (Act 4 of 2013 - South Africa)',
    subjectId: tenant.id,
    consent: tenant.popiaConsent ?? createDefaultPopiaConsent(),
    profile: {
      fullName: tenant.fullName,
      email: tenant.email,
      phoneMasked: maskPhoneNumber(tenant.phone),
      saIdMasked: maskSaIdNumber(tenant.saIdNumber),
      unitLabel: tenant.unitLabel,
      leaseStart: tenant.leaseStart,
      leaseEnd: tenant.leaseEnd,
    },
    invoiceCount: state.invoices.filter((inv) => inv.tenantId === tenant.id).length,
    paymentCount: state.payments.filter((pay) => pay.tenantId === tenant.id).length,
    documentNames: tenant.documents.map((d) => d.name),
  };

  return {
    ok: true,
    data,
    auditEntry: createAuditEntry({
      actor: state.activeUser,
      action: 'POPIA_EXPORT_DATA_SUBJECT',
      entityType: 'popia',
      entityId: tenant.id,
      outcome: 'ALLOWED',
      timestamp: exportedAt,
    }),
  };
}

/**
 * Executes POPIA Section 24 Right-to-Erasure anonymization on a tenant profile while
 * preserving immutable SARS financial ledger & tax records (5-year statutory retention).
 */
export function anonymizeTenantForPopiaDeletion(
  state: LantennState,
  tenantId: string,
  reason: string
): { ok: true; nextState: LantennState } | { ok: false; error: string; nextState: LantennState } {
  const auth = authorizeAction(state.activeUser, 'manage_popia_exports', {
    action: 'POPIA_ANONYMIZE_TENANT',
    entityType: 'popia',
    entityId: tenantId,
  });
  if (!auth.allowed) {
    return {
      ok: false,
      error: auth.error,
      nextState: {
        ...state,
        auditTrail: [auth.auditEntry, ...state.auditTrail],
      },
    };
  }

  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    return {
      ok: false,
      error: 'A deletion/anonymization reason is required for POPIA compliance logs.',
      nextState: state,
    };
  }

  const nowIso = new Date().toISOString();
  const updatedTenants: Tenant[] = state.tenants.map((t) => {
    if (t.id !== tenantId) return t;
    return {
      ...t,
      fullName: `Redacted Tenant (${t.id})`,
      email: `redacted-${t.id}@popia.local`,
      phone: 'REDACTED',
      saIdNumber: undefined,
      lifecycle: 'Archived',
      leaseStatus: 'Ended',
      popiaConsent: {
        ...(t.popiaConsent ?? createDefaultPopiaConsent()),
        consented: false,
        deletionRequestedAt: t.popiaConsent?.deletionRequestedAt ?? nowIso,
        anonymizedAt: nowIso,
      },
    };
  });

  const auditEntry = createAuditEntry({
    actor: state.activeUser,
    action: 'POPIA_ANONYMIZE_TENANT',
    entityType: 'popia',
    entityId: tenantId,
    outcome: 'ALLOWED',
    reason: trimmedReason,
    timestamp: nowIso,
    metadata: { ledgerRecordsPreservedForSars: true },
  });

  return {
    ok: true,
    nextState: {
      ...state,
      tenants: updatedTenants,
      auditTrail: [auditEntry, ...state.auditTrail],
    },
  };
}
