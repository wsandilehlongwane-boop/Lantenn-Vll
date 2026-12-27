import { canAccessPage, hasPermission } from './permissions';
import { generateEnterpriseSeedData } from './seedData';
import {
  AgentWorkerId,
  Announcement,
  AuditEvent,
  DomainEvent,
  EnterpriseState,
  Inspection,
  Lease,
  PageId,
  Payment,
  Property,
  RoleId,
  Tenant,
  TicketUpdate,
  WorkOrder,
  WorkOrderPriority,
  WorkOrderStatus,
} from './types';

export const STORAGE_KEY = 'lantenn_workday_v4';

export function computeTicketAgeDays(createdAt: string, todayIso = '2026-12-24'): number {
  const start = Date.parse(createdAt.slice(0, 10));
  const end = Date.parse(todayIso.slice(0, 10));
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.max(0, Math.round((end - start) / (1000 * 60 * 60 * 24)));
}

export function formatTicketAge(createdAt: string, todayIso = '2026-12-24'): string {
  const days = computeTicketAgeDays(createdAt, todayIso);
  if (days === 0) return 'Logged today';
  if (days === 1) return '1 day open';
  return `${days} days open`;
}

export function formatZar(amount: number, showDecimals = false): string {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-ZA', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  });
  return `${amount < 0 ? '-' : ''}R${formatted}`;
}

export function formatCompactZar(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}R${(abs / 1_000_000).toFixed(2)}m`;
  if (abs >= 1_000) return `${sign}R${Math.round(abs / 1_000)}k`;
  return `${sign}R${Math.round(abs)}`;
}

export function loadEnterpriseState(): EnterpriseState {
  if (typeof window === 'undefined') return generateEnterpriseSeedData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return generateEnterpriseSeedData();
    const parsed = JSON.parse(raw) as EnterpriseState;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.units) || parsed.units.length < 50) {
      return generateEnterpriseSeedData();
    }
    return parsed;
  } catch {
    return generateEnterpriseSeedData();
  }
}

export function saveEnterpriseState(state: EnterpriseState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

export function resetEnterpriseState(): EnterpriseState {
  const fresh = generateEnterpriseSeedData();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return fresh;
}

function nowStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function appendAudit(
  state: EnterpriseState,
  entry: Omit<AuditEvent, 'id' | 'timestamp' | 'actorName' | 'actorRole'>
): EnterpriseState {
  const actor = state.employees.find((e) => e.id === state.activeUserId);
  const event: AuditEvent = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: nowStamp(),
    actorName: entry.agentName ?? actor?.fullName ?? 'System User',
    actorRole: actor?.roleId ?? 'administrator',
    actorType: entry.actorType ?? 'Human',
    ...entry,
  };
  return {
    ...state,
    auditTrail: [event, ...state.auditTrail],
  };
}

export function emitDomainEvent(
  state: EnterpriseState,
  event: Omit<DomainEvent, 'id' | 'timestamp' | 'status'> & { status?: DomainEvent['status'] }
): EnterpriseState {
  const created: DomainEvent = {
    id: `ev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: nowStamp().slice(0, 16),
    status: event.status ?? 'Open',
    ...event,
  };
  return {
    ...state,
    domainEvents: [created, ...(state.domainEvents ?? [])],
  };
}

/**
 * Reconcile an incoming/unallocated payment against a tenant charge.
 * Enforces explicit settlement confirmation before marking payment Settled & Confirmed.
 */
