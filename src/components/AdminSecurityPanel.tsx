import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  MonitorSmartphone,
  RefreshCw,
  LogOut,
  Users,
  Activity,
  Lock,
  Unlock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { adminFetchJson, type AdminAuthCtx } from '../lib/adminApi';
import { ADMIN_ROLES, evaluatePasswordStrength, hasRolePermission } from '../utils/securityPolicy';
import type { AdminAuditLogRecord, AdminRole, AdminSecurityEventRecord } from '../types';

interface SecuritySummaryResponse {
  ok: boolean;
  actor: string;
  role: AdminRole;
  mustChangePassword: boolean;
  mandatoryPasswordPolicy: boolean;
  twoFactorReady: boolean;
  lockdownActive: boolean;
  failedAttempts: number;
  lockoutUntil: number;
  passwordHistoryCount: number;
  lastPasswordUpdatedAt: string | null;
  activeSessions: Array<{
    id: string;
    email: string;
    role: AdminRole;
    loginDevice: string;
    mustChangePassword: boolean;
    createdAt: string;
    lastSeenAt: string;
    isCurrent: boolean;
  }>;
  loginHistory: Array<{
    id: string;
    email: string;
    device: string;
    ip: string;
    outcome: 'success' | 'failed' | 'blocked_lockout';
    at: string;
  }>;
  securityEvents: AdminSecurityEventRecord[];
  roleAssignments: Record<string, AdminRole>;
  auditLogs: AdminAuditLogRecord[];
}

interface AdminSecurityPanelProps {
  authCtx: AdminAuthCtx;
  onNotify: (msg: string) => void;
  onForceLogout?: () => void;
}

