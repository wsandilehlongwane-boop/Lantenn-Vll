import assert from 'node:assert/strict';
import test from 'node:test';
import { generateEnterpriseSeedData } from '../enterprise/seedData';
import {
  addPropertyToEnterprise,
  createInitialOrgSetupState,
  generateBulkUnits,
  getLoginGreeting,
  getNextActiveStep,
  getPrevActiveStep,
  getSetupProgress,
  isStepSkipped,
  toggleRoleCapability,
} from './orgSetup';

const enterpriseState = generateEnterpriseSeedData();

test('getLoginGreeting rotates across crisp Workday-style greetings on different logins', () => {
  assert.equal(getLoginGreeting(0, 'Thabo'), 'Welcome!');
  assert.equal(getLoginGreeting(1, 'Thabo'), "Let's get started!");
  assert.equal(getLoginGreeting(2, 'Thabo'), 'Good to see you!');
  assert.equal(getLoginGreeting(3, 'Thabo'), "Let's get the job done!");
  assert.equal(getLoginGreeting(4, 'Thabo'), 'Welcome back, Thabo!');
  assert.equal(getLoginGreeting(5, 'Thabo'), 'Welcome!');
});

test('self_managed management model skips departments, team invites, roles, and permissions', () => {
  const seed = createInitialOrgSetupState(enterpriseState);
  const soloState = { ...seed, managementStructure: 'self_managed' as const };

  assert.equal(isStepSkipped('departments', 'self_managed'), true);
  assert.equal(isStepSkipped('team-invites', 'self_managed'), true);
  assert.equal(isStepSkipped('job-roles', 'self_managed'), true);
  assert.equal(isStepSkipped('permissions', 'self_managed'), true);
  assert.equal(isStepSkipped('integrations', 'self_managed'), false);

  assert.equal(getNextActiveStep('management-model', 'self_managed'), 'integrations');
  assert.equal(getPrevActiveStep('integrations', 'self_managed'), 'management-model');

  const progress = getSetupProgress(soloState);
  assert.equal(progress.activeTotal, 5);
  assert.equal(progress.skippedCount, 4);
});

test('generateBulkUnits creates unique apartment numbers across floors without duplicates', () => {
  const property = enterpriseState.properties[0];
  const building = enterpriseState.buildings.find((b) => b.propertyId === property.id)!;

  const firstBatch = generateBulkUnits(
    {
      propertyId: property.id,
      buildingId: building.id,
      startFloor: 1,
      floorCount: 3,
      unitsPerFloor: 4,
      unitType: '2 Bed',
      monthlyRent: 12000,
      sqm: 74,
      prefix: 'Z',
    },
    enterpriseState.units
  );

  assert.equal(firstBatch.length, 12);
  assert.equal(firstBatch[0].unitNumber, 'Z101');
  assert.equal(firstBatch[11].unitNumber, 'Z304');

  // Re-running with identical prefix/floors skips duplicates cleanly
  const secondBatch = generateBulkUnits(
    {
      propertyId: property.id,
      buildingId: building.id,
      startFloor: 1,
      floorCount: 3,
      unitsPerFloor: 4,
      unitType: '2 Bed',
      monthlyRent: 12000,
      sqm: 74,
      prefix: 'Z',
    },
    [...enterpriseState.units, ...firstBatch]
  );
  assert.equal(secondBatch.length, 0);
});

test('addPropertyToEnterprise appends a residential complex and initial Block A cleanly', () => {
  const { nextState, createdProperty, createdBuilding } = addPropertyToEnterprise(
    enterpriseState,
    {
      name: 'Sandton Central Lofts',
      streetAddress: '18 Maude Street',
      suburb: 'Sandton',
      city: 'Johannesburg',
      province: 'Gauteng',
      propertyType: 'High-Rise Apartments',
      ownerName: 'Highveld Residential Group',
    }
  );

  assert.equal(nextState.properties.length, enterpriseState.properties.length + 1);
  assert.equal(nextState.buildings.length, enterpriseState.buildings.length + 1);
  assert.equal(createdBuilding.propertyId, createdProperty.id);
  assert.equal(createdProperty.name, 'Sandton Central Lofts');
});

test('toggleRoleCapability toggles standard roles and protects Organisation Owner lockouts', () => {
  const seed = createInitialOrgSetupState(enterpriseState);

  const afterOwnerAttempt = toggleRoleCapability(seed.roles, 'role-owner', 'manage_team');
  const ownerRole = afterOwnerAttempt.find((r) => r.id === 'role-owner')!;
  assert.ok(ownerRole.capabilities.includes('manage_team'));

  const afterPmToggle = toggleRoleCapability(seed.roles, 'role-pm', 'reconcile_payments');
  const pmRole = afterPmToggle.find((r) => r.id === 'role-pm')!;
  assert.ok(pmRole.capabilities.includes('reconcile_payments'));
});
