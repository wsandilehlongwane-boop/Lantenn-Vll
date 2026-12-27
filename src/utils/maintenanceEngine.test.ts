import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_LANTENN_STATE } from '../data/seedData';
import {
  applyQuoteDecisionToRequest,
  buildNewMaintenanceRequestRecord,
  computeContractorPerformance,
  computeMaintenanceOverviewMetrics,
  computeMaintenanceTimeMetrics,
  DEFAULT_MAINTENANCE_SLA,
  formatDurationCompact,
  normalizeMaintenancePriority,
  normalizeMaintenanceStage,
  scopeMaintenanceRequestsForViewer,
  suggestPriorityForIssue,
  transitionMaintenanceStageRecord,
} from './maintenanceEngine';

test('backward-compatible normalizers map legacy priority and stage strings cleanly', () => {
  assert.equal(normalizeMaintenancePriority('Standard'), 'Normal');
  assert.equal(normalizeMaintenancePriority('Emergency'), 'Emergency');
  assert.equal(normalizeMaintenanceStage('Quotes Requested'), 'Awaiting landlord approval');
  assert.equal(normalizeMaintenanceStage('Contractor Assigned'), 'Contractor assigned');
  assert.equal(normalizeMaintenanceStage('In Progress'), 'In progress');
  assert.equal(normalizeMaintenanceStage('Closed'), 'Closed');
});

test('elapsed time, SLA targets, and overdue flags calculate dynamically and accurately', () => {
  const nowMs = Date.parse('2026-12-18T12:22:00.000Z');
  const tapReq = INITIAL_LANTENN_STATE.maintenanceRequests.find((r) => r.id === 'mnt-1')!;
  const metrics = computeMaintenanceTimeMetrics(tapReq, DEFAULT_MAINTENANCE_SLA, nowMs);

  // Reported at 2026-12-18T00:15:00.000Z -> 12h 7m elapsed; Urgent acknowledge target is 4h -> overdue by 8h 7m
  assert.equal(metrics.isOverdue, true);
  assert.equal(metrics.applicableTargetHours, 4);
  assert.match(metrics.overdueByLabel ?? '', /Overdue by 8h 7m/);
  assert.equal(formatDurationCompact(4 * 3600000 + 32 * 60000), '4h 32m');

  // Contractor-assigned unaccepted escalation triggers on mnt-7
  const dimMeter = INITIAL_LANTENN_STATE.maintenanceRequests.find((r) => r.id === 'mnt-7')!;
  const meterMetrics = computeMaintenanceTimeMetrics(dimMeter, DEFAULT_MAINTENANCE_SLA, nowMs);
  assert.ok(
    meterMetrics.escalationReasons.some((r) => r.includes('Contractor has not accepted assignment'))
  );
});

test('maintenance overview indicators reflect exact open, urgent, unassigned, approval, and overdue counts', () => {
  const nowMs = Date.parse('2026-12-18T06:00:00.000Z');
  const overview = computeMaintenanceOverviewMetrics(
    INITIAL_LANTENN_STATE.maintenanceRequests,
    DEFAULT_MAINTENANCE_SLA,
    nowMs
  );

  assert.equal(overview.totalOpen, 8);
  assert.equal(overview.totalCompleted, 6);
  assert.equal(overview.urgentCount, 3); // mnt-ac-5, mnt-1, mnt-3
  assert.equal(overview.awaitingAssignmentCount, 3); // mnt-ac-5, mnt-1, mnt-4
  assert.equal(overview.awaitingApprovalCount, 2); // mnt-2, mnt-6
  assert.ok(overview.overdueCount >= 1);
});

test('priority classifier detects emergencies and never downgrades higher user selection', () => {
  const burst = suggestPriorityForIssue('Burst water pipe flooding hallway', 'Water everywhere');
  assert.equal(burst.suggested, 'Emergency');
  assert.equal(burst.isEmergencySignal, true);

  // Never downgrade an Emergency selected by user even if text looks cosmetic
  const kept = suggestPriorityForIssue('Small paint mark', 'Touch up needed', 'Emergency');
  assert.equal(kept.suggested, 'Emergency');
});

