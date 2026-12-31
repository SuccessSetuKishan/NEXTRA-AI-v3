import React, { useState } from 'react';
import { Mail, MessageCircle, Instagram, CheckCircle2, AlertCircle } from 'lucide-react';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { BRAND, buildWhatsAppUrl } from '../data/brand';
import { isValidEmailAddress } from '../utils/estimator';

export const AboutView: React.FC<{ onBook: () => void }> = ({ onBook }) => (
  <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 space-y-10">
    <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
      <div className="md:col-span-5 flex justify-center">
        <div className="p-8 sm:p-10 rounded-3xl bg-[#050816] border border-[#D6B36A]/40 shadow-2xl flex flex-col items-center justify-center text-center gap-3 relative overflow-hidden w-full max-w-xs">
          <div className="pointer-events-none absolute -top-8 -right-8 w-36 h-36 rounded-full bg-[#168BFF]/25 blur-[45px]" />
          <div className="pointer-events-none absolute -bottom-8 -left-8 w-32 h-32 rounded-full bg-[#D6B36A]/20 blur-[45px]" />
          <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-[#168BFF]/20 via-[#793CFF]/20 to-[#D6B36A]/25 border border-[#D6B36A]/45 flex items-center justify-center relative z-10 shadow-lg">
            <span className="font-display text-4xl font-extrabold tracking-tight bg-gradient-to-r from-[#D6B36A] via-white to-[#4DA3FF] bg-clip-text text-transparent">
              NA
            </span>
          </div>
          <div className="relative z-10">
            <div className="font-display text-lg font-extrabold text-white tracking-wide">{BRAND.name}</div>
            <div className="text-[11px] tracking-[0.18em] text-[#D6B36A] uppercase mt-0.5">{BRAND.owner} · Founder</div>
          </div>
        </div>
      </div>
      <div className="md:col-span-7 space-y-4">
        <p className="text-xs font-semibold tracking-widest uppercase text-[#B58B40] dark:text-[#D6B36A]">
          {BRAND.tagline}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
          About {BRAND.name}
        </h1>
        <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
          {BRAND.name} — {BRAND.tagline} is a next-generation website development service platform where customers explore 450+ professional website designs, customize every page and feature to fit their vision, and book dedicated development slots directly with founder <strong>{BRAND.owner}</strong>.
        </p>
        <div className="pt-2 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onBook}
            className="px-6 py-3 rounded-xl text-sm font-semibold text-white bg-[#1769D2] dark:bg-[#168BFF] cursor-pointer"
          >
            Book Your Website
          </button>
          <a
            href={buildWhatsAppUrl('Hello! I visited the About page of NEXTRA AI and want to connect.')}
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-3 rounded-xl text-sm font-semibold border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-2"
          >
            <MessageCircle className="w-4 h-4" /> WhatsApp Kishan
          </a>
        </div>
      </div>
    </div>
  </section>
);

export const ContactView: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('Website Development Enquiry');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2 || !isValidEmailAddress(email) || message.trim().length < 5) {
      setError('Please provide your name, a valid email, and a message.');
      return;
    }
    setSubmitting(true);
    try {
      const id = `enq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'contactEnquiries', id), {
        name: name.trim().slice(0, 120),
        email: email.trim().toLowerCase().slice(0, 160),
        phone: phone.trim().slice(0, 30),
        subject: subject.trim().slice(0, 140),
        message: message.trim().slice(0, 2000),
        createdAt: serverTimestamp(),
      });
      // Non-blocking owner email dispatch
      fetch('/api/notify/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, subject, message }),
      }).catch(() => {});

      setDone(true);
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch {
      setError('Could not save your enquiry right now. Please reach out via WhatsApp or email directly.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
      <div className="mb-10">
        <p className="text-xs font-semibold tracking-widest uppercase text-[#B58B40] dark:text-[#D6B36A] mb-2">Direct Support</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
          Contact &amp; Business Enquiries
        </h1>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-4">
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-[#F3F6FC] dark:bg-[#0B1530] space-y-5">
            <div>
              <div className="text-xs text-slate-500">Owner</div>
              <div className="font-display text-lg font-bold text-slate-900 dark:text-white">{BRAND.owner}</div>
            </div>
            <a
              href={buildWhatsAppUrl('Hello! I have a business enquiry for NEXTRA AI.')}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-3.5 rounded-xl bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/10 hover:border-emerald-500 transition-colors"
            >
              <MessageCircle className="w-5 h-5 text-emerald-500" />
              <div className="text-sm">
                <div className="font-semibold text-slate-900 dark:text-white">WhatsApp</div>
                <div className="text-xs text-slate-500">+91 {BRAND.whatsappNumber}</div>
              </div>
            </a>
            <a
              href={`mailto:${BRAND.email}`}
              className="flex items-center gap-3 p-3.5 rounded-xl bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/10 hover:border-[#168BFF] transition-colors"
            >
              <Mail className="w-5 h-5 text-[#1769D2] dark:text-[#4DA6FF]" />
              <div className="text-sm">
                <div className="font-semibold text-slate-900 dark:text-white">Official Email</div>
                <div className="text-xs text-slate-500">{BRAND.email}</div>
              </div>
            </a>
            <a
              href={BRAND.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-3.5 rounded-xl bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/10 hover:border-[#793CFF] transition-colors"
            >
              <Instagram className="w-5 h-5 text-[#7544D6] dark:text-[#A78BFA]" />
              <div className="text-sm">
                <div className="font-semibold text-slate-900 dark:text-white">Instagram</div>
                <div className="text-xs text-slate-500">{BRAND.instagramHandle}</div>
              </div>
            </a>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530]">
          {done ? (
            <div className="py-12 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">Enquiry Sent</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Your message has been recorded for {BRAND.owner}.
              </p>
              <button
                type="button"
                onClick={() => setDone(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1769D2] dark:bg-[#168BFF] cursor-pointer"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div role="alert" className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  <span>{error}</span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ct-name" className="block text-xs font-semibold mb-1.5">Name *</label>
                  <input id="ct-name" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                </div>
                <div>
                  <label htmlFor="ct-email" className="block text-xs font-semibold mb-1.5">Email *</label>
                  <input id="ct-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ct-phone" className="block text-xs font-semibold mb-1.5">Phone / WhatsApp</label>
                  <input id="ct-phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                </div>
                <div>
                  <label htmlFor="ct-subject" className="block text-xs font-semibold mb-1.5">Subject *</label>
                  <input id="ct-subject" required value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                </div>
              </div>
              <div>
                <label htmlFor="ct-msg" className="block text-xs font-semibold mb-1.5">Message *</label>
                <textarea id="ct-msg" required rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-xl text-sm font-semibold text-white bg-[#1769D2] dark:bg-[#168BFF] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Sending...' : 'Send Enquiry'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