export function allocateAndReconcilePayment(
  state: EnterpriseState,
  params: {
    paymentId: string;
    chargeId: string;
    amountToAllocate: number;
    confirmSettlement: boolean;
    notes?: string;
  }
): { state: EnterpriseState; error?: string } {
  const actor = state.employees.find((e) => e.id === state.activeUserId);
  if (actor && !hasPermission(actor.roleId, 'reconcile_payments')) {
    return { state, error: 'Your role does not have permission to reconcile payments.' };
  }

  const payment = state.payments.find((p) => p.id === params.paymentId);
  const charge = state.charges.find((c) => c.id === params.chargeId);
  if (!payment || !charge) {
    return { state, error: 'Payment or target rental charge not found.' };
  }

  const remainingPayment = payment.amount - payment.allocatedAmount;
  if (params.amountToAllocate <= 0 || params.amountToAllocate > remainingPayment) {
    return { state, error: `Allocation amount must be between R1 and R${remainingPayment.toLocaleString('en-ZA')}.` };
  }

  const newAllocatedOnPayment = payment.allocatedAmount + params.amountToAllocate;
  const fullyAllocated = newAllocatedOnPayment >= payment.amount;
  const newSettlementStatus = params.confirmSettlement
    ? fullyAllocated
      ? 'Settled & Confirmed'
      : 'Unallocated'
    : 'Pending Bank Settlement';

  const updatedPayments = state.payments.map((p) =>
    p.id === payment.id
      ? {
          ...p,
          tenantId: charge.tenantId,
          propertyId: charge.propertyId,
          unitId: charge.unitId,
          allocatedAmount: params.confirmSettlement ? newAllocatedOnPayment : p.allocatedAmount,
          settlementStatus: newSettlementStatus as Payment['settlementStatus'],
          settlementConfirmedAt: params.confirmSettlement ? nowStamp() : p.settlementConfirmedAt,
          settlementConfirmedBy: params.confirmSettlement ? actor?.fullName ?? 'Finance Officer' : p.settlementConfirmedBy,
        }
      : p
  );

  // Only reduce tenant arrears & mark charge paid when settlement is explicitly confirmed!
  const updatedCharges = params.confirmSettlement
    ? state.charges.map((c) => {
        if (c.id !== charge.id) return c;
        const nextAlloc = Math.min(c.amountDue, c.amountAllocated + params.amountToAllocate);
        return {
          ...c,
          amountAllocated: nextAlloc,
          status: (nextAlloc >= c.amountDue ? 'Paid' : 'Partially Paid') as typeof c.status,
        };
      })
    : state.charges;

  const updatedTenants = params.confirmSettlement
    ? state.tenants.map((t) => {
        if (t.id !== charge.tenantId) return t;
        const nextBalance = Math.max(0, t.accountBalance - params.amountToAllocate);
        return {
          ...t,
          accountBalance: nextBalance,
          arrearsDays: nextBalance === 0 ? 0 : t.arrearsDays,
        };
      })
    : state.tenants;

  const newAllocation = {
    id: `alloc-${Date.now()}`,
    paymentId: payment.id,
    chargeId: charge.id,
    tenantId: charge.tenantId,
    amount: params.amountToAllocate,
    allocatedAt: nowStamp(),
    allocatedBy: actor?.fullName ?? 'Finance Officer',
    notes: params.notes,
  };

  let nextState: EnterpriseState = {
    ...state,
    payments: updatedPayments,
    charges: updatedCharges,
    tenants: updatedTenants,
    allocations: params.confirmSettlement ? [newAllocation, ...state.allocations] : state.allocations,
  };

  nextState = appendAudit(nextState, {
    action: params.confirmSettlement ? 'PAYMENT_RECONCILED_CONFIRMED' : 'PAYMENT_MATCHED_PENDING_SETTLEMENT',
    module: 'Finance',
    entityType: 'Payment',
    entityId: payment.id,
    details: `${formatZar(params.amountToAllocate)} matched to ${charge.billingMonth} charge (${charge.id}). Settlement confirmed: ${params.confirmSettlement ? 'Yes' : 'No (Pending)'}.`,
    severity: 'Sensitive',
    actorType: 'Human',
    toolUsed: 'payment_reconciliation_confirm',
    policyName: 'Two-Step Bank Settlement Confirmation',
  });

  if (params.confirmSettlement) {
    nextState = emitDomainEvent(nextState, {
      type: 'PaymentSettled',
      propertyId: charge.propertyId,
      unitId: charge.unitId,
      entityType: 'Payment',
      entityId: payment.id,
      amountZar: params.amountToAllocate,
      summary: `Confirmed ${formatZar(params.amountToAllocate)} settlement for ${charge.billingMonth}`,
      sourceRole: actor?.roleId ?? 'finance_manager',
      nextOwnerRole: 'property_manager',
      policyNote: 'Tenant ledger updated after bank clearance verification',
      status: 'Resolved',
    });
  }

  return { state: nextState };
}

export function flagPaymentException(
  state: EnterpriseState,
  paymentId: string,
  reason: string
): EnterpriseState {
  const next: EnterpriseState = {
    ...state,
    payments: state.payments.map((p) =>
      p.id === paymentId ? { ...p, settlementStatus: 'Exception Logged', exceptionReason: reason } : p
    ),
  };
  return appendAudit(next, {
    action: 'PAYMENT_EXCEPTION_LOGGED',
    module: 'Finance',
    entityType: 'Payment',
    entityId: paymentId,
    details: `Exception logged: ${reason}`,
    severity: 'Sensitive',
  });
}

