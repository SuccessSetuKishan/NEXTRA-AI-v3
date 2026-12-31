import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  Building2,
  ShoppingBag,
  GraduationCap,
  Cpu,
  HeartPulse,
  Home,
  Plane,
  Hotel,
  Dumbbell,
  UtensilsCrossed,
  Play,
  Pause,
} from 'lucide-react';
import { GALLERY_ITEMS } from '../data/gallery';
import type { GalleryItem } from '../types';

function categoryIcon(category: string) {
  switch (category) {
    case 'Business': return <Building2 className="w-7 h-7" />;
    case 'Fashion': return <ShoppingBag className="w-7 h-7" />;
    case 'Restaurants': return <UtensilsCrossed className="w-7 h-7" />;
    case 'Technology': return <Cpu className="w-7 h-7" />;
    case 'Education': return <GraduationCap className="w-7 h-7" />;
    case 'Healthcare': return <HeartPulse className="w-7 h-7" />;
    case 'Real Estate': return <Home className="w-7 h-7" />;
    case 'Travel': return <Plane className="w-7 h-7" />;
    case 'Hotels': return <Hotel className="w-7 h-7" />;
    default: return <Dumbbell className="w-7 h-7" />;
  }
}

export const PhotoGallery: React.FC = () => {
  const row1Ref = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const scrollByAmount = (delta: number) => {
    setPaused(true);
    if (row1Ref.current) {
      row1Ref.current.scrollBy({ left: delta, behavior: 'smooth' });
    }
  };

  // Two opposing infinite rows of 10+ items
  const rowOne = [...GALLERY_ITEMS, ...GALLERY_ITEMS];
  const reversed = [...GALLERY_ITEMS].reverse();
  const rowTwo = [...reversed, ...reversed];

  const renderCard = (item: GalleryItem, key: string) => {
    const hasPhoto = item.image && !failedImages[item.id];
    return (
      <button
        key={key}
        type="button"
        onClick={() => setLightboxItem(item)}
        className="group relative w-[275px] sm:w-[325px] h-[205px] sm:h-[225px] rounded-2xl overflow-hidden border border-slate-200/80 dark:border-[#D6B36A]/20 shrink-0 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#168BFF] transition-transform duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-[#168BFF]/15"
      >
        {hasPhoto ? (
          <img
            src={item.image}
            alt={`${item.title} — ${item.category}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailedImages((prev) => ({ ...prev, [item.id]: true }))}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
          />
        ) : (
          <div
            className="w-full h-full p-6 flex flex-col justify-between relative"
            style={{
              background: `linear-gradient(135deg, ${item.accentFrom} 0%, ${item.accentTo} 100%)`,
            }}
          >
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 20% 25%, rgba(255,255,255,0.45) 0, transparent 45%), linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px)',
                backgroundSize: '100% 100%, 28px 28px, 28px 28px',
              }}
            />
            <div className="relative z-10 w-11 h-11 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center text-white border border-white/25 transition-transform duration-300 group-hover:scale-110">
              {categoryIcon(item.category)}
            </div>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex flex-col justify-end p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#E7C983]">{item.category}</span>
            <Maximize2 className="w-3.5 h-3.5 text-white/80 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
          <h3 className="font-display text-base font-bold text-white mt-0.5 leading-snug">
            {item.title}
          </h3>
          <p className="text-xs text-slate-200/85 line-clamp-1 mt-0.5">
            {item.caption}
          </p>
        </div>
      </button>
    );
  };

  return (
    <section id="gallery" className="py-16 sm:py-20 relative overflow-hidden">
      <div className="pointer-events-none absolute top-10 left-1/3 w-[380px] h-[220px] rounded-full bg-[#168BFF]/10 dark:bg-[#168BFF]/15 blur-[100px] nx-glow-pulse" />
      <div className="pointer-events-none absolute bottom-10 right-1/4 w-[360px] h-[220px] rounded-full bg-[#793CFF]/10 dark:bg-[#793CFF]/15 blur-[100px] nx-glow-pulse" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 mb-9 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#B58B40] dark:text-[#D6B36A] tracking-wide mb-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>18 Live Scrolling Showcases · Dual-Row Motion</span>
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
            Visual Directions Across Eighteen Showcases
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-2xl">
            Hover any row to pause, swipe on mobile, or click any showcase card to open the full-screen preview.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => scrollByAmount(-340)}
            aria-label="Scroll gallery left"
            className="w-10 h-10 rounded-lg border border-slate-200 dark:border-white/15 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount(340)}
            aria-label="Scroll gallery right"
            className="w-10 h-10 rounded-lg border border-slate-200 dark:border-white/15 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="px-3.5 h-10 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
        </div>
      </div>

      {/* Opposing Dual-Row Infinite Marquee */}
      <div
        className="relative z-10 space-y-5 nx-edge-fade"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div ref={row1Ref} className="nx-marquee-wrapper overflow-x-auto no-scrollbar py-1">
          <div className={`nx-marquee-track gap-5 px-4 ${paused ? 'paused' : ''}`}>
            {rowOne.map((item, idx) => renderCard(item, `r1-${item.id}-${idx}`))}
          </div>
        </div>
        <div className="nx-marquee-wrapper overflow-x-auto no-scrollbar py-1">
          <div className={`nx-marquee-track-reverse gap-5 px-4 ${paused ? 'paused' : ''}`}>
            {rowTwo.map((item, idx) => renderCard(item, `r2-${item.id}-${idx}`))}
          </div>
        </div>
      </div>

      {/* Animated Lightbox */}
      <AnimatePresence>
        {lightboxItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={lightboxItem.title}
            onClick={() => setLightboxItem(null)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="relative w-full max-w-4xl rounded-2xl overflow-hidden bg-[#081026] border border-[#D6B36A]/35 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="Close fullscreen preview"
                className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-black/60 text-white hover:bg-black/80 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              {lightboxItem.image && !failedImages[lightboxItem.id] ? (
                <img
                  src={lightboxItem.image}
                  alt={lightboxItem.title}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[68vh] object-cover"
                />
              ) : (
                <div
                  className="w-full h-[380px] flex flex-col items-center justify-center text-white p-8"
                  style={{
                    background: `linear-gradient(135deg, ${lightboxItem.accentFrom}, ${lightboxItem.accentTo})`,
                  }}
                >
                  <div className="w-20 h-20 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/25 mb-4">
                    {categoryIcon(lightboxItem.category)}
                  </div>
                  <p className="text-sm text-white/80">{lightboxItem.category} Design Direction</p>
                </div>
              )}
              <div className="p-6 text-white">
                <p className="text-xs text-[#D6B36A] font-semibold">{lightboxItem.category}</p>
                <h3 className="font-display text-2xl font-bold mt-1">{lightboxItem.title}</h3>
                <p className="text-sm text-slate-300 mt-2">{lightboxItem.caption}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
