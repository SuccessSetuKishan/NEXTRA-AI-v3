import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Rocket, TrendingUp, Zap, Globe, Maximize2, X } from 'lucide-react';
import { GALLERY_ITEMS } from '../data/gallery';
import type { GalleryItem } from '../types';

const FUTURE_LINES_PRIMARY = [
  'The Future Belongs To Bold Digital Builders',
  'Your Business Deserves A World-Class Online Identity',
  'Every Great Brand Starts With One Smart Decision',
  'Turn Today’s Idea Into Tomorrow’s Global Business',
  'Innovation Builds Trust Before You Even Speak',
  'Scale Faster With Design That Works 24/7 For You',
];

const FUTURE_LINES_SECONDARY = [
  'DREAM BIG · BUILD SMART · GROW GLOBAL',
  'FUTURE-READY WEBSITES FOR AMBITIOUS FOUNDERS',
  'CONSISTENT ACTION CREATES UNSTOPPABLE MOMENTUM',
  'DIGITAL PRESENCE IS THE STRONGEST BUSINESS ASSET',
  'CODE WITH VISION · LAUNCH WITH CONFIDENCE',
  'BUILD ONCE · INSPIRE THOUSANDS EVERY DAY',
];

const ROTATING_MOTTOS = [
  { label: 'FUTURE VISION', line: 'Build the business your future self will be proud of.' },
  { label: 'DIGITAL GROWTH', line: 'A powerful website works for your brand every single hour.' },
  { label: 'SMART ACTION', line: 'Small consistent upgrades today create market leaders tomorrow.' },
  { label: 'GLOBAL REACH', line: 'Take your local passion from your street to customers worldwide.' },
  { label: 'INNOVATION', line: 'Technology rewards businesses that adapt early and move boldly.' },
];

const ICONS = [Sparkles, Rocket, TrendingUp, Zap, Globe];

interface KineticTickerProps {
  variant?: 'hero' | 'showcase' | 'slim';
}

/**
 * Dual-track kinetic typography marquee with alternating filled gradient
 * and hollow outlined future & business motivational statements.
 */
