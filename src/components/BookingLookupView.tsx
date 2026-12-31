import React, { useEffect, useState } from 'react';
import { Search, MessageCircle, AlertCircle, CheckCircle2 } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { isValidBookingRef } from '../utils/estimator';
import { buildWhatsAppUrl } from '../data/brand';
import type { BookingLookupRecord } from '../types';

interface BookingLookupViewProps {
  initialRef?: string;
}

export const BookingLookupView: React.FC<BookingLookupViewProps> = ({ initialRef = '' }) => {
  const [refInput, setRefInput] = useState(initialRef);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [record, setRecord] = useState<BookingLookupRecord | null>(null);

  const performLookup = async (raw: string) => {
    const clean = raw.trim().toUpperCase();
    setError('');
    setRecord(null);
    if (!isValidBookingRef(clean)) {
      setError('Please enter a valid reference number in format NX-2026-000001.');
      return;
    }
    setLoading(true);
    try {
      const snap = await getDoc(doc(db, 'bookingLookup', clean));
      if (!snap.exists()) {
        setError('No booking found for this reference number. Please double-check your code.');
      } else {
        setRecord(snap.data() as BookingLookupRecord);
      }
    } catch {
      setError('Unable to look up booking status right now. Please try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialRef && isValidBookingRef(initialRef)) {
      void performLookup(initialRef);
    }
  }, [initialRef]);

  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-8">
      <div className="text-center space-y-2">
        <p className="text-xs font-medium text-[#B58B40] dark:text-[#D6B36A]">
          Reference Verification
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
          Track Your Booking Status
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Enter your unique reference number (example: NX-2026-123456) to view live progress. Private contact details remain protected.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void performLookup(refInput);
        }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={refInput}
            onChange={(e) => setRefInput(e.target.value.toUpperCase())}
            placeholder="NX-2026-XXXXXX"
            className="w-full pl-10 pr-4 py-3 rounded-xl font-mono text-sm bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 rounded-xl text-sm font-semibold text-white bg-[#1769D2] dark:bg-[#168BFF] disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          {loading ? 'Checking...' : 'Check Status'}
        </button>
      </form>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {record && (
        <div className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-[#D6B36A]/30 bg-white dark:bg-[#0B1530] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-white/10 pb-4">
            <div>
              <div className="font-mono text-xs text-slate-500">{record.bookingRef}</div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                {record.websiteName}
              </h2>
            </div>
            <span className="px-3 py-1 rounded-lg text-xs font-semibold bg-[#1769D2]/15 text-[#1769D2] dark:text-[#4DA6FF]">
              {record.status}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div><span className="text-xs text-slate-500 block">Category</span><strong>{record.categoryName || 'Website Project'}</strong></div>
            <div><span className="text-xs text-slate-500 block">Template</span><strong>{record.templateName || 'Custom'}</strong></div>
            <div><span className="text-xs text-slate-500 block">Scheduled Slot</span><strong>{record.preferredDate} · {record.preferredTime}</strong></div>
            <div><span className="text-xs text-slate-500 block">Estimated Delivery</span><strong>{record.estimatedDaysMin}–{record.estimatedDaysMax} days ({record.estimatedDeliveryDate})</strong></div>
          </div>

          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Project Progress</span>
              <span className="font-mono font-semibold tabular-nums">{record.projectProgress ?? 0}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#168BFF] via-[#793CFF] to-[#D6B36A] transition-all"
                style={{ width: `${Math.min(100, Math.max(0, record.projectProgress ?? 0))}%` }}
              />
            </div>
          </div>

          {record.isDelivered && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Website Delivered!</strong> Sign in to your Customer Dashboard to open, copy, and use your live website securely.
              </span>
            </div>
          )}

          <a
            href={buildWhatsAppUrl(`Hello! Checking status for my NEXTRA AI booking ${record.bookingRef} (${record.websiteName}).`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500"
          >
            <MessageCircle className="w-4 h-4" /> Ask About This Booking
          </a>
        </div>
      )}
    </section>
  );
};
