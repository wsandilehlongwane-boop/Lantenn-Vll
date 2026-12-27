import test from 'node:test';
import assert from 'node:assert/strict';
import { generateEnterpriseSeedData } from '../enterprise/seedData';
import { ACCESS_TEMPLATES, ManagedEmployee } from './employeeAccess';
import {
  buildEnterpriseAuditEvent,
  createMockAssistantAdapter,
  getSuggestedPromptsBySet,
  processHomeAssistantInput,
} from './homeAssistantEngine';

const ownerActor: ManagedEmployee = {
  id: 'emp-owner',
  fullName: 'Thabo Mokoena',
  email: 'owner@lantenn.co.za',
  departmentId: 'dept-exec',
  departmentName: 'Executive',
  jobPosition: 'Organisation Owner',
  assignedPropertyIds: [],
  accessTemplateId: 'tpl-owner',
  accessTemplateName: ACCESS_TEMPLATES[0].name,
  permissions: ACCESS_TEMPLATES[0].permissions,
  approvalLimitZar: 500000,
  status: 'Active',
  invitedAt: '2026-01-01',
  isOwner: true,
};

const restrictedMaintenanceActor: ManagedEmployee = {
  id: 'emp-maint-limited',
  fullName: 'Sipho Ndlovu',
  email: 'sipho@lantenn.co.za',
  departmentId: 'dept-mnt',
  departmentName: 'Maintenance',
  jobPosition: 'Maintenance Coordinator',
  assignedPropertyIds: ['prop-2'],
  accessTemplateId: 'tpl-maintenance',
  accessTemplateName: 'Maintenance Coordinator — Standard',
  permissions: ['view_reports'], // intentionally missing send_notices & reconcile_payments
  approvalLimitZar: 5000,
  status: 'Active',
  invitedAt: '2026-02-01',
  isOwner: false,
};

test('suggested prompts are organized into the 4 required categories and support rotation', () => {
  const set0 = getSuggestedPromptsBySet(0);
  const set1 = getSuggestedPromptsBySet(1);

  assert.deepEqual(Object.keys(set0), [
    'Get an answer',
    'Manage maintenance',
    'Stay ahead',
    'Get things done',
  ]);
  assert.ok(set0['Get an answer'].some((p) => p.text.includes("haven't paid rent")));
  assert.ok(set0['Manage maintenance'].some((p) => p.text.includes('Unit 12')));
  assert.ok(set0['Stay ahead'].some((p) => p.text.includes('60 days')));
  assert.ok(set0['Get things done'].some((p) => p.text.includes('payment reminders')));
  assert.ok(set0['Get things done'].some((p) => p.text.includes('monthly property performance report')));
  assert.notEqual(set0['Get an answer'][0].text, set1['Get an answer'][0].text);
});

test('information requests retrieve real records and preserve conversational context for follow-up actions', async () => {
  const state = generateEnterpriseSeedData();

  // Turn 1: Information request about Unit 12
  const first = processHomeAssistantInput({
    state,
    actor: ownerActor,
    rawInput: "What's happening with Unit 12's maintenance request?",
    context: {},
  });

  assert.equal(first.turn.mode, 'information');
  assert.equal(first.turn.category, 'Manage maintenance');
  assert.ok(first.turn.headline.includes('Unit 12'));
  assert.ok(first.turn.summary.includes('awaiting contractor assignment'));
  assert.ok(first.turn.records.length > 0);
  assert.ok(first.nextContext.lastWorkOrderId);

  // Turn 2: Follow-up action WITHOUT repeating "Unit 12" — resolved from context!
  const followUp = processHomeAssistantInput({
    state,
    actor: ownerActor,
    rawInput: 'Update the tenant on their repair progress.',
    context: first.nextContext,
  });

  assert.equal(followUp.turn.mode, 'action');
  assert.ok(followUp.turn.proposedAction);
  assert.equal(followUp.turn.proposedAction.status, 'awaiting_confirmation');
  assert.equal(followUp.turn.proposedAction.confirmLabel, 'Confirm and send');
  assert.ok(followUp.turn.proposedAction.draftMessage.includes('awaiting contractor assignment'));

  // Execute via demonstration adapter only after explicit confirmation
  const adapter = createMockAssistantAdapter();
  const result = await adapter.executeAction(
    followUp.turn.proposedAction,
    ownerActor,
    followUp.turn.proposedAction.draftMessage
  );
  assert.equal(result.ok, true);
  assert.equal(result.isSimulated, true);
  assert.ok(result.auditRef.startsWith('AUD-AST-'));

  const auditEvent = buildEnterpriseAuditEvent({
    actor: ownerActor,
    proposal: followUp.turn.proposedAction,
    auditRef: result.auditRef,
    outcomeSummary: result.summary,
  });
  assert.equal(auditEvent.actorType, 'Delegated Human');
  assert.equal(auditEvent.agentName, 'Lantenn Assistant');
});