export const KineticTicker: React.FC<KineticTickerProps> = ({ variant = 'hero' }) => {
  const rowOne = [...FUTURE_LINES_PRIMARY, ...FUTURE_LINES_PRIMARY];
  const rowTwo = [...FUTURE_LINES_SECONDARY, ...FUTURE_LINES_SECONDARY];

  if (variant === 'slim') {
    return (
      <div
        className="nx-marquee-wrapper relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-[#D6B36A]/25 bg-gradient-to-r from-[#F3F6FC] via-white to-[#F3F6FC] dark:from-[#070E24] dark:via-[#0D1A3D] dark:to-[#181040] py-3 mb-7"
        aria-label="Future and business inspiration ticker"
      >
        <div className="pointer-events-none absolute inset-0 nx-shimmer-line opacity-20" />
        <div className="nx-edge-fade overflow-hidden">
          <div className="nx-ticker-fast items-center gap-8 px-4">
            {rowOne.map((line, i) => {
              const Icon = ICONS[i % ICONS.length];
              return (
                <div key={`slim-${i}`} className="flex items-center gap-3 shrink-0 whitespace-nowrap">
                  <Icon className="w-3.5 h-3.5 text-[#B58B40] dark:text-[#D6B36A]" />
                  <span
                    className={`font-display text-sm sm:text-base font-extrabold tracking-wide ${
                      i % 2 === 0
                        ? 'text-slate-900 dark:text-white'
                        : 'nx-gradient-text'
                    }`}
                  >
                    {line}
                  </span>
                  <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#168BFF]/70 ml-2" />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Future and business motivation"
      className={`relative overflow-hidden border-y border-slate-200/80 dark:border-[#D6B36A]/20 ${
        variant === 'hero'
          ? 'bg-gradient-to-r from-white via-[#F3F6FC] to-white dark:from-[#050816] dark:via-[#0B1638] dark:to-[#050816] py-6 sm:py-8'
          : 'bg-gradient-to-r from-[#F3F6FC] via-white to-[#F3F6FC] dark:from-[#070E23] dark:via-[#14103B] dark:to-[#070E23] py-6'
      }`}
    >
      {/* Subtle sweeping shimmer overlay */}
      <div className="pointer-events-none absolute inset-0 nx-shimmer-line opacity-15" />

      <div className="space-y-3 sm:space-y-4 nx-edge-fade">
        {/* Track 1 — Leftward bold luminous typography */}
        <div className="nx-marquee-wrapper overflow-hidden">
          <div className="nx-ticker-fast items-center gap-10 px-4">
            {rowOne.map((line, i) => {
              const Icon = ICONS[i % ICONS.length];
              const isOutline = i % 3 === 1;
              return (
                <div key={`p-${i}`} className="flex items-center gap-4 shrink-0 whitespace-nowrap">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#1769D2]/10 dark:bg-[#D6B36A]/15 text-[#1769D2] dark:text-[#D6B36A] border border-[#1769D2]/25 dark:border-[#D6B36A]/35">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span
                    className={`font-display text-lg sm:text-2xl lg:text-[26px] font-extrabold tracking-tight ${
                      isOutline
                        ? 'nx-outline-text uppercase'
                        : i % 3 === 2
                          ? 'nx-gradient-text'
                          : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {line}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Track 2 — Rightward hollow electric-blue/gold typography */}
        <div className="nx-marquee-wrapper overflow-hidden">
          <div className="nx-ticker-reverse-fast items-center gap-10 px-4">
            {rowTwo.map((line, i) => (
              <div key={`s-${i}`} className="flex items-center gap-5 shrink-0 whitespace-nowrap">
                <span
                  className={`font-display text-sm sm:text-lg lg:text-xl font-black tracking-[0.14em] uppercase ${
                    i % 2 === 0
                      ? 'nx-outline-text-blue'
                      : 'text-[#B58B40] dark:text-[#E7C983]'
                  }`}
                >
                  {line}
                </span>
                <Sparkles className="w-4 h-4 text-[#168BFF] dark:text-[#4DA6FF] opacity-80" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

/**
 * Animated vertical-flipping future & business motto line for the Hero section.
 */
export const RotatingMottoLine: React.FC = () => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % ROTATING_MOTTOS.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, []);

  const current = ROTATING_MOTTOS[index];

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200/90 dark:border-[#D6B36A]/25 bg-white/75 dark:bg-[#0B1530]/75 backdrop-blur-md px-4 py-3 max-w-xl">
      <div className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#168BFF] via-[#793CFF] to-[#D6B36A]" />
      <div className="h-[42px] sm:h-[26px] flex items-center pl-2 overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.label}
            initial={{ opacity: 0, y: 14, filter: 'blur(3px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -14, filter: 'blur(3px)' }}
            transition={{ duration: 0.42, ease: 'easeOut' }}
            className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2.5 text-xs sm:text-[13px]"
          >
            <span className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#B58B40] dark:text-[#D6B36A] shrink-0">
              {current.label}
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-slate-400">·</span>
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {current.line}
            </span>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

interface PhotoScrollStripProps {
  title?: string;
  onSelectCategoryName?: (categoryName: string) => void;
}

/**
 * Compact 18-photo continuous smooth scrolling strip with hover pause,
 * zoom glow, and full-screen lightbox preview (used on the Demos page).
 */
export const PhotoScrollStrip: React.FC<PhotoScrollStripProps> = ({
  title = '18+ Live Visual Showcase — Auto Scrolling',
  onSelectCategoryName,
}) => {
  const [paused, setPaused] = useState(false);
  const [lightbox, setLightbox] = useState<GalleryItem | null>(null);
  const items = [...GALLERY_ITEMS, ...GALLERY_ITEMS];

  return (
    <div className="mb-8 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>{title}</span>
        </div>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="text-[11px] font-semibold text-[#1769D2] dark:text-[#4DA6FF] hover:underline cursor-pointer whitespace-nowrap"
        >
          {paused ? 'Resume Scroll' : 'Pause Scroll'}
        </button>
      </div>

      <div
        className="nx-marquee-wrapper nx-edge-fade overflow-hidden py-1"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className={`nx-marquee-track gap-3.5 px-2 ${paused ? 'paused' : ''}`}>
          {items.map((item, idx) => (
            <button
              key={`strip-${item.id}-${idx}`}
              type="button"
              onClick={() => setLightbox(item)}
              className="group relative w-[200px] sm:w-[235px] h-[128px] sm:h-[142px] rounded-xl overflow-hidden border border-slate-200/80 dark:border-[#D6B36A]/25 hover:border-[#168BFF] dark:hover:border-[#D6B36A] shrink-0 text-left cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-[#168BFF]/20"
            >
              {item.image && (
                <img
                  src={item.image}
                  alt={`${item.title} — ${item.category}`}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent p-3 flex flex-col justify-end">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-semibold text-[#E7C983] truncate">{item.category}</span>
                  <Maximize2 className="w-3 h-3 text-white/80 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </div>
                <div className="text-xs font-bold text-white truncate">{item.title}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {lightbox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={lightbox.title}
            onClick={() => setLightbox(null)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="relative w-full max-w-3xl rounded-2xl overflow-hidden bg-[#081026] border border-[#D6B36A]/40 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Close photo preview"
                className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full bg-black/65 text-white hover:bg-black/90 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              {lightbox.image && (
                <img
                  src={lightbox.image}
                  alt={lightbox.title}
                  className="w-full max-h-[60vh] object-cover"
                />
              )}
              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-white">
                <div>
                  <p className="text-[11px] font-semibold text-[#D6B36A]">{lightbox.category}</p>
                  <h3 className="font-display text-xl font-bold">{lightbox.title}</h3>
                  <p className="text-xs text-slate-300 mt-1">{lightbox.caption}</p>
                </div>
                {onSelectCategoryName && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCategoryName(lightbox.category);
                      setLightbox(null);
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#168BFF] hover:bg-[#0D75E3] text-white cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    Filter Matching Demos
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
