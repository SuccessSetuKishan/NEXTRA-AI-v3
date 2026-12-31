import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  User as UserIcon,
  Phone,
  MapPin,
  CheckCircle2,
  XCircle,
  Loader2,
  Lock,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, type AppUser } from '../lib/firebase';
import { createBookingTransaction, type CreateBookingResult } from '../services/bookingService';
import { DEFAULT_TIME_SLOTS } from '../data/brand';
import type { EstimateRange } from '../types';

export interface ChatBookingDraft {
  preferredDate?: string;
  preferredTime?: string;
  fullName?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  city?: string;
  state?: string;
  websiteName?: string;
  categoryId?: string;
  categoryName?: string;
  templateId?: string;
  templateName?: string;
  estimatedDaysMin?: number;
  estimatedDaysMax?: number;
  estimatedDeliveryDate?: string;
  notes?: string;
}

interface ChatBookingWidgetProps {
  user: AppUser | null;
  draft: ChatBookingDraft;
  defaultEstimate?: EstimateRange | null;
  onRequireSignIn: () => void;
  onConfirmed?: (result: CreateBookingResult) => void;
  onCancelled?: () => void;
}

function getTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export const ChatBookingWidget: React.FC<ChatBookingWidgetProps> = ({
  user,
  draft,
  defaultEstimate,
  onRequireSignIn,
  onConfirmed,
  onCancelled,
}) => {
  const [preferredDate, setPreferredDate] = useState(draft.preferredDate || getTomorrowIso());
  const [preferredTime, setPreferredTime] = useState(draft.preferredTime || DEFAULT_TIME_SLOTS[0] || '10:00 AM');
  const [fullName, setFullName] = useState(draft.fullName || user?.displayName || '');
  const [email, setEmail] = useState(draft.email || user?.email || '');
  const [phone, setPhone] = useState(draft.phone || '');
  const [address, setAddress] = useState(draft.address || '');
  const [city, setCity] = useState(draft.city || '');
  const [stateName, setStateName] = useState(draft.state || '');
  const [websiteName, setWebsiteName] = useState(draft.websiteName || '');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CreateBookingResult | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);

  const minDays = draft.estimatedDaysMin || defaultEstimate?.minDays || 3;
  const maxDays = draft.estimatedDaysMax || defaultEstimate?.maxDays || 7;

  // Pre-fill missing fields from authenticated user's Firestore profile
  useEffect(() => {
    if (!user || profileLoaded) return;
    let active = true;
    const displayName = user.displayName || user.email?.split('@')[0] || '';
    setFullName((prev) => prev || displayName);
    setEmail((prev) => prev || user.email || '');

    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (!active || !snap.exists()) return;
        const p = snap.data();
        setFullName((prev) => prev || String(p.displayName || displayName));
        setEmail((prev) => prev || String(p.email || user.email || ''));
        setPhone((prev) => prev || String(p.phone || p.whatsapp || ''));
        setAddress((prev) => prev || String(p.address || ''));
        setCity((prev) => prev || String(p.city || ''));
        setStateName((prev) => prev || String(p.state || ''));
        setWebsiteName((prev) => prev || String(p.businessName || ''));
      } catch {
        // Non-blocking profile prefill
      } finally {
        if (active) setProfileLoaded(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [user, profileLoaded]);

  if (cancelled) {
    return (
      <div className="mt-2 p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#050816] text-[11px] text-slate-500 flex items-center gap-2">
        <XCircle className="w-4 h-4 shrink-0" />
        <span>Slot booking cancelled. Tell me whenever you want to book again!</span>
      </div>
    );
  }

  if (result) {
    return (
      <div className="mt-2 p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 space-y-1.5 text-[11px]">
        <div className="font-bold flex items-center gap-1.5 text-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>Booking Confirmed &amp; Slot Locked!</span>
        </div>
        <div className="grid grid-cols-1 gap-0.5 font-mono text-[10px]">
          <div>Booking ID: <strong>{result.bookingId}</strong></div>
          <div>Reference: <strong>{result.bookingRef}</strong></div>
          <div>Slot Key: <strong>{result.slotKey}</strong></div>
          <div>Schedule: {result.preferredDate} · {result.preferredTime}</div>
          <div>Status: {result.status}</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mt-2 p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200 space-y-2.5 text-[11px]">
        <div className="flex items-start gap-2">
          <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
          <div>
            <div className="font-bold text-xs">Sign In Required to Book</div>
            <p className="opacity-90 mt-0.5">
              Please sign in first so I can lock your slot securely under your account ({preferredDate} · {preferredTime}).
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRequireSignIn}
            className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-[#1769D2] hover:bg-[#1255AE] cursor-pointer"
          >
            Sign In / Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setCancelled(true);
              onCancelled?.();
            }}
            className="px-2.5 py-1.5 rounded-lg text-[11px] border border-amber-500/30 hover:bg-amber-500/10 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!preferredDate || !preferredTime || !fullName.trim() || !email.trim() || !phone.trim()) {
      setError('Please fill Date, Time, Name, Email, and Phone before confirming.');
      return;
    }

    setSubmitting(true);
    try {
      const booking = await createBookingTransaction(
        {
          preferredDate,
          preferredTime,
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          whatsapp: phone.trim(),
          address: address.trim(),
          city: city.trim(),
          state: stateName.trim(),
          websiteName: websiteName.trim() || `${fullName.trim()}'s Website`,
          categoryId: draft.categoryId || 'business',
          categoryName: draft.categoryName || 'Business & Corporate',
          templateId: draft.templateId || 'BUS-001',
          templateName: draft.templateName || 'Custom Website',
          estimatedDaysMin: minDays,
          estimatedDaysMax: maxDays,
          estimatedDeliveryDate: draft.estimatedDeliveryDate || '',
          projectProgress: 5,
          source: 'chatbot',
          notes: draft.notes || 'Booked via Ananya AI Assistant',
        },
        db,
        auth,
      );
      setResult(booking);
      onConfirmed?.(booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to lock slot right now. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleConfirm}
      className="mt-2 p-3 rounded-xl border border-[#168BFF]/35 bg-[#F8FAFF] dark:bg-[#060B1E] space-y-2.5 text-[11px]"
    >
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200 dark:border-white/10">
        <span className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#D6B36A]" />
          Confirm Slot Booking
        </span>
        <span className="text-[10px] font-medium text-[#1769D2] dark:text-[#4DA6FF]">
          Est. {minDays}–{maxDays} days
        </span>
      </div>

      {error && (
        <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 flex items-start gap-1.5 text-[10px]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-0.5">
          <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
            <Calendar className="w-3 h-3" /> Date
          </span>
          <input
            type="date"
            required
            value={preferredDate}
            onChange={(e) => setPreferredDate(e.target.value)}
            className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/15 text-[11px]"
          />
        </label>
        <label className="space-y-0.5">
          <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
            <Clock className="w-3 h-3" /> Time
          </span>
          <select
            value={preferredTime}
            onChange={(e) => setPreferredTime(e.target.value)}
            className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/15 text-[11px]"
          >
            {Array.from(new Set([preferredTime, ...DEFAULT_TIME_SLOTS])).map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-1.5">
        <label className="space-y-0.5">
          <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
            <UserIcon className="w-3 h-3" /> Full Name *
          </span>
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your name"
            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/15 text-[11px]"
          />
        </label>
        <label className="space-y-0.5">
          <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
            <Phone className="w-3 h-3" /> Phone / WhatsApp *
          </span>
          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/15 text-[11px]"
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-0.5">
            <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
              <MapPin className="w-3 h-3" /> City
            </span>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City"
              className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/15 text-[11px]"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-[10px] font-semibold text-slate-500">State</span>
            <input
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              placeholder="State"
              className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/15 text-[11px]"
            />
          </label>
        </div>
        <div className="text-[10px] text-slate-500 dark:text-slate-400">
          Package: <strong>{draft.categoryName || 'Business Website'}</strong> · Account: <strong>{email}</strong>
        </div>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 py-2 rounded-lg text-[11px] font-semibold text-white bg-gradient-to-r from-[#1769D2] to-[#7544D6] hover:opacity-95 disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Locking Slot...</span>
            </>
          ) : (
            <span>Confirm Booking</span>
          )}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => {
            setCancelled(true);
            onCancelled?.();
          }}
          className="px-3 py-2 rounded-lg text-[11px] font-semibold border border-slate-300 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </form>
  );
};