export function recordNewPayment(
  state: EnterpriseState,
  input: {
    tenantId: string;
    amount: number;
    method: Payment['method'];
    bankReference: string;
    settlementConfirmed: boolean;
  }
): EnterpriseState {
  const actor = state.employees.find((e) => e.id === state.activeUserId);
  const tenant = state.tenants.find((t) => t.id === input.tenantId);
  const payId = `pay-man-${Date.now()}`;
  const payment: Payment = {
    id: payId,
    reference: `PAY-2612-M${String(state.payments.length + 1).slice(-3)}`,
    bankReference: input.bankReference.trim(),
    tenantId: input.tenantId,
    propertyId: tenant?.currentPropertyId,
    unitId: tenant?.currentUnitId,
    receivedDate: '2026-12-24',
    amount: input.amount,
    allocatedAmount: 0,
    method: input.method,
    settlementStatus: input.settlementConfirmed ? 'Settled & Confirmed' : 'Pending Bank Settlement',
    settlementConfirmedAt: input.settlementConfirmed ? nowStamp() : undefined,
    settlementConfirmedBy: input.settlementConfirmed ? actor?.fullName : undefined,
  };

  let next: EnterpriseState = {
    ...state,
    payments: [payment, ...state.payments],
  };

  if (input.settlementConfirmed && tenant) {
    next = {
      ...next,
      tenants: next.tenants.map((t) =>
        t.id === tenant.id
          ? {
              ...t,
              accountBalance: Math.max(0, t.accountBalance - input.amount),
              arrearsDays: Math.max(0, t.accountBalance - input.amount) === 0 ? 0 : t.arrearsDays,
            }
          : t
      ),
    };
  }

  return appendAudit(next, {
    action: input.settlementConfirmed ? 'RECORDED_CONFIRMED_PAYMENT' : 'RECORDED_PENDING_PAYMENT',
    module: 'Finance',
    entityType: 'Payment',
    entityId: payId,
    details: `Recorded ${formatZar(input.amount)} (${input.method}) ref ${input.bankReference} for ${tenant?.fullName ?? input.tenantId}. Status: ${payment.settlementStatus}.`,
    severity: 'Sensitive',
  });
}

export function decideApprovalItem(
  state: EnterpriseState,
  approvalId: string,
  decision: 'Approved' | 'Rejected',
  notes: string
): EnterpriseState {
  const actor = state.employees.find((e) => e.id === state.activeUserId);
  const item = state.approvals.find((a) => a.id === approvalId);
  if (!item) return state;

  let next: EnterpriseState = {
    ...state,
    approvals: state.approvals.map((a) =>
      a.id === approvalId
        ? {
            ...a,
            status: decision,
            decisionNotes: notes || (decision === 'Approved' ? 'Approved per delegation matrix.' : 'Rejected — revise scope.'),
            decidedBy: actor?.fullName ?? 'Approver',
            decidedAt: nowStamp(),
          }
        : a
    ),
  };

  // Propagate decision to linked operational entity
  if (item.type === 'Maintenance Quotation') {
    next = {
      ...next,
      workOrders: next.workOrders.map((wo) =>
        wo.id === item.linkedEntityId
          ? {
              ...wo,
              status: decision === 'Approved' ? 'Scheduled' : 'Awaiting Quotes',
              approvedAmount: decision === 'Approved' ? item.amount : wo.approvedAmount,
              quotations: wo.quotations.map((q, idx) =>
                idx === 0 ? { ...q, status: decision } : q
              ),
            }
          : wo
      ),
    };
  } else if (item.type === 'Expense Invoice') {
    next = {
      ...next,
      expenses: next.expenses.map((e) =>
        e.id === item.linkedEntityId
          ? { ...e, status: decision === 'Approved' ? 'Approved' : 'Disputed' }
          : e
      ),
    };
  } else if (item.type === 'Deposit Refund') {
    next = {
      ...next,
      deposits: next.deposits.map((d) =>
        d.id === item.linkedEntityId
          ? { ...d, status: decision === 'Approved' ? 'Refunded' : 'Held in Trust' }
          : d
      ),
    };
  }

  return appendAudit(next, {
    action: `APPROVAL_${decision.toUpperCase()}`,
    module: 'My Work',
    entityType: 'Approval',
    entityId: approvalId,
    details: `${decision} ${item.approvalRef} (${item.title}) — ${formatZar(item.amount)}. Notes: ${notes || 'None'}`,
    severity: 'Sensitive',
  });
}

