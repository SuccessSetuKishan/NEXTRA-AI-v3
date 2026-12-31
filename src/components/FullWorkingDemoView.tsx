import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  X,
  Monitor,
  Tablet,
  Smartphone,
  Check,
  ArrowRight,
  ArrowLeft,
  Star,
  Mail,
  Phone,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Play,
  Pause,
  Sparkles,
  RotateCcw,
  Share2,
  ShieldCheck,
  Layers,
  ListChecks,
  Zap,
} from 'lucide-react';
import type { DemoTemplate } from '../types';
import { BRAND } from '../data/brand';
import { getDemoGallery, getDemoHeroPhoto, type CuratedPhoto } from '../data/photography';
import {
  getCategoryMotionProfile,
  getMotionSpeedMultiplier,
  groupSelectedFeatures,
  resolveSectionOrder,
  resolveTypographyFontFamily,
  scaleMotionProfile,
  type DemoCustomizationConfig,
  type MotionSpeed,
} from '../utils/demoMotion';

interface FullWorkingDemoViewProps {
  template: DemoTemplate;
  customization?: DemoCustomizationConfig;
  mode?: 'customer' | 'admin';
  onClose: () => void;
  onSelectForWizard?: (template: DemoTemplate) => void;
  onBookTemplate?: (template: DemoTemplate) => void;
}

type Viewport = 'desktop' | 'tablet' | 'mobile';
type DemoTab = 'home' | 'about' | 'services' | 'gallery' | 'contact';

