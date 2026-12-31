import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  MessageCircle,
  Star,
  Calendar,
  Layers,
  ShieldCheck,
  Smartphone,
  SlidersHorizontal,
  Mail,
  Zap,
  Globe,
  Headphones,
  CheckCircle2,
  Palette,
  Sparkles,
} from 'lucide-react';
import { BRAND, FAQS, SERVICES_LIST, buildWhatsAppUrl } from '../data/brand';
import { CATEGORIES } from '../data/templates';
import { PhotoGallery } from './PhotoGallery';
import { HeroCanvas } from './HeroCanvas';
import { TemplatePreviewCanvas } from './TemplatePreviewCanvas';
import { KineticTicker, RotatingMottoLine } from './KineticTicker';
import type { AppView, DemoTemplate, ReviewRecord } from '../types';

interface HomeViewProps {
  templates: DemoTemplate[];
  reviews: ReviewRecord[];
  onNavigate: (view: AppView) => void;
  onSelectCategory: (categoryId: string) => void;
  onPreviewTemplate: (template: DemoTemplate) => void;
  onBookTemplate: (template: DemoTemplate) => void;
}

const AnimatedCounter: React.FC<{ target: number; suffix?: string }> = ({ target, suffix = '' }) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const [val, setVal] = useState(target);

  useEffect(() => {
    if (!inView) return;
    let start: number | null = null;
    const duration = 900;
    const step = (ts: number) => {
      if (start === null) start = ts;
      const progress = Math.min((ts - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(target * eased));
      if (progress < 1) requestAnimationFrame(step);
    };
    setVal(0);
    const id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [inView, target]);

  return (
    <span ref={ref} className="tabular-nums">
      {val}
      {suffix}
    </span>
  );
};

const WHY_CHOOSE_EIGHT = [
  { icon: <Layers className="w-4 h-4" />, title: '450+ unique design previews', text: `Distinct industry-matched demos, palettes, and structures across ${CATEGORIES.length} industries.` },
  { icon: <Palette className="w-4 h-4" />, title: 'Interactive live customization', text: 'Edit brand name, colors, fonts, header, buttons, and section order before booking.' },
  { icon: <Calendar className="w-4 h-4" />, title: 'Real atomic slot booking', text: 'Firestore transactions lock each date and time slot so double bookings never occur.' },
  { icon: <Zap className="w-4 h-4" />, title: 'Sequential booking references', text: 'Every reservation generates a unique NX-YYYY-000001 reference receipt and downloadable PDF.' },
  { icon: <ShieldCheck className="w-4 h-4" />, title: 'Private customer records', text: 'Strict access controls isolate booking details, drafts, and messages to each user.' },
  { icon: <Smartphone className="w-4 h-4" />, title: 'Mobile-first responsive craft', text: 'Every screen, calendar, preview, and dashboard scales smoothly across devices.' },
  { icon: <Globe className="w-4 h-4" />, title: 'Multilingual AI support', text: 'Instant assistance in English, Hindi, Hinglish, and more with live owner handoff.' },
  { icon: <Headphones className="w-4 h-4" />, title: 'Direct owner collaboration', text: 'Work straight with Kishan Kumar via dashboard chat, WhatsApp, Call, or email.' },
];

const HOW_IT_WORKS_EIGHT = [
  { step: '01', title: 'Explore 450+ Demos', desc: `Browse interactive demos filtered across ${CATEGORIES.length} business industries.` },
  { step: '02', title: 'Inspect Live Preview', desc: 'Switch between Desktop, Tablet, and Mobile views with working demo navigation.' },
  { step: '03', title: 'Customize Your Vision', desc: 'Use the live editor to adjust colors, fonts, header, sections, pages, and features.' },
  { step: '04', title: 'Save Draft & Estimate', desc: 'Keep your draft saved, review calculated timelines, and undo/redo effortlessly.' },
  { step: '05', title: 'Sign In Securely', desc: 'Continue with Google or Email & Password and confirm your profile address.' },
  { step: '06', title: 'Reserve Open Slot', desc: 'Select an available date and time slot locked atomically against overlaps.' },
  { step: '07', title: 'Get Sequential Reference', desc: 'Receive your NX-2026-000001 confirmation receipt and instant email notification.' },
  { step: '08', title: 'Track & Launch Live', desc: 'Follow milestone progress, chat with Kishan Kumar, and launch confidently.' },
];

export const HomeView: React.FC<HomeViewProps> = ({
  templates,
  reviews,
  onNavigate,
  onSelectCategory,
  onPreviewTemplate,
  onBookTemplate,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgError, setHeroImgError] = useState(false);

  const featuredTemplates = templates.filter((_, idx) => idx % 40 === 0).slice(0, 6);
  const featuredProjects = templates.filter((t) => t.previewImage).slice(0, 4);

  return (
    <div className="w-full">
      {/* 1. Hero Section with Animated Canvas Particles & 3D Mockups */}
      <section className="relative overflow-hidden py-16 lg:py-24">
        {!heroImgError && (
          <div className="absolute inset-0 pointer-events-none">
            <img
              src={BRAND.heroImagePath}
              alt=""
              aria-hidden="true"
              onError={() => setHeroImgError(true)}
              className="w-full h-full object-cover opacity-[0.12] dark:opacity-[0.2]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-white via-white/92 to-white dark:from-[#050816]/82 dark:via-[#050816]/90 dark:to-[#050816]" />
          </div>
        )}

        <HeroCanvas className="absolute inset-0 w-full h-full opacity-75 dark:opacity-90" />

        {/* Ambient brand glows */}
        <div className="pointer-events-none absolute top-0 left-1/4 w-[480px] h-[360px] rounded-full bg-[#168BFF]/12 dark:bg-[#168BFF]/20 blur-[110px]" />
        <div className="pointer-events-none absolute bottom-0 right-1/4 w-[420px] h-[320px] rounded-full bg-[#793CFF]/10 dark:bg-[#793CFF]/18 blur-[110px]" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.2em] uppercase text-[#B58B40] dark:text-[#D6B36A]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{BRAND.tagline}</span>
            </div>

            <h1
              className="font-display font-extrabold tracking-tight leading-[1.06] text-slate-950 dark:text-white text-balance"
              style={{ fontSize: 'clamp(2.2rem, 4.1vw, 3.65rem)' }}
            >
              YOUR IDEA.{' '}
              <span className="nx-gradient-text">OUR TECHNOLOGY.</span>{' '}
              YOUR DIGITAL FUTURE.
            </h1>

            <p className="text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
              Discover professional website designs, customize your vision and turn your ideas into powerful digital experiences with {BRAND.name}.
            </p>

            <RotatingMottoLine />

            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('demos')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#1769D2] to-[#7544D6] dark:from-[#168BFF] dark:to-[#793CFF] hover:opacity-95 transition-all cursor-pointer shadow-lg shadow-[#168BFF]/25 whitespace-nowrap"
                >
                  Explore Website Demos
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('wizard')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-slate-900 dark:text-white border border-slate-300 dark:border-[#D6B36A]/45 hover:border-[#1769D2] dark:hover:border-[#D6B36A] bg-white/85 dark:bg-white/5 transition-all cursor-pointer whitespace-nowrap"
                >
                  Customize Your Website
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-sm">
                <button
                  type="button"
                  onClick={() => onNavigate('booking')}
                  className="font-semibold text-[#1769D2] dark:text-[#4DA6FF] hover:underline cursor-pointer"
                >
                  Book Your Development Slot →
                </button>
                <a
                  href={buildWhatsAppUrl('Hello! I want to build a website with NEXTRA AI.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp (+91 {BRAND.whatsappNumber})
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{templates.length} templates</span>
              <span aria-hidden="true">·</span>
              <span>{CATEGORIES.length} industries</span>
              <span aria-hidden="true">·</span>
              <span>Atomic slot booking</span>
              <span aria-hidden="true">·</span>
              <span>Direct owner support</span>
            </div>
          </motion.div>

          {/* Animated 3D Floating Website Mockups */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.12 }}
            className="lg:col-span-6 relative flex items-center justify-center min-h-[340px] sm:min-h-[420px]"
          >
            <div className="relative w-full max-w-[540px] h-[340px] sm:h-[400px]">
              {templates[0] && (
                <div className="nx-mockup-float-a absolute inset-x-0 top-4 sm:right-10 h-[250px] sm:h-[290px] rounded-2xl overflow-hidden shadow-2xl border border-[#D6B36A]/35 z-20">
                  <TemplatePreviewCanvas template={templates[0]} compact />
                </div>
              )}
              {templates[22] && (
                <div className="nx-mockup-float-b hidden sm:block absolute -right-2 bottom-2 w-[260px] h-[180px] rounded-xl overflow-hidden shadow-2xl border border-[#168BFF]/45 z-30">
                  <TemplatePreviewCanvas template={templates[22]} compact />
                </div>
              )}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35 }}
                className="hidden sm:flex items-center gap-3 absolute left-2 bottom-4 z-30 px-4 py-2.5 rounded-2xl nx-glass shadow-xl border border-[#168BFF]/35"
              >
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#168BFF] via-[#793CFF] to-[#D6B36A] text-white font-display text-xs font-extrabold flex items-center justify-center shrink-0 shadow-md">
                  KK
                </div>
                <div className="text-left">
                  <div className="text-[11px] font-bold text-slate-900 dark:text-white leading-tight">{BRAND.owner}</div>
                  <div className="text-[10px] text-[#B58B40] dark:text-[#D6B36A]">Lead Developer · AI Voice Ready</div>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. Animated Statistics Row */}
      <section className="border-y border-slate-200/80 dark:border-white/10 bg-[#F3F6FC] dark:bg-[#081026]/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-1">
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white">
              <AnimatedCounter target={templates.length} suffix="+" />
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Distinct website design previews</p>
          </div>
          <div className="space-y-1">
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white">
              <AnimatedCounter target={CATEGORIES.length} />
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Dedicated industry categories</p>
          </div>
          <div className="space-y-1">
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white">
              <AnimatedCounter target={30} suffix="+" />
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Configurable platform features</p>
          </div>
          <div className="space-y-1">
            <div className="font-display text-3xl sm:text-4xl font-extrabold tabular-nums text-slate-950 dark:text-white">
              1–30d
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Estimated launch timelines</p>
          </div>
        </div>
      </section>

      {/* 2B. Unique Dual-Track Moving Future & Business Motivation Ticker */}
      <KineticTicker variant="hero" />

      {/* 2C. Prominent 18-Photo Dual-Row Auto-Scrolling Showcase */}
      <PhotoGallery />

      {/* 3. Popular Website Categories */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold text-[#B58B40] dark:text-[#D6B36A] mb-2">
              Explore By Industry
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              {CATEGORIES.length} Curated Website Categories
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('demos')}
            className="text-sm font-semibold text-[#1769D2] dark:text-[#4DA6FF] hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            View all {CATEGORIES.length} categories / {templates.length} demos
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CATEGORIES.slice(0, 12).map((cat, idx) => (
            <motion.button
              key={cat.id}
              type="button"
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, delay: (idx % 3) * 0.06 }}
              whileHover={{ y: -4 }}
              onClick={() => onSelectCategory(cat.id)}
              className="group p-5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530]/75 hover:border-[#1769D2] dark:hover:border-[#D6B36A]/60 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="tabular-nums font-medium">{cat.count} demos</span>
                  <span className="tabular-nums">Est. {cat.baseMinDays}–{cat.baseMaxDays}d</span>
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-2 group-hover:text-[#1769D2] dark:group-hover:text-[#4DA6FF] transition-colors">
                  {cat.name}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 mt-1.5">
                  {cat.description}
                </p>
              </div>
              <div className="h-0.5 w-10 rounded-full transition-all duration-300 group-hover:w-20" style={{ backgroundColor: cat.accent }} />
            </motion.button>
          ))}
        </div>
      </section>

      {/* 4. Featured Website Templates */}
      <section className="py-20 bg-[#F3F6FC] dark:bg-[#070E23] border-y border-slate-200/80 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold text-[#B58B40] dark:text-[#D6B36A] mb-2">
                Interactive Concept Previews
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                Featured Website Templates
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('wizard')}
              className="text-sm font-semibold text-[#1769D2] dark:text-[#4DA6FF] hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              Open Customize Studio
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredTemplates.map((tpl, idx) => (
              <motion.article
                key={tpl.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, delay: (idx % 3) * 0.08 }}
                whileHover={{ y: -5 }}
                className="rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 hover:border-[#168BFF]/55 dark:hover:border-[#D6B36A]/55 bg-white dark:bg-[#0B1530] flex flex-col shadow-sm hover:shadow-xl hover:shadow-[#168BFF]/10 transition-shadow"
              >
                <button
                  type="button"
                  onClick={() => onPreviewTemplate(tpl)}
                  className="h-[190px] w-full text-left cursor-pointer border-b border-slate-200 dark:border-white/10 overflow-hidden"
                  aria-label={`Live preview ${tpl.name}`}
                >
                  <TemplatePreviewCanvas template={tpl} compact />
                </button>
                <div className="p-5 flex flex-col gap-3 flex-1">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {tpl.id} · {tpl.categoryName} · {tpl.complexity}
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1">
                      {tpl.name}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                      {tpl.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 mt-auto pt-2">
                    <button
                      type="button"
                      onClick={() => onPreviewTemplate(tpl)}
                      className="flex-1 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/15 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/10 cursor-pointer"
                    >
                      Live Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => onBookTemplate(tpl)}
                      className="flex-1 py-2 rounded-lg text-xs font-semibold text-white bg-[#1769D2] dark:bg-[#168BFF] hover:bg-[#1255AE] dark:hover:bg-[#0D75E3] cursor-pointer"
                    >
                      Book Design
                    </button>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Why Choose Us (Exact 8 Points) + Services */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 space-y-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold text-[#B58B40] dark:text-[#D6B36A]">
              Why Choose {BRAND.name}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              Eight Reasons Brands Build With Us
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Every engagement starts with transparent design previews, honest timeline estimates, real database slot locks, and direct collaboration with {BRAND.owner}.
            </p>
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              {WHY_CHOOSE_EIGHT.map((item, idx) => (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, x: -12 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: idx * 0.04 }}
                  className="flex items-start gap-3"
                >
                  <span className="mt-0.5 text-[#1769D2] dark:text-[#4DA6FF] shrink-0">{item.icon}</span>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{item.text}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SERVICES_LIST.map((srv, idx) => (
              <motion.div
                key={srv.number}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: idx * 0.07 }}
                whileHover={{ y: -3 }}
                className="p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530]/80 flex flex-col justify-between gap-4"
              >
                <div>
                  <span className="font-mono text-xs text-[#B58B40] dark:text-[#D6B36A] tabular-nums">
                    {srv.number}.
                  </span>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-2">
                    {srv.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mt-2">
                    {srv.summary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('wizard')}
                  className="text-xs font-semibold text-[#1769D2] dark:text-[#4DA6FF] hover:underline inline-flex items-center gap-1 cursor-pointer self-start"
                >
                  Customize this build <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            ))}
          </div>
        </div>

        {/* App Development — Coming Soon Banner */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          className="rounded-3xl border border-[#D6B36A]/35 bg-gradient-to-r from-[#070E24] via-[#0B1530] to-[#1D134A] p-7 sm:p-10 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-6 overflow-hidden relative"
        >
          <div className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[#793CFF]/25 blur-[70px]" />
          <div className="relative z-10 space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-semibold tracking-wider uppercase text-[#D6B36A]">
                App Development
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-[#D6B36A]/20 text-[#F1D592] border border-[#D6B36A]/45">
                Coming Soon
              </span>
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              Android, iOS &amp; Custom Mobile Applications
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Business Apps, E-commerce Apps, Education Apps, and Custom React Native &amp; Expo builds powered by the same backend as your website. Join the priority waitlist for launch updates.
            </p>
          </div>
          <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('apps')}
              className="px-5 py-3 rounded-xl text-xs sm:text-sm font-semibold bg-[#168BFF] hover:bg-[#0D75E3] text-white cursor-pointer whitespace-nowrap"
            >
              Explore App Development
            </button>
            <button
              type="button"
              onClick={() => onNavigate('apps')}
              className="px-5 py-3 rounded-xl text-xs sm:text-sm font-semibold border border-[#D6B36A]/50 hover:bg-white/10 text-white cursor-pointer whitespace-nowrap"
            >
              Notify Me When Available
            </button>
          </div>
        </motion.div>
      </section>

      {/* 6. How It Works (Exact 8 Steps) */}
      <section className="py-20 bg-[#F3F6FC] dark:bg-[#070E23] border-t border-slate-200/80 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <p className="text-xs font-semibold text-[#B58B40] dark:text-[#D6B36A] mb-2">
            How It Works
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white mb-10">
            Eight Simple Steps From Idea To Launch
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HOW_IT_WORKS_EIGHT.map((s, idx) => (
              <motion.div
                key={s.step}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: (idx % 4) * 0.06 }}
                className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-2.5"
              >
                <div className="flex items-center justify-between text-[#1769D2] dark:text-[#4DA6FF]">
                  <span className="font-mono text-xs font-bold tabular-nums">{s.step}</span>
                  {idx === 7 ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <SlidersHorizontal className="w-3.5 h-3.5 opacity-60" />}
                </div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">{s.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Featured Projects */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 border-t border-slate-200/80 dark:border-white/10">
        <div className="mb-10">
          <p className="text-xs font-semibold text-[#B58B40] dark:text-[#D6B36A] mb-2">
            Showcase Blueprints
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Featured Reference Builds
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {featuredProjects.map((proj, idx) => (
            <motion.div
              key={proj.id}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, delay: idx * 0.08 }}
              whileHover={{ y: -3 }}
              className="rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] grid grid-cols-1 sm:grid-cols-12"
            >
              <div className="sm:col-span-5 h-48 sm:h-auto overflow-hidden">
                {proj.previewImage ? (
                  <img
                    src={proj.previewImage}
                    alt={proj.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <TemplatePreviewCanvas template={proj} compact />
                )}
              </div>
              <div className="sm:col-span-7 p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{proj.categoryName}</div>
                  <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1">
                    {proj.name}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                    {proj.description}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onPreviewTemplate(proj)}
                    className="text-xs font-semibold text-[#1769D2] dark:text-[#4DA6FF] hover:underline cursor-pointer"
                  >
                    Inspect preview
                  </button>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                  <button
                    type="button"
                    onClick={() => onBookTemplate(proj)}
                    className="text-xs font-semibold text-[#B58B40] dark:text-[#D6B36A] hover:underline cursor-pointer"
                  >
                    Use for my site
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 9. Customer Reviews (Honest Labelling) */}
      <section className="py-20 bg-[#F3F6FC] dark:bg-[#070E23] border-y border-slate-200/80 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="mb-10">
            <p className="text-xs font-semibold text-[#B58B40] dark:text-[#D6B36A] mb-2">
              Client Feedback
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              Customer Perspectives
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              Verified reviews appear once submitted by signed-in customers and approved by the owner; seeded cards are clearly marked as sample scenarios.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.slice(0, 6).map((rev, idx) => {
              const isSample = Boolean(rev.isDemoSeed || rev.userId === 'seed');
              return (
                <motion.div
                  key={rev.id || idx}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, delay: (idx % 3) * 0.08 }}
                  className="p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-0.5 text-[#D6B36A] mb-3" aria-label={`${rev.rating} out of 5 stars`}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className={`w-4 h-4 ${i < rev.rating ? 'fill-current' : 'opacity-25'}`} />
                      ))}
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-between text-xs gap-2">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{rev.authorName}</div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {[rev.role, rev.company].filter(Boolean).join(', ')}
                      </div>
                    </div>
                    {isSample ? (
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                        Sample Preview
                      </span>
                    ) : rev.verified ? (
                      <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                        Verified
                      </span>
                    ) : null}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. FAQ */}
      <section className="py-20 max-w-4xl mx-auto px-4 sm:px-6">
        <div className="mb-10 text-center">
          <p className="text-xs font-semibold text-[#B58B40] dark:text-[#D6B36A] mb-2">
            Frequently Asked Questions
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Answers Before You Book
          </h2>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-white/10 border-y border-slate-200 dark:border-white/10">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                    {item.q}
                  </span>
                  <ChevronDown className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <motion.p
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="pb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-400"
                  >
                    {item.a}
                  </motion.p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 10B. Secondary Kinetic Future & Business Band */}
      <div className="mb-12">
        <KineticTicker variant="showcase" />
      </div>

      {/* 11. Closing CTA Section */}
      <section className="pb-20 px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          className="max-w-7xl mx-auto rounded-3xl overflow-hidden bg-gradient-to-br from-[#0B1530] via-[#0E1E46] to-[#1A1344] border border-[#D6B36A]/35 p-8 sm:p-14 text-white space-y-6"
        >
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#D6B36A]">{BRAND.tagline}</p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-balance">
              LET&apos;S BUILD SOMETHING AMAZING.
            </h2>
            <p className="text-sm sm:text-base text-slate-300">
              Explore our {templates.length}+ designs, tailor your brand in the live customizer, lock your development slot, or reach {BRAND.owner} directly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('demos')}
              className="px-5 py-3 rounded-xl text-sm font-semibold bg-[#168BFF] hover:bg-[#0D75E3] text-white cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <Layers className="w-4 h-4" /> Explore Website Demos
            </button>
            <button
              type="button"
              onClick={() => onNavigate('wizard')}
              className="px-5 py-3 rounded-xl text-sm font-semibold bg-[#793CFF] hover:bg-[#6A2EEB] text-white cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <Palette className="w-4 h-4" /> Customize Your Website
            </button>
            <button
              type="button"
              onClick={() => onNavigate('booking')}
              className="px-5 py-3 rounded-xl text-sm font-semibold border border-[#D6B36A]/65 text-[#F1D592] hover:bg-[#D6B36A]/15 cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <Calendar className="w-4 h-4" /> Book Your Development Slot
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="px-5 py-3 rounded-xl text-sm font-semibold border border-white/25 hover:bg-white/10 text-white cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <Mail className="w-4 h-4" /> Contact Our Team
            </button>
          </div>
        </motion.div>
      </section>
    </div>
  );
};
