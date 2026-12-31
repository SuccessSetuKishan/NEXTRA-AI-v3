import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Smartphone,
  ShoppingBag,
  GraduationCap,
  Briefcase,
  Cpu,
  CheckCircle2,
  Bell,
  ArrowRight,
  MessageCircle,
  Phone,
} from 'lucide-react';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { BRAND, buildWhatsAppUrl } from '../data/brand';
import { isValidEmailAddress } from '../utils/estimator';

interface AppDevelopmentViewProps {
  comingSoon?: boolean;
  onExploreWebDemos: () => void;
}

const APP_TYPES = [
  {
    id: 'Android App Development',
    title: 'Android App Development',
    icon: <Smartphone className="w-6 h-6" />,
    desc: 'Native-feel Android apps built for Play Store publishing, push alerts, smooth gestures, and offline resilience.',
  },
  {
    id: 'iOS App Development',
    title: 'iOS App Development',
    icon: <Smartphone className="w-6 h-6" />,
    desc: 'Polished iPhone and iPad applications designed around crisp typography, Face ID security, and fluid navigation.',
  },
  {
    id: 'Business Applications',
    title: 'Business Applications',
    icon: <Briefcase className="w-6 h-6" />,
    desc: 'Staff portals, client dashboards, attendance tools, invoices, and appointment booking apps synced to your website.',
  },
  {
    id: 'E-commerce Applications',
    title: 'E-commerce Applications',
    icon: <ShoppingBag className="w-6 h-6" />,
    desc: 'Shopping catalogs, smart carts, UPI & card payment gateways, order tracking, and promotional notifications.',
  },
  {
    id: 'Education Applications',
    title: 'Education Applications',
    icon: <GraduationCap className="w-6 h-6" />,
    desc: 'Coaching classes, video lectures, PDF notes, batch announcements, quizzes, and student progress tracking.',
  },
  {
    id: 'Custom Applications',
    title: 'Custom Applications',
    icon: <Cpu className="w-6 h-6" />,
    desc: 'Cross-platform Android + iOS apps connected directly to your shared NEXTRA AI backend and admin panel.',
  },
];

