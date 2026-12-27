import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_LANTENN_STATE } from '../data/seedData';
import {
  LANTENN_COMMISSION_RATE_PERCENT,
  SERVICE_CATEGORIES,
  acceptContractorQuotation,
  buildContractorJobBrief,
  computeContractorTrustProfile,
  declineContractorQuotation,
  dispatchRequestToContractors,
  getContractorVisibleDispatches,
  getMatchingContractors,
  mapMaintenanceCategoryToServiceCategory,
  submitContractorResponse,
  submitVerifiedContractorReview,
  summarizeQuotationComparison,
} from './serviceProviderEngine';

test('category discovery matches relevant contractors across all 9 required service categories', () => {
  assert.equal(SERVICE_CATEGORIES.length, 9);
  const plumbers = getMatchingContractors(INITIAL_LANTENN_STATE.contractors, 'Plumbing', 'Waterloo');
  assert.ok(plumbers.length >= 2);
  assert.ok(plumbers.every((c) => c.serviceCategories?.includes('Plumbing')));

  const painters = getMatchingContractors(INITIAL_LANTENN_STATE.contractors, 'Painting', 'Umhlanga');
  assert.ok(painters.length >= 2);

  assert.equal(mapMaintenanceCategoryToServiceCategory('Plumbing', 'Leaking tap'), 'Plumbing');
  assert.equal(mapMaintenanceCategoryToServiceCategory('Electrical & Geyser'), 'Electrical');
});

test('trust profiles strictly derive ratings and completed jobs from real records without artificial fabrication', () => {
  const highveld = INITIAL_LANTENN_STATE.contractors.find((c) => c.id === 'con-2')!;
  const trustHighveld = computeContractorTrustProfile(
    highveld,
    INITIAL_LANTENN_STATE.maintenanceRequests,
    INITIAL_LANTENN_STATE.contractorReviews
  );
  assert.equal(trustHighveld.completedLantennJobs, 5);
  assert.equal(trustHighveld.reviewCount, 3);
  assert.equal(trustHighveld.averageOverallRating, 4.7);
  assert.equal(trustHighveld.isVerifiedWithDocs, true);

  // Contractor with 0 recorded reviews MUST show null average & "No reviews yet"
  const freshSpace = INITIAL_LANTENN_STATE.contractors.find((c) => c.id === 'con-6')!;
  const trustFresh = computeContractorTrustProfile(
    freshSpace,
    INITIAL_LANTENN_STATE.maintenanceRequests,
    INITIAL_LANTENN_STATE.contractorReviews
  );
  assert.equal(trustFresh.completedLantennJobs, 0);
  assert.equal(trustFresh.reviewCount, 0);
  assert.equal(trustFresh.averageOverallRating, null);
  assert.equal(trustFresh.ratingDisplay, 'No reviews yet');
  assert.equal(trustFresh.isVerifiedWithDocs, false);
});

test('job brief strictly enforces landlord authorisation before sharing tenant contact or access notes', () => {
  const req = INITIAL_LANTENN_STATE.maintenanceRequests.find((r) => r.id === 'mnt-1')!;
  const prop = INITIAL_LANTENN_STATE.properties.find((p) => p.id === req.propertyId);
  const tenant = INITIAL_LANTENN_STATE.tenants.find((t) => t.id === req.tenantId);

  const briefRestricted = buildContractorJobBrief(req, prop, tenant, {
    shareTenantContactAuthorized: false,
    shareAccessNotesAuthorized: false,
  });
  assert.equal(briefRestricted.tenantContact, null);
  assert.equal(briefRestricted.accessNotes, null);
  assert.equal(briefRestricted.propertyName, '11 Pebble Place B');
  assert.equal(briefRestricted.unitLabel, 'Unit 1B');
  assert.equal(briefRestricted.photos.length, 1);

  const briefAuthorized = buildContractorJobBrief(req, prop, tenant, {
    shareTenantContactAuthorized: true,
    shareAccessNotesAuthorized: true,
  });
  assert.equal(briefAuthorized.tenantContact?.name, 'Naledi Khumalo');
  assert.ok(briefAuthorized.tenantContact?.phone);
});

