import React, { useState } from 'react';
import { X, Monitor, Tablet, Smartphone, Heart, Check, ExternalLink } from 'lucide-react';
import { TemplatePreviewCanvas } from './TemplatePreviewCanvas';
import { FullWorkingDemoView } from './FullWorkingDemoView';
import type { DemoTemplate } from '../types';

interface Props {
  template: DemoTemplate | null;
  onClose: () => void;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onSelectForWizard: (template: DemoTemplate) => void;
  onBookTemplate: (template: DemoTemplate) => void;
}

export const TemplatePreviewModal: React.FC<Props> = ({
  template,
  onClose,
  isFavorite,
  onToggleFavorite,
  onSelectForWizard,
  onBookTemplate,
}) => {
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [fullOpen, setFullOpen] = useState(true);

  if (!template) return null;

  if (fullOpen) {
    return (
      <FullWorkingDemoView
        template={template}
        onClose={onClose}
        onSelectForWizard={(t) => {
          onClose();
          onSelectForWizard(t);
        }}
        onBookTemplate={(t) => {
          onClose();
          onBookTemplate(t);
        }}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Live preview of ${template.name}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-[#D6B36A]/30 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0B1530]/95 backdrop-blur">
          <div className="min-w-0">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {template.id} · {template.categoryName} · Interactive Layout Preview
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
              {template.name}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center p-1 rounded-lg bg-slate-100 dark:bg-[#050816] border border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={() => setViewport('desktop')}
                className={`px-2.5 py-1.5 rounded text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                  viewport === 'desktop' ? 'bg-white dark:bg-[#168BFF] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" /> Desktop
              </button>
              <button
                type="button"
                onClick={() => setViewport('tablet')}
                className={`px-2.5 py-1.5 rounded text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                  viewport === 'tablet' ? 'bg-white dark:bg-[#168BFF] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                <Tablet className="w-3.5 h-3.5" /> Tablet
              </button>
              <button
                type="button"
                onClick={() => setViewport('mobile')}
                className={`px-2.5 py-1.5 rounded text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                  viewport === 'mobile' ? 'bg-white dark:bg-[#168BFF] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" /> Mobile
              </button>
            </div>
            <button
              type="button"
              onClick={() => onToggleFavorite(template.id)}
              aria-label={isFavorite ? 'Remove favorite' : 'Save favorite'}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                isFavorite
                  ? 'bg-rose-500 text-white border-rose-400'
                  : 'border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-white/15 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preview Stage */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-xl bg-slate-100 dark:bg-[#050816] p-4 border border-slate-200 dark:border-white/10 flex flex-col items-center justify-center gap-3">
            {viewport === 'desktop' ? (
              <div className="w-full rounded-xl overflow-hidden border border-slate-300 dark:border-white/15 shadow-lg">
                <TemplatePreviewCanvas template={template} />
              </div>
            ) : viewport === 'tablet' ? (
              <div className="w-full max-w-[460px] rounded-2xl overflow-hidden border-4 border-slate-600/70 shadow-xl">
                <TemplatePreviewCanvas template={template} />
              </div>
            ) : (
              <TemplatePreviewCanvas template={template} mobileView />
            )}

            <button
              type="button"
              onClick={() => setFullOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0B1530] dark:bg-white/10 text-white border border-[#D6B36A]/45 hover:bg-[#1769D2] dark:hover:bg-[#168BFF] transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Full Working Website Preview
            </button>
          </div>

          <div className="lg:col-span-4 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-[#B58B40] dark:text-[#D6B36A] mb-1">
                  About This Preview
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {template.description}
                </p>
              </div>
              <div className="text-xs space-y-1.5 border-y border-slate-200 dark:border-white/10 py-3">
                <div><strong>Style:</strong> {template.style}</div>
                <div><strong>Complexity:</strong> {template.complexity}</div>
                <div><strong>Layout Architecture:</strong> {template.layoutType}</div>
                <div><strong>Base Theme:</strong> {template.bgMode}</div>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white mb-2">
                  Included Blueprint Features
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {template.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBookTemplate(template);
                }}
                className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-[#1769D2] dark:bg-[#168BFF] hover:bg-[#1255AE] cursor-pointer"
              >
                Book This Design
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectForWizard(template);
                }}
                className="w-full py-3 rounded-xl text-sm font-semibold border border-slate-300 dark:border-[#D6B36A]/45 text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                Select &amp; Customize
              </button>
              <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                Design preview only — full production app is custom-built after booking.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
