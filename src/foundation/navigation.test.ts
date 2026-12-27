import assert from 'node:assert/strict';
import test from 'node:test';
import { generateEnterpriseSeedData } from '../enterprise/seedData';
import {
  RAIL_NAV_ITEMS,
  buildFoundationSeed,
  buildHubShowcaseCards,
  getPendingTaskCount,
  getRailItem,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  searchFoundation,
  toggleSavedRecord,
  toggleTaskCompleted,
} from './navigation';

const enterpriseState = generateEnterpriseSeedData();

test('buildFoundationSeed creates populated tasks, notifications, announcements, dates, and saved items', () => {
  const seed = buildFoundationSeed(enterpriseState);
  assert.ok(seed.tasks.length >= 4);
  assert.ok(seed.notifications.length >= 3);
  assert.equal(seed.announcements.length, 3);
  assert.equal(seed.importantDates.length, 3);
  assert.ok(seed.savedItems.length >= 1);
  assert.equal(getPendingTaskCount(seed.tasks), seed.tasks.length);
  assert.ok(getUnreadNotificationCount(seed.notifications) > 0);
});

test('toggleTaskCompleted decrements and restores pending task count accurately', () => {
  const seed = buildFoundationSeed(enterpriseState);
  const initialCount = getPendingTaskCount(seed.tasks);
  const firstId = seed.tasks[0].id;

  const afterComplete = toggleTaskCompleted(seed.tasks, firstId);
  assert.equal(getPendingTaskCount(afterComplete), initialCount - 1);
  assert.equal(afterComplete[0].completed, true);

  const afterReopen = toggleTaskCompleted(afterComplete, firstId);
  assert.equal(getPendingTaskCount(afterReopen), initialCount);
  assert.equal(afterReopen[0].completed, false);
});

test('notification read helpers update single and all unread badge counts', () => {
  const seed = buildFoundationSeed(enterpriseState);
  const unreadBefore = getUnreadNotificationCount(seed.notifications);
  const firstUnread = seed.notifications.find((n) => !n.read);
  assert.ok(firstUnread);

  const afterOne = markNotificationRead(seed.notifications, firstUnread.id);
  assert.equal(getUnreadNotificationCount(afterOne), unreadBefore - 1);

  const afterAll = markAllNotificationsRead(afterOne);
  assert.equal(getUnreadNotificationCount(afterAll), 0);
});

test('searchFoundation finds buildings, tasks, maintenance, and empty-query quick actions', () => {
  const seed = buildFoundationSeed(enterpriseState);

  const defaultResults = searchFoundation('', enterpriseState, seed.tasks);
  assert.ok(defaultResults.length > 0);
  assert.ok(defaultResults.every((r) => r.category === 'Quick Actions'));

  const sandtonResults = searchFoundation('Meridian', enterpriseState, seed.tasks);
  assert.ok(sandtonResults.some((r) => r.category === 'Buildings' && r.title.includes('Meridian')));

  const taskResults = searchFoundation('geyser', enterpriseState, seed.tasks);
  assert.ok(taskResults.some((r) => r.category === 'Tasks' || r.category === 'Maintenance'));
});

test('toggleSavedRecord adds and removes bookmarks deterministically', () => {
  const seed = buildFoundationSeed(enterpriseState);
  const newBookmark = {
    id: 'save-test-1',
    title: 'Menlyn Quarter Residences',
    category: 'Building',
    subtitle: 'Menlyn Maine, Pretoria',
    section: 'buildings' as const,
    subView: 'register',
  };

  const added = toggleSavedRecord(seed.savedItems, newBookmark);
  assert.equal(added.length, seed.savedItems.length + 1);
  assert.equal(added[0].id, 'save-test-1');

  const removed = toggleSavedRecord(added, newBookmark);
  assert.equal(removed.length, seed.savedItems.length);
  assert.ok(!removed.some((s) => s.id === 'save-test-1'));
});

test('rail navigation metadata and department hub showcase cards resolve for every department', () => {
  assert.ok(RAIL_NAV_ITEMS.some((i) => i.id === 'home'));
  assert.ok(!RAIL_NAV_ITEMS.some((i) => i.id === 'saved'));
  assert.ok(RAIL_NAV_ITEMS.some((i) => i.id === 'settings' && i.pinBottom));

  for (const section of ['buildings', 'tenants', 'payments', 'maintenance', 'notices', 'reports'] as const) {
    const meta = getRailItem(section);
    assert.ok(meta.subNav.length >= 2);
    const cards = buildHubShowcaseCards(section, enterpriseState);
    assert.ok(cards.length >= 3, `Expected at least 3 showcase cards for ${section}`);
  }
});