test('end-to-end dispatch -> multi-quote responses -> landlord acceptance -> single award lock + Ozow 10% commission model', () => {
  const req = INITIAL_LANTENN_STATE.maintenanceRequests.find((r) => r.id === 'mnt-1')!;
  const con1 = INITIAL_LANTENN_STATE.contractors.find((c) => c.id === 'con-1')!;
  const con5 = INITIAL_LANTENN_STATE.contractors.find((c) => c.id === 'con-5')!;

  // 1. Dispatch to two plumbers (no duplicate ticket created)
  const disp = dispatchRequestToContractors(
    req,
    [con1.id, con5.id],
    INITIAL_LANTENN_STATE.contractors,
    'Sandile',
    {
      landlordMessage: 'Please quote and confirm earliest availability.',
      shareTenantContactAuthorized: false,
      shareAccessNotesAuthorized: true,
      serviceCategory: 'Plumbing',
      nowIso: '2026-12-18T05:00:00.000Z',
    }
  );
  assert.equal(disp.ok, true);
  assert.equal(disp.dispatchedCount, 2);
  assert.equal(disp.updatedRequest.id, req.id);

  // Duplicate send to same contractors is blocked cleanly
  const dupDisp = dispatchRequestToContractors(
    disp.updatedRequest,
    [con1.id],
    INITIAL_LANTENN_STATE.contractors,
    'Sandile',
    {
      shareTenantContactAuthorized: false,
      shareAccessNotesAuthorized: true,
    }
  );
  assert.equal(dupDisp.ok, false);

  // Contractor access scoping: con-1 sees this job, con-6 does NOT
  assert.equal(getContractorVisibleDispatches([disp.updatedRequest], con1.id).length, 1);
  assert.equal(getContractorVisibleDispatches([disp.updatedRequest], 'con-6').length, 0);

  // 2. First contractor responds -> landlord notified, NOT auto-awarded
  const resp1 = submitContractorResponse(disp.updatedRequest, con1, {
    interested: true,
    available: true,
    estimatedAttendance: 'Today, 15:00',
    quotedAmount: 850,
    contractorNotes: 'Includes new mixer cartridge.',
    nowIso: '2026-12-18T05:15:00.000Z',
  });
  assert.equal(resp1.ok, true);
  assert.equal(resp1.updatedRequest.contractorId, undefined);
  assert.equal(resp1.updatedRequest.stage, 'Awaiting landlord approval');

  // 3. Second contractor also responds
  const resp2 = submitContractorResponse(resp1.updatedRequest, con5, {
    interested: true,
    available: true,
    estimatedAttendance: 'Tomorrow, 09:00',
    quotedAmount: 1100,
    nowIso: '2026-12-18T05:30:00.000Z',
  });
  assert.equal(resp2.ok, true);

  // 4. Landlord accepts Contractor 1 -> assigns job, notifies Contractor 5, creates Ozow 10% commission record
  const award = acceptContractorQuotation(
    resp2.updatedRequest,
    con1.id,
    INITIAL_LANTENN_STATE.contractors,
    'Sandile',
    '2026-12-18T05:45:00.000Z'
  );
  assert.equal(award.ok, true);
  assert.equal(award.notifiedOtherCount, 1);
  assert.equal(award.updatedRequest.contractorId, con1.id);
  assert.equal(award.updatedRequest.stage, 'Scheduled');
  assert.equal(award.updatedRequest.scheduledVisitLabel, 'Today, 15:00');
  assert.equal(
    award.updatedRequest.dispatches?.find((d) => d.contractorId === con5.id)?.status,
    'Not Selected'
  );

  // Ozow payment readiness with 10% commission (NO simulated payment processed)
  const pa = award.updatedRequest.paymentAgreement!;
  assert.equal(pa.provider, 'Ozow');
  assert.equal(pa.paymentStatus, 'Pending Completion');
  assert.equal(pa.transactionReference, undefined);
  assert.equal(pa.commissionRatePercent, LANTENN_COMMISSION_RATE_PERCENT);
  assert.equal(pa.agreedAmount, 850);
  assert.equal(pa.lantennCommission, 85);
  assert.equal(pa.contractorNetPayout, 765);

  // 5. Prevent another contractor from accepting/responding after award
  const blockedResp = submitContractorResponse(award.updatedRequest, con5, {
    interested: true,
    available: true,
    quotedAmount: 790,
  });
  assert.equal(blockedResp.ok, false);
});

test('declining a quotation marks only that contractor declined and leaves others open', () => {
  const mnt2 = INITIAL_LANTENN_STATE.maintenanceRequests.find((r) => r.id === 'mnt-2')!;
  const afterDecline = declineContractorQuotation(
    mnt2,
    'con-4',
    INITIAL_LANTENN_STATE.contractors,
    'Sandile',
    'Preferred lower quote'
  );
  assert.equal(
    afterDecline.dispatches?.find((d) => d.contractorId === 'con-4')?.status,
    'Declined by Landlord'
  );
  assert.equal(
    afterDecline.dispatches?.find((d) => d.contractorId === 'con-3')?.status,
    'Responded'
  );
});

