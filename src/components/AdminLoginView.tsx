import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  KeyRound,
} from 'lucide-react';
import { BRAND } from '../data/brand';
import { signInWithGoogle } from '../lib/firebase';
import { OtpForgotPasswordModal } from './OtpForgotPasswordModal';
import type { CustomAdminSessionInfo } from '../types';

interface AdminLoginViewProps {
  onCustomAdminLogin: (session: CustomAdminSessionInfo) => void;
  onGoogleAdminLogin: () => void;
  onBack: () => void;
}

interface AdminStatus {
  initialized: boolean;
  email: string;
  allowedEmails?: string[];
  recoveryEmail: string;
  forcePasswordChange: boolean;
  envConfigured: boolean;
}

const DEFAULT_ADMIN_EMAILS = ['nextraai.team@gmail.com', 'codewrites.kpdev@gmail.com'];

export const AdminLoginView: React.FC<AdminLoginViewProps> = ({
  onCustomAdminLogin,
  onGoogleAdminLogin,
  onBack,
}) => {
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [mode, setMode] = useState<'login' | 'setup' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState(BRAND.email);
  const [recoveryEmail, setRecoveryEmail] = useState(BRAND.email);
  const [password, setPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [otpModalOpen, setOtpModalOpen] = useState(false);

  const loadStatus = async () => {
    try {
      const res = await fetch('/api/admin/status');
      if (res.ok) {
        const data = (await res.json()) as AdminStatus;
        setStatus(data);
        setEmail(data.email || BRAND.email);
        setRecoveryEmail(data.recoveryEmail || BRAND.email);
        if (!data.initialized) {
          setMode('setup');
        }
      }
    } catch {
      // Keep default login form available
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const fail = (msg: string) => {
    setError(msg);
    setInfo('');
    setShakeKey((k) => k + 1);
  };

  const handleGoogleOwner = async () => {
    setError('');
    setLoading(true);
    const res = await signInWithGoogle();
    setLoading(false);
    if (res.error) {
      fail(res.error);
      return;
    }
    if (res.user) {
      onGoogleAdminLogin();
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      setLoading(false);
      if (!res.ok || !data.token) {
        fail(data.error || 'Invalid owner credentials.');
        return;
      }
      onCustomAdminLogin({
        token: data.token,
        email: data.email,
        recoveryEmail: data.recoveryEmail,
        forcePasswordChange: Boolean(data.forcePasswordChange),
      });
    } catch {
      setLoading(false);
      fail('Network error while connecting to Admin Auth server.');
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      fail('Choose a strong owner password with at least 8 characters.');
      return;
    }
    if (password !== confirmPass) {
      fail('Passwords do not match.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, recoveryEmail, password }),
      });
      const data = await res.json();
      setLoading(false);
      if (!res.ok || !data.token) {
        fail(data.error || 'Owner setup failed.');
        return;
      }
      onCustomAdminLogin({
        token: data.token,
        email: data.email,
        recoveryEmail: data.recoveryEmail,
        forcePasswordChange: false,
      });
    } catch {
      setLoading(false);
      fail('Could not complete initial setup.');
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setLoading(false);
      if (!res.ok) {
        fail(data.error || 'Could not dispatch reset code.');
        return;
      }
      setInfo(data.message || 'If the email matches the owner account, a 6-digit code was sent.');
      setMode('reset');
    } catch {
      setLoading(false);
      fail('Network error requesting reset code.');
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      fail('New password must be at least 8 characters long.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: resetCode, newPassword: password }),
      });
      const data = await res.json();
      setLoading(false);
      if (!res.ok) {
        fail(data.error || 'Invalid or expired reset code.');
        return;
      }
      setInfo('Password updated! Please sign in with your new password.');
      setPassword('');
      setResetCode('');
      setMode('login');
      void loadStatus();
    } catch {
      setLoading(false);
      fail('Network error resetting password.');
    }
  };

  return (
    <section className="max-w-lg mx-auto px-4 py-12 sm:py-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1769D2] dark:hover:text-[#D6B36A] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Website
      </button>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl border border-slate-200 dark:border-[#D6B36A]/35 bg-white dark:bg-[#0B1530] shadow-2xl overflow-hidden"
      >
        <div className="p-6 bg-gradient-to-br from-[#050816] via-[#0E1938] to-[#231451] text-white text-center border-b border-[#D6B36A]/30">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#168BFF] to-[#793CFF] ring-1 ring-[#D6B36A]/60 mx-auto mb-3 flex items-center justify-center shadow-lg">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#D6B36A] mb-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Owner Console · /admin/login</span>
          </div>
          <h1 className="font-display text-2xl font-extrabold">
            {mode === 'setup'
              ? 'First-Time Owner Setup'
              : mode === 'forgot'
                ? 'Admin Password Recovery'
                : mode === 'reset'
                  ? 'Enter Reset Code'
                  : 'Admin Sign In'}
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Authorized access for {BRAND.owner}
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            {(status?.allowedEmails || DEFAULT_ADMIN_EMAILS).map((addr) => (
              <button
                key={addr}
                type="button"
                onClick={() => setEmail(addr)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-mono border cursor-pointer transition-colors ${
                  email.toLowerCase() === addr.toLowerCase()
                    ? 'bg-[#D6B36A]/25 border-[#D6B36A] text-[#F5DE9E]'
                    : 'bg-white/5 border-white/15 text-slate-300 hover:border-[#D6B36A]/60'
                }`}
              >
                {addr}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          {/* Verified Google Owner Sign-In (Preferred for Firestore Admin Access) */}
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogleOwner()}
            className="w-full py-2.5 rounded-xl border border-[#D6B36A]/50 bg-[#D6B36A]/10 hover:bg-[#D6B36A]/20 text-xs font-semibold text-slate-900 dark:text-[#D6B36A] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            Sign In with Verified Google Owner Account
          </button>

          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            <span className="flex-1 h-px bg-slate-200 dark:bg-white/10" />
            <span>OR ADMIN PASSWORD</span>
            <span className="flex-1 h-px bg-slate-200 dark:bg-white/10" />
          </div>

          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                key={`err-${shakeKey}`}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: [0, -7, 7, -4, 4, 0] }}
                exit={{ opacity: 0 }}
                className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </motion.div>
            )}
            {info && (
              <motion.div
                key="info"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{info}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {mode === 'setup' && (
            <form onSubmit={handleSetup} className="space-y-3.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                No server admin password is set yet. Create your private hashed owner password below (never stored in plaintext) or configure <code className="font-mono">ADMIN_INITIAL_PASSWORD</code> on the server.
              </p>
              <div>
                <label className="block text-xs font-semibold mb-1">Owner Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Recovery Email</label>
                <input
                  type="email"
                  required
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Set Owner Password (8+ chars)</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                  />
                  <button type="button" onClick={() => setShowPass((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer">
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Confirm Password</label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                />
              </div>
              <button type="submit" disabled={loading} className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#1769D2] to-[#7544D6] cursor-pointer disabled:opacity-60">
                {loading ? 'Initializing...' : 'Set Owner Password & Enter'}
              </button>
              {status?.initialized && (
                <button type="button" onClick={() => setMode('login')} className="w-full text-xs text-slate-500 cursor-pointer">
                  Already set up? Sign In
                </button>
              )}
            </form>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Admin Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Admin Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                  />
                  <button type="button" onClick={() => setShowPass((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer">
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs">
                <button type="button" onClick={() => { setMode('forgot'); setError(''); setInfo(''); }} className="text-[#1769D2] dark:text-[#4DA6FF] font-semibold hover:underline cursor-pointer">
                  Forgot Admin Password?
                </button>
                {!status?.initialized && (
                  <button type="button" onClick={() => setMode('setup')} className="text-[#B58B40] dark:text-[#D6B36A] font-semibold hover:underline cursor-pointer">
                    First-Time Setup
                  </button>
                )}
              </div>
              <button type="submit" disabled={loading} className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#1769D2] to-[#7544D6] cursor-pointer disabled:opacity-60">
                {loading ? 'Verifying...' : 'Sign In to Admin Panel'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-3.5">
              <p className="text-xs text-slate-500">Enter the owner or recovery email to receive a 6-digit password reset code.</p>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
              />
              <button type="submit" disabled={loading} className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-[#1769D2] cursor-pointer disabled:opacity-60">
                {loading ? 'Sending Code...' : 'Send 6-Digit Reset Code'}
              </button>
              <button
                type="button"
                onClick={() => setOtpModalOpen(true)}
                className="w-full py-2.5 rounded-xl text-xs font-semibold border border-[#D6B36A]/45 text-[#B58B40] dark:text-[#D6B36A] hover:bg-[#D6B36A]/10 cursor-pointer"
              >
                Use 6-Digit OTP Verification Instead
              </button>
              <button type="button" onClick={() => setMode('login')} className="w-full text-xs text-slate-500 cursor-pointer">Back to Admin Login</button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleReset} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">6-Digit Verification Code</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="123456"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm font-mono tracking-widest bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">New Password (8+ chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                />
              </div>
              <button type="submit" disabled={loading} className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-[#1769D2] cursor-pointer disabled:opacity-60">
                {loading ? 'Updating Password...' : 'Reset Admin Password'}
              </button>
              <button type="button" onClick={() => setMode('login')} className="w-full text-xs text-slate-500 cursor-pointer">Cancel</button>
            </form>
          )}
        </div>
      </motion.div>

      <OtpForgotPasswordModal
        open={otpModalOpen}
        initialTab="admin"
        initialEmail={email}
        onClose={() => setOtpModalOpen(false)}
        onSuccess={() => {
          setInfo('Admin password reset complete! Please sign in with your new password.');
          setMode('login');
        }}
      />
    </section>
  );
};
