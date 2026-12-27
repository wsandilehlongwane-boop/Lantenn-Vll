import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPLOYEE_STEPS,
  OWNER_STEPS,
  TENANT_STEPS,
  advanceJourneyStep,
  applyPortfolioScaleRecommendation,
  completeJourney,
  createInitialOnboardingState,
  getJourneyProgressPercent,
  getResumeSummary,
  hasCompletedAnyOnboarding,
  lookupEmployeeInvitation,
  lookupTenantReference,
  recommendConfigurationForPortfolio,
  stepBackJourney,
  validateEmployeeStep,
  validateOwnerStep,
  validateSignInCredentials,
  validateTenantStep,
} from './engine';
import {
  confirmTicketContractorSlot,
  createInitialResidentPortalState,
  formatSaCurrency,
  getTicketActionHeading,
  getTimeOfDayGreeting,
  markResidentNotificationRead,
  recordResidentPayment,
  sendResidentMessage,
  submitResidentMaintenanceTicket,
  uploadResidentProofOfPayment,
} from './residentPortalState';

test('each journey is capped at 4-5 steps and never shares progress with another journey', () => {
  assert.equal(OWNER_STEPS.length, 5);
  assert.equal(EMPLOYEE_STEPS.length, 4);
  assert.equal(TENANT_STEPS.length, 4);

  const state = createInitialOnboardingState();
  const nextOwner = advanceJourneyStep(state.owner, OWNER_STEPS);
  const nextOwner2 = advanceJourneyStep(nextOwner, OWNER_STEPS);

  assert.equal(nextOwner2.currentStepIndex, 2);
  assert.equal(state.employee.currentStepIndex, 0);
  assert.equal(state.employee.started, false);
  assert.equal(state.tenant.currentStepIndex, 0);
  assert.equal(state.tenant.started, false);

  assert.equal(getJourneyProgressPercent(0, 5), 20);
  assert.equal(getJourneyProgressPercent(4, 5), 100);
  assert.equal(getJourneyProgressPercent(0, 4), 25);
  assert.equal(getJourneyProgressPercent(3, 4), 100);
});

test('portfolio size recommendations adapt management structure and departments automatically', () => {
  const solo = recommendConfigurationForPortfolio('solo');
  assert.equal(solo.recommendedStructure, 'self_managed');
  assert.equal(solo.allowSkipTeamSetup, true);

  const growing = recommendConfigurationForPortfolio('growing');
  assert.equal(growing.recommendedStructure, 'small_team');

  const enterprise = recommendConfigurationForPortfolio('enterprise');
  assert.equal(enterprise.recommendedStructure, 'enterprise');
  assert.ok(enterprise.recommendedDepartments.includes('Reports'));

  const initial = createInitialOnboardingState();
  const updated = applyPortfolioScaleRecommendation(initial.owner.data, 'enterprise');
  assert.equal(updated.businessProfile.scaleTier, 'enterprise');
  assert.equal(updated.managementConfig.managementStructure, 'enterprise');
});

test('owner journey validates essentials only and supports skipping optional Step 4', () => {
  const state = createInitialOnboardingState();
  assert.ok(validateOwnerStep(0, state.owner.data));

  state.owner.data.account.fullName = 'Nomsa Dlamini';
  state.owner.data.account.email = 'nomsa@highveld.co.za';
  state.owner.data.account.passwordConfigured = true;
  assert.equal(validateOwnerStep(0, state.owner.data), null);

  let prog = advanceJourneyStep(state.owner, OWNER_STEPS); // -> 1
  prog = advanceJourneyStep(prog, OWNER_STEPS); // -> 2
  prog = advanceJourneyStep(prog, OWNER_STEPS); // -> 3 (optional)
  prog = advanceJourneyStep(prog, OWNER_STEPS, { skipped: true }); // -> 4

  assert.equal(prog.currentStepIndex, 4);
  assert.deepEqual(prog.skippedStepIds, ['portfolio-team']);

  const back = stepBackJourney(prog);
  assert.equal(back.currentStepIndex, 3);
  const resume = getResumeSummary(prog, OWNER_STEPS);
  assert.equal(resume.canResume, true);
  assert.equal(resume.stepNumber, 5);
  assert.equal(resume.skippedCount, 1);
});

