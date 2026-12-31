import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  ChevronRight,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Star,
  X,
  Clock,
  SlidersHorizontal,
} from 'lucide-react';

export interface DashboardNavItem<T extends string = string> {
  id: T;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  badgeTone?: 'blue' | 'rose' | 'amber' | 'emerald';
  description?: string;
}

export interface DashboardNavGroup<T extends string = string> {
  id: string;
  label: string;
  items: DashboardNavItem<T>[];
}

interface SidebarPrefs {
  collapsed: boolean;
  collapsedGroups: string[];
  favorites: string[];
  recent: string[];
  density: 'comfortable' | 'compact';
  reducedMotion: boolean;
}

function loadSidebarPrefs(storageKey: string): SidebarPrefs {
  const defaults: SidebarPrefs = {
    collapsed: false,
    collapsedGroups: [],
    favorites: [],
    recent: [],
    density: 'comfortable',
    reducedMotion: false,
  };
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SidebarPrefs>;
    return {
      collapsed: Boolean(parsed.collapsed),
      collapsedGroups: Array.isArray(parsed.collapsedGroups) ? parsed.collapsedGroups.filter((x) => typeof x === 'string') : [],
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites.filter((x) => typeof x === 'string') : [],
      recent: Array.isArray(parsed.recent) ? parsed.recent.filter((x) => typeof x === 'string').slice(0, 5) : [],
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      reducedMotion: Boolean(parsed.reducedMotion),
    };
  } catch {
    return defaults;
  }
}

interface DashboardShellProps<T extends string> {
  storagePrefix: string; // separate key for Admin vs User!
  brandTitle: string;
  brandSubtitle: string;
  brandIcon: React.ReactNode;
  layoutIdPrefix: string;
  groups: DashboardNavGroup<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  headerActions?: React.ReactNode;
  headerMeta?: React.ReactNode;
  footerSlot?: React.ReactNode;
  children: React.ReactNode;
}

