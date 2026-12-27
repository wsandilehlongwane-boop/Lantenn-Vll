import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_LANTENN_STATE } from '../data/seedData';
import { computePortfolioSummary } from './portfolioMath';
import {
  computeMaintenanceSnapshot,
  computePortfolioNextAction,
  getJobProgressStep,
} from './autopilotEngine';

test('getJobProgressStep maps tickets cleanly into plain-English 4-step Uber progress', () => {
  const unassigned = INITIAL_LANTENN_STATE.maintenanceRequests.find((r) => r.id === 'mnt-1')!;
  assert.equal(getJobProgressStep(unassigned).step, 1);
  assert.equal(getJobProgressStep(unassigned).label, 'Reported');

  const withQuotes = INITIAL_LANTENN_STATE.maintenanceRequests.find((r) => r.id === 'mnt-2')!;
  const quotesStep = getJobProgressStep(withQuotes);
  assert.equal(quotesStep.step, 2);
  assert.match(quotesStep.label, /quote/i);

  const booked = INITIAL_LANTENN_STATE.maintenanceRequests.find((r) => r.id === 'mnt-3')!;
  const bookedStep = getJobProgressStep(booked, 'Apex Multi-Trade');
  assert.equal(bookedStep.step, 3);
  assert.equal(bookedStep.detail, 'Apex Multi-Trade');

  const done = INITIAL_LANTENN_STATE.maintenanceRequests.find((r) => r.stage === 'Closed')!;
  assert.equal(getJobProgressStep(done).step, 4);
  assert.equal(getJobProgressStep(done).label, 'Done & verified');
});

test('computeMaintenanceSnapshot accurately finds batch auto-quote jobs, savings, and repeat issues', () => {
  const snapshot = computeMaintenanceSnapshot(
    INITIAL_LANTENN_STATE.maintenanceRequests,
    INITIAL_LANTENN_STATE.contractors,
    INITIAL_LANTENN_STATE.properties,
    INITIAL_LANTENN_STATE.currentMonthLabel
  );

  assert.equal(snapshot.openCount, 8);
  assert.ok(snapshot.unassignedReadyForQuotes.length >= 1);

  // Verify mnt-1 (Plumbing) is auto-matched to all 4 plumbing companies
  const mnt1Batch = snapshot.unassignedReadyForQuotes.find((b) => b.requestId === 'mnt-1');
  assert.ok(mnt1Batch);
  assert.equal(mnt1Batch.serviceCategory, 'Plumbing');
  assert.equal(mnt1Batch.contractorIds.length, 4);

  // Verify quotes ready count and real repeat alert detection
  assert.ok(snapshot.quotesReadyJobsCount >= 1);
  assert.ok(snapshot.topRepeatAlert !== null);
  assert.equal(snapshot.topRepeatAlert?.propertyName, 'Island 15');
  assert.ok(snapshot.monthlyRepairSpend >= 0);
});

test('computePortfolioNextAction surfaces the highest-priority routine landlord action', () => {
  const summary = computePortfolioSummary(INITIAL_LANTENN_STATE);
  const next = computePortfolioNextAction(INITIAL_LANTENN_STATE, summary);
  // Seed state starts with 2 pending proofs of payment
  assert.equal(next.id, 'proofs');
  assert.equal(next.count, summary.pendingProofsCount);

  // Once proofs are approved, next action surfaces maintenance quotes
  const noProofsState = {
    ...INITIAL_LANTENN_STATE,
    proofsOfPayment: INITIAL_LANTENN_STATE.proofsOfPayment.map((p) => ({
      ...p,
      status: 'Approved' as const,
    })),
  };
  const nextAfterProofs = computePortfolioNextAction(
    noProofsState,
    computePortfolioSummary(noProofsState)
  );
  assert.equal(nextAfterProofs.id, 'quotes');
});