test('verified reviews are strictly restricted to completed/closed Lantenn jobs and prevent duplicates', () => {
  // Open job cannot be reviewed
  const openRes = submitVerifiedContractorReview(
    INITIAL_LANTENN_STATE.maintenanceRequests,
    INITIAL_LANTENN_STATE.contractorReviews,
    {
      maintenanceRequestId: 'mnt-3',
      contractorId: 'con-2',
      propertyName: 'Island 15',
      landlordName: 'Sandile',
      overallRating: 5,
      qualityRating: 5,
      communicationRating: 5,
      reliabilityRating: 5,
    }
  );
  assert.equal(openRes.ok, false);

  // Already reviewed completed job cannot be double-reviewed
  const dupRes = submitVerifiedContractorReview(
    INITIAL_LANTENN_STATE.maintenanceRequests,
    INITIAL_LANTENN_STATE.contractorReviews,
    {
      maintenanceRequestId: 'mnt-ac-3',
      contractorId: 'con-2',
      propertyName: 'Island 15',
      landlordName: 'Sandile',
      overallRating: 5,
      qualityRating: 5,
      communicationRating: 5,
      reliabilityRating: 5,
    }
  );
  assert.equal(dupRes.ok, false);

  // Unreviewed completed job (mnt-ac-4) succeeds cleanly
  const validRes = submitVerifiedContractorReview(
    INITIAL_LANTENN_STATE.maintenanceRequests,
    INITIAL_LANTENN_STATE.contractorReviews,
    {
      maintenanceRequestId: 'mnt-ac-4',
      contractorId: 'con-2',
      propertyName: 'Island 15',
      landlordName: 'Sandile',
      overallRating: 5,
      qualityRating: 4,
      communicationRating: 5,
      reliabilityRating: 5,
      comment: 'Fast turnaround and clear explanation.',
    }
  );
  assert.equal(validRes.ok, true);
  assert.equal(validRes.review?.overallRating, 5);
});

test('auto-matching returns 4 distinct Plumbing options (including multi-trade firms) and ranks best price across quotes', () => {
  const plumbers = getMatchingContractors(INITIAL_LANTENN_STATE.contractors, 'Plumbing', 'Waterloo');
  assert.equal(plumbers.length, 4);
  // Multi-service company listing Plumbing among multiple services is included
  const multiTrade = plumbers.find((c) => c.id === 'con-11');
  assert.ok(multiTrade);
  assert.ok((multiTrade.serviceCategories?.length ?? 0) >= 2);

  // Send quote request to all 4 plumbing companies and compare 3 returned quotations
  const req = INITIAL_LANTENN_STATE.maintenanceRequests.find((r) => r.id === 'mnt-1')!;
  const disp = dispatchRequestToContractors(
    req,
    plumbers.map((p) => p.id),
    INITIAL_LANTENN_STATE.contractors,
    'Sandile',
    {
      shareTenantContactAuthorized: false,
      shareAccessNotesAuthorized: true,
      serviceCategory: 'Plumbing',
    }
  );
  assert.equal(disp.ok, true);
  assert.equal(disp.dispatchedCount, 4);

  const c1 = plumbers[0];
  const c2 = plumbers[1];
  const c3 = plumbers[2];

  const r1 = submitContractorResponse(disp.updatedRequest, c1, {
    interested: true,
    available: true,
    quotedAmount: 1180,
    estimatedAttendance: 'Tomorrow, 09:00',
  });
  const r2 = submitContractorResponse(r1.updatedRequest, c2, {
    interested: true,
    available: true,
    quotedAmount: 820,
    estimatedAttendance: 'Today, 15:00',
  });
  const r3 = submitContractorResponse(r2.updatedRequest, c3, {
    interested: true,
    available: true,
    quotedAmount: 960,
    estimatedAttendance: 'Today, 17:00',
  });

  const comparison = summarizeQuotationComparison(r3.updatedRequest.dispatches ?? []);
  assert.equal(comparison.totalRequested, 4);
  assert.equal(comparison.respondedCount, 3);
  assert.equal(comparison.awaitingCount, 1);
  assert.equal(comparison.lowestQuotedAmount, 820);
  assert.equal(comparison.highestQuotedAmount, 1180);
  assert.equal(comparison.savingsVsHighest, 360);
  assert.deepEqual(comparison.bestPriceContractorIds, [c2.id]);
  // Sorted lowest quote first, awaiting last
  assert.equal(comparison.sortedDispatches[0].contractorId, c2.id);
  assert.equal(comparison.sortedDispatches[1].contractorId, c3.id);
  assert.equal(comparison.sortedDispatches[2].contractorId, c1.id);
  assert.equal(comparison.sortedDispatches[3].status, 'Sent');
});

