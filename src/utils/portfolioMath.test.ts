import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_LANTENN_STATE, SAMPLE_BANK_STATEMENT } from '../data/seedData';
import {
  computeBuildingProfitability,
  computeExpenseBreakdown,
  computeLeaseRenewalStatus,
  computeMonthlyCashFlowSeries,
  computePortfolioSummary,
  computePropertyMetrics,
  computeReceiptTimingInsight,
  computeTenantPaymentSummary,
  detectRecurringMaintenanceIssues,
  filterMaintenanceByTab,
  filterTenantsByTab,
  formatAutomationSummary,
  formatOrdinalDay,
  formatZAR,
  getBankAccountForProperty,
  getMonthNameOnly,
  parseCsvStatement,
  reconcileBankStatementRows,
} from './portfolioMath';
import { evaluateAfterHoursReply } from './chatAssistant';

test('different properties resolve their own linked receiving bank accounts', () => {
  const pebble = INITIAL_LANTENN_STATE.properties.find((p) => p.id === 'prop-pebble')!;
  const lily = INITIAL_LANTENN_STATE.properties.find((p) => p.id === 'prop-lily')!;
  const cedar = INITIAL_LANTENN_STATE.properties.find((p) => p.id === 'prop-cedar')!;

  assert.equal(
    getBankAccountForProperty(pebble, INITIAL_LANTENN_STATE.bankAccounts)?.bankName,
    'First National Bank (FNB)'
  );
  assert.equal(
    getBankAccountForProperty(lily, INITIAL_LANTENN_STATE.bankAccounts)?.bankName,
    'Standard Bank'
  );
  assert.equal(
    getBankAccountForProperty(cedar, INITIAL_LANTENN_STATE.bankAccounts)?.bankName,
    'Nedbank'
  );
});

test('seed portfolio matches exact dashboard summary metrics including synced maintenance spend', () => {
  const summary = computePortfolioSummary(INITIAL_LANTENN_STATE);
  assert.equal(summary.rentCollected, 48500);
  assert.equal(summary.outstandingAmount, 4300);
  assert.equal(summary.unpaidUnitsCount, 2);
  assert.equal(summary.occupiedUnits, 17);
  assert.equal(summary.totalUnits, 20);
  assert.equal(summary.occupancyRate, 85);
  assert.equal(summary.openMaintenanceCount, 8);
  assert.equal(summary.pendingSignaturesCount, 3);
  assert.equal(summary.priorityCount, 3);
  assert.equal(summary.pendingProofsCount, 2);
  assert.equal(summary.monthlyExpenses, 5950);
  // Completed December repairs: 950 + 820 = 1770
  assert.equal(summary.maintenanceSpend, 1770);
  assert.equal(summary.totalExpenses, 7720);
  assert.equal(summary.netCashFlow, 40780);
  assert.equal(summary.profitMargin, 84);
});

test('recurring maintenance detector flags repeated unit issues and sums repair cost', () => {
  const alerts = detectRecurringMaintenanceIssues(
    INITIAL_LANTENN_STATE.maintenanceRequests,
    INITIAL_LANTENN_STATE.properties
  );
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].propertyName, 'Island 15');
  assert.equal(alerts[0].unitLabel, 'Unit 2B');
  assert.equal(alerts[0].category, 'Air Conditioning');
  assert.equal(alerts[0].count, 5);
  assert.equal(alerts[0].totalSpent, 4050);
  assert.match(alerts[0].recommendation, /replacing the aircon unit/i);
});

test('receipt timing insight computes days late and 6-month trend accurately', () => {
  const sipho = INITIAL_LANTENN_STATE.tenants.find((t) => t.id === 'ten-7');
  const insight = computeReceiptTimingInsight('08 Dec 2026', '01 Dec 2026', sipho);
  assert.equal(insight.isLate, true);
  assert.equal(insight.daysLate, 7);
  assert.equal(insight.timingLabel, '7 days late');
  assert.equal(insight.recentMonths.length, 6);
  assert.match(insight.trendSummary, /Paid late 2 times/i);

  const onTime = computeReceiptTimingInsight('01 Dec 2026', '01 Dec 2026', INITIAL_LANTENN_STATE.tenants[0]);
  assert.equal(onTime.isLate, false);
  assert.equal(onTime.timingLabel, 'Paid on due date');
});

