import React, { useMemo, useState } from 'react';
import { Search, X, ArrowRight } from 'lucide-react';
import { CATEGORIES, DEMO_TEMPLATES } from '../data/templates';
import { WEBSITE_FEATURES } from '../data/features';
import { SERVICES_LIST } from '../data/brand';
import type { AppView, DemoTemplate } from '../types';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  allTemplates: DemoTemplate[];
  onSelectTemplate: (template: DemoTemplate) => void;
  onFilterCategory: (categoryId: string) => void;
  onNavigate: (view: AppView) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  onClose,
  allTemplates,
  onSelectTemplate,
  onFilterCategory,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = allTemplates.length > 0 ? allTemplates : DEMO_TEMPLATES;
    if (!q) {
      return {
        categories: CATEGORIES.slice(0, 6),
        templates: pool.slice(0, 6),
        features: WEBSITE_FEATURES.slice(0, 4),
        services: SERVICES_LIST.slice(0, 2),
      };
    }
    return {
      categories: CATEGORIES.filter(
        (c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q),
      ).slice(0, 6),
      templates: pool
        .filter(
          (t) =>
            t.name.toLowerCase().includes(q) ||
            t.id.toLowerCase().includes(q) ||
            t.categoryName.toLowerCase().includes(q) ||
            t.style.toLowerCase().includes(q) ||
            t.features.some((f) => f.toLowerCase().includes(q)),
        )
        .slice(0, 10),
      features: WEBSITE_FEATURES.filter(
        (f) => f.label.toLowerCase().includes(q) || f.description.toLowerCase().includes(q),
      ).slice(0, 6),
      services: SERVICES_LIST.filter(
        (s) => s.title.toLowerCase().includes(q) || s.summary.toLowerCase().includes(q),
      ),
    };
  }, [query, allTemplates]);

  if (!open) return null;

  const hasResults =
    results.categories.length > 0 ||
    results.templates.length > 0 ||
    results.features.length > 0 ||
    results.services.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Global Search"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-[#D6B36A]/25 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-white/10">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 450+ templates, categories, services, or features..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {!hasResults ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                No matches found for &ldquo;{query}&rdquo;
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Try searching for ecommerce, restaurant, portfolio, dashboard, or payment.
              </p>
            </div>
          ) : (
            <>
              {results.templates.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    Website Demos ({results.templates.length})
                  </h3>
                  <div className="divide-y divide-slate-100 dark:divide-white/5">
                    {results.templates.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          onSelectTemplate(t);
                          onClose();
                        }}
                        className="w-full py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-white/5 rounded-lg text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {t.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {t.id} · {t.categoryName} · {t.style}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.categories.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    Categories
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {results.categories.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          onFilterCategory(c.id);
                          onClose();
                        }}
                        className="p-2.5 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#168BFF] text-left cursor-pointer"
                      >
                        <div className="text-sm font-medium text-slate-900 dark:text-white">{c.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{c.count} demos</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.features.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    Features
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {results.features.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          onNavigate('wizard');
                          onClose();
                        }}
                        className="p-2 rounded-lg text-left hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">{f.label}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{f.description}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.services.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    Development Services
                  </h3>
                  <div className="space-y-1.5">
                    {results.services.map((s) => (
                      <button
                        key={s.number}
                        type="button"
                        onClick={() => {
                          onNavigate('booking');
                          onClose();
                        }}
                        className="w-full p-2 rounded-lg text-left hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">{s.number}. {s.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{s.summary}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
