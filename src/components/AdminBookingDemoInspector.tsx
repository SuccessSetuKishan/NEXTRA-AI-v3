import React, { useMemo, useState } from 'react';
import {
  Check,
  Eye,
  Layers,
  ListChecks,
  Search,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { CATEGORIES } from '../data/templates';
import {
  getCategoryMotionProfile,
  groupSelectedFeatures,
} from '../utils/demoMotion';
import type { BookingRecord, DemoTemplate } from '../types';

interface FeaturesModalProps {
  booking: BookingRecord | null;
  onClose: () => void;
  onOpenLiveDemo: (booking: BookingRecord) => void;
}

export const AdminBookingFeaturesModal: React.FC<FeaturesModalProps> = ({
  booking,
  onClose,
  onOpenLiveDemo,
}) => {
  if (!booking) return null;

  const features = booking.selectedFeatures || [];
  const pages = booking.selectedPages || [];
  const grouped = groupSelectedFeatures(features);
  const motionProfile = getCategoryMotionProfile(booking.categoryId);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Selected features for ${booking.bookingRef}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-[#D6B36A]/35 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-start justify-between gap-3 bg-slate-50 dark:bg-[#070E24]">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500">
              <span className="font-bold text-[#1769D2] dark:text-[#4DA6FF]">{booking.bookingRef}</span>
              <span>· {booking.templateId}</span>
              <span>· {booking.status}</span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {booking.websiteName} — Complete Feature Checklist
            </h2>
            <p className="text-xs text-slate-500">
              Customer: <strong>{booking.customerName}</strong> ({booking.customerEmail}) · {booking.preferredDate} {booking.preferredTime}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLiveDemo(booking);
              }}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#168BFF] to-[#793CFF] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" /> Open Live Demo
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close features modal"
              className="w-8 h-8 rounded-lg border border-slate-300 dark:border-white/15 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Full Details */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {/* Brand, Theme, Palette & Motion */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Category &amp; Template</div>
              <div className="font-bold mt-1">{booking.categoryName || booking.categoryId}</div>
              <div className="text-[11px] text-slate-500">{booking.templateName} ({booking.templateId})</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Theme &amp; Colors</div>
              <div className="font-bold mt-1 capitalize">{booking.themePref || 'Default'} · {booking.designTone || 'modern'}</div>
              <div className="flex items-center gap-2 mt-1 font-mono text-[10px]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-3.5 h-3.5 rounded-full border border-white/25" style={{ backgroundColor: booking.primaryColor || '#168BFF' }} />
                  {booking.primaryColor || '#168BFF'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-3.5 h-3.5 rounded-full border border-white/25" style={{ backgroundColor: booking.secondaryColor || '#D6B36A' }} />
                  {booking.secondaryColor || '#D6B36A'}
                </span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Motion &amp; Layout</div>
              <div className="font-bold mt-1 inline-flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-[#D6B36A]" />
                {motionProfile.label} ({booking.animationLevel || 'balanced'})
              </div>
              <div className="text-[11px] text-slate-500 truncate">{booking.typography || 'Default typography'}</div>
            </div>
          </div>

          {(booking.headerStyle || booking.buttonStyle || booking.layoutStyle || booking.brandTagline) && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {booking.layoutStyle && <div><span className="text-slate-500">Layout:</span> <strong>{booking.layoutStyle}</strong></div>}
              {booking.headerStyle && <div><span className="text-slate-500">Header:</span> <strong>{booking.headerStyle}</strong></div>}
              {booking.buttonStyle && <div><span className="text-slate-500">Buttons:</span> <strong>{booking.buttonStyle}</strong></div>}
              {booking.brandTagline && <div><span className="text-slate-500">Tagline:</span> <strong>{booking.brandTagline}</strong></div>}
              {booking.sectionOrder && booking.sectionOrder.length > 0 && (
                <div className="sm:col-span-2">
                  <span className="text-slate-500">Section Order:</span>{' '}
                  <strong>{booking.sectionOrder.join(' → ')}</strong>
                </div>
              )}
            </div>
          )}

          {/* Selected Pages */}
          <div className="space-y-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#B58B40] dark:text-[#D6B36A] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" /> Selected Pages ({pages.length})
            </h3>
            {pages.length === 0 ? (
              <p className="text-slate-500 italic">Standard template recommended pages.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {pages.map((pg) => (
                  <span
                    key={pg}
                    className="px-2.5 py-1 rounded-lg bg-[#1769D2]/10 dark:bg-[#168BFF]/15 border border-[#1769D2]/25 text-[#1769D2] dark:text-[#7CC4FF] font-semibold"
                  >
                    {pg}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Complete Grouped Feature List */}
          <div className="space-y-4">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#B58B40] dark:text-[#D6B36A] flex items-center gap-1.5">
              <ListChecks className="w-3.5 h-3.5" /> All Selected Features ({features.length})
            </h3>
            {grouped.length === 0 ? (
              <p className="text-slate-500 italic">No custom features selected (standard blueprint).</p>
            ) : (
              grouped.map((grp) => (
                <div key={grp.group} className="space-y-2">
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    {grp.group} ({grp.items.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {grp.items.map((item) => (
                      <div
                        key={item.label}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10 flex items-start gap-2"
                      >
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                            <span>{item.label}</span>
                            {item.isCustom && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-300 text-[9px] font-bold">
                                Custom
                              </span>
                            )}
                          </div>
                          {item.description && (
                            <div className="text-[10px] text-slate-500 mt-0.5">{item.description}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Special Requirements & Notes */}
          {(booking.specialRequirements || booking.notes) && (
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#B58B40] dark:text-[#D6B36A]">
                Customer Special Requirements
              </h3>
              <p className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10 whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-200">
                {booking.specialRequirements || booking.notes}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface CatalogBrowserProps {
  templates: DemoTemplate[];
  onPreviewTemplate: (template: DemoTemplate) => void;
}

export const AdminDemoCatalogBrowser: React.FC<CatalogBrowserProps> = ({
  templates,
  onPreviewTemplate,
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 18;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter((t) => {
      if (categoryFilter !== 'all' && t.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.categoryName.toLowerCase().includes(q) ||
        t.style.toLowerCase().includes(q)
      );
    });
  }, [templates, query, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#D6B36A]" />
            All Website Demos Live Inspector ({templates.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Search across every built-in and custom website template and preview its animated live demo directly.
          </p>
        </div>
        <span className="text-xs font-mono text-slate-500">
          Showing {filtered.length} of {templates.length}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="relative sm:col-span-2">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search by demo name, ID (e.g. BUS-001), category, or style..."
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
        >
          <option value="all">All Categories ({CATEGORIES.length})</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {visible.map((tpl) => {
          const motion = getCategoryMotionProfile(tpl.categoryId, tpl.layoutType);
          return (
            <div
              key={tpl.id}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#050816] flex flex-col justify-between gap-2.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-500">
                  <span className="font-bold text-[#1769D2] dark:text-[#4DA6FF]">{tpl.id}</span>
                  <span className="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-600 dark:text-purple-300 font-sans font-semibold">
                    {motion.label}
                  </span>
                </div>
                <div className="font-display text-sm font-bold mt-1 truncate">{tpl.name}</div>
                <div className="text-[11px] text-slate-500 truncate">{tpl.categoryName} · {tpl.style}</div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-full border border-white/25" style={{ backgroundColor: tpl.accentColor }} />
                  <span className="w-3 h-3 rounded-full border border-white/25" style={{ backgroundColor: tpl.secondaryColor }} />
                </div>
                <button
                  type="button"
                  onClick={() => onPreviewTemplate(tpl)}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[#1769D2] hover:bg-[#1255AE] text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3 h-3" /> Live Demo
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2 text-xs">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/15 disabled:opacity-40 cursor-pointer"
          >
            Prev
          </button>
          <span className="font-mono">Page {safePage} of {totalPages}</span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/15 disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};