export const AdminSecurityPanel: React.FC<AdminSecurityPanelProps> = ({ authCtx, onNotify }) => {
  const [summary, setSummary] = useState<SecuritySummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [busyPass, setBusyPass] = useState(false);

  const [roleEmail, setRoleEmail] = useState('');
  const [roleValue, setRoleValue] = useState<AdminRole>('Booking Manager');
  const [busyLockdown, setBusyLockdown] = useState(false);

  const loadSummary = async () => {
    setLoading(true);
    setErr('');
    const res = await adminFetchJson<SecuritySummaryResponse>('/api/admin/security/summary', authCtx);
    setLoading(false);
    if (!res.ok || !res.data) {
      setErr(res.error || 'Could not load security monitoring summary.');
      return;
    }
    setSummary(res.data);
  };

  useEffect(() => {
    void loadSummary();
  }, [authCtx.customAdminSession?.token, authCtx.user?.uid]);

  const strength = evaluatePasswordStrength(newPass, 12);
  const isSuperAdmin = hasRolePermission(summary?.role, 'emergency_lockdown');

  const handleRevoke = async (sessionId: string) => {
    const res = await adminFetchJson('/api/admin/sessions/revoke', authCtx, {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    });
    if (!res.ok) {
      onNotify(res.error || 'Failed to revoke session.');
      return;
    }
    onNotify(sessionId === 'others' ? 'All other admin sessions revoked.' : 'Session revoked.');
    void loadSummary();
  };

  const handleToggleLockdown = async (active: boolean, revokeOthers = false) => {
    setBusyLockdown(true);
    const res = await adminFetchJson('/api/admin/security/lockdown', authCtx, {
      method: 'POST',
      body: JSON.stringify({ active, revokeOthers }),
    });
    setBusyLockdown(false);
    if (!res.ok) {
      onNotify(res.error || 'Lockdown action denied.');
      return;
    }
    onNotify(active ? 'Emergency Lockdown Activated.' : 'Emergency Lockdown Released.');
    void loadSummary();
  };

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleEmail.trim()) return;
    const res = await adminFetchJson('/api/admin/security/role', authCtx, {
      method: 'POST',
      body: JSON.stringify({ email: roleEmail.trim(), role: roleValue }),
    });
    if (!res.ok) {
      onNotify(res.error || 'Could not assign role.');
      return;
    }
    setRoleEmail('');
    onNotify(`Role updated to ${roleValue}.`);
    void loadSummary();
  };

  const handleRotatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authCtx.customAdminSession?.token) {
      onNotify('Password rotation applies to custom password admin sessions. Google Owner uses Google OAuth security.');
      return;
    }
    if (!strength.valid) {
      onNotify(strength.errors[0] || 'Password does not meet complexity policy.');
      return;
    }
    if (newPass !== confirmPass) {
      onNotify('Passwords do not match.');
      return;
    }
    setBusyPass(true);
    const res = await adminFetchJson('/api/admin/mandatory-password-change', authCtx, {
      method: 'POST',
      body: JSON.stringify({ currentPassword: curPass, newPassword: newPass, confirmPassword: confirmPass }),
    });
    setBusyPass(false);
    if (!res.ok) {
      onNotify(res.error || 'Password update failed.');
      return;
    }
    setCurPass('');
    setNewPass('');
    setConfirmPass('');
    onNotify('Admin password rotated and other sessions revoked.');
    void loadSummary();
  };

  if (loading && !summary) {
    return (
      <div className="p-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] text-center text-xs text-slate-400">
        Loading enterprise security monitoring...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {err && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
          {err}
        </div>
      )}

      {/* Top Security Posture Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Mandatory Rotation</span>
            <KeyRound className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="font-display text-lg font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
            ACTIVE
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Enforced on every password login · {summary?.passwordHistoryCount || 0} saved hashes
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Your Admin Role</span>
            <ShieldCheck className="w-4 h-4 text-[#168BFF]" />
          </div>
          <p className="font-display text-lg font-extrabold text-slate-900 dark:text-white mt-1">
            {summary?.role || 'Admin'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">{summary?.actor || '-'}</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Failed Attempts</span>
            <AlertTriangle className={`w-4 h-4 ${(summary?.failedAttempts || 0) > 0 ? 'text-amber-500' : 'text-emerald-500'}`} />
          </div>
          <p className="font-display text-lg font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
            {summary?.failedAttempts || 0} / 5
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Auto-locks 5 min on brute force</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>System Lockdown</span>
            {summary?.lockdownActive ? (
              <Lock className="w-4 h-4 text-rose-500" />
            ) : (
              <Unlock className="w-4 h-4 text-emerald-500" />
            )}
          </div>
          <p className={`font-display text-lg font-extrabold mt-1 ${summary?.lockdownActive ? 'text-rose-500' : 'text-emerald-500'}`}>
            {summary?.lockdownActive ? 'LOCKED' : 'NORMAL'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">{summary?.activeSessions.length || 0} active session(s)</p>
        </div>
      </div>

      {/* Emergency Lockdown Controls (Super Admin) */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-500" /> Emergency Security Controls
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Super Admin can revoke all other active sessions or activate Emergency Lockdown (blocks non-Super-Admin access).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSummary()}
            className="px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/15 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          {isSuperAdmin && (
            <>
              <button
                type="button"
                disabled={busyLockdown}
                onClick={() => void handleToggleLockdown(Boolean(summary?.lockdownActive), true)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-amber-500/40 text-amber-600 dark:text-amber-300 hover:bg-amber-500/10 cursor-pointer"
              >
                Revoke All Others
              </button>
              <button
                type="button"
                disabled={busyLockdown}
                onClick={() => void handleToggleLockdown(!summary?.lockdownActive, !summary?.lockdownActive)}
                className={`px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer ${
                  summary?.lockdownActive ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {summary?.lockdownActive ? 'Release Lockdown' : 'Activate Lockdown'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Password Rotation + Active Sessions */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <form
          onSubmit={(e) => void handleRotatePassword(e)}
          className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-3"
        >
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#168BFF]" /> Change Admin Password
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Policy: 12+ characters, uppercase, lowercase, number, special character, and no reuse of your last 5 passwords.
          </p>
          <input
            type="password"
            value={curPass}
            onChange={(e) => setCurPass(e.target.value)}
            placeholder="Current password"
            className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
          />
          <input
            type="password"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            placeholder="New strong password (12+ chars)"
            className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
          />
          <input
            type="password"
            value={confirmPass}
            onChange={(e) => setConfirmPass(e.target.value)}
            placeholder="Confirm new password"
            className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
          />
          {newPass && (
            <p className="text-[11px] text-slate-500 dark:text-slate-300">
              Strength: <strong>{strength.label}</strong> ({strength.score}%)
            </p>
          )}
          <button
            type="submit"
            disabled={busyPass}
            className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-gradient-to-r from-[#168BFF] to-[#793CFF] hover:brightness-110 disabled:opacity-50 cursor-pointer"
          >
            {busyPass ? 'Updating...' : 'Rotate Password Now'}
          </button>
        </form>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MonitorSmartphone className="w-4 h-4 text-[#793CFF]" /> Active Sessions
            </h3>
            {authCtx.customAdminSession?.token && (summary?.activeSessions.length || 0) > 1 && (
              <button
                type="button"
                onClick={() => void handleRevoke('others')}
                className="text-[11px] font-semibold text-rose-500 hover:underline cursor-pointer"
              >
                Revoke Others
              </button>
            )}
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto nx-sidebar-scroll pr-1">
            {(summary?.activeSessions || []).length === 0 ? (
              <p className="text-xs text-slate-400">No custom password sessions active right now (you are signed in via Google Owner OAuth).</p>
            ) : (
              summary?.activeSessions.map((s) => (
                <div
                  key={s.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white truncate">
                      {s.loginDevice} {s.isCurrent && <span className="text-emerald-500 text-[10px]">(Current)</span>}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {s.email} · {s.role}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Last seen: {new Date(s.lastSeenAt).toLocaleString()}
                    </p>
                  </div>
                  {!s.isCurrent && authCtx.customAdminSession?.token && (
                    <button
                      type="button"
                      onClick={() => void handleRevoke(s.id)}
                      aria-label={`Revoke session ${s.id}`}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Role-Based Access Control (7 Roles) */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-[#D6B36A]" /> Role-Based Access Control (RBAC)
          </h3>
          <span className="text-[11px] text-slate-400">{ADMIN_ROLES.length} enterprise roles supported</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {Object.entries(summary?.roleAssignments || {}).map(([email, role]) => (
            <div
              key={email}
              className="p-3 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2"
            >
              <span className="truncate font-medium text-slate-800 dark:text-slate-200">{email}</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#168BFF]/15 text-[#1769D2] dark:text-[#4DA6FF] shrink-0">
                {role}
              </span>
            </div>
          ))}
        </div>

        {isSuperAdmin && (
          <form onSubmit={(e) => void handleAssignRole(e)} className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
            <input
              type="email"
              value={roleEmail}
              onChange={(e) => setRoleEmail(e.target.value)}
              placeholder="admin@example.com"
              className="flex-1 min-w-[200px] px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            />
            <select
              value={roleValue}
              onChange={(e) => setRoleValue(e.target.value as AdminRole)}
              className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            >
              {ADMIN_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#168BFF] text-white cursor-pointer"
            >
              Assign Role
            </button>
          </form>
        )}
      </div>

      {/* Security Events & Immutable Audit Logs */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-3">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-amber-500" /> Security Event Alerts
          </h3>
          <div className="space-y-2 max-h-72 overflow-y-auto nx-sidebar-scroll pr-1 text-xs">
            {(summary?.securityEvents || []).length === 0 ? (
              <p className="text-slate-400">No security alerts recorded yet.</p>
            ) : (
              summary?.securityEvents.map((ev) => (
                <div
                  key={ev.id}
                  className={`p-3 rounded-xl border ${
                    ev.severity === 'critical'
                      ? 'bg-rose-500/10 border-rose-500/35'
                      : ev.severity === 'warning'
                        ? 'bg-amber-500/10 border-amber-500/30'
                        : 'bg-slate-50 dark:bg-[#050816] border-slate-200 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{ev.type.replace(/_/g, ' ')}</span>
                    <span className="text-[10px] text-slate-400">{new Date(ev.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{ev.detail}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {ev.actor} {ev.device ? `· ${ev.device}` : ''} {ev.ip ? `· ${ev.ip}` : ''}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-3">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Admin Audit Log (Append-Only)
          </h3>
          <div className="space-y-2 max-h-72 overflow-y-auto nx-sidebar-scroll pr-1 text-xs">
            {(summary?.auditLogs || []).length === 0 ? (
              <p className="text-slate-400">Audit actions will appear here automatically as admins manage bookings, websites, and security.</p>
            ) : (
              summary?.auditLogs.map((log, i) => (
                <div
                  key={log.id || i}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{log.action}</span>
                    {log.createdAt ? (
                      <span className="text-[10px] text-slate-400">
                        {new Date(String(log.createdAt)).toLocaleString()}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-300 mt-0.5">
                    {log.actor} {log.target ? `→ ${log.target}` : ''}
                  </p>
                  {log.detail && <p className="text-[10px] text-slate-400 mt-0.5">{log.detail}</p>}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