test('financial chart series, expense breakdown, and building profitability compute cleanly', () => {
  const series = computeMonthlyCashFlowSeries(INITIAL_LANTENN_STATE);
  assert.equal(series.length, 6);
  assert.equal(series[5].shortLabel, 'Dec');
  assert.equal(series[5].income, 48500);
  assert.equal(series[5].expenses, 7720);
  assert.equal(series[5].netProfit, 40780);

  const breakdown = computeExpenseBreakdown(INITIAL_LANTENN_STATE);
  const maintSlice = breakdown.find((b) => b.source === 'maintenance');
  assert.ok(maintSlice);
  assert.equal(maintSlice.amount, 1770);

  const buildingRows = computeBuildingProfitability(INITIAL_LANTENN_STATE);
  assert.equal(buildingRows.length, 5);
  assert.ok(buildingRows[0].netProfit >= buildingRows[1].netProfit);
});

test('11 Pebble Place B property card computes exact monthly rent, occupancy, and standing', () => {
  const pebble = INITIAL_LANTENN_STATE.properties.find((p) => p.id === 'prop-pebble');
  assert.ok(pebble);
  const metrics = computePropertyMetrics(pebble, INITIAL_LANTENN_STATE);
  assert.equal(metrics.monthlyRent, 7000);
  assert.equal(metrics.occupancyRate, 100);
  assert.equal(metrics.totalUnits, 1);
  assert.equal(metrics.healthStatus, 'On Track');
});

test('automatic payment matching reconciles unpaid invoices from bank statement', () => {
  const matches = reconcileBankStatementRows(
    SAMPLE_BANK_STATEMENT,
    INITIAL_LANTENN_STATE.invoices,
    INITIAL_LANTENN_STATE.tenants,
    INITIAL_LANTENN_STATE.properties
  );
  assert.equal(matches.length, 3);
  assert.equal(matches[0].status, 'Exact Match');
  assert.equal(matches[0].matchedInvoiceId, 'inv-7');
  assert.equal(matches[1].status, 'Exact Match');
  assert.equal(matches[1].matchedInvoiceId, 'inv-11');
  assert.equal(matches[2].status, 'Unmatched');
});

test('marking an invoice paid updates collected and outstanding totals accurately', () => {
  const updatedState = {
    ...INITIAL_LANTENN_STATE,
    invoices: INITIAL_LANTENN_STATE.invoices.map((inv) =>
      inv.id === 'inv-7' ? { ...inv, amountPaid: inv.amount, status: 'Paid' as const } : inv
    ),
  };
  const summary = computePortfolioSummary(updatedState);
  assert.equal(summary.rentCollected, 51100);
  assert.equal(summary.outstandingAmount, 1700);
  assert.equal(summary.unpaidUnitsCount, 1);
});

test('tenant and maintenance filters partition records accurately', () => {
  const pending = filterTenantsByTab(
    INITIAL_LANTENN_STATE.tenants,
    'pending',
    '',
    INITIAL_LANTENN_STATE.properties
  );
  assert.equal(pending.length, 3);

  const archived = filterTenantsByTab(
    INITIAL_LANTENN_STATE.tenants,
    'archived',
    '',
    INITIAL_LANTENN_STATE.properties
  );
  assert.equal(archived.length, 1);

  const openJobs = filterMaintenanceByTab(INITIAL_LANTENN_STATE.maintenanceRequests, 'open');
  const completedJobs = filterMaintenanceByTab(
    INITIAL_LANTENN_STATE.maintenanceRequests,
    'completed'
  );
  assert.equal(openJobs.length, 8);
  assert.equal(completedJobs.length, 6);
});

test('ZAR formatting, payment history, and CSV parser work cleanly', () => {
  assert.equal(formatZAR(48500), 'R48,500.00');
  assert.equal(formatZAR(2600, true), '+R2,600.00');

  const naledi = INITIAL_LANTENN_STATE.tenants[0];
  const score = computeTenantPaymentSummary(naledi);
  assert.equal(score.percentage, 100);
  assert.equal(score.label, '100% on-time (11 of 11 months)');

  const parsed = parseCsvStatement('08 Dec 2026, FNB EFT, ISLAND15-4B, 2600\ninvalid-line');
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].reference, 'ISLAND15-4B');
  assert.equal(parsed[0].amount, 2600);
});