export function createPropertyRecord(
  state: EnterpriseState,
  input: {
    name: string;
    streetAddress: string;
    suburb: string;
    city: string;
    province: string;
    propertyType: Property['propertyType'];
    managerId: string;
    ownerName: string;
  }
): { state: EnterpriseState; propertyId: string } {
  const propertyId = `prop-${Date.now()}`;
  const code = `PRP-${input.city.slice(0, 3).toUpperCase()}-${String(state.properties.length + 1).padStart(2, '0')}`;
  const newProp: Property = {
    id: propertyId,
    code,
    name: input.name.trim(),
    organisationId: state.activeOrganisationId === 'org-root' ? 'org-gp' : state.activeOrganisationId,
    region: input.province,
    streetAddress: input.streetAddress.trim(),
    suburb: input.suburb.trim(),
    city: input.city.trim(),
    province: input.province,
    postalCode: '2001',
    propertyType: input.propertyType,
    managerId: input.managerId,
    ownerName: input.ownerName.trim() || 'Highveld Residential REIT',
    yearBuilt: 2026,
    status: 'Onboarding',
  };

  let next: EnterpriseState = {
    ...state,
    properties: [newProp, ...state.properties],
  };
  next = appendAudit(next, {
    action: 'CREATED_PROPERTY',
    module: 'Properties',
    entityType: 'Property',
    entityId: propertyId,
    details: `Registered property ${newProp.name} (${code}) in ${newProp.city}.`,
    severity: 'Standard',
  });
  return { state: next, propertyId };
}

export function createTenantRecord(
  state: EnterpriseState,
  input: {
    fullName: string;
    email: string;
    phone: string;
    employer: string;
    unitId?: string;
  }
): { state: EnterpriseState; tenantId: string } {
  const tenantId = `ten-${Date.now()}`;
  const unit = input.unitId ? state.units.find((u) => u.id === input.unitId) : undefined;
  const newTenant: Tenant = {
    id: tenantId,
    accountCode: `TEN-${String(state.tenants.length + 1).padStart(4, '0')}`,
    fullName: input.fullName.trim(),
    email: input.email.trim(),
    phone: input.phone.trim(),
    idNumberMasked: '910814 •••• 084',
    employer: input.employer.trim() || 'Verified Private Employer',
    emergencyContact: 'On File (+27 82 555 0199)',
    status: unit ? 'Active' : 'Applicant',
    currentUnitId: unit?.id,
    currentPropertyId: unit?.propertyId,
    currentBuildingId: unit?.buildingId,
    moveInDate: '2026-12-24',
    paymentRating: 'Good',
    accountBalance: 0,
    arrearsDays: 0,
  };

  let next: EnterpriseState = {
    ...state,
    tenants: [newTenant, ...state.tenants],
  };
  next = appendAudit(next, {
    action: 'CREATED_TENANT',
    module: 'Tenants',
    entityType: 'Tenant',
    entityId: tenantId,
    details: `Added tenant ${newTenant.fullName} (${newTenant.accountCode}).`,
    severity: 'Standard',
  });
  return { state: next, tenantId };
}

