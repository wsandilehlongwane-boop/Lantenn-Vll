import test from 'node:test';
import assert from 'node:assert/strict';
import { generateEnterpriseSeedData } from './seedData';
import { canAccessPage, getVisibleNavGroups, hasPermission } from './permissions';
import { computePortfolioIntelligence } from './analyticsEngine';
import { answerPortfolioQuestion } from './assistantEngine';
import {
  addAnnouncementRecord,
  allocateAndReconcilePayment,
  bulkSendTenantReminders,
  bulkStartLeaseRenewals,
  computeTicketAgeDays,
  createLeaseRecord,
  createWorkOrderRecord,
  decideApprovalItem,
  flagPaymentException,
  formatTicketAge,
  logTicketUpdate,
  requestContractorQuotes,
  searchEnterpriseGlobal,
  toggleAgentWorkerStatus,
  toggleTeamMode,
} from './service';
import {
  buildEventNoticeDrafts,
  buildOperationalSignal,
  buildPaymentProposals,
  buildRoleActionQueue,
  evaluateApprovalAuthority,
  parseCommandBarAction,
} from './workflowEngine';

test('demonstration dataset meets realistic 96-unit, 6-building, and 108-tenancy portfolio specification', () => {
  const state = generateEnterpriseSeedData();
  assert.equal(state.units.length, 96, 'Must have exactly 96 rental units');
  assert.equal(state.buildings.length, 6, 'Must have exactly 6 residential apartment buildings');
  assert.equal(
    state.buildings.reduce((sum, b) => sum + b.unitCount, 0),
    96,
    'Sum of building unit counts must equal 96'
  );

  assert.equal(state.tenants.length, 108, 'Must have 108 tenancy records across active and historical data');
  assert.equal(state.leases.length, 108, 'Must have 108 linked lease records');
  assert.ok(state.contractors.length >= 8, 'Must include verified SA maintenance contractors');
  assert.ok(state.organisations[0].isDemo, 'Demonstration dataset must be explicitly flagged as demo');
});

test('RBAC strictly isolates External Contractor and Property Owner from unauthorized modules and PII', () => {
  assert.equal(canAccessPage('external_contractor', 'finance-overview'), false);
  assert.equal(canAccessPage('external_contractor', 'reconciliation-centre'), false);
  assert.equal(canAccessPage('external_contractor', 'tenant-directory'), false);
  assert.equal(canAccessPage('external_contractor', 'user-management'), false);
  assert.equal(hasPermission('external_contractor', 'view_tenant_pii'), false);
  assert.equal(hasPermission('external_contractor', 'view_portfolio_financials'), false);
  assert.equal(canAccessPage('external_contractor', 'work-order-register'), true);

  assert.equal(canAccessPage('finance_manager', 'reconciliation-centre'), true);
  assert.equal(canAccessPage('finance_manager', 'system-settings'), false);

  assert.equal(getVisibleNavGroups('administrator').length, 8);

  const state = generateEnterpriseSeedData();
  const contractorTenantSearch = searchEnterpriseGlobal(state, 'TEN-0001', 'external_contractor');
  assert.equal(contractorTenantSearch.length, 0, 'External contractor must not discover tenant PII via global search');
  const execTenantSearch = searchEnterpriseGlobal(state, 'TEN-0001', 'portfolio_executive');
  assert.equal(execTenantSearch.length, 1);
});

