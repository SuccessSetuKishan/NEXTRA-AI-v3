import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Upload,
  Clock,
  ArrowRight,
  Plus,
  X,
  Undo2,
  Redo2,
  RotateCcw,
  Save,
  Monitor,
  Tablet,
  Smartphone,
  ArrowUp,
  ArrowDown,
  Maximize2,
} from 'lucide-react';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { CATEGORIES } from '../data/templates';
import { FEATURE_GROUPS, LAYOUT_OPTIONS, PAGE_OPTIONS, TYPOGRAPHY_OPTIONS, WEBSITE_FEATURES } from '../data/features';
import { calculateDeliveryEstimate } from '../utils/estimator';
import { buildCustomizationFromWizard } from '../utils/demoMotion';
import { FullWorkingDemoView } from './FullWorkingDemoView';
import { TemplatePreviewCanvas } from './TemplatePreviewCanvas';
import type { DemoTemplate, EstimateRange, WizardState } from '../types';

interface CustomizationWizardProps {
  wizard: WizardState;
  onChange: (next: WizardState) => void;
  templates: DemoTemplate[];
  estimateOverrides: Record<string, EstimateRange>;
  currentUserId?: string;
  onProceedToBooking: () => void;
}

const STEPS = [
  'Type',
  'Brand',
  'Design',
  'Style & Order',
  'Pages',
  'Features',
  'Notes',
  'Summary',
];

const DEFAULT_SECTION_ORDER = ['Hero Banner', 'Services / Catalog', 'Gallery / Showcase', 'Testimonials', 'FAQ & CTA'];
const HEADER_STYLES = ['Minimal Sticky', 'Centered Logo', 'Transparent Glass', 'Split Navigation'];
const BUTTON_STYLES = ['Rounded Pill', 'Modern Soft', 'Sharp Editorial', 'Gradient Glow'];

