import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  User as UserIcon,
  Phone,
  MapPin,
  Upload,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import {
  db,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  sendResetPasswordEmail,
} from '../lib/firebase';
import { BRAND } from '../data/brand';
import { OtpForgotPasswordModal } from './OtpForgotPasswordModal';
import type { AppView } from '../types';

interface AuthViewProps {
  initialMode?: 'signin' | 'signup' | 'forgot' | 'userid';
  onSuccessRedirect: (view: AppView) => void;
  onOpenAdminLogin?: () => void;
  onBack: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  initialMode = 'signin',
  onSuccessRedirect,
  onOpenAdminLogin,
  onBack,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot' | 'userid'>(initialMode);
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [otpModalOpen, setOtpModalOpen] = useState(false);

  // Sign In / Reset
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Sign Up Mandatory Profile Fields
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [country, setCountry] = useState('India');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  const triggerError = (msg: string) => {
    setError(msg);
    setInfo('');
    setShakeKey((k) => k + 1);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 220 * 1024) {
      triggerError('Profile image must be under 220 KB for quick sync.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
        setError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGoogleContinue = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    const result = await signInWithGoogle();
    if (result.error) {
      setLoading(false);
      triggerError(result.error);
      return;
    }
    if (result.user) {
      setLoading(false);
      onSuccessRedirect('customer');
      return;
    }
    setLoading(false);
    triggerError('Sign-in was cancelled. Please try again.');
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      triggerError('Please enter your email address and password.');
      return;
    }
    setError('');
    setLoading(true);
    const res = await signInWithEmail(email, password);
    setLoading(false);
    if (res.error || !res.user) {
      triggerError(res.error || 'Unable to sign in.');
      return;
    }
    onSuccessRedirect('customer');
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      triggerError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      triggerError('Please enter a valid email address.');
      return;
    }
    if (mobile.trim().length < 8) {
      triggerError('Please enter a valid mobile number.');
      return;
    }
    if (password.length < 6) {
      triggerError('Password must be at least 6 characters (8+ recommended).');
      return;
    }
    if (password !== confirmPassword) {
      triggerError('Password and Confirm Password do not match.');
      return;
    }
    if (!address.trim() || !city.trim() || !stateName.trim() || !pinCode.trim() || !country.trim()) {
      triggerError('Please complete your full address, city, state, PIN code, and country.');
      return;
    }
    if (!termsAccepted) {
      triggerError('Please accept the Terms of Service and Privacy Policy to create your account.');
      return;
    }