test('reconciliation engine enforces explicit settlement confirmation before reducing arrears and logs audit event', () => {
  const base = generateEnterpriseSeedData();
  const state = { ...base, activeUserId: 'emp-fin-1' };
  const unalloc = state.payments.find((p) => p.settlementStatus === 'Unallocated')!;
  const targetCharge = state.charges.find((c) => c.status === 'Overdue' || c.status === 'Partially Paid')!;
  const tenantBefore = state.tenants.find((t) => t.id === targetCharge.tenantId)!;

  const pendingRes = allocateAndReconcilePayment(state, {
    paymentId: unalloc.id,
    chargeId: targetCharge.id,
    amountToAllocate: Math.min(2000, unalloc.amount),
    confirmSettlement: false,
  });
  assert.equal(pendingRes.error, undefined);
  const pendingPay = pendingRes.state.payments.find((p) => p.id === unalloc.id)!;
  assert.equal(pendingPay.settlementStatus, 'Pending Bank Settlement');
  const tenantAfterPending = pendingRes.state.tenants.find((t) => t.id === targetCharge.tenantId)!;
  assert.equal(tenantAfterPending.accountBalance, tenantBefore.accountBalance, 'Unconfirmed payment must not clear tenant arrears');

  const confirmedRes = allocateAndReconcilePayment(state, {
    paymentId: unalloc.id,
    chargeId: targetCharge.id,
    amountToAllocate: unalloc.amount,
    confirmSettlement: true,
    notes: 'Verified on FNB Trust Statement #2412',
  });
  assert.equal(confirmedRes.error, undefined);
  const settledPay = confirmedRes.state.payments.find((p) => p.id === unalloc.id)!;
  assert.equal(settledPay.settlementStatus, 'Settled & Confirmed');
  assert.equal(settledPay.allocatedAmount, unalloc.amount);
  assert.equal(confirmedRes.state.auditTrail[0].action, 'PAYMENT_RECONCILED_CONFIRMED');

  const flagged = flagPaymentException(state, unalloc.id, 'Reference mismatch — awaiting POP');
  assert.equal(flagged.payments.find((p) => p.id === unalloc.id)?.settlementStatus, 'Exception Logged');
});

test('approval workflow updates linked maintenance work order and appends immutable audit trail entry', () => {
  const state = generateEnterpriseSeedData();
  const pendingQuoteApproval = state.approvals.find((a) => a.type === 'Maintenance Quotation' && a.status === 'Pending')!;
  const next = decideApprovalItem(state, pendingQuoteApproval.id, 'Approved', 'Approved under urgent threshold');

  const updatedApproval = next.approvals.find((a) => a.id === pendingQuoteApproval.id)!;
  assert.equal(updatedApproval.status, 'Approved');

  const linkedWo = next.workOrders.find((w) => w.id === pendingQuoteApproval.linkedEntityId)!;
  assert.equal(linkedWo.status, 'Scheduled');
  assert.equal(linkedWo.approvedAmount, pendingQuoteApproval.amount);
  assert.equal(next.auditTrail[0].action, 'APPROVAL_APPROVED');
});

test('portfolio analytics intelligence computes coherent revenue, occupancy, arrears ageing, and opportunities', () => {
  const state = generateEnterpriseSeedData();
  const intel = computePortfolioIntelligence(state);

  assert.equal(intel.totalUnits, 96);
  assert.equal(intel.occupiedUnits + intel.vacantUnits + intel.underMaintenanceUnits, 96);
  assert.ok(intel.occupancyRatePct > 80 && intel.occupancyRatePct <= 100);
  assert.ok(intel.grossPotentialRent > 900_000, '96 SA apartments should have > R900k monthly GPR');
  assert.ok(intel.collectionEfficiencyPct > 70 && intel.collectionEfficiencyPct <= 100);
  assert.equal(intel.propertyRows.length, 6);
  assert.equal(intel.buildingRows.length, 6);
  assert.ok(intel.opportunities.length >= 3);

  const vacant = state.units.find((u) => u.status === 'Vacant')!;
  const { state: afterLease } = createLeaseRecord(state, {
    unitId: vacant.id,
    tenantId: state.tenants[state.tenants.length - 1].id,
    startDate: '2027-01-01',
    endDate: '2027-12-31',
    monthlyRent: vacant.marketRent,
    depositAmount: Math.round(vacant.marketRent * 1.5),
    escalationRatePct: 7.5,
  });
  const intelAfter = computePortfolioIntelligence(afterLease);
  assert.equal(intelAfter.vacantUnits, intel.vacantUnits - 1);

  const { state: afterWo } = createWorkOrderRecord(afterLease, {
    propertyId: 'prop-1',
    buildingId: 'bld-1',
    title: 'Replace corridor smoke detector head',
    description: 'Faulty optical sensor on level 4.',
    category: 'Fire & Safety',
    priority: 'Urgent',
    estimatedCost: 1850,
  });
  assert.equal(computePortfolioIntelligence(afterWo).openWorkOrdersCount, intelAfter.openWorkOrdersCount + 1);
});