export const CustomizationWizard: React.FC<CustomizationWizardProps> = ({
  wizard,
  onChange,
  templates,
  estimateOverrides,
  currentUserId,
  onProceedToBooking,
}) => {
  const [step, setStep] = useState(0);
  const [historyPast, setHistoryPast] = useState<WizardState[]>([]);
  const [historyFuture, setHistoryFuture] = useState<WizardState[]>([]);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [customPageInput, setCustomPageInput] = useState('');
  const [designSearch, setDesignSearch] = useState('');
  const [saveToast, setSaveToast] = useState('');
  const [fullPreviewOpen, setFullPreviewOpen] = useState(false);

  // Automatic client-side draft persistence so selections survive refresh & navigation
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem('nextra-wizard-draft', JSON.stringify(wizard));
      } catch {
        // ignore storage quota errors
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [wizard]);

  const sectionOrder = wizard.sectionOrder && wizard.sectionOrder.length > 0 ? wizard.sectionOrder : DEFAULT_SECTION_ORDER;

  const commitChange = (next: WizardState) => {
    setHistoryPast((prev) => [...prev.slice(-19), wizard]);
    setHistoryFuture([]);
    onChange(next);
  };

  const update = (patch: Partial<WizardState>) => commitChange({ ...wizard, ...patch });

  const handleUndo = () => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((prev) => prev.slice(0, -1));
    setHistoryFuture((prev) => [wizard, ...prev.slice(0, 19)]);
    onChange(previous);
  };

  const handleRedo = () => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((prev) => prev.slice(1));
    setHistoryPast((prev) => [...prev.slice(-19), wizard]);
    onChange(next);
  };

  const handleReset = () => {
    const baseTpl = templates[0];
    commitChange({
      ...wizard,
      websiteName: '',
      businessName: '',
      brandTagline: '',
      themePref: 'dark',
      primaryColor: baseTpl?.accentColor || '#168BFF',
      secondaryColor: '#D6B36A',
      headerStyle: HEADER_STYLES[0],
      buttonStyle: BUTTON_STYLES[1],
      footerNote: '',
      sectionOrder: DEFAULT_SECTION_ORDER,
      animationLevel: 'balanced',
      designTone: 'modern',
      specialRequirements: '',
    });
    setSaveToast('Studio reset to defaults.');
    setTimeout(() => setSaveToast(''), 2500);
  };

  const handleSaveDraft = async () => {
    try {
      localStorage.setItem('nextra-wizard-draft', JSON.stringify(wizard));
    } catch {
      // ignore storage quota errors
    }
    if (currentUserId) {
      try {
        await setDoc(doc(db, 'drafts', currentUserId), {
          draft: {
            ...wizard,
            logoPreviewDataUrl: '',
            faviconPreviewDataUrl: '',
          },
          updatedAt: serverTimestamp(),
        });
        setSaveToast('Draft saved to your account & browser.');
      } catch {
        setSaveToast('Draft saved locally in your browser.');
      }
    } else {
      setSaveToast('Draft saved in your browser. Sign in to sync across devices.');
    }
    setTimeout(() => setSaveToast(''), 3000);
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sectionOrder.length) return;
    const nextOrder = [...sectionOrder];
    const [moved] = nextOrder.splice(idx, 1);
    nextOrder.splice(target, 0, moved);
    update({ sectionOrder: nextOrder });
  };

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === wizard.templateId) || templates.find((t) => t.categoryId === wizard.categoryId) || templates[0],
    [templates, wizard.templateId, wizard.categoryId],
  );

  const selectedCategory = useMemo(
    () => CATEGORIES.find((c) => c.id === wizard.categoryId) || CATEGORIES[0],
    [wizard.categoryId],
  );

  const categoryTemplates = useMemo(() => {
    const q = designSearch.trim().toLowerCase();
    return templates
      .filter((t) => (wizard.categoryId ? t.categoryId === wizard.categoryId : true))
      .filter((t) => !q || t.name.toLowerCase().includes(q) || t.style.toLowerCase().includes(q) || t.id.toLowerCase().includes(q));
  }, [templates, wizard.categoryId, designSearch]);

  const estimate = useMemo(
    () =>
      calculateDeliveryEstimate({
        categoryId: wizard.categoryId,
        templateComplexity: selectedTemplate?.complexity,
        pageCount: wizard.selectedPages.length,
        selectedFeatureIds: wizard.selectedFeatures,
        animationLevel: wizard.animationLevel,
        hasCustomRequirements: wizard.specialRequirements.trim().length > 20,
        overrides: estimateOverrides,
      }),
    [wizard, selectedTemplate, estimateOverrides],
  );

  const togglePage = (p: string) => {
    const exists = wizard.selectedPages.includes(p);
    update({
      selectedPages: exists ? wizard.selectedPages.filter((x) => x !== p) : [...wizard.selectedPages, p],
    });
  };

  const addCustomPage = () => {
    const clean = customPageInput.trim();
    if (!clean || wizard.selectedPages.includes(clean)) return;
    update({ selectedPages: [...wizard.selectedPages, clean] });
    setCustomPageInput('');
  };

  const toggleFeature = (label: string) => {
    const exists = wizard.selectedFeatures.includes(label);
    update({
      selectedFeatures: exists ? wizard.selectedFeatures.filter((x) => x !== label) : [...wizard.selectedFeatures, label],
    });
  };

  const handleFileUpload = (field: 'logo' | 'favicon', file?: File) => {
    if (!file) return;
    const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/x-icon', 'image/vnd.microsoft.icon']);
    if (!allowedTypes.has(file.type)) {
      setSaveToast('Only PNG, JPG, WEBP, GIF, or ICO images are allowed.');
      setTimeout(() => setSaveToast(''), 3500);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setSaveToast('Image must be 2 MB or smaller.');
      setTimeout(() => setSaveToast(''), 3500);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (field === 'logo') {
        update({ logoFileName: file.name, logoPreviewDataUrl: dataUrl });
      } else {
        update({ faviconFileName: file.name, faviconPreviewDataUrl: dataUrl });
      }
      setSaveToast(`${field === 'logo' ? 'Logo' : 'Favicon'} attached.`);
      setTimeout(() => setSaveToast(''), 2500);
    };
    reader.readAsDataURL(file);
  };

  const previewIsDark = wizard.themePref !== 'light';
  const btnRadiusClass =
    wizard.buttonStyle === 'Rounded Pill'
      ? 'rounded-full'
      : wizard.buttonStyle === 'Sharp Editorial'
        ? 'rounded-none'
        : 'rounded-lg';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      {/* Header + Studio Controls */}
      <div className="mb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#B58B40] dark:text-[#D6B36A] mb-1">
            Interactive Live Customize Studio
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Customize Your Website Live
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={historyPast.length === 0}
            onClick={handleUndo}
            className="px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/15 inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" /> Undo
          </button>
          <button
            type="button"
            disabled={historyFuture.length === 0}
            onClick={handleRedo}
            className="px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/15 inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" /> Redo
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/15 inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            type="button"
            onClick={() => void handleSaveDraft()}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#7544D6] dark:bg-[#793CFF] text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save Draft
          </button>
          <div className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#D6B36A]/35 bg-[#F3F6FC] dark:bg-[#0B1530] flex items-center gap-2 text-xs">
            <Clock className="w-4 h-4 text-[#1769D2] dark:text-[#D6B36A]" />
            <span className="font-bold tabular-nums">{estimate.label}</span>
          </div>
        </div>
      </div>

      {saveToast && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium inline-flex items-center gap-2"
        >
          <Check className="w-4 h-4" /> {saveToast}
        </motion.div>
      )}

      {/* Step Bar */}
      <div className="mb-6 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 min-w-max">
          {STEPS.map((label, idx) => {
            const active = idx === step;
            const done = idx < step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStep(idx)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#1769D2] dark:bg-[#168BFF] text-white'
                    : done
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                      : 'bg-white dark:bg-[#0B1530] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10'
                }`}
              >
                <span className="font-mono text-[10px]">{done ? <Check className="w-3 h-3" /> : idx + 1}</span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Split Workspace: Controls + Sticky Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] p-5 sm:p-7 min-h-[420px]">
          {/* STEP 1: Website Type */}
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold">1. Choose Website Type</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[460px] overflow-y-auto pr-1">
                {CATEGORIES.map((cat) => {
                  const active = wizard.categoryId === cat.id;
                  const ov = estimateOverrides[cat.id];
                  const minD = ov?.minDays ?? cat.baseMinDays;
                  const maxD = ov?.maxDays ?? cat.baseMaxDays;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        const firstTpl = templates.find((t) => t.categoryId === cat.id);
                        update({
                          categoryId: cat.id,
                          templateId: firstTpl?.id || wizard.templateId,
                          selectedPages: firstTpl?.recommendedPages || wizard.selectedPages,
                        });
                      }}
                      className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                        active
                          ? 'border-[#1769D2] dark:border-[#D6B36A] bg-[#1769D2]/8 dark:bg-[#D6B36A]/10'
                          : 'border-slate-200 dark:border-white/10 hover:border-[#168BFF]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{cat.count} demos</span>
                        <span className="tabular-nums">Est. {minD}–{maxD}d</span>
                      </div>
                      <div className="font-display text-sm font-bold mt-1">{cat.name}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: Brand & Uploads */}
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold">2. Website Name &amp; Brand Assets</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="wiz-website-name" className="block text-xs font-semibold mb-1">Website Name *</label>
                  <input id="wiz-website-name" value={wizard.websiteName} onChange={(e) => update({ websiteName: e.target.value })} placeholder="e.g., Aurelia Studio" className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                </div>
                <div>
                  <label htmlFor="wiz-biz-name" className="block text-xs font-semibold mb-1">Business Name</label>
                  <input id="wiz-biz-name" value={wizard.businessName} onChange={(e) => update({ businessName: e.target.value })} placeholder="e.g., Aurelia Pvt. Ltd." className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                </div>
                <div>
                  <label htmlFor="wiz-tagline" className="block text-xs font-semibold mb-1">Tagline</label>
                  <input id="wiz-tagline" value={wizard.brandTagline} onChange={(e) => update({ brandTagline: e.target.value })} placeholder="Your brand promise..." className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                </div>
                <div>
                  <label htmlFor="wiz-domain" className="block text-xs font-semibold mb-1">Domain Preference</label>
                  <input id="wiz-domain" value={wizard.domainPref} onChange={(e) => update({ domainPref: e.target.value })} placeholder="e.g., aurelia.in" className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-white/20 flex items-center gap-3 cursor-pointer">
                  {wizard.logoPreviewDataUrl ? (
                    <img src={wizard.logoPreviewDataUrl} alt="Logo" className="w-10 h-10 rounded-lg object-contain bg-slate-900" />
                  ) : (
                    <Upload className="w-5 h-5 text-slate-400" />
                  )}
                  <div className="min-w-0 text-xs">
                    <div className="font-semibold">Upload Logo</div>
                    <div className="text-slate-500 truncate">{wizard.logoFileName || 'PNG/JPG/SVG'}</div>
                  </div>
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => handleFileUpload('logo', e.target.files?.[0])} />
                </label>
                <label className="p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-white/20 flex items-center gap-3 cursor-pointer">
                  {wizard.faviconPreviewDataUrl ? (
                    <img src={wizard.faviconPreviewDataUrl} alt="Favicon" className="w-10 h-10 rounded-lg object-contain bg-slate-900" />
                  ) : (
                    <Upload className="w-5 h-5 text-slate-400" />
                  )}
                  <div className="min-w-0 text-xs">
                    <div className="font-semibold">Upload Favicon</div>
                    <div className="text-slate-500 truncate">{wizard.faviconFileName || 'Square Icon'}</div>
                  </div>
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => handleFileUpload('favicon', e.target.files?.[0])} />
                </label>
              </div>
              <div>
                <label htmlFor="wiz-footer" className="block text-xs font-semibold mb-1">Footer Text / Note</label>
                <input id="wiz-footer" value={wizard.footerNote || ''} onChange={(e) => update({ footerNote: e.target.value })} placeholder="e.g., Crafted with precision for global clients." className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
              </div>
            </div>
          )}

          {/* STEP 3: Choose Design */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold">3. Choose Base Template ({selectedCategory.shortName})</h2>
                <input value={designSearch} onChange={(e) => setDesignSearch(e.target.value)} placeholder="Filter..." className="px-3 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-h-[450px] overflow-y-auto pr-1">
                {categoryTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => update({ templateId: tpl.id })}
                    className={`rounded-xl overflow-hidden border text-left cursor-pointer ${
                      wizard.templateId === tpl.id ? 'border-[#168BFF] ring-2 ring-[#168BFF]/40' : 'border-slate-200 dark:border-white/10'
                    }`}
                  >
                    <div className="h-[120px] border-b border-slate-200 dark:border-white/10 overflow-hidden">
                      <TemplatePreviewCanvas template={tpl} compact />
                    </div>
                    <div className="p-2.5 text-xs">
                      <div className="font-mono text-[10px] text-slate-500">{tpl.id} · {tpl.complexity}</div>
                      <div className="font-bold truncate">{tpl.name}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 4: Design Prefs + Header + Buttons + Reorderable Section Order */}
          {step === 3 && (
            <div className="space-y-5">
              <h2 className="font-display text-xl font-bold">4. Style, Colors, Header &amp; Section Order</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-semibold mb-1.5">Theme Mode</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['dark', 'light', 'both', 'custom'] as const).map((m) => (
                      <button key={m} type="button" onClick={() => update({ themePref: m })} className={`py-2 rounded-lg text-xs font-semibold border capitalize cursor-pointer ${wizard.themePref === m ? 'bg-[#1769D2] dark:bg-[#168BFF] text-white border-transparent' : 'border-slate-200 dark:border-white/15'}`}>
                        {m === 'both' ? 'Dark & Light' : m}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold mb-1.5">Animation Level</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['subtle', 'balanced', 'showcase'] as const).map((lvl) => (
                      <button key={lvl} type="button" onClick={() => update({ animationLevel: lvl })} className={`py-2 rounded-lg text-xs font-semibold border capitalize cursor-pointer ${wizard.animationLevel === lvl ? 'bg-[#7544D6] dark:bg-[#793CFF] text-white border-transparent' : 'border-slate-200 dark:border-white/15'}`}>
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <input type="color" aria-label="Primary color" value={wizard.primaryColor} onChange={(e) => update({ primaryColor: e.target.value })} className="w-10 h-10 rounded cursor-pointer border border-slate-300 dark:border-white/20" />
                  <div className="text-xs"><div className="font-semibold">Primary</div><div className="font-mono text-slate-500">{wizard.primaryColor}</div></div>
                </div>
                <div className="flex items-center gap-3">
                  <input type="color" aria-label="Secondary color" value={wizard.secondaryColor} onChange={(e) => update({ secondaryColor: e.target.value })} className="w-10 h-10 rounded cursor-pointer border border-slate-300 dark:border-white/20" />
                  <div className="text-xs"><div className="font-semibold">Accent / Gold</div><div className="font-mono text-slate-500">{wizard.secondaryColor}</div></div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Typography</label>
                  <select value={wizard.typography} onChange={(e) => update({ typography: e.target.value })} className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15">
                    {TYPOGRAPHY_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Layout Architecture</label>
                  <select value={wizard.layoutStyle} onChange={(e) => update({ layoutStyle: e.target.value })} className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15">
                    {LAYOUT_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Header Style</label>
                  <select value={wizard.headerStyle || HEADER_STYLES[0]} onChange={(e) => update({ headerStyle: e.target.value })} className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15">
                    {HEADER_STYLES.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Button Style</label>
                  <select value={wizard.buttonStyle || BUTTON_STYLES[1]} onChange={(e) => update({ buttonStyle: e.target.value })} className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15">
                    {BUTTON_STYLES.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>
              </div>

              {/* Reorderable Section Order */}
              <div className="pt-2 border-t border-slate-200 dark:border-white/10">
                <div className="text-xs font-semibold mb-2">Section Order (updates live preview)</div>
                <div className="space-y-1.5">
                  {sectionOrder.map((sec, idx) => (
                    <div key={sec} className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10 text-xs">
                      <span className="font-medium">
                        <span className="font-mono text-slate-400 mr-2">{idx + 1}.</span>
                        {sec}
                      </span>
                      <div className="flex gap-1">
                        <button type="button" disabled={idx === 0} onClick={() => moveSection(idx, -1)} aria-label={`Move ${sec} up`} className="p-1 rounded border border-slate-200 dark:border-white/15 disabled:opacity-30 cursor-pointer">
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button type="button" disabled={idx === sectionOrder.length - 1} onClick={() => moveSection(idx, 1)} aria-label={`Move ${sec} down`} className="p-1 rounded border border-slate-200 dark:border-white/15 disabled:opacity-30 cursor-pointer">
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: Pages */}
          {step === 4 && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold">5. Select Pages ({wizard.selectedPages.length})</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {PAGE_OPTIONS.map((pg) => {
                  const checked = wizard.selectedPages.includes(pg);
                  return (
                    <button key={pg} type="button" onClick={() => togglePage(pg)} className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer ${checked ? 'bg-[#1769D2]/10 border-[#1769D2] dark:border-[#168BFF]' : 'border-slate-200 dark:border-white/15'}`}>
                      <span className="truncate">{pg}</span>
                      {checked && <Check className="w-3.5 h-3.5 text-[#1769D2] dark:text-[#4DA6FF]" />}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input value={customPageInput} onChange={(e) => setCustomPageInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomPage())} placeholder="Custom page name..." className="flex-1 px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                <button type="button" onClick={addCustomPage} className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#1769D2] text-white inline-flex items-center gap-1 cursor-pointer"><Plus className="w-3.5 h-3.5" /> Add</button>
              </div>
              {wizard.selectedPages.filter((p) => !PAGE_OPTIONS.includes(p)).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {wizard.selectedPages.filter((p) => !PAGE_OPTIONS.includes(p)).map((custom) => (
                    <button key={custom} type="button" onClick={() => togglePage(custom)} className="px-2.5 py-1 rounded-lg text-xs bg-[#D6B36A]/20 text-[#9A742B] dark:text-[#E7C983] inline-flex items-center gap-1 cursor-pointer">
                      {custom} <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STEP 6: Features */}
          {step === 5 && (
            <div className="space-y-4 max-h-[480px] overflow-y-auto pr-1">
              <h2 className="font-display text-xl font-bold">6. Functional Features ({wizard.selectedFeatures.length})</h2>
              {FEATURE_GROUPS.map((group) => (
                <div key={group}>
                  <h3 className="text-[11px] font-bold tracking-wider text-[#B58B40] dark:text-[#D6B36A] mb-2">{group}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {WEBSITE_FEATURES.filter((f) => f.group === group).map((feat) => {
                      const active = wizard.selectedFeatures.includes(feat.label);
                      return (
                        <button key={feat.id} type="button" onClick={() => toggleFeature(feat.label)} className={`p-3 rounded-xl border text-left flex items-start justify-between gap-2 cursor-pointer ${active ? 'border-[#168BFF] bg-[#168BFF]/10' : 'border-slate-200 dark:border-white/10'}`}>
                          <div>
                            <div className="text-xs font-semibold">{feat.label}</div>
                            <div className="text-[10px] text-slate-500">{feat.description}</div>
                          </div>
                          {active && <Check className="w-4 h-4 text-[#168BFF] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* STEP 7: Special Notes */}
          {step === 6 && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold">7. Special Requirements</h2>
              <textarea rows={8} value={wizard.specialRequirements} onChange={(e) => update({ specialRequirements: e.target.value })} maxLength={2500} placeholder="Share languages, integrations, payment gateways, or reference sites..." className="w-full p-4 rounded-xl text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
            </div>
          )}

          {/* STEP 8: Summary */}
          {step === 7 && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold">8. Configuration Summary</h2>
              <div className="divide-y divide-slate-200 dark:divide-white/10 border border-slate-200 dark:border-white/10 rounded-xl px-4 text-xs">
                {[
                  { label: 'Category', val: selectedCategory.name },
                  { label: 'Brand / Website', val: wizard.websiteName || 'Custom Website' },
                  { label: 'Template', val: selectedTemplate ? `${selectedTemplate.name} (${selectedTemplate.id})` : '—' },
                  { label: 'Theme & Header', val: `${wizard.themePref} · ${wizard.headerStyle || HEADER_STYLES[0]} · ${wizard.buttonStyle || BUTTON_STYLES[1]}` },
                  { label: 'Section Order', val: sectionOrder.join(' → ') },
                  { label: 'Pages', val: `${wizard.selectedPages.length} (${wizard.selectedPages.slice(0, 6).join(', ')})` },
                  { label: 'Features', val: `${wizard.selectedFeatures.length} selected` },
                  { label: 'Estimated Duration', val: `${estimate.label} · ${estimate.estimatedDeliveryDate}` },
                ].map((r) => (
                  <div key={r.label} className="py-2.5 flex justify-between gap-4">
                    <span className="text-slate-500">{r.label}</span>
                    <span className="font-semibold text-right">{r.val}</span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={onProceedToBooking}
                className="w-full py-3.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#1769D2] to-[#7544D6] dark:from-[#168BFF] dark:to-[#793CFF] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                Attach Draft &amp; Choose Booking Slot <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Bottom Navigation */}
          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
            <button type="button" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))} className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/15 inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer">
              <ChevronLeft className="w-4 h-4" /> Previous
            </button>
            {step < STEPS.length - 1 ? (
              <button type="button" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))} className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#1769D2] dark:bg-[#168BFF] text-white inline-flex items-center gap-1 cursor-pointer">
                Next <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button type="button" onClick={onProceedToBooking} className="px-5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white inline-flex items-center gap-1 cursor-pointer">
                Book Slot <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Sticky Live Updating Preview Pane */}
        <div className="xl:col-span-5 xl:sticky xl:top-24 rounded-2xl border border-slate-200 dark:border-[#D6B36A]/30 bg-[#F3F6FC] dark:bg-[#050816] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-800 dark:text-white">Live Preview</div>
            <div className="flex items-center gap-1 bg-white dark:bg-[#0B1530] p-1 rounded-lg border border-slate-200 dark:border-white/10">
              {([
                { id: 'desktop', icon: <Monitor className="w-3.5 h-3.5" /> },
                { id: 'tablet', icon: <Tablet className="w-3.5 h-3.5" /> },
                { id: 'mobile', icon: <Smartphone className="w-3.5 h-3.5" /> },
              ] as const).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setPreviewDevice(d.id)}
                  aria-label={`Preview on ${d.id}`}
                  className={`p-1.5 rounded cursor-pointer ${previewDevice === d.id ? 'bg-[#1769D2] text-white' : 'text-slate-500'}`}
                >
                  {d.icon}
                </button>
              ))}
            </div>
          </div>

          <div
            className={`mx-auto rounded-xl overflow-hidden border transition-all duration-300 shadow-lg ${
              previewDevice === 'mobile' ? 'max-w-[270px]' : previewDevice === 'tablet' ? 'max-w-[390px]' : 'w-full'
            } ${previewIsDark ? 'bg-[#081026] text-white border-white/15' : 'bg-white text-slate-900 border-slate-200'}`}
          >
            {/* Mock Header */}
            <div
              className={`px-3 py-2 flex items-center justify-between border-b text-[10px] ${
                previewIsDark ? 'border-white/10 bg-[#050816]' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold truncate">
                {wizard.logoPreviewDataUrl ? (
                  <img src={wizard.logoPreviewDataUrl} alt="" className="w-4 h-4 rounded object-contain" />
                ) : (
                  <span className="w-4 h-4 rounded-full inline-block" style={{ backgroundColor: wizard.primaryColor }} />
                )}
                <span className="truncate">{wizard.websiteName || selectedTemplate?.name || 'Your Brand'}</span>
              </div>
              <span className="opacity-65 truncate max-w-[110px]">{wizard.headerStyle || HEADER_STYLES[0]}</span>
            </div>

            {/* Ordered Live Sections */}
            <div className="p-3 space-y-2.5 max-h-[380px] overflow-y-auto">
              {sectionOrder.map((sec) => {
                if (sec === 'Hero Banner') {
                  return (
                    <div
                      key={sec}
                      className="p-4 rounded-lg text-center space-y-2"
                      style={{ background: `linear-gradient(135deg, ${wizard.primaryColor}28, ${wizard.secondaryColor}22)` }}
                    >
                      <div className="text-[9px] uppercase tracking-wider font-semibold" style={{ color: wizard.secondaryColor }}>
                        {selectedCategory.shortName}
                      </div>
                      <div className="font-display text-sm font-extrabold">
                        {wizard.websiteName || selectedTemplate?.heroHeading || 'Your Brand Title'}
                      </div>
                      <div className="text-[10px] opacity-75">
                        {wizard.brandTagline || 'Your custom vision crafted with NEXTRA AI.'}
                      </div>
                      <span
                        className={`inline-block px-3 py-1 text-[10px] font-semibold text-white ${btnRadiusClass}`}
                        style={{ backgroundColor: wizard.primaryColor }}
                      >
                        Get Started
                      </span>
                    </div>
                  );
                }
                return (
                  <div
                    key={sec}
                    className={`p-2.5 rounded-lg border text-[10px] flex items-center justify-between ${
                      previewIsDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <span className="font-semibold">{sec}</span>
                    <span className="w-8 h-1.5 rounded-full" style={{ backgroundColor: wizard.secondaryColor }} />
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div
              className={`px-3 py-2 border-t text-[9px] text-center opacity-70 ${
                previewIsDark ? 'border-white/10' : 'border-slate-200'
              }`}
            >
              {wizard.footerNote || `© ${new Date().getFullYear()} ${wizard.websiteName || 'Your Brand'}`}
            </div>
          </div>

          <button
            type="button"
            disabled={!selectedTemplate}
            onClick={() => setFullPreviewOpen(true)}
            className="w-full py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#168BFF] to-[#793CFF] hover:opacity-95 inline-flex items-center justify-center gap-1.5 cursor-pointer shadow disabled:opacity-50"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Open Full Animated Live Preview
          </button>

          <p className="text-[10px] text-slate-500 text-center">
            Auto-saved · {wizard.typography} · {wizard.animationLevel} motion · {wizard.selectedPages.length} pages · {wizard.selectedFeatures.length} features
          </p>
        </div>
      </div>

      {fullPreviewOpen && selectedTemplate && (
        <FullWorkingDemoView
          template={selectedTemplate}
          customization={buildCustomizationFromWizard(wizard)}
          mode="customer"
          onClose={() => setFullPreviewOpen(false)}
          onBookTemplate={() => {
            setFullPreviewOpen(false);
            onProceedToBooking();
          }}
        />
      )}
    </section>
  );
};
