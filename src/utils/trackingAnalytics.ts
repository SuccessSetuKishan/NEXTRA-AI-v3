import type { BookingRecord, BookingHistoryEntry, WebsiteTaskItem, WebsiteProjectRecord } from '../types';

export type ExtendedBookingStatus =
  | 'Submitted'
  | 'Received'
  | 'Pending'
  | 'Under Review'
  | 'Processing'
  | 'Approved'
  | 'Work Started'
  | 'Work In Progress'
  | 'In Progress'
  | 'Waiting for Customer'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled';

export type WebsiteStatus =
  | 'Website Created'
  | 'Setup Pending'
  | 'Design Stage'
  | 'Customization In Progress'
  | 'Development In Progress'
  | 'Testing Stage'
  | 'Review Stage'
  | 'Ready To Launch'
  | 'Published'
  | 'Live'
  | 'Paused'
  | 'Rejected';

export const BOOKING_TIMELINE_STAGES: string[] = [
  'Submitted',
  'Pending',
  'Under Review',
  'Approved',
  'Work In Progress',
  'Completed',
];

export const EXTENDED_BOOKING_STATUSES: ExtendedBookingStatus[] = [
  'Submitted',
  'Received',
  'Pending',
  'Under Review',
  'Processing',
  'Approved',
  'Work Started',
  'Work In Progress',
  'In Progress',
  'Waiting for Customer',
  'Completed',
  'Rejected',
  'Cancelled',
];

export const WEBSITE_STATUSES: WebsiteStatus[] = [
  'Website Created',
  'Setup Pending',
  'Design Stage',
  'Customization In Progress',
  'Development In Progress',
  'Testing Stage',
  'Review Stage',
  'Ready To Launch',
  'Published',
  'Live',
  'Paused',
  'Rejected',
];

// Normalized bucket so legacy & Module P statuses never double-count
export type BookingBucket =
  | 'completed'
  | 'processing'
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'cancelled';

export function normalizeBookingBucket(status: string | undefined): BookingBucket {
  const s = String(status || 'Pending').trim().toLowerCase();
  if (s === 'completed') return 'completed';
  if (s === 'cancelled' || s === 'canceled') return 'cancelled';
  if (s === 'rejected') return 'rejected';
  if (s === 'approved' || s === 'confirmed') return 'approved';
  if (
    s === 'processing' ||
    s === 'in progress' ||
    s === 'work started' ||
    s === 'work in progress' ||
    s === 'under review' ||
    s === 'waiting for customer'
  ) {
    return 'processing';
  }
  return 'pending';
}

export function normalizeWebsiteBucket(
  status: string | undefined,
  bookingStatus?: string,
  hasPreviewUrl?: boolean,
): 'published' | 'under_development' | 'pending' | 'completed' {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'published' || s === 'live') return 'published';
  if (s === 'ready to launch') return 'completed';
  if (
    s === 'design stage' ||
    s === 'customization in progress' ||
    s === 'development in progress' ||
    s === 'testing stage' ||
    s === 'review stage'
  ) {
    return 'under_development';
  }
  if (s === 'setup pending' || s === 'website created' || s === 'paused' || s === 'rejected') {
    return 'pending';
  }
  // Fallback derived honestly from booking record when no separate websiteProject doc exists
  const b = normalizeBookingBucket(bookingStatus);
  if (b === 'completed' && hasPreviewUrl) return 'published';
  if (b === 'completed') return 'completed';
  if (b === 'processing' || b === 'approved') return 'under_development';
  return 'pending';
}

const VALID_TRANSITIONS: Record<string, string[]> = {
  Submitted: ['Received', 'Pending', 'Under Review', 'Processing', 'Approved', 'Rejected', 'Cancelled'],
  Received: ['Pending', 'Under Review', 'Processing', 'Approved', 'Rejected', 'Cancelled'],
  Pending: ['Received', 'Under Review', 'Processing', 'Approved', 'In Progress', 'Work Started', 'Waiting for Customer', 'Completed', 'Rejected', 'Cancelled'],
  'Under Review': ['Pending', 'Processing', 'Approved', 'In Progress', 'Work Started', 'Waiting for Customer', 'Completed', 'Rejected', 'Cancelled'],
  Processing: ['Approved', 'Work Started', 'Work In Progress', 'In Progress', 'Waiting for Customer', 'Completed', 'Rejected', 'Cancelled'],
  Approved: ['Processing', 'Work Started', 'Work In Progress', 'In Progress', 'Waiting for Customer', 'Completed', 'Cancelled'],
  'Work Started': ['Work In Progress', 'In Progress', 'Waiting for Customer', 'Completed', 'Cancelled'],
  'Work In Progress': ['Waiting for Customer', 'Completed', 'Cancelled', 'Approved'],
  'In Progress': ['Work In Progress', 'Waiting for Customer', 'Completed', 'Cancelled', 'Approved'],
  'Waiting for Customer': ['Pending', 'Under Review', 'Processing', 'In Progress', 'Work In Progress', 'Approved', 'Completed', 'Rejected', 'Cancelled'],
  Completed: ['Completed', 'Work In Progress', 'In Progress'],
  Rejected: ['Pending', 'Under Review'],
  Cancelled: ['Pending', 'Cancelled'],
};