    setError('');
    setLoading(true);
    const res = await signUpWithEmail({
      email,
      password,
      displayName: fullName,
    });
    if (res.error || !res.user) {
      setLoading(false);
      triggerError(res.error || 'Could not create account.');
      return;
    }
    // Save mandatory profile details into Firestore users/{uid}
    try {
      const userRef = doc(db, 'users', res.user.uid);
      const snap = await getDoc(userRef);
      const profileMutable: Record<string, unknown> = {
        displayName: fullName.trim().slice(0, 120),
        phone: mobile.trim().slice(0, 30),
        whatsapp: mobile.trim().slice(0, 30),
        address: address.trim().slice(0, 300),
        city: city.trim().slice(0, 100),
        state: stateName.trim().slice(0, 100),
        pinCode: pinCode.trim().slice(0, 20),
        country: country.trim().slice(0, 80),
        termsAcceptedAt: new Date().toISOString(),
        ...(photoDataUrl && photoDataUrl.length <= 400000 ? { photoUrl: photoDataUrl } : {}),
        updatedAt: serverTimestamp(),
      };
      if (snap.exists()) {
        await updateDoc(userRef, profileMutable);
      } else {
        await setDoc(userRef, {
          uid: res.user.uid,
          email: email.trim().toLowerCase().slice(0, 160),
          ...profileMutable,
          createdAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking: account is already created in Firebase Auth
    }
    try {
      const idToken = await res.user.getIdToken();
      void fetch('/api/events/user-registered', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ displayName: fullName.trim().slice(0, 100) }),
      }).catch(() => {});
    } catch {
      // Non-blocking notification trigger
    }
    setLoading(false);
    if (res.needsVerification) {
      setInfo('Account created! A verification email has been sent to your inbox. You can access your dashboard now.');
    }
    onSuccessRedirect('customer');
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      triggerError('Enter your registered email address to receive a reset link.');
      return;
    }
    setError('');
    setLoading(true);
    const res = await sendResetPasswordEmail(email);
    setLoading(false);
    if (!res.ok) {
      triggerError(res.error || 'Could not send password reset email.');
      return;
    }
    setInfo('Password reset link sent! Check your inbox (and spam folder) to set a new password.');
  };

  const handleRecoverUserId = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      triggerError('Enter your registered email address to retrieve your User ID.');
      return;
    }
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await fetch('/auth/otp/recover-userid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        triggerError(data.error || 'Could not send User ID reminder right now.');
        return;
      }
      setInfo(
        data.message ||
          'If an account is registered with that email, your NEXTRA AI User ID has been sent to your inbox.',
      );
    } catch {
      triggerError('Network error while requesting User ID recovery.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1769D2] dark:hover:text-[#D6B36A] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Website
      </button>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="rounded-3xl border border-slate-200 dark:border-[#D6B36A]/25 bg-white dark:bg-[#0B1530] shadow-xl overflow-hidden"
      >
        {/* Top Accent Header */}
        <div className="px-6 sm:px-8 py-6 bg-gradient-to-r from-[#050816] via-[#0B1530] to-[#1D134A] text-white border-b border-[#D6B36A]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#168BFF] to-[#793CFF] ring-1 ring-[#D6B36A]/50 flex items-center justify-center font-display text-sm font-extrabold text-white shrink-0">
              NA
            </div>
            <div>
              <div className="font-display text-lg font-extrabold tracking-tight">{BRAND.name}</div>
              <p className="text-[11px] text-[#D6B36A] font-medium">Customer Account Portal</p>
            </div>
          </div>
          <div className="flex bg-white/10 p-1 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => { setMode('signin'); setError(''); setInfo(''); }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                mode === 'signin' ? 'bg-[#168BFF] text-white shadow' : 'text-slate-300 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('signup'); setError(''); setInfo(''); }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                mode === 'signup' ? 'bg-[#168BFF] text-white shadow' : 'text-slate-300 hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {/* Google OAuth Button */}
          {mode !== 'forgot' && mode !== 'userid' && (
            <div className="space-y-4 mb-6">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleGoogleContinue()}
                className="w-full py-3 rounded-xl border border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-[#050816] hover:border-[#168BFF] text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center justify-center gap-3 cursor-pointer transition-all disabled:opacity-60"
              >
                <span className="w-5 h-5 rounded-full bg-white border border-slate-200 flex items-center justify-center text-[11px] font-bold text-[#1769D2]">
                  G
                </span>
                Continue with Google
              </button>
              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <span className="flex-1 h-px bg-slate-200 dark:bg-white/10" />
                <span>OR USE EMAIL</span>
                <span className="flex-1 h-px bg-slate-200 dark:bg-white/10" />
              </div>
            </div>
          )}

          {/* Error / Info Alerts */}
          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                key={`err-${shakeKey}`}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: [0, -8, 8, -5, 5, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4 }}
                className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-rose-600 dark:text-rose-300 text-xs flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </motion.div>
            )}
            {info && (
              <motion.div
                key="info"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mb-5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{info}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Animated Forms */}
          <AnimatePresence mode="wait">
            {mode === 'signin' && (
              <motion.form
                key="form-signin"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                onSubmit={handleSignIn}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-slate-200">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF] focus:ring-2 focus:ring-[#168BFF]/20 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-slate-200">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF] focus:ring-2 focus:ring-[#168BFF]/20 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((s) => !s)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => { setMode('forgot'); setError(''); setInfo(''); }}
                      className="text-[#1769D2] dark:text-[#4DA6FF] font-semibold hover:underline cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMode('userid'); setError(''); setInfo(''); }}
                      className="text-slate-500 dark:text-slate-300 font-semibold hover:text-[#1769D2] dark:hover:text-[#D6B36A] hover:underline cursor-pointer"
                    >
                      Forgot User ID?
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setMode('signup'); setError(''); setInfo(''); }}
                    className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    New here? Create Account
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#1769D2] to-[#7544D6] dark:from-[#168BFF] dark:to-[#793CFF] hover:opacity-95 disabled:opacity-60 cursor-pointer shadow-lg shadow-[#168BFF]/20"
                >
                  {loading ? 'Signing In...' : 'Sign In to Dashboard'}
                </button>
              </motion.form>
            )}

            {mode === 'signup' && (
              <motion.form
                key="form-signup"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                onSubmit={handleSignUp}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Full Name *</label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Mobile Number *</label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        required
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        placeholder="+91 XXXXXXXXXX"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Email Address *</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Password *</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full pl-9 pr-9 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((s) => !s)}
                        aria-label="Toggle password visibility"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                      >
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Confirm Password *</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showConfirmPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className="w-full pl-9 pr-9 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPass((s) => !s)}
                        aria-label="Toggle confirm password visibility"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                      >
                        {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Complete Address *</label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House / Street / Locality / Landmark"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">City *</label>
                    <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">State *</label>
                    <input required value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="State" className="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">PIN Code *</label>
                    <input required value={pinCode} onChange={(e) => setPinCode(e.target.value)} placeholder="PIN Code" className="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Country *</label>
                    <input required value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Country" className="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
                  </div>
                </div>

                {/* Optional Profile Image */}
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10">
                  {photoDataUrl ? (
                    <img src={photoDataUrl} alt="Profile preview" className="w-11 h-11 rounded-full object-cover ring-1 ring-[#D6B36A]/50" />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-[#168BFF]/15 text-[#1769D2] dark:text-[#4DA6FF] flex items-center justify-center">
                      <Upload className="w-4 h-4" />
                    </div>
                  )}
                  <div className="flex-1 text-xs">
                    <div className="font-semibold">Profile Image (Optional)</div>
                    <div className="text-slate-500">PNG/JPG under 220 KB</div>
                  </div>
                  <label className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/20 cursor-pointer hover:border-[#168BFF]">
                    Choose
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 rounded"
                  />
                  <span>
                    I agree to the NEXTRA AI Terms of Service and Privacy Policy. My address and contact details will be used solely to manage my website development bookings.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#1769D2] to-[#7544D6] dark:from-[#168BFF] dark:to-[#793CFF] hover:opacity-95 disabled:opacity-60 cursor-pointer shadow-lg shadow-[#168BFF]/20"
                >
                  {loading ? 'Creating Account...' : 'Create Customer Account'}
                </button>
              </motion.form>
            )}

            {mode === 'forgot' && (
              <motion.form
                key="form-forgot"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                onSubmit={handleForgotPassword}
                className="space-y-4"
              >
                <div className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#168BFF] shrink-0 mt-0.5" />
                  <span>Enter the email associated with your NEXTRA AI account and we will send a secure password reset link.</span>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Registered Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-4 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-[#1769D2] dark:bg-[#168BFF] disabled:opacity-60 cursor-pointer"
                >
                  {loading ? 'Sending Reset Link...' : 'Send Password Reset Link'}
                </button>
                <button
                  type="button"
                  onClick={() => setOtpModalOpen(true)}
                  className="w-full py-2.5 rounded-xl text-xs font-semibold border border-[#168BFF]/40 text-[#1769D2] dark:text-[#4DA6FF] hover:bg-[#168BFF]/10 cursor-pointer"
                >
                  Use 6-Digit OTP Verification Instead
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('signin'); setError(''); setInfo(''); }}
                  className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Return to Sign In
                </button>
              </motion.form>
            )}

            {mode === 'userid' && (
              <motion.form
                key="form-userid"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                onSubmit={handleRecoverUserId}
                className="space-y-4"
              >
                <div className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#D6B36A] shrink-0 mt-0.5" />
                  <span>Enter your registered email address. If an account exists, we will send your NEXTRA AI User ID and sign-in method securely to your inbox.</span>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Registered Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-4 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#1769D2] to-[#7544D6] dark:from-[#168BFF] dark:to-[#793CFF] disabled:opacity-60 cursor-pointer"
                >
                  {loading ? 'Sending Reminder...' : 'Send My User ID'}
                </button>
                <div className="flex items-center justify-center gap-4 pt-1">
                  <button
                    type="button"
                    onClick={() => { setMode('forgot'); setError(''); setInfo(''); }}
                    className="text-xs font-semibold text-[#1769D2] dark:text-[#4DA6FF] hover:underline cursor-pointer"
                  >
                    Forgot Password Instead?
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMode('signin'); setError(''); setInfo(''); }}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    Return to Sign In
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {onOpenAdminLogin && (
            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">Are you the website owner or admin?</span>
              <button
                type="button"
                onClick={onOpenAdminLogin}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold text-[#B58B40] dark:text-[#D6B36A] border border-[#D6B36A]/40 bg-[#D6B36A]/10 hover:bg-[#D6B36A]/20 cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Open Admin Panel Login
              </button>
            </div>
          )}
        </div>
      </motion.div>

      <OtpForgotPasswordModal
        open={otpModalOpen}
        initialTab="user"
        initialEmail={email}
        onClose={() => setOtpModalOpen(false)}
        onSuccess={() => {
          setInfo('Password reset complete! Please sign in with your new password.');
          setMode('signin');
        }}
      />
    </section>
  );
};