test('employee journey validates initials+4-digit invitation and skips OTP on step 2', () => {
  const state = createInitialOnboardingState();
  assert.ok(validateEmployeeStep(0, state.employee.data));
  assert.equal(lookupEmployeeInvitation('INVALID-CODE'), null);

  const inv = lookupEmployeeInvitation('TM-4821');
  assert.ok(inv);
  assert.equal(inv.jobPosition, 'Credit Controller');
  assert.ok(inv.permissions.includes('reconcile_payments'));
  assert.ok(!inv.permissions.includes('manage_team'));

  const customInv = lookupEmployeeInvitation('AH4092');
  assert.ok(customInv);
  assert.equal(customInv.code, 'AH-4092');

  state.employee.data.invitationCode = inv.code;
  state.employee.data.acceptedInvitation = inv;
  assert.equal(validateEmployeeStep(0, state.employee.data), null);

  state.employee.data.verification.mobilePhone = '+27 82 555 0101';
  state.employee.data.verification.passwordConfigured = true;
  state.employee.data.verification.otpVerified = false;
  assert.equal(validateEmployeeStep(1, state.employee.data), null);

  assert.ok(validateEmployeeStep(2, state.employee.data));
  state.employee.data.organisationConfirmed = true;
  state.employee.data.roleReviewed = true;
  assert.equal(validateEmployeeStep(2, state.employee.data), null);
});

test('resident journey skips verification code on step 2 and enforces lease signature for new residents', () => {
  const state = createInitialOnboardingState();
  assert.ok(validateTenantStep(0, state.tenant.data));

  const existingRecord = lookupTenantReference('LN-4021');
  assert.ok(existingRecord);
  assert.equal(existingRecord.unitNumber, '402');
  assert.equal(existingRecord.leaseStatus, 'signed');

  state.tenant.data.registrationReference = existingRecord.referenceCode;
  state.tenant.data.matchedRecord = existingRecord;
  assert.equal(validateTenantStep(0, state.tenant.data), null);

  // Step 2 requires name, email, and password — NO OTP verification code
  state.tenant.data.verification.fullName = existingRecord.tenantName;
  state.tenant.data.verification.email = existingRecord.tenantEmail;
  state.tenant.data.verification.passwordConfigured = true;
  state.tenant.data.verification.otpVerified = false;
  assert.equal(validateTenantStep(1, state.tenant.data), null);

  assert.ok(validateTenantStep(2, state.tenant.data));
  state.tenant.data.unitConfirmed = true;
  state.tenant.data.tenancyLinked = true;
  assert.equal(validateTenantStep(2, state.tenant.data), null);

  // New resident (pending signature) — must sign lease before continuing
  const newRecord = lookupTenantReference('DM-2084');
  assert.ok(newRecord);
  assert.equal(newRecord.leaseStatus, 'pending_signature');
  state.tenant.data.matchedRecord = newRecord;
  state.tenant.data.leaseDocument.signed = false;
  assert.match(validateTenantStep(2, state.tenant.data) ?? '', /sign your lease/i);

  state.tenant.data.leaseDocument.signed = true;
  assert.equal(validateTenantStep(2, state.tenant.data), null);

  const done = completeJourney(state.tenant, TENANT_STEPS);
  assert.ok(done.completedAt);
  assert.equal(getResumeSummary(done, TENANT_STEPS).isCompleted, true);
});

test('welcome back sign-in credentials validation and returning-user detection', () => {
  const initial = createInitialOnboardingState();
  assert.equal(hasCompletedAnyOnboarding(initial), false);

  const completed = {
    ...initial,
    tenant: completeJourney(initial.tenant, TENANT_STEPS),
  };
  assert.equal(hasCompletedAnyOnboarding(completed), true);

  assert.ok(validateSignInCredentials('', 'secret123'));
  assert.ok(validateSignInCredentials('invalid-email', 'secret123'));
  assert.ok(validateSignInCredentials('user@lantenn.co.za', '123'));
  assert.equal(validateSignInCredentials('user@lantenn.co.za', 'secret123'), null);
});