export const AppDevelopmentView: React.FC<AppDevelopmentViewProps> = ({
  comingSoon = true,
  onExploreWebDemos,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [appType, setAppType] = useState(APP_TYPES[0].id);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleNotifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (name.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!isValidEmailAddress(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const id = `app_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'appDevEnquiries', id), {
        name: name.trim().slice(0, 120),
        email: email.trim().toLowerCase().slice(0, 160),
        phone: phone.trim().slice(0, 30),
        appType: appType.slice(0, 80),
        notes: notes.trim().slice(0, 1000),
        createdAt: serverTimestamp(),
      });
      setSubmitted(true);
    } catch {
      setErrorMsg('Could not register your interest right now. Please try again or reach out on WhatsApp.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-16">
      {/* Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl border border-[#D6B36A]/35 bg-gradient-to-br from-[#070E24] via-[#0B1530] to-[#1A1242] p-8 sm:p-14 text-white"
      >
        <div className="pointer-events-none absolute -top-20 -right-16 w-80 h-80 rounded-full bg-[#793CFF]/25 blur-[90px]" />
        <div className="pointer-events-none absolute -bottom-16 left-10 w-72 h-72 rounded-full bg-[#168BFF]/20 blur-[90px]" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold tracking-[0.18em] uppercase text-slate-300">
                Mobile Engineering Division
              </span>
              <span className="px-3 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase bg-[#D6B36A]/20 text-[#F1D592] border border-[#D6B36A]/45">
                {comingSoon ? 'Coming Soon' : 'Early Access Open'}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight text-balance">
              Android &amp; iOS <span className="nx-gradient-text">App Development</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              {comingSoon
                ? 'NEXTRA AI is preparing a dedicated mobile app engineering division powered by React Native & Expo—sharing one secure backend with your website. Standard app bookings are paused until launch, so join the priority waitlist below.'
                : 'Early access enquiries are now open for Android, iOS, and connected web-plus-mobile systems.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#notify-waitlist"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-[#168BFF] hover:bg-[#0D75E3] text-white transition-colors"
              >
                <Bell className="w-4 h-4" />
                Notify Me When Available
              </a>
              <button
                type="button"
                onClick={onExploreWebDemos}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold border border-[#D6B36A]/45 hover:bg-white/10 text-white cursor-pointer"
              >
                Explore 450+ Web Demos
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile Splash Preview Mockup */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-[240px] rounded-[34px] border-[6px] border-slate-700/80 bg-[#050816] p-5 shadow-2xl shadow-black/50 flex flex-col items-center text-center gap-4">
              <div className="w-14 h-1.5 rounded-full bg-slate-700" />
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#168BFF] via-[#793CFF] to-[#D6B36A] p-[2px] shadow-lg mt-4">
                <div className="w-full h-full rounded-[14px] bg-[#0B1530] flex items-center justify-center font-display text-2xl font-extrabold text-white">
                  NA
                </div>
              </div>
              <div>
                <div className="font-display text-lg font-extrabold tracking-tight">{BRAND.name}</div>
                <div className="text-[10px] tracking-[0.2em] text-[#D6B36A] mt-0.5">{BRAND.tagline}</div>
              </div>
              <div className="w-full space-y-2 text-[11px] text-slate-300 mt-2">
                <div className="py-2 px-3 rounded-lg bg-white/5 border border-white/10">Android &amp; iOS Ready</div>
                <div className="py-2 px-3 rounded-lg bg-white/5 border border-white/10">Shared Live Database</div>
                <div className="py-2 px-3 rounded-lg bg-[#168BFF]/20 border border-[#168BFF]/40 text-sky-200 font-semibold">
                  {comingSoon ? 'Launching Soon' : 'Waitlist Active'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Six App Categories */}
      <div>
        <div className="mb-8">
          <p className="text-xs font-medium text-[#B58B40] dark:text-[#D6B36A] mb-2">
            Upcoming Capabilities
          </p>
          <h2 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            Planned Mobile App Solutions
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {APP_TYPES.map((item) => (
            <div
              key={item.id}
              className="p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-3 hover:border-[#168BFF]/50 dark:hover:border-[#D6B36A]/45 transition-colors"
            >
              <div className="w-11 h-11 rounded-xl bg-[#1769D2]/10 dark:bg-[#168BFF]/15 text-[#1769D2] dark:text-[#4DA6FF] flex items-center justify-center">
                {item.icon}
              </div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {item.desc}
              </p>
              <div className="pt-1 text-[11px] font-semibold text-[#B58B40] dark:text-[#D6B36A]">
                {comingSoon ? 'Coming Soon — Priority Notify' : 'Register Interest'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Notify Me When Available Form */}
      <div id="notify-waitlist" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <p className="text-xs font-medium text-[#B58B40] dark:text-[#D6B36A]">
            Launch Notification Waitlist
          </p>
          <h2 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            Be First To Know When App Builds Open
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            No payment or normal app slot booking is accepted yet. Share your preferred app type and contact details so {BRAND.owner} can personally notify you as soon as Android and iOS development opens.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={buildWhatsAppUrl('Hello! Please notify me when NEXTRA AI App Development launches.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <MessageCircle className="w-4 h-4" />
              Ask on WhatsApp
            </a>
            <a
              href={`tel:+${BRAND.whatsappIntl}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border border-slate-300 dark:border-white/20 text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10"
            >
              <Phone className="w-4 h-4" />
              Call +91 {BRAND.whatsappNumber}
            </a>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530]">
          {submitted ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-500 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                You&apos;re On The Priority List
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                Thank you, {name}. Your interest in <strong>{appType}</strong> has been saved. {BRAND.owner} will reach out when mobile app bookings officially open.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setNotes('');
                }}
                className="text-xs font-semibold text-[#1769D2] dark:text-[#4DA6FF] hover:underline cursor-pointer"
              >
                Register another app idea
              </button>
            </div>
          ) : (
            <form onSubmit={handleNotifySubmit} className="space-y-4">
              {errorMsg && (
                <p role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs">
                  {errorMsg}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="app-name" className="block text-xs font-semibold mb-1.5">Full Name *</label>
                  <input
                    id="app-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                  />
                </div>
                <div>
                  <label htmlFor="app-email" className="block text-xs font-semibold mb-1.5">Email Address *</label>
                  <input
                    id="app-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                  />
                </div>
                <div>
                  <label htmlFor="app-phone" className="block text-xs font-semibold mb-1.5">Mobile / WhatsApp</label>
                  <input
                    id="app-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                  />
                </div>
                <div>
                  <label htmlFor="app-type" className="block text-xs font-semibold mb-1.5">App Category *</label>
                  <select
                    id="app-type"
                    value={appType}
                    onChange={(e) => setAppType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                  >
                    {APP_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="app-notes" className="block text-xs font-semibold mb-1.5">Brief App Idea (Optional)</label>
                <textarea
                  id="app-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share your target users or key screens you'd like..."
                  className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl text-sm font-semibold text-white bg-[#1769D2] dark:bg-[#168BFF] hover:bg-[#1255AE] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Saving Your Interest...' : 'Notify Me When Available'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