test('conversational portfolio Q&A answers property maintenance, rent collection, arrears, and enforces RBAC', () => {
  const state = generateEnterpriseSeedData();

  const maintAnswer = answerPortfolioQuestion(state, "What's the update on the maintenance order at The Meridian Precinct?", 'portfolio_executive');
  assert.equal(maintAnswer.category, 'Maintenance');
  assert.ok(maintAnswer.headline.includes('Meridian'));
  assert.ok(maintAnswer.items.length >= 1, 'Should surface open Meridian maintenance orders');

  const rentAnswer = answerPortfolioQuestion(state, 'How much rent has been collected this month?', 'portfolio_executive');
  assert.equal(rentAnswer.category, 'Finance');
  assert.ok(rentAnswer.headline.includes('%'));

  const arrearsAnswer = answerPortfolioQuestion(state, 'Who owes rent or is in arrears?', 'portfolio_executive');
  assert.equal(arrearsAnswer.category, 'Finance');
  assert.ok(arrearsAnswer.items.length >= 1);

  // External contractor must be blocked from financial answers
  const contractorFinance = answerPortfolioQuestion(state, 'Who owes rent or is in arrears?', 'external_contractor');
  assert.ok(contractorFinance.headline.includes('Restricted'));
  assert.equal(contractorFinance.items.length, 0);
});

test('RedRabbit maintenance age tracking, stakeholder updates, quote requests, and broadcast announcements work end-to-end', () => {
  assert.equal(computeTicketAgeDays('2026-12-24'), 0);
  assert.equal(formatTicketAge('2026-12-24'), 'Logged today');
  assert.equal(computeTicketAgeDays('2026-12-12'), 12);
  assert.equal(formatTicketAge('2026-12-12'), '12 days open');

  const base = generateEnterpriseSeedData();
  const targetWo = base.workOrders[0];

  const withUpdate = logTicketUpdate(base, targetWo.id, 'Tenant', 'Plumber booked for tomorrow at 09:00.');
  const updatedWo = withUpdate.workOrders.find((w) => w.id === targetWo.id)!;
  assert.equal(updatedWo.updates?.[0]?.message, 'Plumber booked for tomorrow at 09:00.');
  assert.equal(updatedWo.updates?.[0]?.recipient, 'Tenant');

  const availableContractors = base.contractors
    .filter((c) => !targetWo.quotations.some((q) => q.contractorId === c.id))
    .slice(0, 2)
    .map((c) => c.id);
  const withQuotes = requestContractorQuotes(withUpdate, targetWo.id, availableContractors);
  const quotedWo = withQuotes.workOrders.find((w) => w.id === targetWo.id)!;
  assert.equal(quotedWo.quotations.length, targetWo.quotations.length + availableContractors.length);

  const withAnnouncement = addAnnouncementRecord(withQuotes, {
    title: 'Planned Water Maintenance Notice',
    message: 'Water will be shut off tomorrow from 09:00 to 12:00.',
    audience: 'All Tenants',
    channel: 'WhatsApp & Email',
    category: 'Water / Power',
  });
  assert.equal(withAnnouncement.announcements.length, base.announcements.length + 1);
  assert.equal(withAnnouncement.announcements[0].title, 'Planned Water Maintenance Notice');
  assert.ok(withAnnouncement.announcements[0].recipientCount > 0);
});

test('Workday approval authority matrix, role-derived queues, and strict Vendor isolation work as designed', () => {
  const pmWithin = evaluateApprovalAuthority('property_manager', 18000);
  assert.equal(pmWithin.canApprove, true);

  const pmOver = evaluateApprovalAuthority('property_manager', 28500);
  assert.equal(pmOver.canApprove, false);
  assert.equal(pmOver.nextOwnerRole, 'finance_manager');
  assert.ok(pmOver.blockerLabel.includes('Finance / AP'));

  const finOver = evaluateApprovalAuthority('finance_manager', 65000);
  assert.equal(finOver.canApprove, false);
  assert.equal(finOver.nextOwnerRole, 'portfolio_executive');

  const ownerUnlimited = evaluateApprovalAuthority('property_owner', 250000);
  assert.equal(ownerUnlimited.canApprove, true);

  const vendorZero = evaluateApprovalAuthority('external_contractor', 500);
  assert.equal(vendorZero.canApprove, false);

  const base = generateEnterpriseSeedData();
  const financeQueue = buildRoleActionQueue({ ...base, activeUserId: 'emp-fin-1' }, 'finance_manager');
  assert.ok(financeQueue.some((i) => i.category === 'Payment'), 'Finance hub must surface payment reconciliation');

  const ownerQueue = buildRoleActionQueue({ ...base, activeUserId: 'emp-own-1' }, 'property_owner');
  assert.ok(ownerQueue.some((i) => i.category === 'Opportunity'), 'Owner hub must surface actionable opportunities');

  const vendorState = { ...base, activeUserId: 'emp-ext-1' };
  const vendorQueue = buildRoleActionQueue(vendorState, 'external_contractor');
  assert.ok(
    vendorQueue.every((i) => i.category === 'Maintenance'),
    'Vendor hub must never expose financial, tenant, or lease items'
  );
  const vendorSignal = buildOperationalSignal(vendorState, 'external_contractor');
  assert.equal(vendorSignal.targetPage, 'work-order-register');
});

