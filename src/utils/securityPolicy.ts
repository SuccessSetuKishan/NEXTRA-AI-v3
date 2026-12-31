import type { AdminRole } from '../types';

export interface PasswordStrengthResult {
  valid: boolean;
  score: number; // 0..100
  label: 'Very Weak' | 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
  };
  errors: string[];
}

export function evaluatePasswordStrength(password: string, minLen = 12): PasswordStrengthResult {
  const value = String(password || '');
  const checks = {
    minLength: value.length >= minLen,
    hasUpper: /[A-Z]/.test(value),
    hasLower: /[a-z]/.test(value),
    hasNumber: /[0-9]/.test(value),
    hasSpecial: /[^A-Za-z0-9\s]/.test(value),
  };

  const errors: string[] = [];
  if (!checks.minLength) errors.push(`At least ${minLen} characters required.`);
  if (!checks.hasUpper) errors.push('Include at least one uppercase letter (A-Z).');
  if (!checks.hasLower) errors.push('Include at least one lowercase letter (a-z).');
  if (!checks.hasNumber) errors.push('Include at least one number (0-9).');
  if (!checks.hasSpecial) errors.push('Include at least one special character (!@#$%^&*).');

  let score = 0;
  if (checks.minLength) score += 25;
  else score += Math.min(18, Math.floor((value.length / minLen) * 18));
  if (checks.hasUpper) score += 18;
  if (checks.hasLower) score += 17;
  if (checks.hasNumber) score += 20;
  if (checks.hasSpecial) score += 20;
  if (value.length >= 16) score = Math.min(100, score + 10);

  let label: PasswordStrengthResult['label'] = 'Very Weak';
  if (score >= 95) label = 'Very Strong';
  else if (score >= 80) label = 'Strong';
  else if (score >= 60) label = 'Fair';
  else if (score >= 35) label = 'Weak';

  return {
    valid: errors.length === 0,
    score: Math.min(100, score),
    label,
    checks,
    errors,
  };
}

export type AdminPermission =
  | 'view_dashboard'
  | 'manage_bookings'
  | 'manage_messages'
  | 'manage_websites'
  | 'manage_templates'
  | 'manage_settings'
  | 'view_security'
  | 'manage_security'
  | 'manage_roles'
  | 'emergency_lockdown';

export const ADMIN_ROLES: AdminRole[] = [
  'Super Admin',
  'Admin',
  'Booking Manager',
  'Support Manager',
  'Website Manager',
  'Security Manager',
  'Read-Only Viewer',
];

const ROLE_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  'Super Admin': [
    'view_dashboard',
    'manage_bookings',
    'manage_messages',
    'manage_websites',
    'manage_templates',
    'manage_settings',
    'view_security',
    'manage_security',
    'manage_roles',
    'emergency_lockdown',
  ],
  Admin: [
    'view_dashboard',
    'manage_bookings',
    'manage_messages',
    'manage_websites',
    'manage_templates',
    'manage_settings',
    'view_security',
  ],
  'Booking Manager': ['view_dashboard', 'manage_bookings', 'manage_messages'],
  'Support Manager': ['view_dashboard', 'manage_messages'],
  'Website Manager': ['view_dashboard', 'manage_websites', 'manage_templates'],
  'Security Manager': ['view_dashboard', 'view_security', 'manage_security'],
  'Read-Only Viewer': ['view_dashboard'],
};

export function hasRolePermission(role: AdminRole | undefined, permission: AdminPermission): boolean {
  const effective: AdminRole = role && role in ROLE_PERMISSIONS ? role : 'Super Admin';
  return ROLE_PERMISSIONS[effective].includes(permission);
}

export function describeUserAgent(ua: string): string {
  const s = String(ua || '');
  let browser = 'Browser';
  if (/Edg\//i.test(s)) browser = 'Edge';
  else if (/Chrome\//i.test(s)) browser = 'Chrome';
  else if (/Firefox\//i.test(s)) browser = 'Firefox';
  else if (/Safari\//i.test(s) && !/Chrome\//i.test(s)) browser = 'Safari';

  let os = 'Unknown Device';
  if (/Windows/i.test(s)) os = 'Windows';
  else if (/Android/i.test(s)) os = 'Android';
  else if (/iPhone|iPad/i.test(s)) os = 'iOS';
  else if (/Mac OS X|Macintosh/i.test(s)) os = 'macOS';
  else if (/Linux/i.test(s)) os = 'Linux';

  return `${browser} on ${os}`;
}