export function DashboardShell<T extends string>({
  storagePrefix,
  brandTitle,
  brandSubtitle,
  brandIcon,
  layoutIdPrefix,
  groups,
  activeId,
  onSelect,
  headerActions,
  headerMeta,
  footerSlot,
  children,
}: DashboardShellProps<T>) {
  const storageKey = `${storagePrefix}:prefs:v1`;
  const [prefs, setPrefs] = useState<SidebarPrefs>(() => loadSidebarPrefs(storageKey));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [prefsOpen, setPrefsOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mainScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(prefs));
    } catch {
      // ignore storage quota errors
    }
  }, [prefs, storageKey]);

  // Record recently visited page
  useEffect(() => {
    setPrefs((prev) => {
      if (prev.recent[0] === activeId) return prev;
      const next = [activeId, ...prev.recent.filter((x) => x !== activeId)].slice(0, 5);
      return { ...prev, recent: next };
    });
    // Reset only the right main content scroll when changing pages (never moves sidebar!)
    mainScrollRef.current?.scrollTo({ top: 0, behavior: prefs.reducedMotion ? 'auto' : 'smooth' });
  }, [activeId, prefs.reducedMotion]);

  // Keyboard shortcuts: Ctrl+K (focus search), Ctrl+B (toggle sidebar), Escape (close drawer)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (prefs.collapsed) setPrefs((p) => ({ ...p, collapsed: false }));
        setMobileOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 60);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setPrefs((p) => ({ ...p, collapsed: !p.collapsed }));
      } else if (e.key === 'Escape') {
        setMobileOpen(false);
        setPrefsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [prefs.collapsed]);

  const allItems = useMemo(() => {
    const map = new Map<string, DashboardNavItem<T> & { groupLabel: string }>();
    for (const g of groups) {
      for (const item of g.items) {
        map.set(item.id, { ...item, groupLabel: g.label });
      }
    }
    return map;
  }, [groups]);

  const activeItem = allItems.get(activeId);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            g.label.toLowerCase().includes(q) ||
            (item.description || '').toLowerCase().includes(q),
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, searchQuery]);

  const toggleGroup = (groupId: string) => {
    setPrefs((prev) => ({
      ...prev,
      collapsedGroups: prev.collapsedGroups.includes(groupId)
        ? prev.collapsedGroups.filter((id) => id !== groupId)
        : [...prev.collapsedGroups, groupId],
    }));
  };

  const toggleFavorite = (itemId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPrefs((prev) => ({
      ...prev,
      favorites: prev.favorites.includes(itemId)
        ? prev.favorites.filter((id) => id !== itemId)
        : [...prev.favorites, itemId].slice(0, 6),
    }));
  };

  const handleSelectItem = (id: T) => {
    onSelect(id);
    setMobileOpen(false);
  };

  const badgeToneClass = (tone?: DashboardNavItem['badgeTone'], isActive?: boolean) => {
    if (tone === 'rose') return 'bg-rose-500 text-white';
    if (tone === 'amber') return 'bg-amber-500 text-[#050816]';
    if (tone === 'emerald') return 'bg-emerald-500 text-[#050816]';
    if (isActive) return 'bg-white/25 text-white';
    return 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200';
  };

  const rowPad = prefs.density === 'compact' ? 'py-1.5 px-2.5 text-[11px]' : 'py-2.5 px-3 text-xs';

  const renderSidebarBody = (isMobileDrawer = false) => {
    const compact = !isMobileDrawer && prefs.collapsed;
    const favItems = prefs.favorites
      .map((id) => allItems.get(id))
      .filter((x): x is DashboardNavItem<T> & { groupLabel: string } => Boolean(x));
    const recentItems = prefs.recent
      .filter((id) => id !== activeId)
      .map((id) => allItems.get(id))
      .filter((x): x is DashboardNavItem<T> & { groupLabel: string } => Boolean(x))
      .slice(0, 3);

    return (
      <div className="flex flex-col h-full min-h-0 select-none">
        {/* Sidebar Top Brand */}
        <div className={`shrink-0 px-3.5 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center ${compact ? 'justify-center' : 'justify-between gap-2'}`}>
          <div className={`flex items-center gap-2.5 min-w-0 ${compact ? 'justify-center' : ''}`}>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#168BFF] to-[#793CFF] ring-1 ring-[#D6B36A]/50 flex items-center justify-center shrink-0 shadow-md text-white">
              {brandIcon}
            </div>
            {!compact && (
              <div className="min-w-0">
                <p className="font-display text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {brandTitle}
                </p>
                <p className="text-[10px] font-semibold text-[#B58B40] dark:text-[#D6B36A] truncate">
                  {brandSubtitle}
                </p>
              </div>
            )}
          </div>
          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPrefs((p) => ({ ...p, collapsed: !p.collapsed }))}
              aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
              title={compact ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
              className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer shrink-0"
            >
              {compact ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Search Navigation */}
        {!compact && (
          <div className="shrink-0 px-3 pt-3 pb-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search menu (Ctrl+K)"
                aria-label="Search navigation menu"
                className="w-full pl-8 pr-7 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#168BFF]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear menu search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* INDEPENDENTLY SCROLLING MENU LIST */}
        <nav
          aria-label={`${brandTitle} navigation`}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden nx-sidebar-scroll px-2.5 py-2 space-y-4"
        >
          {/* Favorites */}
          {!compact && !searchQuery && favItems.length > 0 && (
            <div>
              <p className="px-2 mb-1 text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-[#D6B36A] flex items-center gap-1">
                <Star className="w-3 h-3 fill-current" /> Favorites
              </p>
              <div className="space-y-0.5">
                {favItems.map((item) => {
                  const isActive = item.id === activeId;
                  return (
                    <button
                      key={`fav-${item.id}`}
                      type="button"
                      onClick={() => handleSelectItem(item.id)}
                      className={`relative w-full rounded-xl ${rowPad} font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isActive
                          ? 'text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId={`${layoutIdPrefix}-active-bg`}
                          transition={prefs.reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#168BFF] via-[#4F6BFF] to-[#793CFF] shadow-md shadow-[#168BFF]/25"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                        <span className="shrink-0">{item.icon}</span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      <Star
                        className={`relative z-10 w-3 h-3 shrink-0 fill-current ${isActive ? 'text-amber-200' : 'text-[#D6B36A]'}`}
                        onClick={(e) => toggleFavorite(item.id, e)}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Main Categorized Groups */}
          {filteredGroups.map((group) => {
            const isGroupCollapsed = !searchQuery && prefs.collapsedGroups.includes(group.id);
            return (
              <div key={group.id}>
                {!compact && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={!isGroupCollapsed}
                    className="w-full px-2 mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <span className="truncate">{group.label}</span>
                    {isGroupCollapsed ? (
                      <ChevronRight className="w-3 h-3 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3 h-3 shrink-0" />
                    )}
                  </button>
                )}

                {(!isGroupCollapsed || compact) && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const isActive = item.id === activeId;
                      const isFav = prefs.favorites.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectItem(item.id)}
                          title={compact ? item.label : item.description || item.label}
                          aria-current={isActive ? 'page' : undefined}
                          className={`group relative w-full rounded-xl ${
                            compact ? 'py-2.5 px-2 justify-center' : `${rowPad} justify-between`
                          } font-semibold flex items-center gap-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#168BFF] ${
                            isActive
                              ? 'text-white'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId={`${layoutIdPrefix}-active-bg`}
                              transition={prefs.reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 }}
                              className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#168BFF] via-[#4F6BFF] to-[#793CFF] shadow-md shadow-[#168BFF]/25"
                            />
                          )}

                          <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                            <span className={`shrink-0 transition-transform ${!prefs.reducedMotion ? 'group-hover:scale-110' : ''}`}>
                              {item.icon}
                            </span>
                            {!compact && <span className="truncate">{item.label}</span>}
                          </span>

                          {!compact && (
                            <span className="relative z-10 flex items-center gap-1.5 shrink-0">
                              {item.badge !== undefined && item.badge > 0 && (
                                <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${badgeToneClass(item.badgeTone, isActive)}`}>
                                  {item.badge > 99 ? '99+' : item.badge}
                                </span>
                              )}
                              <span
                                role="button"
                                tabIndex={0}
                                aria-label={isFav ? `Remove ${item.label} from favorites` : `Pin ${item.label} to favorites`}
                                onClick={(e) => toggleFavorite(item.id, e)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    toggleFavorite(item.id, e as unknown as React.MouseEvent);
                                  }
                                }}
                                className={`opacity-0 group-hover:opacity-100 transition-opacity ${
                                  isFav ? 'opacity-100 text-[#D6B36A]' : isActive ? 'text-white/70 hover:text-amber-200' : 'text-slate-400 hover:text-[#D6B36A]'
                                }`}
                              >
                                <Star className={`w-3 h-3 ${isFav ? 'fill-current' : ''}`} />
                              </span>
                            </span>
                          )}

                          {compact && item.badge !== undefined && item.badge > 0 && (
                            <span className="absolute top-1 right-1 z-20 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#080E23]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {!compact && !searchQuery && recentItems.length > 0 && (
            <div className="pt-2 border-t border-slate-200 dark:border-white/10">
              <p className="px-2 mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3" /> Recently Visited
              </p>
              <div className="space-y-0.5">
                {recentItems.map((item) => (
                  <button
                    key={`rec-${item.id}`}
                    type="button"
                    onClick={() => handleSelectItem(item.id)}
                    className="w-full px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 flex items-center gap-2 cursor-pointer"
                  >
                    <span className="shrink-0 opacity-75">{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredGroups.length === 0 && (
            <p className="px-3 py-4 text-center text-xs text-slate-400">
              No matching menu items.
            </p>
          )}
        </nav>

        {/* Bottom Preferences / Footer Slot */}
        <div className="shrink-0 border-t border-slate-200 dark:border-white/10 p-2.5 space-y-2">
          {!compact && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setPrefsOpen((o) => !o)}
                className="w-full px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="w-3.5 h-3.5" /> Sidebar Preferences
                </span>
                <span className="text-[10px] uppercase">{prefs.density}</span>
              </button>
              {prefsOpen && (
                <div className="mt-1.5 p-2.5 rounded-xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/15 shadow-lg space-y-2 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-300">Compact density</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPrefs((p) => ({
                          ...p,
                          density: p.density === 'compact' ? 'comfortable' : 'compact',
                        }))
                      }
                      className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                        prefs.density === 'compact' ? 'bg-[#168BFF] text-white' : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {prefs.density === 'compact' ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-300">Reduced motion</span>
                    <button
                      type="button"
                      onClick={() => setPrefs((p) => ({ ...p, reducedMotion: !p.reducedMotion }))}
                      className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                        prefs.reducedMotion ? 'bg-[#168BFF] text-white' : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {prefs.reducedMotion ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
          {footerSlot}
        </div>
      </div>
    );
  };

  return (
    <div
      className="relative w-full h-[calc(100dvh-64px)] min-h-[540px] max-h-[calc(100dvh-64px)] overflow-hidden flex bg-slate-50 dark:bg-[#050816]"
      data-testid={`${layoutIdPrefix}-shell`}
    >
      {/* Desktop Independent Scrolling Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 h-full min-h-0 border-r border-slate-200 dark:border-white/10 bg-white dark:bg-[#080E23] transition-[width] duration-200 ${
          prefs.collapsed ? 'w-[72px]' : 'w-[272px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Slide-In Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={prefs.reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 360, damping: 32 }}
              className="fixed inset-y-0 left-0 z-50 w-[280px] max-w-[85vw] bg-white dark:bg-[#080E23] border-r border-slate-200 dark:border-white/15 shadow-2xl lg:hidden flex flex-col"
            >
              {renderSidebarBody(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Right Main Content Area — Scrolls completely independently of sidebar */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col h-full overflow-hidden">
        {/* Sticky Top Header inside right pane */}
        <header className="shrink-0 z-20 px-4 sm:px-6 py-3.5 bg-white/90 dark:bg-[#050816]/90 backdrop-blur-md border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open dashboard navigation"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:border-[#168BFF] cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>{brandTitle}</span>
                <span>/</span>
                <span className="text-[#1769D2] dark:text-[#4DA6FF]">{activeItem?.groupLabel || 'Dashboard'}</span>
                {headerMeta}
              </div>
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white truncate">
                {activeItem?.label || brandTitle}
              </h1>
            </div>
          </div>
          {headerActions && <div className="flex flex-wrap items-center gap-2 shrink-0">{headerActions}</div>}
        </header>

        {/* Independent Vertical Scrolling Body */}
        <div
          ref={mainScrollRef}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden nx-main-scroll px-4 sm:px-6 py-6"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={activeId}
              initial={prefs.reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefs.reducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: prefs.reducedMotion ? 0 : 0.16, ease: 'easeOut' }}
              className="max-w-7xl mx-auto space-y-6"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
