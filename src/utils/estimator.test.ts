import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDeliveryEstimate,
  formatSequentialBookingRef,
  generateBookingRef,
  isValidBookingRef,
  makeSlotKey,
  isDateBookable,
  isValidEmailAddress,
} from './estimator';

test('catalog contains 450+ unique website demos across 35+ categories with matching category counts', async () => {
  const { CATEGORIES, DEMO_TEMPLATES, TOTAL_DEMO_COUNT } = await import('../data/templates');
  const expectedTotal = CATEGORIES.reduce((sum, cat) => sum + cat.count, 0);
  assert.ok(CATEGORIES.length >= 35, `Expected at least 35 categories, got ${CATEGORIES.length}`);
  assert.ok(TOTAL_DEMO_COUNT >= 450, `Expected at least 450 demos, got ${TOTAL_DEMO_COUNT}`);
  assert.equal(TOTAL_DEMO_COUNT, expectedTotal);
  const idSet = new Set(DEMO_TEMPLATES.map((t) => t.id));
  const nameSet = new Set(DEMO_TEMPLATES.map((t) => t.name));
  assert.equal(idSet.size, TOTAL_DEMO_COUNT, 'Every template must have a unique ID');
  assert.equal(nameSet.size, TOTAL_DEMO_COUNT, 'Every template must have a unique name');

  for (const cat of CATEGORIES) {
    const actualCount = DEMO_TEMPLATES.filter((t) => t.categoryId === cat.id).length;
    assert.equal(actualCount, cat.count, `Category ${cat.id} should have ${cat.count} demos`);
  }
  for (const tpl of DEMO_TEMPLATES) {
    assert.ok(Boolean(tpl.previewImage), `Template ${tpl.id} must have a real previewImage`);
  }
});

test('delivery estimate respects category baselines and scales with complexity & features', () => {
  const basic = calculateDeliveryEstimate({
    categoryId: 'portfolio',
    templateComplexity: 'Basic',
    pageCount: 4,
    selectedFeatureIds: [],
  });
  assert.equal(basic.minDays, 2);
  assert.equal(basic.maxDays, 3);

  const complex = calculateDeliveryEstimate({
    categoryId: 'ecommerce',
    templateComplexity: 'Advanced',
    pageCount: 10,
    selectedFeatureIds: ['payment-integration', 'inventory-management', 'admin-dashboard', 'live-chat'],
    animationLevel: 'showcase',
    hasCustomRequirements: true,
  });
  assert.ok(complex.minDays > basic.minDays);
  assert.ok(complex.maxDays >= 18);
});

test('delivery estimate honors admin overrides', () => {
  const res = calculateDeliveryEstimate({
    categoryId: 'business',
    templateComplexity: 'Basic',
    pageCount: 5,
    selectedFeatureIds: [],
    overrides: {
      business: { categoryId: 'business', minDays: 6, maxDays: 9 },
    },
  });
  assert.equal(res.minDays, 6);
  assert.equal(res.maxDays, 9);
});

test('booking ref generation, sequential formatting, and validation match NX-YYYY-XXXXXX pattern', () => {
  const ref = generateBookingRef(2026);
  assert.ok(isValidBookingRef(ref), `Expected valid ref, got ${ref}`);
  const seq1 = formatSequentialBookingRef(2026, 1);
  const seq42 = formatSequentialBookingRef(2026, 42);
  assert.equal(seq1, 'NX-2026-000001');
  assert.equal(seq42, 'NX-2026-000042');
  assert.ok(isValidBookingRef(seq1));
  assert.equal(isValidBookingRef('NX-26-123'), false);
  assert.equal(isValidBookingRef('INVALID'), false);
});

test('slot keys normalize date and time safely for Firestore document IDs', () => {
  assert.equal(makeSlotKey('2026-12-28', '09:30 AM'), '2026-12-28__0930AM');
  assert.equal(makeSlotKey('2026-12-28', '04:00 PM'), '2026-12-28__0400PM');
});

test('date bookability blocks past dates, blocked dates, and non-working days', () => {
  const workingDays = [1, 2, 3, 4, 5, 6]; // Mon-Sat
  assert.equal(isDateBookable('2026-12-22', workingDays, [], '2026-12-24'), false); // past
  assert.equal(isDateBookable('2026-12-27', workingDays, [], '2026-12-24'), false); // Sunday
  assert.equal(isDateBookable('2026-12-25', workingDays, ['2026-12-25'], '2026-12-24'), false); // blocked
  assert.equal(isDateBookable('2026-12-28', workingDays, ['2026-12-25'], '2026-12-24'), true); // Monday open
});

test('email validation rejects malformed addresses', () => {
  assert.equal(isValidEmailAddress('nextraai.team@gmail.com'), true);
  assert.equal(isValidEmailAddress('bad-email'), false);
  assert.equal(isValidEmailAddress(''), false);
});