export function canTransitionBookingStatus(fromStatus: string | undefined, toStatus: string): boolean {
  const from = String(fromStatus || 'Pending').trim();
  const to = String(toStatus || '').trim();
  if (!to) return false;
  if (from === to) return true;
  const allowed = VALID_TRANSITIONS[from];
  if (!allowed) {
    // Allow transitions from unknown legacy statuses into standard statuses
    return EXTENDED_BOOKING_STATUSES.includes(to as ExtendedBookingStatus);
  }
  return allowed.includes(to);
}

export interface UserDashboardStats {
  totalBookings: number;
  completedBookings: number;
  processingBookings: number;
  pendingBookings: number;
  approvedBookings: number;
  rejectedBookings: number;
  cancelledBookings: number;
  totalWebsites: number;
  publishedWebsites: number;
  underDevelopmentWebsites: number;
  pendingWebsites: number;
  completedWebsites: number;
}

export function computeUserDashboardStats(
  bookings: BookingRecord[],
  websiteProjects: WebsiteProjectRecord[] = [],
): UserDashboardStats {
  const stats: UserDashboardStats = {
    totalBookings: bookings.length,
    completedBookings: 0,
    processingBookings: 0,
    pendingBookings: 0,
    approvedBookings: 0,
    rejectedBookings: 0,
    cancelledBookings: 0,
    totalWebsites: 0,
    publishedWebsites: 0,
    underDevelopmentWebsites: 0,
    pendingWebsites: 0,
    completedWebsites: 0,
  };

  const projectByBookingRef = new Map<string, WebsiteProjectRecord>();
  for (const proj of websiteProjects) {
    if (proj.bookingRef) projectByBookingRef.set(proj.bookingRef, proj);
  }

  for (const bk of bookings) {
    const bucket = normalizeBookingBucket(bk.status);
    if (bucket === 'completed') stats.completedBookings += 1;
    else if (bucket === 'processing') stats.processingBookings += 1;
    else if (bucket === 'approved') stats.approvedBookings += 1;
    else if (bucket === 'rejected') stats.rejectedBookings += 1;
    else if (bucket === 'cancelled') stats.cancelledBookings += 1;
    else stats.pendingBookings += 1;

    // Count website projects honestly (exclude cancelled/rejected bookings unless a project record exists)
    const linked = projectByBookingRef.get(bk.bookingRef);
    if (linked || (bucket !== 'cancelled' && bucket !== 'rejected')) {
      stats.totalWebsites += 1;
      const wBucket = normalizeWebsiteBucket(linked?.status, bk.status, Boolean(linked?.liveUrl || bk.previewUrl));
      if (wBucket === 'published') stats.publishedWebsites += 1;
      else if (wBucket === 'completed') stats.completedWebsites += 1;
      else if (wBucket === 'under_development') stats.underDevelopmentWebsites += 1;
      else stats.pendingWebsites += 1;
    }
  }

  // Include standalone websiteProjects not linked to a booking
  for (const proj of websiteProjects) {
    if (!proj.bookingRef || !bookings.some((b) => b.bookingRef === proj.bookingRef)) {
      stats.totalWebsites += 1;
      const wBucket = normalizeWebsiteBucket(proj.status, undefined, Boolean(proj.liveUrl));
      if (wBucket === 'published') stats.publishedWebsites += 1;
      else if (wBucket === 'completed') stats.completedWebsites += 1;
      else if (wBucket === 'under_development') stats.underDevelopmentWebsites += 1;
      else stats.pendingWebsites += 1;
    }
  }

  return stats;
}

export function computeWebsiteProgress(tasks: WebsiteTaskItem[] | undefined): number {
  if (!Array.isArray(tasks) || tasks.length === 0) return 0;
  const completed = tasks.filter((t) => t.completed === true).length;
  return Math.round((completed / tasks.length) * 100);
}

export function parseTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const ms = Date.parse(val);
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (typeof obj.toDate === 'function') {
      try {
        return (obj.toDate as () => Date)().getTime();
      } catch {
        return 0;
      }
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      return obj.seconds * 1000;
    }
  }
  return 0;
}

export type AnalyticsRange = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface AnalyticsBucketPoint {
  label: string;
  key: string;
  total: number;
  completed: number;
  pending: number;
  approved: number;
  rejected: number;
  processing: number;
  cancelled: number;
}

export interface BookingAnalyticsSummary {
  range: AnalyticsRange;
  total: number;
  completed: number;
  pending: number;
  processing: number;
  approved: number;
  rejected: number;
  cancelled: number;
  completionRate: number;
  approvalRate: number;
  cancellationRate: number;
  series: AnalyticsBucketPoint[];
}

