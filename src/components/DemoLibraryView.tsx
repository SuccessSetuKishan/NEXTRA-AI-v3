import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  Heart,
  Scale,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  History,
  Share2,
  Check,
  Sparkles,
  Flame,
} from 'lucide-react';
import { CATEGORIES } from '../data/templates';
import { TemplatePreviewCanvas } from './TemplatePreviewCanvas';
import { KineticTicker, PhotoScrollStrip } from './KineticTicker';
import type { ComplexityLevel, DemoTemplate } from '../types';

interface DemoLibraryViewProps {
  templates: DemoTemplate[];
  recentTemplates?: DemoTemplate[];
  initialCategoryId?: string;
  initialSearchQuery?: string;
  selectedTemplateId?: string;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onPreviewTemplate: (template: DemoTemplate) => void;
  onSelectForWizard: (template: DemoTemplate) => void;
  onBookTemplate: (template: DemoTemplate) => void;
}

const PAGE_SIZE = 18;

export const DemoLibraryView: React.FC<DemoLibraryViewProps> = ({
  templates,
  recentTemplates = [],
  initialCategoryId = 'all',
  initialSearchQuery = '',
  selectedTemplateId,
  favorites,
  onToggleFavorite,
  onPreviewTemplate,
  onSelectForWizard,
  onBookTemplate,
}) => {
  const [categoryId, setCategoryId] = useState<string>(initialCategoryId);
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [complexity, setComplexity] = useState<'All' | ComplexityLevel>('All');
  const [sortBy, setSortBy] = useState<'popularity' | 'newest' | 'name'>('popularity');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [collectionFilter, setCollectionFilter] = useState<'all' | 'featured' | 'trending' | 'new'>('all');
  const [sharedId, setSharedId] = useState('');
  const [page, setPage] = useState(1);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const handleShareDemo = async (tpl: DemoTemplate) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?demo=${encodeURIComponent(tpl.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Fallback noop if clipboard denied
    }
    setSharedId(tpl.id);
    window.setTimeout(() => setSharedId((cur) => (cur === tpl.id ? '' : cur)), 2000);
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = templates.filter((t) => {
      if (categoryId !== 'all' && t.categoryId !== categoryId) return false;
      if (complexity !== 'All' && t.complexity !== complexity) return false;
      if (onlyFavorites && !favorites.includes(t.id)) return false;
      if (collectionFilter === 'featured' && !t.isFeatured) return false;
      if (collectionFilter === 'trending' && !t.isTrending) return false;
      if (collectionFilter === 'new' && !t.isNew) return false;
      if (q) {
        const match =
          t.name.toLowerCase().includes(q) ||
          t.id.toLowerCase().includes(q) ||
          t.categoryName.toLowerCase().includes(q) ||
          t.style.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          (t.typography || '').toLowerCase().includes(q) ||
          t.features.some((f) => f.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });

    if (sortBy === 'newest') {
      return [...list].sort((a, b) => b.releaseIndex - a.releaseIndex);
    }
    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return [...list].sort((a, b) => b.popularity - a.popularity);
  }, [templates, categoryId, complexity, onlyFavorites, collectionFilter, favorites, searchQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const compareTemplates = templates.filter((t) => compareIds.includes(t.id));

  const handleCategoryChange = (id: string) => {
    setCategoryId(id);
    setPage(1);
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
      {/* Header */}
      <div className="mb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#B58B40] dark:text-[#D6B36A] mb-2">
            {templates.length}+ Interactive Photographic Previews · {CATEGORIES.length} Categories
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Website Demo Library
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-2xl">
            Every card opens a complete interactive preview with real photography, 15-photo gallery &amp; lightbox, viewport toggles, and one-click Customize &amp; Book flows.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
          <span>Showing {filtered.length} of {templates.length} designs</span>
          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#7544D6] dark:bg-[#793CFF] cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" />
              Compare ({compareIds.length})
            </button>
          )}
        </div>
      </div>

      {/* Moving Future & Business Motivational Line */}
      <KineticTicker variant="slim" />

      {/* 18-Photo Smooth Scrolling Inspiration Strip */}
      <PhotoScrollStrip
        title="18+ Live Website Photography Showcase — Auto Scrolling"
        onSelectCategoryName={(catName) => {
          const match = CATEGORIES.find(
            (c) =>
              c.name.toLowerCase().includes(catName.toLowerCase()) ||
              c.shortName.toLowerCase().includes(catName.toLowerCase()) ||
              catName.toLowerCase().includes(c.shortName.toLowerCase()),
          );
          if (match) {
            handleCategoryChange(match.id);
          } else {
            setSearchQuery(catName);
            setPage(1);
          }
        }}
      />

      {/* Filter Toolbar */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-[#F3F6FC] dark:bg-[#0B1530] space-y-4 mb-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search by website name, ID, style, or feature..."
              className="w-full pl-10 pr-9 py-2.5 rounded-lg text-sm bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white focus:outline-none focus:border-[#168BFF]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear demo search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by complexity"
              value={complexity}
              onChange={(e) => {
                setComplexity(e.target.value as 'All' | ComplexityLevel);
                setPage(1);
              }}
              className="w-full px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white focus:outline-none focus:border-[#168BFF]"
            >
              <option value="All">All Complexity</option>
              <option value="Basic">Basic</option>
              <option value="Standard">Standard</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Sort templates"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'popularity' | 'newest' | 'name')}
              className="w-full px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white focus:outline-none focus:border-[#168BFF]"
            >
              <option value="popularity">Sort: Popularity</option>
              <option value="newest">Sort: Newest</option>
              <option value="name">Sort: Name (A–Z)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => {
                setOnlyFavorites((p) => !p);
                setPage(1);
              }}
              className={`w-full h-full min-h-[42px] px-3 rounded-lg text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                onlyFavorites
                  ? 'bg-rose-500/15 border-rose-500/50 text-rose-600 dark:text-rose-400'
                  : 'bg-white dark:bg-[#050816] border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-current' : ''}`} />
              Saved ({favorites.length})
            </button>
          </div>
        </div>

        {/* Featured / Trending / New Discovery Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {([
            { id: 'all', label: 'All Designs', icon: null },
            { id: 'featured', label: 'Featured', icon: <Sparkles className="w-3 h-3" /> },
            { id: 'trending', label: 'Trending', icon: <Flame className="w-3 h-3" /> },
            { id: 'new', label: 'Newest Additions', icon: null },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setCollectionFilter(tab.id);
                setPage(1);
              }}
              className={`px-3 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                collectionFilter === tab.id
                  ? 'bg-[#D6B36A] text-[#050816]'
                  : 'bg-white dark:bg-[#050816] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-[#D6B36A]'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => handleCategoryChange('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              categoryId === 'all'
                ? 'bg-[#1769D2] dark:bg-[#168BFF] text-white'
                : 'bg-white dark:bg-[#050816] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-[#168BFF]'
            }`}
          >
            All ({templates.length})
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleCategoryChange(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                categoryId === cat.id
                  ? 'bg-[#1769D2] dark:bg-[#168BFF] text-white'
                  : 'bg-white dark:bg-[#050816] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-[#168BFF]'
              }`}
            >
              {cat.shortName} ({templates.filter((t) => t.categoryId === cat.id).length})
            </button>
          ))}
        </div>
      </div>

      {/* Recently Viewed Demos Strip */}
      {recentTemplates.length > 0 && (
        <div className="mb-8 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <History className="w-3.5 h-3.5 text-[#B58B40] dark:text-[#D6B36A]" />
            <span>Recently Viewed Demos ({recentTemplates.length})</span>
          </div>
          <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
            {recentTemplates.map((rt) => (
              <button
                key={`recent-${rt.id}`}
                type="button"
                onClick={() => onPreviewTemplate(rt)}
                className="shrink-0 w-[210px] rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 hover:border-[#168BFF] bg-white dark:bg-[#0B1530] text-left transition-all hover:-translate-y-0.5 cursor-pointer group"
              >
                <div className="h-[92px] overflow-hidden relative bg-[#0B1530]">
                  {rt.previewImage ? (
                    <img
                      src={rt.previewImage}
                      alt={rt.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <TemplatePreviewCanvas template={rt} compact />
                  )}
                </div>
                <div className="px-3 py-2">
                  <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">{rt.id} · {rt.categoryName}</div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{rt.name}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Results Grid */}
      {pageItems.length === 0 ? (
        <div className="py-20 text-center rounded-2xl border border-dashed border-slate-300 dark:border-white/15">
          <SlidersHorizontal className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            No matching templates found
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Adjust your filters or clear the search query to browse all {templates.length} designs.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategoryId('all');
              setSearchQuery('');
              setComplexity('All');
              setOnlyFavorites(false);
              setCollectionFilter('all');
            }}
            className="mt-4 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1769D2] dark:bg-[#168BFF] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {pageItems.map((tpl, idx) => {
            const isFav = favorites.includes(tpl.id);
            const isCmp = compareIds.includes(tpl.id);
            const isSelected = selectedTemplateId === tpl.id;
            return (
              <motion.article
                key={tpl.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: Math.min(idx * 0.025, 0.25) }}
                className={`rounded-2xl overflow-hidden border bg-white dark:bg-[#0B1530] flex flex-col transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-[#168BFF]/15 ${
                  isSelected
                    ? 'border-[#168BFF] ring-1 ring-[#168BFF]'
                    : 'border-slate-200 dark:border-white/10 hover:border-[#168BFF]/55 dark:hover:border-[#D6B36A]/55'
                }`}
              >
                <div className="relative h-[185px] border-b border-slate-200 dark:border-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => onPreviewTemplate(tpl)}
                    aria-label={`Preview ${tpl.name}`}
                    className="w-full h-full text-left cursor-pointer"
                  >
                    <TemplatePreviewCanvas template={tpl} compact />
                  </button>
                </div>

                <div className="p-5 flex flex-col gap-3 flex-1">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap pt-0.5 min-w-0">
                        <span className="font-mono">{tpl.id}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{tpl.categoryName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{tpl.complexity}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(tpl.id)}
                          aria-label={isFav ? `Remove ${tpl.name} from saved` : `Save ${tpl.name}`}
                          className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer transition-colors ${
                            isFav
                              ? 'bg-rose-500 text-white border-rose-500'
                              : 'bg-slate-50 dark:bg-white/5 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-white/10 hover:text-rose-500 hover:border-rose-400/50'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleShareDemo(tpl)}
                          aria-label={`Copy share link for ${tpl.name}`}
                          title="Copy shareable demo preview link"
                          className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer transition-colors ${
                            sharedId === tpl.id
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-50 dark:bg-white/5 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-white/10 hover:text-emerald-500 hover:border-emerald-400/50'
                          }`}
                        >
                          {sharedId === tpl.id ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCompare(tpl.id)}
                          aria-label={isCmp ? `Remove ${tpl.name} from compare` : `Compare ${tpl.name}`}
                          className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer transition-colors ${
                            isCmp
                              ? 'bg-[#793CFF] text-white border-[#793CFF]'
                              : 'bg-slate-50 dark:bg-white/5 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-white/10 hover:text-[#793CFF] hover:border-[#793CFF]/50'
                          }`}
                        >
                          <Scale className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mt-1.5">
                      {tpl.name}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                      {tpl.description}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 truncate">
                      {tpl.features.slice(0, 3).join(' · ')}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-auto pt-2">
                    <button
                      type="button"
                      onClick={() => onPreviewTemplate(tpl)}
                      className="py-2 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectForWizard(tpl)}
                      className="py-2 rounded-lg text-[11px] font-semibold border border-[#1769D2]/40 dark:border-[#D6B36A]/45 text-[#1769D2] dark:text-[#D6B36A] hover:bg-[#1769D2]/10 cursor-pointer"
                    >
                      Customize
                    </button>
                    <button
                      type="button"
                      onClick={() => onBookTemplate(tpl)}
                      className="py-2 rounded-lg text-[11px] font-semibold text-white bg-[#1769D2] dark:bg-[#168BFF] hover:bg-[#1255AE] dark:hover:bg-[#0D75E3] cursor-pointer"
                    >
                      Book
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-10 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label="Previous page"
            className="w-10 h-10 rounded-lg border border-slate-200 dark:border-white/15 flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300 tabular-nums px-2">
            Page {safePage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label="Next page"
            className="w-10 h-10 rounded-lg border border-slate-200 dark:border-white/15 flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Compare Modal */}
      {compareOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Compare Website Templates"
          onClick={() => setCompareOpen(false)}
        >
          <div
            className="w-full max-w-5xl rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-[#D6B36A]/30 max-h-[85vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Compare Selected Designs
              </h2>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                aria-label="Close comparison"
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className={`grid grid-cols-1 ${compareTemplates.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-5`}>
              {compareTemplates.map((tpl) => (
                <div key={tpl.id} className="rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col">
                  <div className="h-[150px] border-b border-slate-200 dark:border-white/10">
                    <TemplatePreviewCanvas template={tpl} compact />
                  </div>
                  <div className="p-4 space-y-2.5 text-xs flex-1 flex flex-col">
                    <div className="font-display text-base font-bold text-slate-900 dark:text-white">{tpl.name}</div>
                    <div className="text-slate-500 dark:text-slate-400">{tpl.id} · {tpl.categoryName}</div>
                    <div className="border-t border-slate-100 dark:border-white/10 pt-2 space-y-1.5">
                      <div><strong>Style:</strong> {tpl.style}</div>
                      <div><strong>Complexity:</strong> {tpl.complexity}</div>
                      <div><strong>Theme:</strong> {tpl.bgMode}</div>
                      <div><strong>Layout:</strong> {tpl.layoutType}</div>
                      {tpl.typography && <div><strong>Typography:</strong> {tpl.typography}</div>}
                      <div><strong>Features:</strong> {tpl.features.join(', ')}</div>
                    </div>
                    <div className="pt-3 mt-auto flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCompareOpen(false);
                          onBookTemplate(tpl);
                        }}
                        className="flex-1 py-2 rounded-lg bg-[#1769D2] dark:bg-[#168BFF] text-white font-semibold cursor-pointer"
                      >
                        Book This Design
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCompare(tpl.id)}
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