test('workflow stage transitions record timestamps, actor activity, and distinguish Completed vs Closed', () => {
  const req = INITIAL_LANTENN_STATE.maintenanceRequests.find((r) => r.id === 'mnt-1')!;
  const acked = transitionMaintenanceStageRecord(
    req,
    'Acknowledged',
    { name: 'Sandile', role: 'Landlord' },
    { nowIso: '2026-12-18T05:00:00.000Z' }
  );
  assert.equal(acked.stage, 'Acknowledged');
  assert.equal(acked.timestamps?.acknowledgedAt, '2026-12-18T05:00:00.000Z');
  assert.ok((acked.activityLog?.length ?? 0) > (req.activityLog?.length ?? 0));

  const completed = transitionMaintenanceStageRecord(
    acked,
    'Completed',
    { name: 'KZN Rapid Plumbing', role: 'Contractor' },
    { nowIso: '2026-12-18T09:00:00.000Z', actualCost: 780 }
  );
  assert.equal(completed.stage, 'Completed');
  assert.equal(completed.actualCost, 780);
  assert.equal(completed.timestamps?.completedAt, '2026-12-18T09:00:00.000Z');
  assert.equal(completed.timestamps?.closedAt, undefined);

  const closed = transitionMaintenanceStageRecord(
    completed,
    'Closed',
    { name: 'Sandile', role: 'Landlord' },
    { nowIso: '2026-12-18T10:30:00.000Z' }
  );
  assert.equal(closed.stage, 'Closed');
  assert.equal(closed.timestamps?.closedAt, '2026-12-18T10:30:00.000Z');
});

test('quotation approval records decision timestamp, approved amount, and advances status', () => {
  const doorReq = INITIAL_LANTENN_STATE.maintenanceRequests.find((r) => r.id === 'mnt-2')!;
  const approved = applyQuoteDecisionToRequest(doorReq, 'Approved', 'Sandile', {
    nowIso: '2026-12-18T07:00:00.000Z',
    approvedAmount: 1150,
  });
  assert.equal(approved.quoteStatus, 'Approved');
  assert.equal(approved.approvedAmount, 1150);
  assert.equal(approved.quoteApprovedAt, '2026-12-18T07:00:00.000Z');
  assert.equal(approved.stage, 'Contractor assigned');
});

test('contractor performance and role-scoped visibility enforce accurate counts and boundaries', () => {
  const highveld = INITIAL_LANTENN_STATE.contractors.find((c) => c.id === 'con-2')!;
  const perf = computeContractorPerformance(highveld, INITIAL_LANTENN_STATE.maintenanceRequests);
  assert.equal(perf.outstandingJobs, 3); // mnt-3, mnt-5, mnt-7
  assert.ok(perf.jobsCompleted >= 5);
  assert.ok(perf.totalBilled > 0);

  const tenantScoped = scopeMaintenanceRequestsForViewer(
    INITIAL_LANTENN_STATE.maintenanceRequests,
    { role: 'Tenant', tenantId: 'ten-1' }
  );
  assert.equal(tenantScoped.length, 1);
  assert.equal(tenantScoped[0].id, 'mnt-1');

  const contractorScoped = scopeMaintenanceRequestsForViewer(
    INITIAL_LANTENN_STATE.maintenanceRequests,
    { role: 'Contractor', contractorId: 'con-3' }
  );
  assert.equal(contractorScoped.length, 3);
  assert.ok(contractorScoped.every((r) => r.contractorId === 'con-3'));
});

test('creating an Emergency maintenance request logs immediate escalation activity', () => {
  const rec = buildNewMaintenanceRequestRecord({
    propertyId: 'prop-pebble',
    unitLabel: 'Unit 1B',
    tenantId: 'ten-1',
    tenantName: 'Naledi Khumalo',
    title: 'Burst pipe under kitchen sink',
    description: 'Water flooding kitchen floor rapidly',
    category: 'Plumbing',
    priority: 'Emergency',
    submittedByRole: 'Tenant',
    nowIso: '2026-12-18T06:00:00.000Z',
  });
  assert.equal(rec.priority, 'Emergency');
  assert.equal(rec.stage, 'Reported');
  assert.ok(rec.activityLog?.some((a) => a.type === 'escalation'));
});