export function getBookingDateMs(bk: BookingRecord): number {
  const created = parseTimestampMs(bk.createdAt);
  if (created > 0) return created;
  if (bk.preferredDate && /^\d{4}-\d{2}-\d{2}$/.test(bk.preferredDate)) {
    const ms = Date.parse(`${bk.preferredDate}T00:00:00Z`);
    if (Number.isFinite(ms)) return ms;
  }
  return 0;
}

function getIsoWeekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function computeBookingAnalytics(
  bookings: BookingRecord[],
  range: AnalyticsRange,
): BookingAnalyticsSummary {
  const bucketMap = new Map<string, AnalyticsBucketPoint>();
  const summary: BookingAnalyticsSummary = {
    range,
    total: bookings.length,
    completed: 0,
    pending: 0,
    processing: 0,
    approved: 0,
    rejected: 0,
    cancelled: 0,
    completionRate: 0,
    approvalRate: 0,
    cancellationRate: 0,
    series: [],
  };

  for (const bk of bookings) {
    const statusBucket = normalizeBookingBucket(bk.status);
    summary[statusBucket] += 1;

    const ms = getBookingDateMs(bk);
    const d = ms > 0 ? new Date(ms) : null;
    let key = 'Unknown';
    let label = 'Unknown';
    if (d) {
      if (range === 'daily') {
        key = d.toISOString().slice(0, 10);
        label = key.slice(5);
      } else if (range === 'weekly') {
        key = getIsoWeekKey(d);
        label = key;
      } else if (range === 'monthly') {
        key = d.toISOString().slice(0, 7);
        label = d.toLocaleString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
      } else {
        key = String(d.getUTCFullYear());
        label = key;
      }
    }

    let point = bucketMap.get(key);
    if (!point) {
      point = {
        key,
        label,
        total: 0,
        completed: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        processing: 0,
        cancelled: 0,
      };
      bucketMap.set(key, point);
    }
    point.total += 1;
    point[statusBucket] += 1;
  }

  if (summary.total > 0) {
    summary.completionRate = Math.round((summary.completed / summary.total) * 100);
    summary.approvalRate = Math.round(((summary.approved + summary.completed + summary.processing) / summary.total) * 100);
    summary.cancellationRate = Math.round((summary.cancelled / summary.total) * 100);
  }

  summary.series = Array.from(bucketMap.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(-12);

  return summary;
}

export function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '').replace(/\r?\n/g, ' ');
  // Guard against spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildUserBookingsCsv(bookings: BookingRecord[]): string {
  const headers = [
    'Booking Reference',
    'Website Name',
    'Category',
    'Template',
    'Preferred Date',
    'Preferred Time',
    'Status',
    'Progress (%)',
    'Estimated Delivery',
    'Live Preview URL',
    'Owner Remarks',
  ];
  const rows = bookings.map((b) => [
    b.bookingRef,
    b.websiteName,
    b.categoryName || b.categoryId,
    b.templateName || b.templateId,
    b.preferredDate,
    b.preferredTime,
    b.status,
    String(b.projectProgress ?? 0),
    b.estimatedDeliveryDate || '',
    b.previewUrl || '',
    b.ownerNotes || '',
  ]);
  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export interface TimelineStepView {
  label: string;
  state: 'done' | 'current' | 'upcoming' | 'stopped';
  detail?: string;
}

export function buildBookingTimeline(
  booking: BookingRecord,
  history: BookingHistoryEntry[] = [],
): TimelineStepView[] {
  const bucket = normalizeBookingBucket(booking.status);
  if (bucket === 'cancelled' || bucket === 'rejected') {
    return [
      { label: 'Submitted', state: 'done' },
      { label: 'Under Review', state: 'done' },
      {
        label: bucket === 'cancelled' ? 'Cancelled' : 'Rejected',
        state: 'stopped',
        detail: booking.cancellationReason || booking.ownerNotes || undefined,
      },
    ];
  }

  let currentIdx = 1;
  const s = String(booking.status || 'Pending').toLowerCase();
  if (s === 'submitted' || s === 'received') currentIdx = 0;
  else if (s === 'pending') currentIdx = 1;
  else if (s === 'under review' || s === 'waiting for customer') currentIdx = 2;
  else if (s === 'approved' || s === 'confirmed') currentIdx = 3;
  else if (s === 'processing' || s === 'work started' || s === 'work in progress' || s === 'in progress') currentIdx = 4;
  else if (s === 'completed') currentIdx = 5;

  const historyByStatus = new Map<string, BookingHistoryEntry>();
  for (const h of history) {
    if (h.status) historyByStatus.set(h.status.toLowerCase(), h);
  }

  return BOOKING_TIMELINE_STAGES.map((label, idx) => {
    const entry = historyByStatus.get(label.toLowerCase());
    const state: TimelineStepView['state'] =
      idx < currentIdx ? 'done' : idx === currentIdx ? (currentIdx === 5 ? 'done' : 'current') : 'upcoming';
    return {
      label,
      state,
      detail: entry?.note || (idx === currentIdx ? booking.ownerNotes : undefined),
    };
  });
}