test('resident portal helpers format SA currency, upload proof of payment, and manage stacked tickets', () => {
  assert.equal(formatSaCurrency(14500), 'R 14,500.00');
  assert.equal(formatSaCurrency(0), 'R 0.00');
  assert.equal(formatSaCurrency(1234567.5), 'R 1,234,567.50');

  const rec = lookupTenantReference('LN-4021');
  assert.ok(rec);
  let portal = createInitialResidentPortalState({ ...rec, currentBalanceZar: 14500 });
  assert.equal(portal.tickets.length, 2);
  assert.equal(getTicketActionHeading(portal.tickets[0]), 'Confirm availability');
  assert.equal(getTicketActionHeading(portal.tickets[1]), 'Visit confirmed');

  // Confirm a proposed contractor availability slot on the front ticket
  const seedTicket = portal.tickets[0];
  const chosenSlot = seedTicket.contractor?.proposedSlots[0] ?? '';
  assert.ok(chosenSlot);
  const initialUpdateCount = seedTicket.updates.length;
  portal = confirmTicketContractorSlot(portal, seedTicket.id, chosenSlot);
  assert.equal(portal.tickets[0].status, 'Visit confirmed');
  assert.equal(getTicketActionHeading(portal.tickets[0]), 'Visit confirmed');
  assert.equal(portal.tickets[0].contractor?.confirmedSlot, chosenSlot);
  assert.equal(portal.tickets[0].updates.length, initialUpdateCount + 1);

  // Upload PDF proof of payment on Payments page
  portal = uploadResidentProofOfPayment(portal, {
    fileName: 'FNB-Proof-LSE-2026-0402.pdf',
    reference: rec.leaseNumber,
  });
  assert.equal(portal.proofOfPaymentPdf?.fileName, 'FNB-Proof-LSE-2026-0402.pdf');
  assert.equal(portal.proofOfPaymentPdf?.reference, rec.leaseNumber);

  // Pay fixed rent via Ozow Instant EFT
  portal = recordResidentPayment(portal, {
    amountZar: 14500,
    unitNumber: rec.unitNumber,
  });
  assert.equal(portal.currentBalanceZar, 0);
  assert.equal(portal.rentPaidThisMonth, true);
  assert.equal(portal.payments[0]?.method, 'Ozow Instant EFT');

  // Verify seeded notifications carry direct navigation targets
  assert.equal(
    portal.notifications.find((n) => n.id === 'notif-1')?.target.type,
    'maintenance'
  );
  assert.equal(
    portal.notifications.find((n) => n.id === 'notif-rent')?.target.type,
    'payments'
  );
  assert.equal(
    portal.notifications.find((n) => n.id === 'notif-2')?.target.type,
    'lease'
  );

  // Submit a new simplified maintenance ticket with photo/video — latest moves to index 0
  portal = submitResidentMaintenanceTicket(portal, {
    category: 'Plumbing',
    room: 'Kitchen',
    description: 'Kitchen tap leaking steadily under basin.',
    urgency: 'Urgent',
    availabilityDay: 'Tomorrow',
    availabilityWindow: 'Morning (08:00–12:00)',
    mediaAttachmentName: 'sink-leak.mp4',
  });
  assert.equal(portal.tickets.length, 3);
  assert.equal(portal.tickets[0].category, 'Plumbing');
  assert.equal(portal.tickets[0].room, 'Kitchen');
  assert.equal(portal.tickets[0].mediaAttachmentName, 'sink-leak.mp4');
  assert.equal(getTicketActionHeading(portal.tickets[0]), 'Awaiting approval');
  assert.equal(portal.notifications[0].target.type, 'maintenance');

  portal = sendResidentMessage(portal, {
    subject: 'Building access',
    body: 'Please assist with garage remote battery.',
  });
  assert.equal(portal.messages[0].sender, 'resident');

  const unreadId = portal.notifications.find((n) => !n.read)?.id;
  assert.ok(unreadId);
  portal = markResidentNotificationRead(portal, unreadId);
  assert.equal(portal.notifications.find((n) => n.id === unreadId)?.read, true);

  assert.equal(getTimeOfDayGreeting(9), 'Good morning');
  assert.equal(getTimeOfDayGreeting(14), 'Good afternoon');
  assert.equal(getTimeOfDayGreeting(20), 'Good evening');
});