export const FullWorkingDemoView: React.FC<FullWorkingDemoViewProps> = ({
  template,
  customization,
  mode = 'customer',
  onClose,
  onSelectForWizard,
  onBookTemplate,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [viewport, setViewport] = useState<Viewport>('desktop');
  const [activeTab, setActiveTab] = useState<DemoTab>('home');
  const [inquirySent, setInquirySent] = useState(false);
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryEmail, setInquiryEmail] = useState('');
  const [inquiryMsg, setInquiryMsg] = useState('');
  const [autoSlide, setAutoSlide] = useState(true);
  const [slideIndex, setSlideIndex] = useState(0);
  const [lightboxPhoto, setLightboxPhoto] = useState<CuratedPhoto | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [selectedInteractiveIds, setSelectedInteractiveIds] = useState<number[]>([]);
  const [showInspector, setShowInspector] = useState(mode === 'admin');
  const [liveMotionLevel, setLiveMotionLevel] = useState<'subtle' | 'balanced' | 'showcase'>(
    customization?.animationLevel || 'showcase',
  );
  const [animationsEnabled, setAnimationsEnabled] = useState(true);
  const [motionSpeed, setMotionSpeed] = useState<MotionSpeed>('normal');

  const stripRef = useRef<HTMLDivElement | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const displayName = customization?.websiteName?.trim() || template.name;
  const heroHeading = customization?.businessName?.trim() || customization?.websiteName?.trim() || template.heroHeading;
  const heroTagline = customization?.brandTagline?.trim() || template.heroSub || template.description;
  const accentColor = customization?.primaryColor || template.accentColor;
  const secondaryColor = customization?.secondaryColor || template.secondaryColor;
  const isDark =
    customization?.themePref === 'light'
      ? false
      : customization?.themePref === 'dark'
        ? true
        : template.bgMode === 'dark';

  const bg = isDark ? '#060B1D' : '#FFFFFF';
  const surface = isDark ? '#0D1736' : '#F4F7FC';
  const border = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.10)';
  const textMain = isDark ? '#F8FAFC' : '#0F172A';
  const textMuted = isDark ? '#94A3B8' : '#475569';

  const buttonRadiusClass =
    customization?.buttonStyle === 'Rounded Pill'
      ? 'rounded-full'
      : customization?.buttonStyle === 'Sharp Editorial'
        ? 'rounded-none'
        : 'rounded-xl';

  const effectivePages = useMemo(() => {
    const src =
      customization?.selectedPages && customization.selectedPages.length > 0
        ? customization.selectedPages
        : template.recommendedPages;
    return src.length > 0 ? src : ['Home', 'About Us', 'Services', 'Gallery', 'Contact Us'];
  }, [customization?.selectedPages, template.recommendedPages]);

  const effectiveFeatures = useMemo(() => {
    const src =
      customization?.selectedFeatures && customization.selectedFeatures.length > 0
        ? customization.selectedFeatures
        : template.features;
    return Array.from(new Set(src.filter((f) => f && f.trim().length > 0)));
  }, [customization?.selectedFeatures, template.features]);

  const groupedFeatures = useMemo(() => groupSelectedFeatures(effectiveFeatures), [effectiveFeatures]);

  const baseMotion = useMemo(
    () => getCategoryMotionProfile(template.categoryId, template.layoutType),
    [template.categoryId, template.layoutType],
  );

  const effectiveMotionOff = Boolean(prefersReducedMotion) || !animationsEnabled;

  const motionProfile = useMemo(() => {
    const scaled = scaleMotionProfile(baseMotion, effectiveMotionOff ? 'subtle' : liveMotionLevel);
    const speedFactor = getMotionSpeedMultiplier(motionSpeed);
    return {
      ...scaled,
      duration: effectiveMotionOff ? 0.01 : Math.min(1.6, Math.max(0.18, scaled.duration * speedFactor)),
      stagger: effectiveMotionOff ? 0 : scaled.stagger * speedFactor,
      heroZoom: effectiveMotionOff ? 1 : scaled.heroZoom,
      cardHoverY: effectiveMotionOff ? 0 : scaled.cardHoverY,
      cardRotateX: effectiveMotionOff ? 0 : scaled.cardRotateX,
      cardRotateY: effectiveMotionOff ? 0 : scaled.cardRotateY,
    };
  }, [baseMotion, liveMotionLevel, effectiveMotionOff, motionSpeed]);

  const appliedFontFamily = useMemo(
    () => resolveTypographyFontFamily(customization?.typography || template.typography),
    [customization?.typography, template.typography],
  );

  const orderedHomeSections = useMemo(
    () => resolveSectionOrder(customization?.sectionOrder),
    [customization?.sectionOrder],
  );

  const heroPhoto = template.previewImage || getDemoHeroPhoto(template.categoryId, template.releaseIndex);
  const galleryPhotos = useMemo(
    () => getDemoGallery(template.categoryId, template.categoryName, displayName),
    [template.categoryId, template.categoryName, displayName],
  );

  // Track smooth scroll progress inside the isolated demo preview stage
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const onScroll = () => {
      const max = el.scrollHeight - el.clientHeight;
      if (max <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(100, Math.max(0, (el.scrollTop / max) * 100)));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  // Reset scroll to top on tab switch
  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  }, [activeTab, prefersReducedMotion]);

  // Automatic gallery slideshow
  useEffect(() => {
    if (!autoSlide || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % galleryPhotos.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [autoSlide, galleryPhotos.length, prefersReducedMotion]);

  // Escape key closes modal/lightbox cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxPhoto) setLightboxPhoto(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxPhoto, onClose]);

  const handleResetDemo = () => {
    setViewport('desktop');
    setActiveTab('home');
    setInquirySent(false);
    setInquiryName('');
    setInquiryEmail('');
    setInquiryMsg('');
    setSlideIndex(0);
    setLightboxPhoto(null);
    setAutoSlide(true);
    setSelectedInteractiveIds([]);
    setLiveMotionLevel(customization?.animationLevel || 'showcase');
    setAnimationsEnabled(true);
    setMotionSpeed('normal');
  };

  const handleShareLink = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?demo=${encodeURIComponent(template.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Ignore if clipboard blocked
    }
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 2000);
  };

  const handleToggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (modalRef.current?.requestFullscreen) {
        await modalRef.current.requestFullscreen();
      }
    } catch {
      // Ignore if browser blocks fullscreen
    }
  };

  const scrollGallery = (dir: number) => {
    if (stripRef.current) {
      stripRef.current.scrollBy({ left: dir * 320, behavior: 'smooth' });
    }
  };

  const toggleInteractiveCard = (id: number) => {
    setSelectedInteractiveIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const frameWidth =
    viewport === 'mobile' ? 'max-w-[390px]' : viewport === 'tablet' ? 'max-w-[768px]' : 'max-w-full';

  const navTabs: { id: DemoTab; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'about', label: 'About' },
    { id: 'services', label: `Modules (${effectiveFeatures.length})` },
    { id: 'gallery', label: 'Gallery (15)' },
    { id: 'contact', label: 'Contact' },
  ];

  // Show EVERY selected feature (up to 18 cards cleanly) rather than hiding customer picks
  const serviceCards = effectiveFeatures.slice(0, 18).map((feat, idx) => ({
    id: idx,
    title: feat,
    subtitle: `Animated ${template.style.toLowerCase()} module configured for ${displayName}.`,
    image: galleryPhotos[idx % galleryPhotos.length].url,
    objectPosition: galleryPhotos[idx % galleryPhotos.length].objectPosition,
    metric: idx === 0 ? 'Flagship' : selectedInteractiveIds.includes(idx) ? 'Selected' : motionProfile.interactiveBadge,
  }));

  const statsRow = [
    { label: 'Selected Pages', value: `${effectivePages.length}` },
    { label: 'Selected Features', value: `${effectiveFeatures.length}` },
    { label: 'Gallery Visuals', value: `${galleryPhotos.length}` },
    { label: 'Motion Engine', value: motionProfile.label },
  ];

  return (
    <motion.div
      ref={modalRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={`Live animated website demo: ${displayName}`}
    >
      {/* Top Control Toolbar */}
      <div className="shrink-0 px-4 py-2.5 bg-[#070E24] border-b border-[#D6B36A]/30 text-white flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/20 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Back</span>
          </button>
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-extrabold text-white shrink-0 shadow"
            style={{ background: `linear-gradient(135deg, ${accentColor}, ${secondaryColor})` }}
          >
            {displayName.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold truncate flex items-center gap-1.5">
              <span>{displayName}</span>
              <span className="font-mono text-[#D6B36A]">{template.id}</span>
              {mode === 'admin' && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold">
                  ADMIN LIVE PREVIEW {customization?.bookingRef ? `· ${customization.bookingRef}` : ''}
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {template.categoryName} · {motionProfile.label} ({liveMotionLevel}) · {effectiveFeatures.length} features · {effectivePages.length} pages
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Viewport Switcher */}
          <div className="flex items-center gap-0.5 bg-[#050816] p-1 rounded-lg border border-white/10">
            {([
              { id: 'desktop', label: 'Desktop', icon: <Monitor className="w-3.5 h-3.5" /> },
              { id: 'tablet', label: 'Tablet', icon: <Tablet className="w-3.5 h-3.5" /> },
              { id: 'mobile', label: 'Mobile', icon: <Smartphone className="w-3.5 h-3.5" /> },
            ] as const).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setViewport(v.id)}
                className={`px-2 py-1 rounded text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  viewport === v.id ? 'bg-[#168BFF] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {v.icon}
                <span className="hidden md:inline">{v.label}</span>
              </button>
            ))}
          </div>

          {/* Live Motion Level, Speed & Enable/Disable Controls */}
          <div className="hidden xl:flex items-center gap-0.5 bg-[#050816] p-1 rounded-lg border border-white/10">
            <button
              type="button"
              onClick={() => setAnimationsEnabled((v) => !v)}
              title="Toggle animations on/off"
              className={`px-2 py-1 rounded text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                animationsEnabled ? 'bg-emerald-600/80 text-white' : 'bg-white/10 text-slate-400 hover:text-white'
              }`}
            >
              <Zap className="w-3 h-3" />
              {animationsEnabled ? 'Motion ON' : 'OFF'}
            </button>
            {(['subtle', 'balanced', 'showcase'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                disabled={!animationsEnabled}
                onClick={() => setLiveMotionLevel(lvl)}
                className={`px-2 py-1 rounded text-[10px] font-semibold capitalize cursor-pointer transition-colors disabled:opacity-40 ${
                  liveMotionLevel === lvl && animationsEnabled ? 'bg-[#793CFF] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {lvl}
              </button>
            ))}
            <select
              aria-label="Animation speed"
              value={motionSpeed}
              disabled={!animationsEnabled}
              onChange={(e) => setMotionSpeed(e.target.value as MotionSpeed)}
              className="ml-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#0B1530] border border-white/15 text-slate-200 disabled:opacity-40"
            >
              <option value="slow">Slow</option>
              <option value="normal">1x</option>
              <option value="fast">Fast</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowInspector((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
              showInspector
                ? 'bg-[#D6B36A] text-[#050816] border-[#D6B36A]'
                : 'border-white/15 text-slate-200 hover:bg-white/10'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            <span>Features ({effectiveFeatures.length})</span>
          </button>
          <button
            type="button"
            onClick={handleResetDemo}
            title="Reset demo state"
            aria-label="Reset demo"
            className="hidden md:inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium border border-white/15 text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void handleShareLink()}
            title="Copy shareable preview link"
            aria-label="Share demo link"
            className="hidden md:inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium border border-white/15 text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            {shareCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            title="Toggle fullscreen preview"
            aria-label="Toggle fullscreen preview"
            className="hidden lg:inline-flex w-8 h-8 rounded-lg border border-white/15 items-center justify-center hover:bg-white/10 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          {mode === 'customer' && onSelectForWizard && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectForWizard(template);
              }}
              className="hidden sm:inline-flex px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#D6B36A]/55 text-[#F1D592] hover:bg-white/10 cursor-pointer"
            >
              Customize
            </button>
          )}
          {mode === 'customer' && onBookTemplate && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onBookTemplate(template);
              }}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#168BFF] hover:bg-[#0D75E3] text-white cursor-pointer"
            >
              Book This Demo
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close full demo preview"
            className="w-8 h-8 rounded-lg border border-white/15 flex items-center justify-center hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Split Stage: Live Animated Website + Optional Complete Feature Inspector Drawer */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Scrollable Animated Demo Canvas */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto bg-slate-900/90 p-2 sm:p-5 relative">
          {/* Smooth top scroll progress bar */}
          <div className="sticky top-0 left-0 right-0 z-30 h-1 rounded-full bg-white/10 overflow-hidden mb-2 mx-auto max-w-full">
            <motion.div
              className="h-full"
              style={{
                width: `${scrollProgress}%`,
                background: `linear-gradient(90deg, ${accentColor}, ${secondaryColor})`,
              }}
              transition={{ duration: 0.08 }}
            />
          </div>

          <div
            className={`${frameWidth} mx-auto rounded-2xl overflow-hidden shadow-2xl border transition-all duration-300 relative`}
            style={{ backgroundColor: bg, color: textMain, borderColor: border, fontFamily: appliedFontFamily }}
          >
            {/* Sticky Animated Demo Header */}
            <header
              className="sticky top-0 z-20 px-5 sm:px-8 py-3.5 border-b flex items-center justify-between gap-4 backdrop-blur-md"
              style={{
                backgroundColor: isDark ? 'rgba(6,11,29,0.90)' : 'rgba(255,255,255,0.92)',
                borderColor: border,
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {customization?.logoPreviewDataUrl ? (
                  <img src={customization.logoPreviewDataUrl} alt="" className="w-8 h-8 rounded-lg object-contain shrink-0" />
                ) : (
                  <motion.span
                    whileHover={{ rotate: 8, scale: 1.06 }}
                    className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center text-white font-bold text-xs shadow"
                    style={{ background: `linear-gradient(135deg, ${accentColor}, ${secondaryColor})` }}
                  >
                    {displayName.slice(0, 2).toUpperCase()}
                  </motion.span>
                )}
                <div className="min-w-0">
                  <span className="font-display font-bold text-sm sm:text-base truncate block">{displayName}</span>
                  {customization?.headerStyle && (
                    <span className="text-[9px] opacity-60 block truncate">{customization.headerStyle}</span>
                  )}
                </div>
              </div>

              <nav className="flex items-center gap-3 sm:gap-5 text-xs font-medium overflow-x-auto no-scrollbar">
                {navTabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className="relative cursor-pointer pb-1.5 transition-colors whitespace-nowrap shrink-0"
                    style={{ color: activeTab === t.id ? accentColor : textMuted }}
                  >
                    {t.label}
                    {activeTab === t.id && (
                      <motion.span
                        layoutId="demo-active-tab-bar"
                        className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full"
                        style={{ backgroundColor: accentColor }}
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      />
                    )}
                  </button>
                ))}
              </nav>
            </header>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: effectiveMotionOff ? 0 : 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: effectiveMotionOff ? 0 : -8 }}
                transition={{ duration: motionProfile.duration * 0.55, ease: motionProfile.ease }}
                className="flex flex-col"
              >
                {/* 1. Full-Bleed Animated Photographic Hero */}
                {(activeTab === 'home' || activeTab === 'services') && (
                  <section
                    style={{ order: activeTab === 'home' ? orderedHomeSections.indexOf('hero') : 0 }}
                    className="relative min-h-[390px] sm:min-h-[470px] flex items-end overflow-hidden"
                  >
                    <motion.img
                      src={heroPhoto}
                      alt={`${displayName} hero banner`}
                      initial={{ scale: effectiveMotionOff ? 1 : motionProfile.heroZoom }}
                      animate={{ scale: 1 }}
                      transition={{ duration: effectiveMotionOff ? 0 : 1.4 * getMotionSpeedMultiplier(motionSpeed), ease: motionProfile.ease }}
                      style={{ objectPosition: template.objectPosition || 'center center' }}
                      className={`absolute inset-0 w-full h-full object-cover ${
                        liveMotionLevel !== 'subtle' && !effectiveMotionOff ? 'nx-demo-kenburns' : ''
                      }`}
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background: `linear-gradient(180deg, rgba(5,8,22,0.52) 0%, rgba(5,8,22,0.40) 45%, rgba(5,8,22,0.92) 100%)`,
                      }}
                    />
                    {/* Ambient Floating Orbs driven by customer brand colors */}
                    {liveMotionLevel !== 'subtle' && !effectiveMotionOff && (
                      <>
                        <div
                          className="nx-demo-orb pointer-events-none absolute -top-16 -right-12 w-72 h-72 rounded-full blur-3xl opacity-35"
                          style={{ backgroundColor: accentColor }}
                        />
                        <div
                          className="nx-demo-orb-reverse pointer-events-none absolute bottom-10 -left-16 w-64 h-64 rounded-full blur-3xl opacity-25"
                          style={{ backgroundColor: secondaryColor }}
                        />
                      </>
                    )}

                    <div className="relative z-10 w-full px-6 sm:px-12 py-12 sm:py-16 text-white max-w-4xl space-y-4">
                      <motion.div
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: motionProfile.duration, ease: motionProfile.ease }}
                        className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[11px] font-semibold tracking-wider uppercase text-[#F1D592]"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{template.categoryName} · {motionProfile.label}</span>
                      </motion.div>
                      <motion.h1
                        initial={{ opacity: 0, y: 22 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.08, duration: motionProfile.duration, ease: motionProfile.ease }}
                        className="font-display text-3xl sm:text-5xl font-extrabold leading-[1.08] tracking-tight drop-shadow"
                      >
                        {heroHeading}
                      </motion.h1>
                      <motion.p
                        initial={{ opacity: 0, y: 18 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.16, duration: motionProfile.duration, ease: motionProfile.ease }}
                        className="text-sm sm:text-base text-slate-200 max-w-2xl leading-relaxed"
                      >
                        {heroTagline}
                      </motion.p>
                      <motion.div
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.24, duration: motionProfile.duration, ease: motionProfile.ease }}
                        className="flex flex-wrap items-center gap-3 pt-2"
                      >
                        <motion.button
                          whileHover={{ scale: 1.04, y: -2 }}
                          whileTap={{ scale: 0.97 }}
                          type="button"
                          onClick={() => setActiveTab('contact')}
                          className={`nx-demo-cta-shine px-6 py-3 ${buttonRadiusClass} text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer shadow-lg`}
                          style={{ background: `linear-gradient(135deg, ${accentColor}, ${secondaryColor})` }}
                        >
                          Get Started <ArrowRight className="w-4 h-4" />
                        </motion.button>
                        <motion.button
                          whileHover={{ scale: 1.03, y: -2 }}
                          whileTap={{ scale: 0.97 }}
                          type="button"
                          onClick={() => setActiveTab('gallery')}
                          className={`px-6 py-3 ${buttonRadiusClass} text-sm font-semibold border border-white/40 bg-white/10 backdrop-blur-sm text-white hover:bg-white/20 cursor-pointer`}
                        >
                          Explore 15 Photos
                        </motion.button>
                        {selectedInteractiveIds.length > 0 && (
                          <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-500/25 border border-emerald-400/40 text-emerald-200">
                            {selectedInteractiveIds.length} module(s) shortlisted
                          </span>
                        )}
                      </motion.div>
                    </div>
                  </section>
                )}

                {/* Animated Metrics Strip */}
                {activeTab === 'home' && (
                  <div
                    className={`grid grid-cols-2 ${viewport === 'mobile' ? '' : 'sm:grid-cols-4'} border-b`}
                    style={{ backgroundColor: surface, borderColor: border, order: orderedHomeSections.indexOf('stats') }}
                  >
                    {statsRow.map((s, idx) => (
                      <motion.div
                        key={s.label}
                        initial={{ opacity: 0, y: 14 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.3 }}
                        transition={{ delay: idx * motionProfile.stagger, duration: motionProfile.duration * 0.8, ease: motionProfile.ease }}
                        className="px-6 py-5 border-r last:border-r-0"
                        style={{ borderColor: border }}
                      >
                        <div className="font-display text-xl sm:text-2xl font-extrabold truncate" style={{ color: accentColor }}>
                          {s.value}
                        </div>
                        <div className="text-xs mt-0.5" style={{ color: textMuted }}>{s.label}</div>
                      </motion.div>
                    ))}
                  </div>
                )}

                {/* About Section */}
                {activeTab === 'about' && (
                  <section className="px-6 sm:px-12 py-12 space-y-6">
                    <motion.div
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: motionProfile.duration, ease: motionProfile.ease }}
                      className="max-w-3xl space-y-3"
                    >
                      <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: secondaryColor }}>
                        About {displayName}
                      </p>
                      <h2 className="font-display text-3xl font-extrabold">Tailored for {template.categoryName}</h2>
                      <p className="text-sm leading-relaxed" style={{ color: textMuted }}>
                        {customization?.specialRequirements || template.description}
                      </p>
                    </motion.div>
                    <div className={`grid grid-cols-1 ${viewport === 'mobile' ? '' : 'sm:grid-cols-3'} gap-4`}>
                      {[
                        { title: 'Brand Palette', value: `${accentColor} / ${secondaryColor}` },
                        { title: 'Typography & Theme', value: `${customization?.typography || template.typography || 'Modern Sans'} · ${isDark ? 'Dark' : 'Light'}` },
                        { title: 'Animation Preset', value: `${motionProfile.label} (${liveMotionLevel})` },
                      ].map((item, idx) => (
                        <motion.div
                          key={item.title}
                          initial={{ opacity: 0, y: 18 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.08, duration: motionProfile.duration, ease: motionProfile.ease }}
                          whileHover={{ y: -4 }}
                          className="p-4 rounded-xl border"
                          style={{ backgroundColor: surface, borderColor: border }}
                        >
                          <div className="text-[11px]" style={{ color: textMuted }}>{item.title}</div>
                          <div className="text-sm font-bold mt-1">{item.value}</div>
                        </motion.div>
                      ))}
                    </div>
                    <div className="p-4 rounded-xl border space-y-2" style={{ backgroundColor: surface, borderColor: border }}>
                      <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: accentColor }}>
                        <Layers className="w-4 h-4" /> Configured Website Pages ({effectivePages.length})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {effectivePages.map((pg) => (
                          <span
                            key={pg}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium border"
                            style={{ borderColor: border, backgroundColor: bg }}
                          >
                            {pg}
                          </span>
                        ))}
                      </div>
                    </div>
                  </section>
                )}

                {/* 2. Animated 3D Feature & Service Modules Grid (Shows ALL customer-chosen features!) */}
                {(activeTab === 'home' || activeTab === 'services') && (
                  <section
                    style={{ order: activeTab === 'home' ? orderedHomeSections.indexOf('features') : 1 }}
                    className="px-6 sm:px-12 py-12 space-y-8 nx-demo-3d-stage"
                  >
                    <motion.div
                      initial={{ opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.25 }}
                      transition={{ duration: motionProfile.duration, ease: motionProfile.ease }}
                      className="flex flex-wrap items-end justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: secondaryColor }}>
                          {motionProfile.description}
                        </p>
                        <h2 className="font-display text-2xl sm:text-3xl font-bold">
                          Selected Features &amp; Interactive Modules ({effectiveFeatures.length})
                        </h2>
                      </div>
                      <span className="text-xs" style={{ color: textMuted }}>
                        Pages: {effectivePages.slice(0, 6).join(' · ')}{effectivePages.length > 6 ? ` +${effectivePages.length - 6} more` : ''}
                      </span>
                    </motion.div>

                    <div className={`grid grid-cols-1 ${viewport === 'mobile' ? '' : 'sm:grid-cols-2 lg:grid-cols-3'} gap-5`}>
                      {serviceCards.map((card, idx) => {
                        const isPicked = selectedInteractiveIds.includes(card.id);
                        return (
                          <motion.div
                            key={card.id}
                            initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 24 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, amount: 0.15 }}
                            transition={{
                              delay: Math.min(idx, 5) * motionProfile.stagger,
                              duration: motionProfile.duration,
                              ease: motionProfile.ease,
                            }}
                            whileHover={
                              prefersReducedMotion
                                ? undefined
                                : {
                                    y: motionProfile.cardHoverY,
                                    rotateX: motionProfile.cardRotateX,
                                    rotateY: motionProfile.cardRotateY,
                                    transition: { duration: 0.25 },
                                  }
                            }
                            style={{
                              backgroundColor: surface,
                              borderColor: isPicked ? accentColor : border,
                              transformStyle: 'preserve-3d',
                            }}
                            className="rounded-2xl overflow-hidden border flex flex-col group shadow-sm hover:shadow-xl transition-shadow"
                          >
                            <div className="relative h-40 overflow-hidden">
                              <img
                                src={card.image}
                                alt={card.title}
                                loading="lazy"
                                style={{ objectPosition: card.objectPosition || 'center' }}
                                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                              />
                              <span
                                className="absolute top-3 left-3 px-2.5 py-0.5 rounded text-[10px] font-semibold text-white shadow"
                                style={{ backgroundColor: isPicked ? '#10B981' : accentColor }}
                              >
                                {card.metric}
                              </span>
                            </div>
                            <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                              <div>
                                <h3 className="font-display font-bold text-base">{card.title}</h3>
                                <p className="text-xs leading-relaxed mt-1" style={{ color: textMuted }}>
                                  {card.subtitle}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleInteractiveCard(card.id)}
                                className={`mt-2 px-3 py-1.5 ${buttonRadiusClass} text-[11px] font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5`}
                                style={{
                                  borderColor: isPicked ? '#10B981' : border,
                                  color: isPicked ? '#10B981' : textMain,
                                  backgroundColor: isPicked ? 'rgba(16,185,129,0.10)' : 'transparent',
                                }}
                              >
                                {isPicked ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                                {isPicked ? 'Added to Preview' : motionProfile.interactiveCtaLabel}
                              </button>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* 3. Animated Featured Slideshow + 15-Photo Horizontal Gallery */}
                {(activeTab === 'home' || activeTab === 'gallery') && (
                  <section
                    className="px-6 sm:px-12 py-12 border-t space-y-6"
                    style={{ borderColor: border, backgroundColor: surface, order: activeTab === 'home' ? orderedHomeSections.indexOf('gallery') : 2 }}
                  >
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: secondaryColor }}>
                          Curated 15-Photo Showcase
                        </p>
                        <h2 className="font-display text-2xl sm:text-3xl font-bold">Animated Visual Gallery</h2>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => scrollGallery(-1)}
                          aria-label="Previous gallery photos"
                          className="w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer"
                          style={{ borderColor: border }}
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => scrollGallery(1)}
                          aria-label="Next gallery photos"
                          className="w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer"
                          style={{ borderColor: border }}
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setAutoSlide((v) => !v)}
                          className="px-3 h-9 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          style={{ borderColor: border }}
                        >
                          {autoSlide ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          {autoSlide ? 'Pause' : 'Play'}
                        </button>
                      </div>
                    </div>

                    <div className="relative h-64 sm:h-80 rounded-2xl overflow-hidden border" style={{ borderColor: border }}>
                      <AnimatePresence mode="wait">
                        <motion.img
                          key={slideIndex}
                          src={galleryPhotos[slideIndex].url}
                          alt={galleryPhotos[slideIndex].title}
                          initial={{ opacity: 0.25, scale: 1.05 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0.25, scale: 0.98 }}
                          transition={{ duration: motionProfile.duration * 0.85, ease: motionProfile.ease }}
                          style={{ objectPosition: galleryPhotos[slideIndex].objectPosition || 'center' }}
                          className="w-full h-full object-cover cursor-pointer"
                          onClick={() => setLightboxPhoto(galleryPhotos[slideIndex])}
                        />
                      </AnimatePresence>
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none flex items-end p-5">
                        <div className="text-white space-y-0.5">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#F1D592]">
                            Slide {slideIndex + 1} / {galleryPhotos.length} · {galleryPhotos[slideIndex].tag}
                          </div>
                          <div className="font-display text-lg font-bold">{galleryPhotos[slideIndex].title}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLightboxPhoto(galleryPhotos[slideIndex])}
                        aria-label="Open full-screen photo"
                        className="absolute top-3 right-3 p-2 rounded-lg bg-black/50 text-white hover:bg-black/75 cursor-pointer"
                      >
                        <Maximize2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div ref={stripRef} className="flex gap-3.5 overflow-x-auto pb-2 no-scrollbar snap-x snap-mandatory">
                      {galleryPhotos.map((photo, idx) => (
                        <motion.button
                          whileHover={{ y: -4 }}
                          key={`${photo.title}-${idx}`}
                          type="button"
                          onClick={() => {
                            setSlideIndex(idx);
                            setLightboxPhoto(photo);
                          }}
                          className={`group shrink-0 snap-start w-[210px] sm:w-[240px] rounded-xl overflow-hidden border text-left cursor-pointer ${
                            idx === slideIndex ? 'ring-2' : ''
                          }`}
                          style={{
                            borderColor: idx === slideIndex ? accentColor : border,
                            backgroundColor: bg,
                          }}
                        >
                          <div className="relative h-32 overflow-hidden">
                            <img
                              src={photo.url}
                              alt={photo.title}
                              loading="lazy"
                              style={{ objectPosition: photo.objectPosition || 'center' }}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                            />
                          </div>
                          <div className="p-2.5">
                            <div className="text-[10px] font-mono opacity-60">{String(idx + 1).padStart(2, '0')} · {photo.tag}</div>
                            <div className="text-xs font-semibold truncate mt-0.5">{photo.title}</div>
                          </div>
                        </motion.button>
                      ))}
                    </div>
                  </section>
                )}

                {/* 4. Contact & Testimonials Section */}
                {(activeTab === 'home' || activeTab === 'contact') && (
                  <section
                    className="px-6 sm:px-12 py-12 border-t space-y-8"
                    style={{ borderColor: border, order: activeTab === 'home' ? orderedHomeSections.indexOf('contact') : 3 }}
                  >
                    <div className={`grid grid-cols-1 ${viewport === 'mobile' ? '' : 'md:grid-cols-2'} gap-8`}>
                      <div className="space-y-4">
                        <h2 className="font-display text-2xl font-bold">Connect With {displayName}</h2>
                        <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
                          Test submitting a sample enquiry inside this live animated preview. Your real website connects directly to your email, WhatsApp, and admin console.
                        </p>
                        <div className="p-3 rounded-xl border text-[11px] flex items-start gap-2" style={{ backgroundColor: surface, borderColor: border, color: textMuted }}>
                          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" />
                          <span>Isolated Demo Simulation: interactions here never modify real customer bookings or admin records.</span>
                        </div>
                        <div className="space-y-2 text-xs" style={{ color: textMuted }}>
                          <div className="flex items-center gap-2"><Mail className="w-3.5 h-3.5" /> contact@{template.id.toLowerCase()}.example</div>
                          <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5" /> +91 7408091597</div>
                          <div className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5" /> India · Global Delivery</div>
                        </div>
                        <div className="p-4 rounded-xl border space-y-1.5" style={{ backgroundColor: surface, borderColor: border }}>
                          <div className="flex items-center gap-1" style={{ color: secondaryColor }}>
                            {[1, 2, 3, 4, 5].map((s) => <Star key={s} className="w-3.5 h-3.5 fill-current" />)}
                          </div>
                          <p className="text-xs italic" style={{ color: textMuted }}>
                            &ldquo;Preview note: every section, button, and gallery item adapts smoothly across mobile, tablet, and desktop.&rdquo;
                          </p>
                        </div>
                      </div>

                      <div>
                        {inquirySent ? (
                          <div className="p-6 rounded-xl border text-center space-y-2" style={{ backgroundColor: surface, borderColor: accentColor }}>
                            <Check className="w-6 h-6 mx-auto" style={{ color: accentColor }} />
                            <div className="text-sm font-bold">Demo Enquiry Simulated</div>
                            <p className="text-xs" style={{ color: textMuted }}>
                              No real email or payment was triggered in preview mode.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setInquirySent(false);
                                setInquiryMsg('');
                              }}
                              className="text-xs underline cursor-pointer"
                            >
                              Reset demo form
                            </button>
                          </div>
                        ) : (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              setInquirySent(true);
                            }}
                            className="space-y-3"
                          >
                            <input
                              required
                              value={inquiryName}
                              onChange={(e) => setInquiryName(e.target.value)}
                              placeholder="Your Name"
                              className="w-full px-3.5 py-2.5 rounded-lg text-xs border"
                              style={{ backgroundColor: surface, borderColor: border, color: textMain }}
                            />
                            <input
                              required
                              type="email"
                              value={inquiryEmail}
                              onChange={(e) => setInquiryEmail(e.target.value)}
                              placeholder="Your Email"
                              className="w-full px-3.5 py-2.5 rounded-lg text-xs border"
                              style={{ backgroundColor: surface, borderColor: border, color: textMain }}
                            />
                            <textarea
                              required
                              rows={3}
                              value={inquiryMsg}
                              onChange={(e) => setInquiryMsg(e.target.value)}
                              placeholder="Tell us what you'd like to build..."
                              className="w-full px-3.5 py-2.5 rounded-lg text-xs border"
                              style={{ backgroundColor: surface, borderColor: border, color: textMain }}
                            />
                            <button
                              type="submit"
                              className={`nx-demo-cta-shine px-5 py-2.5 ${buttonRadiusClass} text-xs font-semibold text-white cursor-pointer`}
                              style={{ backgroundColor: accentColor }}
                            >
                              Test Submit Inquiry
                            </button>
                          </form>
                        )}
                      </div>
                    </div>
                  </section>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Demo Footer */}
            <footer
              className="px-6 sm:px-12 py-6 border-t text-xs flex flex-wrap items-center justify-between gap-2"
              style={{ backgroundColor: surface, borderColor: border, color: textMuted }}
            >
              <span>{customization?.footerNote || `© 2026 ${displayName} — Interactive Animated Demo by ${BRAND.name}`}</span>
              {mode === 'customer' && onBookTemplate && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onBookTemplate(template);
                  }}
                  className="font-semibold underline cursor-pointer"
                  style={{ color: accentColor }}
                >
                  Book This Exact Design →
                </button>
              )}
            </footer>
          </div>
        </div>

        {/* Side Drawer: Complete Customer Selected Features & Design Spec */}
        <AnimatePresence>
          {showInspector && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 340, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="hidden lg:flex shrink-0 border-l border-[#D6B36A]/25 bg-[#070E24] text-white flex-col overflow-hidden"
            >
              <div className="p-4 border-b border-white/10 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-[#F1D592]">Complete Selection Spec</div>
                  <div className="text-[10px] text-slate-400">
                    {customization?.customerName ? `Customer: ${customization.customerName}` : `${template.categoryName} Blueprint`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInspector(false)}
                  aria-label="Hide features panel"
                  className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
                {/* Brand & Theme Spec */}
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#D6B36A]">Design &amp; Motion</div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Theme</span>
                    <span className="font-semibold capitalize">{isDark ? 'Dark' : 'Light'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Palette</span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px]">
                      <span className="w-3.5 h-3.5 rounded-full border border-white/30" style={{ backgroundColor: accentColor }} />
                      {accentColor}
                      <span className="w-3.5 h-3.5 rounded-full border border-white/30 ml-1" style={{ backgroundColor: secondaryColor }} />
                      {secondaryColor}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Motion</span>
                    <span className="font-semibold">{motionProfile.label} ({liveMotionLevel})</span>
                  </div>
                  {customization?.typography && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Typography</span>
                      <span className="font-semibold text-right">{customization.typography}</span>
                    </div>
                  )}
                  {customization?.headerStyle && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Header</span>
                      <span className="font-semibold">{customization.headerStyle}</span>
                    </div>
                  )}
                  {customization?.buttonStyle && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Buttons</span>
                      <span className="font-semibold">{customization.buttonStyle}</span>
                    </div>
                  )}
                </div>

                {/* All Selected Pages */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#D6B36A]">
                    Selected Pages ({effectivePages.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {effectivePages.map((pg) => (
                      <span key={pg} className="px-2 py-1 rounded bg-white/10 text-[11px] font-medium">
                        {pg}
                      </span>
                    ))}
                  </div>
                </div>

                {/* ALL Grouped Features */}
                {groupedFeatures.map((grp) => (
                  <div key={grp.group} className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#D6B36A]">
                      {grp.group} ({grp.items.length})
                    </div>
                    <ul className="space-y-1">
                      {grp.items.map((item) => (
                        <li
                          key={item.label}
                          className="p-2 rounded-lg bg-white/5 border border-white/10 flex items-start gap-2"
                        >
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="font-semibold text-white">{item.label}</div>
                            {item.description && (
                              <div className="text-[10px] text-slate-400">{item.description}</div>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}

                {/* Custom Requirements */}
                {customization?.specialRequirements && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#D6B36A]">
                      Special Requirements
                    </div>
                    <p className="p-3 rounded-xl bg-white/5 border border-white/10 text-[11px] text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {customization.specialRequirements}
                    </p>
                  </div>
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Full-Screen Gallery Lightbox */}
      <AnimatePresence>
        {lightboxPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxPhoto(null)}
            className="fixed inset-0 z-[60] bg-black/92 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-5xl w-full rounded-2xl overflow-hidden border border-[#D6B36A]/40 bg-[#050816]"
            >
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                aria-label="Close lightbox"
                className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-black/90 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.title}
                className="w-full max-h-[75vh] object-contain bg-black"
              />
              <div className="p-4 text-white border-t border-white/10">
                <div className="text-[11px] font-semibold text-[#D6B36A]">{lightboxPhoto.tag}</div>
                <div className="font-display font-bold text-base">{lightboxPhoto.title}</div>
                <div className="text-xs text-slate-400 mt-0.5">{lightboxPhoto.caption}</div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
