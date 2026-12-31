import React, { useEffect, useState } from 'react';
import {
  X,
  Mail,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  User as UserIcon,
  Loader2,
  RotateCcw,
} from 'lucide-react';

interface OtpForgotPasswordModalProps {
  open: boolean;
  initialTab?: 'user' | 'admin';
  initialEmail?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export const OtpForgotPasswordModal: React.FC<OtpForgotPasswordModalProps> = ({
  open,
  initialTab = 'user',
  initialEmail = '',
  onClose,
  onSuccess,
}) => {
  const [tab, setTab] = useState<'user' | 'admin'>(initialTab);
  const [step, setStep] = useState<'request' | 'verify' | 'reset' | 'done'>('request');
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setStep('request');
      setEmail(initialEmail);
      setOtp('');
      setSessionId('');
      setResetToken('');
      setNewPassword('');
      setConfirmPassword('');
      setError('');
      setInfo('');
      setCooldown(0);
    }
  }, [open, initialTab, initialEmail]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  if (!open) return null;

  const hasMinLen = newPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(newPassword);
  const hasLower = /[a-z]/.test(newPassword);
  const hasDigit = /\d/.test(newPassword);
  const strongOk = hasMinLen && hasUpper && hasLower && hasDigit;

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid registered email address.');
      return;
    }
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await fetch('/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), scope: tab, channel: 'email' }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
        cooldownSeconds?: number;
        retryAfterSeconds?: number;
      };
      if (!res.ok) {
        if (data.retryAfterSeconds) setCooldown(data.retryAfterSeconds);
        setError(data.error || 'Could not send OTP verification code.');
        return;
      }
      setCooldown(data.cooldownSeconds || 60);
      setInfo(data.message || 'If the account is eligible, a 6-digit code was sent to your email.');
      setStep('verify');
    } catch {
      setError('Network error requesting OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Enter the exact 6-digit verification code from your email.');
      return;
    }
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await fetch('/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          scope: tab,
          otp: otp.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        sessionId?: string;
        resetToken?: string;
        error?: string;
      };
      if (!res.ok || !data.sessionId || !data.resetToken) {
        setError(data.error || 'Invalid or expired OTP code.');
        return;
      }
      setSessionId(data.sessionId);
      setResetToken(data.resetToken);
      setInfo('OTP verified! Create your strong new password below.');
      setStep('reset');
    } catch {
      setError('Network error verifying OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!strongOk) {
      setError('Password must be 8+ chars with uppercase, lowercase, and a number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New Password and Confirm Password do not match.');
      return;
    }
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await fetch('/auth/otp/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          resetToken,
          newPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Could not update password.');
        return;
      }
      setStep('done');
      setInfo(data.message || 'Password updated successfully!');
      onSuccess?.();
    } catch {
      setError('Network error resetting password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="OTP Password Recovery"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-[#D6B36A]/35 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#050816] via-[#0B1530] to-[#1D134A] text-white border-b border-[#D6B36A]/25 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold">OTP Password Reset</h2>
            <p className="text-[11px] text-[#D6B36A]">Verified 6-digit one-time recovery</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close OTP reset modal"
            className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* User / Admin Tabs */}
          {step === 'request' && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#050816] border border-slate-200 dark:border-white/10 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setTab('user');
                  setError('');
                  setInfo('');
                }}
                className={`py-2 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  tab === 'user'
                    ? 'bg-[#1769D2] text-white shadow'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <UserIcon className="w-3.5 h-3.5" />
                User Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('admin');
                  setError('');
                  setInfo('');
                }}
                className={`py-2 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  tab === 'admin'
                    ? 'bg-[#B58B40] text-white shadow'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin Account
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {info && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{info}</span>
            </div>
          )}

          {step === 'request' && (
            <form onSubmit={handleRequestOtp} className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {tab === 'admin'
                  ? 'Enter an authorized owner email (nextraai.team@gmail.com or codewrites.kpdev@gmail.com). Admin resets are audit-logged and revoke existing sessions.'
                  : 'Enter your registered email address to receive a 6-digit OTP verification code.'}
              </p>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={tab === 'admin' ? 'nextraai.team@gmail.com' : 'you@example.com'}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#1769D2] to-[#7544D6] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading ? 'Sending OTP...' : 'Send 6-Digit OTP'}
              </button>
            </form>
          )}

          {step === 'verify' && (
            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <div className="text-xs text-slate-500">
                Code sent to <strong className="text-slate-900 dark:text-white">{email}</strong>
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit OTP"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm font-mono tracking-[0.25em] bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-[#1769D2] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading ? 'Verifying...' : 'Verify OTP'}
              </button>
              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep('request');
                    setError('');
                  }}
                  className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Change email
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || loading}
                  onClick={() => void handleRequestOtp()}
                  className="inline-flex items-center gap-1 text-[#1769D2] dark:text-[#4DA6FF] font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-3">
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New strong password"
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <input
                type={showPass ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
              />
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <span className={hasMinLen ? 'text-emerald-500 font-semibold' : 'text-slate-400'}>• 8+ characters</span>
                <span className={hasUpper ? 'text-emerald-500 font-semibold' : 'text-slate-400'}>• Uppercase letter</span>
                <span className={hasLower ? 'text-emerald-500 font-semibold' : 'text-slate-400'}>• Lowercase letter</span>
                <span className={hasDigit ? 'text-emerald-500 font-semibold' : 'text-slate-400'}>• Number (0–9)</span>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#1769D2] to-[#7544D6] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading ? 'Updating Password...' : 'Update Password & Revoke Sessions'}
              </button>
            </form>
          )}

          {step === 'done' && (
            <div className="text-center space-y-3 py-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">Password Reset Complete</p>
              <p className="text-xs text-slate-500">
                Sign in with your new password to access your account.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-[#1769D2] cursor-pointer"
              >
                Return to Sign In
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