test('month naming, ordinal days, and automation summary format cleanly', () => {
  assert.equal(getMonthNameOnly('December 2026'), 'December');
  assert.equal(formatOrdinalDay(1), '1st');
  assert.equal(formatOrdinalDay(2), '2nd');
  assert.equal(formatOrdinalDay(3), '3rd');
  assert.equal(formatOrdinalDay(25), '25th');
  assert.equal(formatOrdinalDay(28), '28th');

  assert.equal(INITIAL_LANTENN_STATE.automationSettings.rentReminderSetupComplete, false);
  const auto = formatAutomationSummary(INITIAL_LANTENN_STATE.automationSettings);
  assert.equal(auto.headline, 'Running on autopilot');
  assert.equal(auto.activeCount, 5);
  assert.match(auto.detail, /28th via WhatsApp & Email/);
  assert.match(auto.detail, /Invoices on the 25th/);
  assert.match(auto.detail, /Late follow-up \+3d/);

  const threeChannel = formatAutomationSummary({
    ...INITIAL_LANTENN_STATE.automationSettings,
    rentReminderDay: 25,
    reminderChannels: { whatsapp: true, email: true, sms: true },
  });
  assert.match(threeChannel.detail, /25th via WhatsApp, Email & SMS/);
});

test('after-hours WhatsApp assistant answers maintenance, rent, and lease queries and escalates out-of-scope requests', () => {
  const contractorsById = new Map(INITIAL_LANTENN_STATE.contractors.map((c) => [c.id, c.name]));
  const sipho = INITIAL_LANTENN_STATE.tenants.find((t) => t.id === 'ten-7')!;
  const island = INITIAL_LANTENN_STATE.properties.find((p) => p.id === 'prop-island')!;

  const baseCtx = {
    tenant: sipho,
    property: island,
    invoices: INITIAL_LANTENN_STATE.invoices,
    maintenanceRequests: INITIAL_LANTENN_STATE.maintenanceRequests,
    bankAccounts: INITIAL_LANTENN_STATE.bankAccounts,
    contractorsById,
    currentMonthLabel: INITIAL_LANTENN_STATE.currentMonthLabel,
    landlordName: INITIAL_LANTENN_STATE.landlordName,
  };

  const maint = evaluateAfterHoursReply('Any update on my geyser repair ticket?', baseCtx);
  assert.equal(maint.handled, true);
  assert.equal(maint.topic, 'maintenance');
  assert.equal(maint.needsLandlordReply, false);
  assert.match(maint.replyText, /Geyser thermostat tripping circuit/);
  assert.match(maint.replyText, /Highveld Spark Electrical/);

  const rent = evaluateAfterHoursReply('What is my rent balance and EFT reference?', baseCtx);
  assert.equal(rent.handled, true);
  assert.equal(rent.topic, 'rent');
  assert.match(rent.replyText, /R2,600/);
  assert.match(rent.replyText, /ISLAND15-4B/);

  const lease = evaluateAfterHoursReply('When does my lease end and is my deposit held?', baseCtx);
  assert.equal(lease.handled, true);
  assert.equal(lease.topic, 'lease');
  assert.match(lease.replyText, /30 Jun 2027/);
  assert.match(lease.replyText, /R2,600/);

  const petRequest = evaluateAfterHoursReply('Hi Sandile, can I keep a small dog in my flat?', baseCtx);
  assert.equal(petRequest.handled, false);
  assert.equal(petRequest.topic, 'escalate');
  assert.equal(petRequest.needsLandlordReply, true);
  assert.match(petRequest.replyText, /personal approval/i);
});

test('lease renewal status flags leases expiring within 90 days accurately', () => {
  const soon = computeLeaseRenewalStatus('31 Jan 2027', '08 Dec 2026');
  assert.equal(soon.isExpiringSoon, true);
  assert.equal(soon.daysRemaining, 54);
  assert.equal(soon.badgeLabel, 'Ends in 54d');

  const far = computeLeaseRenewalStatus('30 Nov 2027', '08 Dec 2026');
  assert.equal(far.isExpiringSoon, false);
  assert.equal(far.badgeLabel, null);
});