export function createLeaseRecord(
  state: EnterpriseState,
  input: {
    unitId: string;
    tenantId: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    depositAmount: number;
    escalationRatePct: number;
  }
): { state: EnterpriseState; leaseId: string } {
  const unit = state.units.find((u) => u.id === input.unitId)!;
  const leaseId = `lse-${Date.now()}`;
  const newLease: Lease = {
    id: leaseId,
    leaseNumber: `LSE-2026-${String(state.leases.length + 1).padStart(4, '0')}`,
    unitId: unit.id,
    buildingId: unit.buildingId,
    propertyId: unit.propertyId,
    tenantId: input.tenantId,
    startDate: input.startDate,
    endDate: input.endDate,
    monthlyRent: input.monthlyRent,
    depositAmount: input.depositAmount,
    escalationRatePct: input.escalationRatePct,
    nextEscalationDate: input.endDate,
    status: 'Pending Signature',
    signingMethod: 'E-Sign Not Connected (Draft)',
    renewalStatus: 'Not Due',
  };

  let next: EnterpriseState = {
    ...state,
    leases: [newLease, ...state.leases],
    units: state.units.map((u) =>
      u.id === unit.id
        ? { ...u, status: 'Occupied', currentRent: input.monthlyRent, currentTenantId: input.tenantId, currentLeaseId: leaseId, daysVacant: 0 }
        : u
    ),
    tenants: state.tenants.map((t) =>
      t.id === input.tenantId
        ? { ...t, status: 'Active', currentUnitId: unit.id, currentBuildingId: unit.buildingId, currentPropertyId: unit.propertyId }
        : t
    ),
    deposits: [
      {
        id: `dep-${Date.now()}`,
        leaseId,
        tenantId: input.tenantId,
        unitId: unit.id,
        propertyId: unit.propertyId,
        principalAmount: input.depositAmount,
        accruedInterest: 0,
        trustAccountRef: `TR-${unit.unitNumber}`,
        status: 'Held in Trust',
        lastInterestCalcDate: '2026-12-24',
      },
      ...state.deposits,
    ],
  };

  next = appendAudit(next, {
    action: 'CREATED_LEASE',
    module: 'Leasing',
    entityType: 'Lease',
    entityId: leaseId,
    details: `Created lease ${newLease.leaseNumber} for unit ${unit.unitNumber} at ${formatZar(input.monthlyRent)}/mo.`,
    severity: 'Sensitive',
  });
  return { state: next, leaseId };
}

export function createWorkOrderRecord(
  state: EnterpriseState,
  input: {
    propertyId: string;
    buildingId: string;
    unitId?: string;
    title: string;
    description: string;
    category: WorkOrder['category'];
    priority: WorkOrderPriority;
    contractorId?: string;
    estimatedCost: number;
  }
): { state: EnterpriseState; workOrderId: string } {
  const workOrderId = `wo-${Date.now()}`;
  const wo: WorkOrder = {
    id: workOrderId,
    workOrderNumber: `WO-2026-${String(1060 + state.workOrders.length)}`,
    propertyId: input.propertyId,
    buildingId: input.buildingId,
    unitId: input.unitId || undefined,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category,
    priority: input.priority,
    status: input.contractorId ? 'Awaiting Quotes' : 'Logged',
    assignedManagerId: 'emp-maint-1',
    contractorId: input.contractorId || undefined,
    createdAt: '2026-12-24',
    dueDate: input.priority === 'Emergency' ? '2026-12-24' : '2026-12-30',
    estimatedCost: input.estimatedCost,
    isRepeatIssue: false,
    repeatCount: 1,
    evidenceNotes: ['Work order logged via Lantenn Enterprise Control Room.'],
    quotations: [],
  };

  let next: EnterpriseState = {
    ...state,
    workOrders: [wo, ...state.workOrders],
  };
  next = appendAudit(next, {
    action: 'CREATED_WORK_ORDER',
    module: 'Maintenance',
    entityType: 'WorkOrder',
    entityId: workOrderId,
    details: `Logged ${wo.workOrderNumber} (${wo.priority}) — ${wo.title}.`,
    severity: 'Standard',
  });
  return { state: next, workOrderId };
}

export function updateWorkOrderStatus(
  state: EnterpriseState,
  workOrderId: string,
  status: WorkOrderStatus,
  note?: string
): EnterpriseState {
  let next: EnterpriseState = {
    ...state,
    workOrders: state.workOrders.map((w) =>
      w.id === workOrderId
        ? {
            ...w,
            status,
            completedAt: status === 'Completed' || status === 'Closed' ? '2026-12-24' : w.completedAt,
            evidenceNotes: note ? [...w.evidenceNotes, note] : w.evidenceNotes,
          }
        : w
    ),
  };
  next = appendAudit(next, {
    action: 'UPDATED_WORK_ORDER_STATUS',
    module: 'Maintenance',
    entityType: 'WorkOrder',
    entityId: workOrderId,
    details: `Transitioned work order ${workOrderId} to ${status}.${note ? ` Note: ${note}` : ''}`,
    severity: 'Standard',
  });
  return next;
}

