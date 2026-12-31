import React, { useMemo, useState } from 'react';
import { ShieldAlert, KeyRound, Eye, EyeOff, CheckCircle2, XCircle, LogOut } from 'lucide-react';
import { evaluatePasswordStrength } from '../utils/securityPolicy';
import type { CustomAdminSessionInfo } from '../types';

interface MandatoryPasswordChangeModalProps {
  session: CustomAdminSessionInfo;
  onUnlocked: (patch: Partial<CustomAdminSessionInfo>) => void;
  onLogout: () => void;
}

export const MandatoryPasswordChangeModal: React.FC<MandatoryPasswordChangeModalProps> = ({
  session,
  onUnlocked,
  onLogout,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const strength = useMemo(() => evaluatePasswordStrength(newPassword, 12), [newPassword]);
  const matches = newPassword.length > 0 && newPassword === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!currentPassword) {
      setError('Enter your current password to verify your identity.');
      return;
    }
    if (!strength.valid) {
      setError(strength.errors[0] || 'Please choose a stronger password.');
      return;
    }
    if (!matches) {
      setError('New password and confirm password must match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/admin/mandatory-password-change', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(String(data.error || 'Could not update password. Please verify your entries.'));
        return;
      }
      onUnlocked({
        forcePasswordChange: false,
        email: data.email || session.email,
        recoveryEmail: data.recoveryEmail || session.recoveryEmail,
        role: data.role || session.role,
      });
    } catch {
      setError('Network error while rotating admin password.');
    } finally {
      setBusy(false);
    }
  };

  const barColor =
    strength.score >= 90
      ? 'bg-emerald-500'
      : strength.score >= 70
        ? 'bg-[#168BFF]'
        : strength.score >= 45
          ? 'bg-amber-500'
          : 'bg-rose-500';

  const ruleRow = (ok: boolean, label: string) => (
    <div className={`flex items-center gap-1.5 text-[11px] ${ok ? 'text-emerald-400' : 'text-slate-400'}`}>
      {ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <XCircle className="w-3.5 h-3.5 shrink-0" />}
      <span>{label}</span>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#050816]/95 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mandatory-pwd-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#0B1530] border border-[#D6B36A]/45 shadow-2xl p-6 sm:p-7 space-y-5 text-white">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#D6B36A]">
              Mandatory Security Gate
            </p>
            <h2 id="mandatory-pwd-title" className="font-display text-xl font-extrabold mt-0.5">
              Rotate Admin Password to Unlock
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              For enterprise protection, every password login as <strong>{session.email}</strong> requires setting a fresh password before accessing any Admin module or API. This step cannot be skipped.
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="mand-cur" className="block text-xs font-semibold text-slate-200 mb-1">
              Current Password
            </label>
            <input
              id="mand-cur"
              type={showPass ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#050816] border border-white/15 text-sm text-white focus:outline-none focus:border-[#168BFF]"
              placeholder="Enter current password"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="mand-new" className="text-xs font-semibold text-slate-200">
                New Strong Password
              </label>
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="text-[11px] text-[#4DA6FF] inline-flex items-center gap-1 cursor-pointer"
              >
                {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showPass ? 'Hide' : 'Show'}
              </button>
            </div>
            <input
              id="mand-new"
              type={showPass ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#050816] border border-white/15 text-sm text-white focus:outline-none focus:border-[#168BFF]"
              placeholder="Min 12 characters with symbols"
            />
            {newPassword && (
              <div className="mt-2 space-y-1.5">
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div className={`h-full transition-all ${barColor}`} style={{ width: `${strength.score}%` }} />
                </div>
                <p className="text-[11px] font-semibold text-slate-300">
                  Strength: <span>{strength.label}</span> ({strength.score}%)
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-3 rounded-xl bg-[#050816]/80 border border-white/10">
            {ruleRow(strength.checks.minLength, 'At least 12 characters')}
            {ruleRow(strength.checks.hasUpper, 'Uppercase letter (A-Z)')}
            {ruleRow(strength.checks.hasLower, 'Lowercase letter (a-z)')}
            {ruleRow(strength.checks.hasNumber, 'At least one number')}
            {ruleRow(strength.checks.hasSpecial, 'Special character (!@#$)')}
            {ruleRow(matches, 'Passwords match')}
          </div>

          <div>
            <label htmlFor="mand-confirm" className="block text-xs font-semibold text-slate-200 mb-1">
              Confirm New Password
            </label>
            <input
              id="mand-confirm"
              type={showPass ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#050816] border border-white/15 text-sm text-white focus:outline-none focus:border-[#168BFF]"
              placeholder="Re-enter new password"
            />
          </div>

          <p className="text-[11px] text-slate-400">
            Completing this rotation automatically revokes all other active sessions, updates password history to block reuse of your last 5 passwords, and dispatches a security alert email.
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold border border-white/20 text-slate-200 hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
            <button
              type="submit"
              disabled={busy || !strength.valid || !matches || !currentPassword}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#168BFF] to-[#793CFF] hover:brightness-110 disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {busy ? 'Rotating Password...' : 'Update Password & Unlock Dashboard'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
