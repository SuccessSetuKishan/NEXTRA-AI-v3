export type AdminWidgetId =
  | 'kpi_summary'
  | 'pipeline_chart'
  | 'activity_timeline'
  | 'recent_bookings'
  | 'quick_ops'
  | 'platform_health';

export type WidgetSize = 'half' | 'full';

export interface AdminWidgetConfig {
  id: AdminWidgetId;
  title: string;
  size: WidgetSize;
  collapsed: boolean;
}

export const DEFAULT_ADMIN_WIDGETS: AdminWidgetConfig[] = [
  { id: 'kpi_summary', title: 'Key Metrics Overview', size: 'full', collapsed: false },
  { id: 'pipeline_chart', title: 'Booking Pipeline Breakdown', size: 'half', collapsed: false },
  { id: 'quick_ops', title: 'Quick Actions & Status', size: 'half', collapsed: false },
  { id: 'activity_timeline', title: 'Live Activity Timeline', size: 'half', collapsed: false },
  { id: 'platform_health', title: 'Runtime & Security Pulse', size: 'half', collapsed: false },
  { id: 'recent_bookings', title: 'Recent Bookings (Sortable)', size: 'full', collapsed: false },
];

export function getLayoutStorageKey(email?: string | null): string {
  const safe = (email || 'owner').trim().toLowerCase().replace(/[^a-z0-9@._-]/g, '_');
  return `nextra_admin_layout_v1_${safe}`;
}

export function mergeSavedLayout(raw: unknown): AdminWidgetConfig[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_ADMIN_WIDGETS.map((w) => ({ ...w }));
  }
  const byId = new Map<AdminWidgetId, AdminWidgetConfig>(
    DEFAULT_ADMIN_WIDGETS.map((w) => [w.id, { ...w }]),
  );
  const ordered: AdminWidgetConfig[] = [];
  const seen = new Set<AdminWidgetId>();

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<AdminWidgetConfig>;
    if (!candidate.id || !byId.has(candidate.id as AdminWidgetId) || seen.has(candidate.id as AdminWidgetId)) {
      continue;
    }
    const base = byId.get(candidate.id as AdminWidgetId)!;
    const size: WidgetSize = candidate.size === 'half' || candidate.size === 'full' ? candidate.size : base.size;
    ordered.push({
      id: base.id,
      title: base.title,
      size,
      collapsed: Boolean(candidate.collapsed),
    });
    seen.add(base.id);
  }

  for (const def of DEFAULT_ADMIN_WIDGETS) {
    if (!seen.has(def.id)) {
      ordered.push({ ...def });
    }
  }
  return ordered;
}

export function reorderWidgets(
  widgets: AdminWidgetConfig[],
  fromId: AdminWidgetId,
  toId: AdminWidgetId,
): AdminWidgetConfig[] {
  if (fromId === toId) return widgets;
  const fromIdx = widgets.findIndex((w) => w.id === fromId);
  const toIdx = widgets.findIndex((w) => w.id === toId);
  if (fromIdx === -1 || toIdx === -1) return widgets;
  const next = widgets.slice();
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function moveWidgetByDelta(
  widgets: AdminWidgetConfig[],
  id: AdminWidgetId,
  delta: -1 | 1,
): AdminWidgetConfig[] {
  const idx = widgets.findIndex((w) => w.id === id);
  const target = idx + delta;
  if (idx === -1 || target < 0 || target >= widgets.length) return widgets;
  const next = widgets.slice();
  const [item] = next.splice(idx, 1);
  next.splice(target, 0, item);
  return next;
}

export function toggleWidgetSize(
  widgets: AdminWidgetConfig[],
  id: AdminWidgetId,
): AdminWidgetConfig[] {
  return widgets.map((w) => (w.id === id ? { ...w, size: w.size === 'full' ? 'half' : 'full' } : w));
}

export function toggleWidgetCollapsed(
  widgets: AdminWidgetConfig[],
  id: AdminWidgetId,
): AdminWidgetConfig[] {
  return widgets.map((w) => (w.id === id ? { ...w, collapsed: !w.collapsed } : w));
}