export function scheduleInspectionRecord(
  state: EnterpriseState,
  input: {
    propertyId: string;
    buildingId: string;
    unitId?: string;
    type: Inspection['type'];
    scheduledDate: string;
    inspectorId: string;
  }
): { state: EnterpriseState; inspectionId: string } {
  const inspectionId = `insp-${Date.now()}`;
  const newInsp: Inspection = {
    id: inspectionId,
    inspectionNumber: `INS-2026-${String(45 + state.inspections.length).padStart(3, '0')}`,
    propertyId: input.propertyId,
    buildingId: input.buildingId,
    unitId: input.unitId || undefined,
    type: input.type,
    scheduledDate: input.scheduledDate,
    inspectorId: input.inspectorId,
    status: 'Scheduled',
    findingsCount: 0,
    checklist: [
      { area: 'Structure & Finishes', condition: 'Good', notes: 'Scheduled inspection item' },
      { area: 'Plumbing & Electrical', condition: 'Good', notes: 'Verify fixtures and DB compliance' },
      { area: 'Access & Fire Safety', condition: 'Good', notes: 'Verify smoke detectors and locks' },
    ],
  };

  let next: EnterpriseState = {
    ...state,
    inspections: [newInsp, ...state.inspections],
    calendarEvents: [
      {
        id: `cal-${Date.now()}`,
        title: `${input.type} Inspection (${newInsp.inspectionNumber})`,
        date: input.scheduledDate,
        time: '10:00',
        category: 'Inspection',
        propertyId: input.propertyId,
        linkedPage: 'inspection-details',
        linkedEntityId: inspectionId,
      },
      ...state.calendarEvents,
    ],
  };
  next = appendAudit(next, {
    action: 'SCHEDULED_INSPECTION',
    module: 'Properties',
    entityType: 'Inspection',
    entityId: inspectionId,
    details: `Scheduled ${input.type} inspection ${newInsp.inspectionNumber} for ${input.scheduledDate}.`,
    severity: 'Standard',
  });
  return { state: next, inspectionId };
}

export interface GlobalSearchResult {
  id: string;
  category: 'Property' | 'Building' | 'Unit' | 'Tenant' | 'Work Order' | 'Page';
  title: string;
  subtitle: string;
  page: PageId;
  entityId?: string;
}

export function searchEnterpriseGlobal(
  state: EnterpriseState,
  query: string,
  roleId: RoleId
): GlobalSearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const results: GlobalSearchResult[] = [];

  if (canAccessPage(roleId, 'property-profile')) {
    for (const p of state.properties) {
      if (p.name.toLowerCase().includes(q) || p.city.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)) {
        results.push({ id: p.id, category: 'Property', title: p.name, subtitle: `${p.code} · ${p.suburb}, ${p.city}`, page: 'property-profile', entityId: p.id });
      }
    }
  }

  if (canAccessPage(roleId, 'unit-profile')) {
    let count = 0;
    for (const u of state.units) {
      if (u.unitNumber.toLowerCase().includes(q)) {
        const b = state.buildings.find((x) => x.id === u.buildingId);
        results.push({ id: u.id, category: 'Unit', title: u.unitNumber, subtitle: `${b?.name ?? ''} · ${u.unitType} · ${u.status}`, page: 'unit-profile', entityId: u.id });
        if (++count >= 6) break;
      }
    }
  }

  if (canAccessPage(roleId, 'tenant-profile') && hasPermission(roleId, 'view_tenant_pii')) {
    let count = 0;
    for (const t of state.tenants) {
      if (t.fullName.toLowerCase().includes(q) || t.accountCode.toLowerCase().includes(q) || t.email.toLowerCase().includes(q)) {
        results.push({ id: t.id, category: 'Tenant', title: t.fullName, subtitle: `${t.accountCode} · ${t.status}`, page: 'tenant-profile', entityId: t.id });
        if (++count >= 6) break;
      }
    }
  }

  if (canAccessPage(roleId, 'work-order-details')) {
    let count = 0;
    for (const w of state.workOrders) {
      if (w.title.toLowerCase().includes(q) || w.workOrderNumber.toLowerCase().includes(q)) {
        results.push({ id: w.id, category: 'Work Order', title: `${w.workOrderNumber} · ${w.title}`, subtitle: `${w.priority} · ${w.status}`, page: 'work-order-details', entityId: w.id });
        if (++count >= 5) break;
      }
    }
  }

  return results.slice(0, 14);
}