test('unpaid rent query chains into confirmation-gated payment reminders and enforces role permissions', async () => {
  const state = generateEnterpriseSeedData();

  const unpaid = processHomeAssistantInput({
    state,
    actor: ownerActor,
    rawInput: "Which tenants haven't paid rent this month?",
    context: {},
  });
  assert.equal(unpaid.turn.mode, 'information');
  assert.ok(unpaid.turn.records.length > 0);
  assert.ok((unpaid.nextContext.lastTenantIds?.length ?? 0) > 0);

  // Follow-up action using context
  const reminders = processHomeAssistantInput({
    state,
    actor: ownerActor,
    rawInput: 'Send them payment reminders',
    context: unpaid.nextContext,
  });
  assert.equal(reminders.turn.mode, 'action');
  assert.equal(reminders.turn.proposedAction?.kind, 'send-payment-reminders');
  assert.equal(reminders.turn.proposedAction?.status, 'awaiting_confirmation');

  // Restricted employee without send_notices is blocked cleanly
  const denied = processHomeAssistantInput({
    state,
    actor: restrictedMaintenanceActor,
    rawInput: 'Update the tenant in Unit 12 on the maintenance status.',
    context: {},
  });
  assert.equal(denied.turn.mode, 'permission_denied');
  assert.equal(denied.turn.proposedAction, undefined);

  // Demonstration adapter also rejects empty edited messages cleanly
  const adapter = createMockAssistantAdapter();
  const emptyFail = await adapter.executeAction(reminders.turn.proposedAction!, ownerActor, '   ');
  assert.equal(emptyFail.ok, false);
  assert.ok(emptyFail.errorMessage);
});

test('leases expiring in 60 days and monthly property performance report work end to end', () => {
  const state = generateEnterpriseSeedData();

  const leases = processHomeAssistantInput({
    state,
    actor: ownerActor,
    rawInput: 'Which leases expire in the next 60 days?',
    context: {},
  });
  assert.equal(leases.turn.mode, 'information');
  assert.equal(leases.turn.category, 'Stay ahead');
  assert.ok(leases.turn.records.length > 0);

  const report = processHomeAssistantInput({
    state,
    actor: ownerActor,
    rawInput: 'Prepare my monthly property performance report.',
    context: {},
  });
  assert.equal(report.turn.mode, 'action');
  assert.equal(report.turn.proposedAction?.kind, 'prepare-monthly-report');
  assert.equal(report.turn.proposedAction?.status, 'awaiting_confirmation');
});

test('generic maintenance query summarizes all open tickets while specific ticket queries return that exact ticket', () => {
  const state = generateEnterpriseSeedData();

  const generic = processHomeAssistantInput({
    state,
    actor: ownerActor,
    rawInput: "What's the update on maintenance?",
    context: {},
  });
  assert.equal(generic.turn.mode, 'information');
  assert.ok(generic.turn.headline.includes('open maintenance tickets'));
  assert.ok(generic.turn.records.length > 1);
  assert.ok(generic.turn.followUpPrompt?.toLowerCase().includes('specific'));

  // Specific by issue keyword ("heat pump")
  const heatPump = processHomeAssistantInput({
    state,
    actor: ownerActor,
    rawInput: "What's the update on the heat pump pressure valve?",
    context: {},
  });
  assert.equal(heatPump.turn.mode, 'information');
  assert.ok(heatPump.turn.headline.toLowerCase().includes('heat pump'));
  assert.equal(heatPump.turn.records.length, 1);

  // Specific by alphanumeric unit code ("Unit RSB-A-201")
  const unitCode = processHomeAssistantInput({
    state,
    actor: ownerActor,
    rawInput: 'Update on Unit RSB-A-201 maintenance',
    context: {},
  });
  assert.equal(unitCode.turn.mode, 'information');
  assert.ok(unitCode.turn.headline.includes('RSB-A-201'));
  assert.equal(unitCode.turn.records.length, 1);

  // Specific by work order number ("WO-2026-1041")
  const byRef = processHomeAssistantInput({
    state,
    actor: ownerActor,
    rawInput: 'Status of WO-2026-1041',
    context: {},
  });
  assert.equal(byRef.turn.mode, 'information');
  assert.ok(byRef.turn.summary.includes('WO-2026-1041'));
  assert.equal(byRef.turn.records.length, 1);
});

