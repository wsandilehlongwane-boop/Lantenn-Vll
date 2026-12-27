import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_LANTENN_STATE } from '../data/seedData';
import {
  buildAgenticTodoQueue,
  buildUpcomingDates,
  computePortfolioAnalytics,
  searchPortfolioGlobal,
} from './analyticsEngine';

test('buildAgenticTodoQueue surfaces real automatable landlord tasks ranked by urgency', () => {
  const todos = buildAgenticTodoQueue(INITIAL_LANTENN_STATE);
  assert.ok(todos.length >= 4);

  // Proof of payment confirmation should be #1 and automatable
  assert.equal(todos[0].kind, 'approve_proofs');
  assert.equal(todos[0].automatable, true);
  assert.equal(todos[0].count, 2);

  // Quotes ready and unassigned maintenance dispatch should be surfaced
  const quoteTask = todos.find((t) => t.kind === 'approve_best_quote');
  assert.ok(quoteTask);
  assert.equal(quoteTask.automatable, true);
  assert.ok(quoteTask.requestId);
  assert.ok(quoteTask.contractorId);

  const dispatchTask = todos.find((t) => t.kind === 'dispatch_maintenance_quotes');
  assert.ok(dispatchTask);
  assert.ok(dispatchTask.batchDispatches && dispatchTask.batchDispatches.length >= 1);
});

test('computePortfolioAnalytics calculates live collection, occupancy, cash flow, and automation savings', () => {
  const report = computePortfolioAnalytics(INITIAL_LANTENN_STATE);
  assert.equal(report.totalUnits, 20);
  assert.equal(report.occupiedUnits, 17);
  assert.equal(report.vacantUnits, 3);
  assert.equal(report.occupancyRate, 85);
  assert.equal(report.cashFlowSeries.length, 6);
  assert.equal(report.propertyPerformance.length, 5);
  assert.ok(report.vacantUnitPotentialMonthly > 0);
  assert.ok(report.automationCoverage.routineTasksReady >= 3);
  assert.ok(report.automationCoverage.estimatedMinutesSavedIfRun > 0);
  assert.equal(report.repeatIssueCount, 1);
});

test('searchPortfolioGlobal finds properties, tenants, repairs, and quick commands', () => {
  const propResults = searchPortfolioGlobal(INITIAL_LANTENN_STATE, 'Island 15');
  assert.ok(propResults.some((r) => r.category === 'Property' && r.title === 'Island 15'));

  const actionResults = searchPortfolioGlobal(INITIAL_LANTENN_STATE, 'remind');
  assert.ok(actionResults.some((r) => r.category === 'Action' && r.actionKind === 'remind_unpaid_rent'));

  const empty = searchPortfolioGlobal(INITIAL_LANTENN_STATE, '   ');
  assert.equal(empty.length, 0);
});

test('buildUpcomingDates returns 4 real schedule milestones', () => {
  const dates = buildUpcomingDates(INITIAL_LANTENN_STATE);
  assert.equal(dates.length, 4);
  assert.equal(dates[0].dayNum, '25');
  assert.equal(dates[1].dayNum, '28');
});
