import test from 'node:test';
import assert from 'node:assert/strict';
import { describeUserAgent, evaluatePasswordStrength, hasRolePermission } from './securityPolicy';

test('evaluatePasswordStrength enforces 12+ chars, case, digit, and special character', () => {
  const weak = evaluatePasswordStrength('abc123');
  assert.equal(weak.valid, false);
  assert.equal(weak.checks.minLength, false);
  assert.equal(weak.checks.hasUpper, false);
  assert.equal(weak.checks.hasSpecial, false);

  const missingSpecial = evaluatePasswordStrength('NextraAdmin2026');
  assert.equal(missingSpecial.valid, false);
  assert.equal(missingSpecial.checks.hasSpecial, false);

  const strong = evaluatePasswordStrength('Nextra#Admin2026!');
  assert.equal(strong.valid, true);
  assert.ok(strong.score >= 95);
  assert.equal(strong.label, 'Very Strong');
});

test('hasRolePermission enforces least-privilege matrix across 7 admin roles', () => {
  assert.equal(hasRolePermission('Super Admin', 'emergency_lockdown'), true);
  assert.equal(hasRolePermission('Super Admin', 'manage_roles'), true);
  assert.equal(hasRolePermission('Admin', 'manage_roles'), false);
  assert.equal(hasRolePermission('Admin', 'emergency_lockdown'), false);
  assert.equal(hasRolePermission('Booking Manager', 'manage_bookings'), true);
  assert.equal(hasRolePermission('Booking Manager', 'manage_security'), false);
  assert.equal(hasRolePermission('Security Manager', 'manage_security'), true);
  assert.equal(hasRolePermission('Security Manager', 'manage_bookings'), false);
  assert.equal(hasRolePermission('Read-Only Viewer', 'view_dashboard'), true);
  assert.equal(hasRolePermission('Read-Only Viewer', 'manage_bookings'), false);
});

test('describeUserAgent extracts readable browser and OS label', () => {
  assert.equal(describeUserAgent('Mozilla/5.0 (Windows NT 10.0) Chrome/126.0'), 'Chrome on Windows');
  assert.equal(describeUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/605.1'), 'Safari on iOS');
});
