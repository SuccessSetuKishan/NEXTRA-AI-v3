import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  FlaskConical,
  GripVertical,
  Maximize2,
  Minimize2,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  DEFAULT_ADMIN_WIDGETS,
  getLayoutStorageKey,
  mergeSavedLayout,
  moveWidgetByDelta,
  reorderWidgets,
  toggleWidgetCollapsed,
  toggleWidgetSize,
  type AdminWidgetConfig,
  type AdminWidgetId,
} from '../utils/adminLayout';
import type { BookingRecord } from '../types';

interface Props {
  adminEmail: string;
  kpis: {
    total: number;
    pending: number;
    approved: number;
    active: number;
    completed: number;
    cancelled: number;
  };
  bookings: BookingRecord[];
  onNavigateTab: (tab: 'bookings' | 'deployment' | 'testing' | 'reports' | 'security') => void;
}

type SortKey = 'bookingRef' | 'customerName' | 'preferredDate' | 'status';

export const AdminOverviewPanel: React.FC<Props> = ({ adminEmail, kpis, bookings, onNavigateTab }) => {
  const storageKey = useMemo(() => getLayoutStorageKey(adminEmail), [adminEmail]);
  const [widgets, setWidgets] = useState<AdminWidgetConfig[]>(() => {
    try {
      const saved = window.localStorage.getItem(getLayoutStorageKey(adminEmail));
      if (saved) return mergeSavedLayout(JSON.parse(saved));
    } catch {
      // ignore storage errors
    }
    return DEFAULT_ADMIN_WIDGETS.map((w) => ({ ...w }));
  });
  const [draggingId, setDraggingId] = useState<AdminWidgetId | null>(null);
  const [dragOverId, setDragOverId] = useState<AdminWidgetId | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('preferredDate');
  const [sortAsc, setSortAsc] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(widgets));
    } catch {
      // ignore storage errors
    }
  }, [storageKey, widgets]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const sortedRecentBookings = useMemo(() => {
    const copy = bookings.slice(0, 15);
    copy.sort((a, b) => {
      const av = String(a[sortKey] || '').toLowerCase();
      const bv = String(b[sortKey] || '').toLowerCase();
      if (av < bv) return sortAsc ? -1 : 1;
      if (av > bv) return sortAsc ? 1 : -1;
      return 0;
    });
    return copy.slice(0, 8);
  }, [bookings, sortKey, sortAsc]);

  const resetLayout = () => {
    const defaults = DEFAULT_ADMIN_WIDGETS.map((w) => ({ ...w }));
    setWidgets(defaults);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  const renderWidgetBody = (id: AdminWidgetId) => {
    switch (id) {
      case 'kpi_summary':
        return (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total', value: kpis.total, accent: 'text-slate-900 dark:text-white' },
              { label: 'Pending', value: kpis.pending, accent: 'text-amber-600 dark:text-amber-300' },
              { label: 'Approved', value: kpis.approved, accent: 'text-sky-600 dark:text-sky-400' },
              { label: 'Active', value: kpis.active, accent: 'text-violet-600 dark:text-violet-400' },
              { label: 'Completed', value: kpis.completed, accent: 'text-emerald-600 dark:text-emerald-400' },
              { label: 'Cancelled', value: kpis.cancelled, accent: 'text-rose-600 dark:text-rose-400' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#050816] transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="text-[11px] text-slate-500">{stat.label}</div>
                <div className={`font-display text-2xl font-extrabold tabular-nums mt-0.5 ${stat.accent}`}>
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
        );

      case 'pipeline_chart':
        return (
          <div className="space-y-3">
            {[
              { label: 'Pending / Review', count: kpis.pending, color: '#D6B36A' },
              { label: 'Approved', count: kpis.approved, color: '#168BFF' },
              { label: 'Active Build', count: kpis.active, color: '#793CFF' },
              { label: 'Completed', count: kpis.completed, color: '#10B981' },
            ].map((bar) => {
              const pct = kpis.total > 0 ? Math.round((bar.count / kpis.total) * 100) : 0;
              return (
                <div key={bar.label} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span>{bar.label}</span>
                    <span className="font-mono tabular-nums">{bar.count} ({pct}%)</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700 ease-out"
                      style={{ width: `${pct}%`, backgroundColor: bar.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        );

      case 'quick_ops':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <button
              type="button"
              onClick={() => onNavigateTab('deployment')}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#050816] hover:border-[#168BFF]/50 text-left flex items-start gap-2.5 cursor-pointer transition-colors"
            >
              <CloudUpload className="w-4 h-4 text-[#168BFF] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Live Deployment</div>
                <div className="text-[11px] text-slate-500">CI/CD, health, env keys &amp; backups</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('testing')}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#050816] hover:border-[#793CFF]/50 text-left flex items-start gap-2.5 cursor-pointer transition-colors"
            >
              <FlaskConical className="w-4 h-4 text-[#793CFF] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Automated Testing</div>
                <div className="text-[11px] text-slate-500">Run 30 safe checks &amp; inspect reports</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('bookings')}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#050816] hover:border-[#D6B36A]/50 text-left flex items-start gap-2.5 cursor-pointer transition-colors"
            >
              <ArrowUpDown className="w-4 h-4 text-[#D6B36A] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Manage Bookings</div>
                <div className="text-[11px] text-slate-500">Approve, update status &amp; notify</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('security')}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#050816] hover:border-emerald-500/50 text-left flex items-start gap-2.5 cursor-pointer transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Admin Security</div>
                <div className="text-[11px] text-slate-500">Password, sessions &amp; recovery</div>
              </div>
            </button>
          </div>
        );

      case 'activity_timeline':
        return (
          <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
            {bookings.length === 0 ? (
              <p className="text-xs text-slate-500">No recent booking activity loaded yet. Link Google Owner account to view live Firestore activity.</p>
            ) : (
              bookings.slice(0, 6).map((b) => (
                <div key={b.id} className="flex items-start gap-2.5 text-xs">
                  <span className="w-2 h-2 rounded-full bg-[#168BFF] mt-1.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-semibold truncate">
                      {b.customerName} <span className="font-mono text-[10px] text-[#B58B40] dark:text-[#D6B36A]">{b.bookingRef}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {b.status} · {b.preferredDate} {b.preferredTime}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        );

      case 'platform_health':
        return (
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-[#050816]">
              <span>Admin Auth &amp; 401 Guards</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> Active
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-[#050816]">
              <span>Payment Checkout Policy</span>
              <span className="text-slate-600 dark:text-slate-300 font-semibold">Disabled (No Payments)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-[#050816]">
              <span>Branding Logo Policy</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Single Navbar Emblem</span>
            </div>
          </div>
        );

      case 'recent_bookings':
        return (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-left border-b border-slate-200 dark:border-white/10">
                <tr>
                  {([
                    ['bookingRef', 'Reference'],
                    ['customerName', 'Customer'],
                    ['preferredDate', 'Slot Date'],
                    ['status', 'Status'],
                  ] as Array<[SortKey, string]>).map(([k, label]) => (
                    <th key={k} className="pb-2 pr-3 font-semibold">
                      <button
                        type="button"
                        onClick={() => handleSort(k)}
                        className="inline-flex items-center gap-1 hover:text-[#168BFF] cursor-pointer"
                      >
                        {label}
                        <ArrowUpDown className={`w-3 h-3 ${sortKey === k ? 'text-[#168BFF]' : 'opacity-40'}`} />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {sortedRecentBookings.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-5 text-center text-slate-500">
                      No bookings available yet.
                    </td>
                  </tr>
                ) : (
                  sortedRecentBookings.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#1769D2] dark:text-[#D6B36A] whitespace-nowrap">{b.bookingRef}</td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">{b.customerName}</td>
                      <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">{b.preferredDate} {b.preferredTime}</td>
                      <td className="py-2.5 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-[10px] font-semibold">
                          {b.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold">Customizable Overview</h2>
          <p className="text-[11px] text-slate-500">
            Drag cards (or use arrows) to reorder, resize Half/Full width, and collapse sections. Saved automatically for your admin account.
          </p>
        </div>
        <button
          type="button"
          onClick={resetLayout}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/20 hover:bg-slate-100 dark:hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Layout
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {widgets.map((widget, index) => {
          const isDragOver = dragOverId === widget.id && draggingId !== widget.id;
          return (
            <div
              key={widget.id}
              draggable
              onDragStart={() => setDraggingId(widget.id)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverId(widget.id);
              }}
              onDragLeave={() => setDragOverId((prev) => (prev === widget.id ? null : prev))}
              onDrop={(e) => {
                e.preventDefault();
                if (draggingId && draggingId !== widget.id) {
                  setWidgets((prev) => reorderWidgets(prev, draggingId, widget.id));
                }
                setDraggingId(null);
                setDragOverId(null);
              }}
              onDragEnd={() => {
                setDraggingId(null);
                setDragOverId(null);
              }}
              className={`rounded-2xl border bg-white dark:bg-[#0B1530] transition-all duration-200 ${
                widget.size === 'full' ? 'lg:col-span-2' : 'lg:col-span-1'
              } ${
                isDragOver
                  ? 'border-[#168BFF] ring-2 ring-[#168BFF]/30'
                  : 'border-slate-200 dark:border-white/10'
              } ${draggingId === widget.id ? 'opacity-60' : 'opacity-100'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 dark:border-white/5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <GripVertical className="w-4 h-4 text-slate-400 cursor-grab shrink-0" aria-hidden="true" />
                  <h3 className="font-display text-sm font-bold truncate">{widget.title}</h3>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => setWidgets((prev) => moveWidgetByDelta(prev, widget.id, -1))}
                    aria-label={`Move ${widget.title} up`}
                    className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === widgets.length - 1}
                    onClick={() => setWidgets((prev) => moveWidgetByDelta(prev, widget.id, 1))}
                    aria-label={`Move ${widget.title} down`}
                    className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setWidgets((prev) => toggleWidgetSize(prev, widget.id))}
                    aria-label={widget.size === 'full' ? `Shrink ${widget.title} to half width` : `Expand ${widget.title} to full width`}
                    className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer hidden lg:inline-flex"
                  >
                    {widget.size === 'full' ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWidgets((prev) => toggleWidgetCollapsed(prev, widget.id))}
                    aria-label={widget.collapsed ? `Expand ${widget.title}` : `Collapse ${widget.title}`}
                    aria-expanded={!widget.collapsed}
                    className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                  >
                    {widget.collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              {!widget.collapsed && (
                <div className="p-4 sm:p-5">
                  {renderWidgetBody(widget.id)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