export function addAnnouncementRecord(
  state: EnterpriseState,
  input: {
    title: string;
    message: string;
    audience: Announcement['audience'];
    propertyId?: string;
    channel: Announcement['channel'];
    category: Announcement['category'];
  }
): EnterpriseState {
  const actor = state.employees.find((e) => e.id === state.activeUserId);
  const prop = input.propertyId ? state.properties.find((p) => p.id === input.propertyId) : undefined;
  const activeTenants = state.tenants.filter((t) => t.status === 'Active' || t.status === 'Notice');
  const recipientCount =
    input.audience === 'All Tenants'
      ? activeTenants.length
      : input.audience === 'Overdue Tenants'
      ? activeTenants.filter((t) => t.accountBalance > 0).length
      : activeTenants.filter((t) => t.currentPropertyId === input.propertyId).length;

  const ann: Announcement = {
    id: `ann-${Date.now()}`,
    title: input.title.trim(),
    message: input.message.trim(),
    audience: input.audience,
    propertyId: prop?.id,
    propertyName: prop?.name,
    channel: input.channel,
    recipientCount: Math.max(1, recipientCount),
    sentAt: nowStamp().slice(0, 16),
    sentBy: actor?.fullName ?? 'Property Manager',
    category: input.category,
  };

  return appendAudit(
    {
      ...state,
      announcements: [ann, ...(state.announcements ?? [])],
    },
    {
      action: 'ANNOUNCEMENT_SENT',
      module: 'Announcements',
      entityType: 'Announcement',
      entityId: ann.id,
      details: `Sent "${ann.title}" to ${ann.recipientCount} tenants (${ann.audience}).`,
      severity: 'Standard',
    }
  );
}

export function logTicketUpdate(
  state: EnterpriseState,
  woId: string,
  recipient: TicketUpdate['recipient'],
  message: string
): EnterpriseState {
  const actor = state.employees.find((e) => e.id === state.activeUserId);
  const update: TicketUpdate = {
    id: `upd-${Date.now()}`,
    sentAt: nowStamp().slice(0, 16),
    author: actor?.fullName ?? 'Property Manager',
    recipient,
    message: message.trim(),
  };

  return appendAudit(
    {
      ...state,
      workOrders: state.workOrders.map((w) =>
        w.id === woId ? { ...w, updates: [update, ...(w.updates ?? [])] } : w
      ),
    },
    {
      action: 'TICKET_UPDATE_SENT',
      module: 'Maintenance',
      entityType: 'WorkOrder',
      entityId: woId,
      details: `Sent update to ${recipient}: ${message.trim()}`,
      severity: 'Standard',
    }
  );
}

export function requestContractorQuotes(
  state: EnterpriseState,
  woId: string,
  contractorIds: string[]
): EnterpriseState {
  const wo = state.workOrders.find((w) => w.id === woId);
  if (!wo || contractorIds.length === 0) return state;

  const existingIds = new Set(wo.quotations.map((q) => q.contractorId));
  const newQuotes = contractorIds
    .filter((cid) => !existingIds.has(cid))
    .map((cid, idx) => {
      const ctr = state.contractors.find((c) => c.id === cid);
      const variance = idx === 0 ? 0.96 : idx === 1 ? 1.05 : 1.12;
      return {
        id: `qt-${Date.now()}-${idx}`,
        workOrderId: woId,
        contractorId: cid,
        contractorName: ctr?.companyName ?? 'Service Provider',
        quoteNumber: `QT-2026-${Math.floor(400 + Math.random() * 500)}`,
        amount: Math.round((Math.max(1200, wo.estimatedCost) * variance) / 50) * 50,
        submittedDate: '2026-12-24',
        validUntil: '2027-01-24',
        scopeSummary: `Standard ${wo.category.toLowerCase()} repair callout, parts, and workmanship warranty.`,
        status: 'Submitted' as const,
      };
    });

  if (newQuotes.length === 0) return state;

  const actor = state.employees.find((e) => e.id === state.activeUserId);
  const autoUpdate: TicketUpdate = {
    id: `upd-${Date.now()}`,
    sentAt: nowStamp().slice(0, 16),
    author: actor?.fullName ?? 'Property Manager',
    recipient: 'Contractor',
    message: `Requested quotes from ${newQuotes.map((q) => q.contractorName).join(', ')}.`,
  };

  return appendAudit(
    {
      ...state,
      workOrders: state.workOrders.map((w) =>
        w.id === woId
          ? {
              ...w,
              status: w.status === 'Logged' || w.status === 'Triaged' ? 'Awaiting Quotes' : w.status,
              quotations: [...w.quotations, ...newQuotes],
              updates: [autoUpdate, ...(w.updates ?? [])],
            }
          : w
      ),
    },
    {
      action: 'QUOTES_REQUESTED',
      module: 'Maintenance',
      entityType: 'WorkOrder',
      entityId: woId,
      details: `Requested ${newQuotes.length} quotes for ${wo.workOrderNumber}.`,
      severity: 'Standard',
      toolUsed: 'vendor_quote_dispatcher',
    }
  );
}

