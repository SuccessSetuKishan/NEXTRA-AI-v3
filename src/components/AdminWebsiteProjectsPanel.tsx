import React, { useMemo, useState } from 'react';
import { Globe, Plus, CheckSquare, Square, Save, ExternalLink } from 'lucide-react';
import { adminFetchJson, type AdminAuthCtx } from '../lib/adminApi';
import { computeWebsiteProgress, WEBSITE_STATUSES } from '../utils/trackingAnalytics';
import type { BookingRecord, WebsiteProjectRecord, WebsiteTaskItem } from '../types';

interface AdminWebsiteProjectsPanelProps {
  authCtx: AdminAuthCtx;
  bookings: BookingRecord[];
  projects: WebsiteProjectRecord[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}

const DEFAULT_TASKS: WebsiteTaskItem[] = [
  { id: 'design', title: 'UI / Layout Design Approval', completed: false },
  { id: 'custom', title: 'Brand Colors, Fonts & Customization', completed: false },
  { id: 'anim', title: 'Animations & Motion Polish', completed: false },
  { id: 'mobile', title: 'Mobile & Tablet Responsiveness', completed: false },
  { id: 'testing', title: 'QA Testing & Performance Check', completed: false },
  { id: 'deploy', title: 'SSL Deployment & Launch', completed: false },
];

export const AdminWebsiteProjectsPanel: React.FC<AdminWebsiteProjectsPanelProps> = ({
  authCtx,
  bookings,
  projects,
  onRefresh,
  onNotify,
}) => {
  const [selectedRef, setSelectedRef] = useState<string>('');
  const [status, setStatus] = useState<WebsiteProjectRecord['status']>('Setup Pending');
  const [version, setVersion] = useState('v1.0.0');
  const [previewUrl, setPreviewUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [tasks, setTasks] = useState<WebsiteTaskItem[]>(DEFAULT_TASKS);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [saving, setSaving] = useState(false);

  const projectMap = useMemo(() => {
    const map = new Map<string, WebsiteProjectRecord>();
    for (const p of projects) {
      if (p.bookingRef) map.set(p.bookingRef, p);
    }
    return map;
  }, [projects]);

  const activeBooking = useMemo(
    () => bookings.find((b) => b.bookingRef === selectedRef) || null,
    [bookings, selectedRef],
  );

  const openEditor = (bk: BookingRecord) => {
    setSelectedRef(bk.bookingRef);
    const existing = projectMap.get(bk.bookingRef);
    setStatus(existing?.status || (bk.status === 'Completed' ? 'Published' : 'Setup Pending'));
    setVersion(existing?.version || 'v1.0.0');
    setPreviewUrl(existing?.previewUrl || bk.previewUrl || '');
    setLiveUrl(existing?.liveUrl || bk.previewUrl || '');
    setSourceUrl(existing?.sourceUrl || bk.sourceUrl || '');
    setTasks(existing?.tasks && existing.tasks.length > 0 ? existing.tasks : DEFAULT_TASKS.map((t) => ({ ...t })));
  };

  const progress = computeWebsiteProgress(tasks);

  const handleAddTask = () => {
    const title = newTaskTitle.trim();
    if (!title) return;
    setTasks((prev) => [...prev, { id: `t_${Date.now()}`, title, completed: false }]);
    setNewTaskTitle('');
  };

  const handleSave = async () => {
    if (!activeBooking) return;
    setSaving(true);
    const res = await adminFetchJson('/api/admin/websites/update', authCtx, {
      method: 'POST',
      body: JSON.stringify({
        id: activeBooking.bookingRef,
        bookingRef: activeBooking.bookingRef,
        userId: activeBooking.userId,
        userEmail: activeBooking.customerEmail,
        websiteName: activeBooking.websiteName,
        status,
        version,
        previewUrl,
        liveUrl,
        sourceUrl,
        tasks,
        appliedCustomizations: activeBooking.selectedFeatures || [],
        appliedAnimations: [activeBooking.animationLevel || 'balanced', activeBooking.designTone || 'modern'],
      }),
    });
    setSaving(false);
    if (!res.ok) {
      onNotify(res.error || 'Could not update website tracking project.');
      return;
    }
    onNotify(`Updated ${activeBooking.websiteName} (${progress}% complete). User notified!`);
    onRefresh();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#168BFF]" /> Customer Website Projects ({bookings.length})
        </h3>
        <div className="space-y-2 max-h-[560px] overflow-y-auto nx-sidebar-scroll pr-1">
          {bookings.map((bk) => {
            const p = projectMap.get(bk.bookingRef);
            const pct = p ? p.progress : bk.projectProgress ?? 0;
            const active = bk.bookingRef === selectedRef;
            return (
              <button
                key={bk.bookingRef}
                type="button"
                onClick={() => openEditor(bk)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#168BFF]/10 border-[#168BFF]'
                    : 'bg-white dark:bg-[#0B1530] border-slate-200 dark:border-white/10 hover:border-[#168BFF]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {bk.websiteName || 'Custom Website'}
                  </span>
                  <span className="text-[10px] font-bold text-[#1769D2] dark:text-[#4DA6FF] tabular-nums">
                    {pct}%
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                  {bk.bookingRef} · {bk.customerName}
                </p>
                <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#168BFF] to-[#793CFF]"
                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  {p?.status || 'Setup Pending'} · {p?.version || 'v1.0.0'}
                </p>
              </button>
            );
          })}
          {bookings.length === 0 && (
            <p className="text-xs text-slate-400 p-4 rounded-xl border border-dashed border-slate-300 dark:border-white/15">
              No bookings yet. Customer website projects appear automatically once a booking is placed.
            </p>
          )}
        </div>
      </div>

      <div className="lg:col-span-7">
        {!activeBooking ? (
          <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1530] text-center text-xs text-slate-500">
            Select a customer booking on the left to manage its live tracking status, task checklist, version, and preview/live URLs.
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-white/10">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {activeBooking.websiteName}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {activeBooking.bookingRef} · {activeBooking.customerEmail}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase text-slate-400">Task Progress</p>
                <p className="font-display text-xl font-extrabold text-[#1769D2] dark:text-[#4DA6FF] tabular-nums">
                  {progress}%
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Website Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as WebsiteProjectRecord['status'])}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                >
                  {WEBSITE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Version</label>
                <input
                  type="text"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Preview URL</label>
                <input
                  type="url"
                  value={previewUrl}
                  onChange={(e) => setPreviewUrl(e.target.value)}
                  placeholder="https://staging.example.com"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Live Published URL</label>
                <input
                  type="url"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  placeholder="https://customer.com"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Development Tasks (progress calculates automatically from checked tasks)
              </p>
              <div className="space-y-1.5">
                {tasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      setTasks((prev) =>
                        prev.map((x) => (x.id === t.id ? { ...x, completed: !x.completed } : x)),
                      )
                    }
                    className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10 flex items-center gap-2.5 text-left text-xs cursor-pointer hover:border-[#168BFF]/50"
                  >
                    {t.completed ? (
                      <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className={t.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}>
                      {t.title}
                    </span>
                  </button>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add custom task..."
                  className="flex-1 px-3 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                />
                <button
                  type="button"
                  onClick={handleAddTask}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-200 dark:bg-white/10 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
              {liveUrl ? (
                <a
                  href={liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-emerald-500 inline-flex items-center gap-1 hover:underline"
                >
                  Open Live Site <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <span className="text-[11px] text-slate-400">Dual email &amp; notification sent on save</span>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#168BFF] to-[#793CFF] hover:brightness-110 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save & Notify Customer'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
