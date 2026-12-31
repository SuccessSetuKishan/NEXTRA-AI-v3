import React, { useState } from 'react';
import { getDemoHeroPhoto } from '../data/photography';
import { getCategoryMotionProfile } from '../utils/demoMotion';
import type { DemoTemplate } from '../types';

interface Props {
  template: DemoTemplate;
  compact?: boolean;
  mobileView?: boolean;
}

/**
 * Renders a crisp, photographic website preview tailored to each template's
 * industry photo, layout architecture, accent/secondary colors, and dark/light theme.
 */
export const TemplatePreviewCanvas: React.FC<Props> = ({
  template,
  compact = false,
  mobileView = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const isDark = template.bgMode === 'dark';
  const bg = isDark ? '#060C20' : '#F8FAFC';
  const surface = isDark ? '#0E1938' : '#FFFFFF';
  const border = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.10)';
  const textMain = isDark ? '#F8FAFC' : '#0F172A';
  const textMuted = isDark ? 'rgba(203,213,225,0.85)' : 'rgba(71,85,105,0.9)';

  const photoSrc = template.previewImage || getDemoHeroPhoto(template.categoryId, template.releaseIndex);
  const motionProfile = getCategoryMotionProfile(template.categoryId, template.layoutType);

  return (
    <div
      className={`group/preview relative overflow-hidden select-none flex flex-col ${
        mobileView ? 'w-[260px] mx-auto rounded-[28px] border-[5px] border-slate-700/90 shadow-2xl' : 'w-full h-full'
      }`}
      style={{ backgroundColor: bg, color: textMain }}
    >
      {/* Browser / Mobile Chrome */}
      <div
        className="shrink-0 flex items-center justify-between px-3 py-1.5 border-b text-[9px] tracking-wide"
        style={{ backgroundColor: surface, borderColor: border, color: textMuted }}
      >
        <div className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-400/90" />
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400/90" />
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/90" />
        </div>
        <span className="font-mono truncate max-w-[165px] opacity-85">
          {template.id.toLowerCase()}.nextra.preview
        </span>
        {!compact && <span className="opacity-65">{mobileView ? '390px' : '1440px'}</span>}
      </div>

      {/* Photographic Hero Banner */}
      <div className={`relative flex-1 overflow-hidden ${compact ? 'min-h-[155px]' : mobileView ? 'min-h-[260px]' : 'min-h-[220px]'}`}>
        {!imgFailed ? (
          <img
            src={photoSrc}
            alt={`${template.name} — ${template.categoryName} preview`}
            loading="lazy"
            onError={() => setImgFailed(true)}
            style={{ objectPosition: template.objectPosition || 'center center' }}
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover/preview:scale-105"
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(135deg, ${template.accentColor}66, ${bg} 65%, ${template.secondaryColor}44)`,
            }}
          />
        )}

        {/* Scrim tailored to theme for crisp text contrast */}
        <div
          className="absolute inset-0"
          style={{
            background: isDark
              ? `linear-gradient(180deg, rgba(5,8,22,0.72) 0%, rgba(5,8,22,0.38) 42%, rgba(5,8,22,0.92) 100%)`
              : `linear-gradient(180deg, rgba(15,23,42,0.62) 0%, rgba(15,23,42,0.28) 40%, rgba(15,23,42,0.88) 100%)`,
          }}
        />
        {/* Subtle animated hover shimmer beam */}
        <div className="pointer-events-none absolute inset-0 opacity-0 group-hover/preview:opacity-100 transition-opacity duration-500 overflow-hidden">
          <div className="w-1/2 h-full nx-shimmer-line" />
        </div>

        {/* Mini Website Top Bar inside Preview */}
        <div className="relative z-10 flex items-center justify-between px-3 py-2 text-white">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0 shadow"
              style={{ background: `linear-gradient(135deg, ${template.accentColor}, ${template.secondaryColor})` }}
            />
            <span className={`${compact ? 'text-[9px]' : 'text-[11px]'} font-bold truncate drop-shadow`}>
              {template.name}
            </span>
          </div>
          {!mobileView && (
            <div className="flex items-center gap-2 text-[8px] text-white/85 shrink-0 font-medium">
              <span>Home</span>
              <span>Gallery</span>
              <span>Contact</span>
            </div>
          )}
        </div>

        {/* Bottom Hero Copy Overlay */}
        <div className={`absolute inset-x-0 bottom-0 z-10 ${compact ? 'p-3' : 'p-5'} text-white flex flex-col gap-1.5`}>
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="inline-block w-1.5 h-1.5 rounded-full animate-pulse shrink-0"
                style={{ backgroundColor: template.secondaryColor }}
              />
              <span className={`${compact ? 'text-[8px]' : 'text-[10px]'} font-semibold tracking-wider uppercase text-white/90 truncate`}>
                {template.categoryName} · {template.style}
              </span>
            </div>
            {!mobileView && (
              <span
                className={`${compact ? 'text-[7px] px-1.5 py-0.5' : 'text-[9px] px-2 py-0.5'} rounded-full font-semibold text-white/95 bg-black/45 border border-white/20 backdrop-blur-sm shrink-0`}
              >
                {motionProfile.label}
              </span>
            )}
          </div>
          <div className={`${compact ? 'text-xs' : 'text-lg sm:text-xl'} font-display font-extrabold leading-tight drop-shadow-sm truncate`}>
            {template.heroHeading}
          </div>
          {!compact && (
            <p className="text-[11px] text-white/80 line-clamp-2 max-w-md">
              {template.heroSub}
            </p>
          )}
          <div className="flex items-center gap-1.5 pt-0.5">
            <span
              className={`${compact ? 'px-2 py-0.5 text-[7px]' : 'px-3 py-1 text-[10px]'} rounded font-semibold text-white shadow`}
              style={{ backgroundColor: template.accentColor }}
            >
              {template.layoutType === 'booking'
                ? 'Book Now'
                : template.layoutType === 'storefront'
                  ? 'Shop Collection'
                  : template.layoutType === 'menu'
                    ? 'Explore Menu'
                    : 'Explore'}
            </span>
            <span
              className={`${compact ? 'px-2 py-0.5 text-[7px]' : 'px-3 py-1 text-[10px]'} rounded font-medium text-white/95 border border-white/35 bg-white/10 backdrop-blur-sm`}
            >
              {template.layoutType.toUpperCase()}
            </span>
          </div>
        </div>
      </div>

      {/* Non-compact Mini Section Strip */}
      {!compact && (
        <div
          className={`shrink-0 grid ${mobileView ? 'grid-cols-2' : 'grid-cols-3'} gap-2 p-3 border-t`}
          style={{ backgroundColor: surface, borderColor: border }}
        >
          {template.features.slice(0, mobileView ? 2 : 3).map((feat) => (
            <div
              key={feat}
              className="p-2 rounded-lg border text-[9px] truncate font-medium flex items-center gap-1.5"
              style={{ backgroundColor: bg, borderColor: border, color: textMain }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: template.accentColor }}
              />
              <span className="truncate">{feat}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