export function toggleAgentWorkerStatus(state: EnterpriseState, agentId: AgentWorkerId): EnterpriseState {
  const workers = state.agentWorkers ?? [];
  const target = workers.find((w) => w.id === agentId);
  if (!target) return state;
  const nextStatus = target.status === 'Active' ? 'Paused' : 'Active';
  const next: EnterpriseState = {
    ...state,
    agentWorkers: workers.map((w) => (w.id === agentId ? { ...w, status: nextStatus } : w)),
  };
  return appendAudit(next, {
    action: nextStatus === 'Paused' ? 'AGENT_PAUSED' : 'AGENT_RESUMED',
    module: 'Agent System of Record',
    entityType: 'AgentWorker',
    entityId: agentId,
    details: `${target.name} set to ${nextStatus}.`,
    severity: 'Sensitive',
    actorType: 'Human',
    toolUsed: 'agent_governance_console',
    policyName: 'Human-in-the-Loop Agent Control',
  });
}

export function toggleTeamMode(state: EnterpriseState, enabled: boolean): EnterpriseState {
  return appendAudit(
    {
      ...state,
      teamModeEnabled: enabled,
    },
    {
      action: enabled ? 'TEAM_MODE_ENABLED' : 'SINGLE_OWNER_MODE_ENABLED',
      module: 'Workspace',
      entityType: 'System',
      entityId: 'team-mode',
      details: enabled
        ? 'Unlocked Team / Multi-Role Mode with role hubs, approval limits, and agent governance.'
        : 'Switched to Single-Owner Mode for streamlined landlord operations.',
      severity: 'Standard',
      actorType: 'Human',
    }
  );
}

export function bulkSendTenantReminders(state: EnterpriseState, tenantIds: string[], subject: string): EnterpriseState {
  if (tenantIds.length === 0) return state;
  const actor = state.employees.find((e) => e.id === state.activeUserId);
  const newComms = tenantIds.map((tid, idx) => {
    const t = state.tenants.find((x) => x.id === tid);
    return {
      id: `comm-bulk-${Date.now()}-${idx}`,
      tenantId: tid,
      propertyId: t?.currentPropertyId ?? 'prop-1',
      channel: 'Email' as const,
      direction: 'Outbound' as const,
      subject,
      summary: `Batch notice sent via Tenants workspace (${subject}).`,
      sentAt: nowStamp().slice(0, 16),
      sentBy: actor?.fullName ?? 'Property Manager',
    };
  });

  let next: EnterpriseState = {
    ...state,
    communications: [...newComms, ...state.communications],
  };
  next = emitDomainEvent(next, {
    type: 'NoticeSent',
    entityType: 'TenantBatch',
    entityId: tenantIds[0],
    summary: `Bulk sent "${subject}" to ${tenantIds.length} tenants`,
    sourceRole: actor?.roleId ?? 'property_manager',
    nextOwnerRole: 'property_manager',
    status: 'Resolved',
  });
  return appendAudit(next, {
    action: 'BULK_TENANT_REMINDER_SENT',
    module: 'Tenants',
    entityType: 'Tenant',
    entityId: tenantIds.join(','),
    details: `Sent "${subject}" to ${tenantIds.length} selected tenants.`,
    severity: 'Standard',
    toolUsed: 'workday_bulk_action_bar',
  });
}

export function bulkStartLeaseRenewals(state: EnterpriseState, tenantIds: string[]): EnterpriseState {
  if (tenantIds.length === 0) return state;
  const tenantSet = new Set(tenantIds);
  let affected = 0;
  const updatedLeases = state.leases.map((l) => {
    if (tenantSet.has(l.tenantId) && (l.status === 'Expiring Soon' || l.status === 'Active')) {
      affected++;
      return { ...l, status: 'Renewal Offered' as const, renewalStatus: 'Offer Sent' as const };
    }
    return l;
  });
  if (affected === 0) return state;
  return appendAudit(
    { ...state, leases: updatedLeases },
    {
      action: 'BULK_RENEWAL_OFFERS_SENT',
      module: 'Leasing',
      entityType: 'Lease',
      entityId: tenantIds[0],
      details: `Issued batch renewal offers for ${affected} lease(s).`,
      severity: 'Standard',
      toolUsed: 'workday_bulk_action_bar',
    }
  );
}