test('Workday command bar parser, Smart Payment proposals, event-triggered notice drafts, and governed agents work end-to-end', () => {
  const base = generateEnterpriseSeedData();

  const logMaintCmds = parseCommandBarAction(base, 'Log maintenance for Meridian 204', 'property_manager');
  assert.ok(logMaintCmds.some((c) => c.quickAction === 'create-work-order' && c.title.includes('Meridian')));

  const matchCmds = parseCommandBarAction(base, 'Match payments', 'finance_manager');
  assert.ok(matchCmds.some((c) => c.page === 'reconciliation-centre'));

  const expiringCmds = parseCommandBarAction(base, 'Show leases expiring in 60 days', 'property_manager');
  assert.ok(expiringCmds.some((c) => c.page === 'lease-renewals'));

  const vendorCmds = parseCommandBarAction(base, 'Match payments', 'external_contractor');
  assert.equal(vendorCmds.length, 0, 'Vendor cannot invoke financial commands');

  const proposals = buildPaymentProposals(base);
  assert.ok(proposals.length > 0);
  assert.ok(proposals.some((p) => p.autoMatchedByAgent), 'Smart Payment Matching Agent cohort must be identifiable');

  const noticeDrafts = buildEventNoticeDrafts(base);
  assert.equal(noticeDrafts.length, 3);
  assert.ok(noticeDrafts.every((d) => d.recipientCount > 0));

  const agentBefore = base.agentWorkers![0];
  const toggled = toggleAgentWorkerStatus(base, agentBefore.id);
  assert.equal(toggled.agentWorkers![0].status, 'Paused');
  assert.equal(toggled.auditTrail[0].action, 'AGENT_PAUSED');

  const singleOwner = toggleTeamMode(toggled, false);
  assert.equal(singleOwner.teamModeEnabled, false);

  const sampleTenantIds = base.tenants.filter((t) => t.status === 'Active').slice(0, 2).map((t) => t.id);
  const afterReminders = bulkSendTenantReminders(singleOwner, sampleTenantIds, 'December Rent Reminder');
  assert.equal(afterReminders.communications.length, singleOwner.communications.length + 2);
  assert.equal(afterReminders.domainEvents?.[0]?.type, 'NoticeSent');

  const expiringTenantIds = base.leases
    .filter((l) => l.status === 'Expiring Soon')
    .slice(0, 2)
    .map((l) => l.tenantId);
  const afterBulkRenewals = bulkStartLeaseRenewals(afterReminders, expiringTenantIds);
  assert.equal(afterBulkRenewals.auditTrail[0].action, 'BULK_RENEWAL_OFFERS_SENT');

  // Verify PaymentSettled domain event fires on confirmed payment reconciliation
  const finState = { ...afterBulkRenewals, activeUserId: 'emp-fin-1' };
  const unalloc = finState.payments.find((p) => p.settlementStatus === 'Unallocated')!;
  const openCharge = finState.charges.find((c) => c.status !== 'Paid')!;
  const settled = allocateAndReconcilePayment(finState, {
    paymentId: unalloc.id,
    chargeId: openCharge.id,
    amountToAllocate: unalloc.amount,
    confirmSettlement: true,
  });
  assert.equal(settled.state.domainEvents?.[0]?.type, 'PaymentSettled');
});

