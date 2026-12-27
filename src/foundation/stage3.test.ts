import test from 'node:test';
import assert from 'node:assert/strict';
import { generateEnterpriseSeedData } from '../enterprise/seedData';
import {
  analyzeCustomDepartment,
  buildCustomDepartmentCards,
  createCoreDepartments,
} from './departmentEngine';
import {
  activateEmployeeAccount,
  buildEmployeeHomeContext,
  createInitialManagedEmployees,
  getAllowedNavForEmployee,
  recommendAccessTemplate,
} from './employeeAccess';
import { buildFoundationSeed } from './navigation';
import { computeOnboardingProgress } from './onboardingProgress';

test('analyzeCustomDepartment tailors Cleaning, Security, Parking, and arbitrary departments', () => {
  const cleaning = analyzeCustomDepartment('Cleaning');
  assert.equal(cleaning.domainCategory, 'cleaning');
  assert.equal(cleaning.iconKey, 'sparkles');
  assert.deepEqual(
    cleaning.subNav.map((s) => s.label),
    ['Overview', 'Daily Schedules', 'Unit Turnovers', 'Supplies & Teams']
  );

  const security = analyzeCustomDepartment('Estate Security');
  assert.equal(security.domainCategory, 'security');
  assert.equal(security.iconKey, 'shield');
  assert.ok(security.subNav.some((s) => s.label === 'Guard Roster'));

  const parking = analyzeCustomDepartment('Basement Parking');
  assert.equal(parking.domainCategory, 'parking');
  assert.equal(parking.iconKey, 'car');

  const custom = analyzeCustomDepartment('Resident Events');
  assert.equal(custom.domainCategory, 'general');
  assert.equal(custom.iconKey, 'briefcase');
  assert.equal(custom.name, 'Resident Events');
  assert.equal(custom.subNav.length, 4);
});

test('buildCustomDepartmentCards generates building-backed showcase cards', () => {
  const state = generateEnterpriseSeedData();
  const cleaning = analyzeCustomDepartment('Cleaning');
  const cards = buildCustomDepartmentCards(cleaning, state);
  assert.equal(cards.length, state.properties.length);
  assert.equal(cards[0].title, state.properties[0].name);
  assert.equal(cards[0].ctaLabel, 'Open Cleaning');
});

test('recommendAccessTemplate selects Credit Controller — Standard for Finance Credit Controller', () => {
  const tpl = recommendAccessTemplate('Finance', 'Credit Controller');
  assert.equal(tpl.id, 'tpl-credit-controller');
  assert.equal(tpl.name, 'Credit Controller — Standard');
  assert.ok(tpl.permissions.includes('reconcile_payments'));
  assert.ok(!tpl.permissions.includes('manage_team'));

  const cleaningTpl = recommendAccessTemplate('Cleaning', 'Cleaning Supervisor');
  assert.equal(cleaningTpl.id, 'tpl-dept-lead');
  assert.equal(cleaningTpl.name, 'Cleaning Supervisor — Standard');
});

test('activateEmployeeAccount transitions Thabo Mthembu to Active and scopes navigation + home', () => {
  const state = generateEnterpriseSeedData();
  const coreDepts = createCoreDepartments();
  const cleaning = analyzeCustomDepartment('Cleaning');
  const allDepts = [...coreDepts, cleaning];
  const seed = buildFoundationSeed(state);

  const initialEmployees = createInitialManagedEmployees(state);
  const thabo = initialEmployees.find((e) => e.fullName === 'Thabo Mthembu');
  assert.ok(thabo);
  assert.equal(thabo.status, 'Pending Activation');

  const activated = activateEmployeeAccount(initialEmployees, thabo.id);
  const activeThabo = activated.find((e) => e.id === thabo.id)!;
  assert.equal(activeThabo.status, 'Active');
  assert.ok(activeThabo.activatedAt);

  const nav = getAllowedNavForEmployee(activeThabo, allDepts);
  assert.equal(nav.allowedCoreSections.has('payments'), true);
  assert.equal(nav.allowedCoreSections.has('tenants'), true);
  assert.equal(nav.allowedCoreSections.has('settings'), false);
  assert.equal(nav.allowedCoreSections.has('maintenance'), false);
  assert.equal(nav.allowedCustomDepartmentIds.has(cleaning.id), false);

  const owner = activated.find((e) => e.isOwner)!;
  const ownerNav = getAllowedNavForEmployee(owner, allDepts);
  assert.equal(ownerNav.allowedCoreSections.has('settings'), true);
  assert.equal(ownerNav.allowedCustomDepartmentIds.has(cleaning.id), true);

  const homeCtx = buildEmployeeHomeContext(activeThabo, state, seed.tasks, allDepts);
  assert.ok(homeCtx.quickPills.some((p) => p.label === 'Bank Deposits'));
  assert.ok(homeCtx.tasks.length >= 2);
  assert.ok(homeCtx.tasks[0].sourceLabel.includes('Finance'));
});

test('computeOnboardingProgress starts pre-filled at 20% and reaches 100% on the final card', () => {
  assert.equal(computeOnboardingProgress(0, 6), 20);
  assert.ok(computeOnboardingProgress(1, 6) > 20);
  assert.ok(computeOnboardingProgress(4, 6) > 80);
  assert.equal(computeOnboardingProgress(5, 6), 100);
  assert.equal(computeOnboardingProgress(0, 4), 20);
  assert.equal(computeOnboardingProgress(3, 4), 100);
});
