import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBookingTimeline,
  buildUserBookingsCsv,
  canTransitionBookingStatus,
  computeBookingAnalytics,
  computeUserDashboardStats,
  computeWebsiteProgress,
  escapeCsvCell,
  normalizeBookingBucket,
} from './trackingAnalytics';
import type { BookingRecord, WebsiteProjectRecord } from '../types';

function makeBooking(partial: Partial<BookingRecord>): BookingRecord {
  return {
    bookingRef: 'NX-2026-000001',
    userId: 'u1',
    customerName: 'Test User',
    customerEmail: 'test@example.com',
    mobile: '9999999999',
    whatsapp: '9999999999',
    websiteName: 'Test Site',
    categoryId: 'business',
    templateId: 'BUS-001',
    preferredDate: '2026-12-20',
    preferredTime: '11:00 AM',
    slotKey: '2026-12-20__1100AM',
    status: 'Pending',
    ...partial,
  };
}

test('normalizeBookingBucket classifies legacy and extended statuses cleanly without double counting', () => {
  assert.equal(normalizeBookingBucket('Pending'), 'pending');
  assert.equal(normalizeBookingBucket('Submitted'), 'pending');
  assert.equal(normalizeBookingBucket('Received'), 'pending');
  assert.equal(normalizeBookingBucket('Under Review'), 'processing');
  assert.equal(normalizeBookingBucket('In Progress'), 'processing');
  assert.equal(normalizeBookingBucket('Work Started'), 'processing');
  assert.equal(normalizeBookingBucket('Work In Progress'), 'processing');
  assert.equal(normalizeBookingBucket('Processing'), 'processing');
  assert.equal(normalizeBookingBucket('Approved'), 'approved');
  assert.equal(normalizeBookingBucket('Completed'), 'completed');
  assert.equal(normalizeBookingBucket('Rejected'), 'rejected');
  assert.equal(normalizeBookingBucket('Cancelled'), 'cancelled');
});

test('computeUserDashboardStats returns exact mutually exclusive booking & website counts', () => {
  const bookings: BookingRecord[] = [
    makeBooking({ bookingRef: 'NX-2026-000001', status: 'Pending' }),
    makeBooking({ bookingRef: 'NX-2026-000002', status: 'Approved' }),
    makeBooking({ bookingRef: 'NX-2026-000003', status: 'In Progress' }),
    makeBooking({ bookingRef: 'NX-2026-000004', status: 'Completed', previewUrl: 'https://example.com' }),
    makeBooking({ bookingRef: 'NX-2026-000005', status: 'Cancelled' }),
    makeBooking({ bookingRef: 'NX-2026-000006', status: 'Rejected' as BookingRecord['status'] }),
  ];
  const projects: WebsiteProjectRecord[] = [
    {
      id: 'p1',
      bookingRef: 'NX-2026-000003',
      userId: 'u1',
      websiteName: 'Site 3',
      status: 'Development In Progress',
      progress: 50,
      version: 'v0.5',
      tasks: [
        { id: 't1', title: 'Setup', completed: true },
        { id: 't2', title: 'Deploy', completed: false },
      ],
    },
  ];
  const stats = computeUserDashboardStats(bookings, projects);
  assert.equal(stats.totalBookings, 6);
  assert.equal(stats.pendingBookings, 1);
  assert.equal(stats.approvedBookings, 1);
  assert.equal(stats.processingBookings, 1);
  assert.equal(stats.completedBookings, 1);
  assert.equal(stats.cancelledBookings, 1);
  assert.equal(stats.rejectedBookings, 1);
  assert.equal(
    stats.pendingBookings +
      stats.approvedBookings +
      stats.processingBookings +
      stats.completedBookings +
      stats.cancelledBookings +
      stats.rejectedBookings,
    stats.totalBookings,
  );
  assert.equal(stats.totalWebsites, 4);
  assert.equal(stats.publishedWebsites, 1);
  assert.equal(stats.underDevelopmentWebsites, 2);
  assert.equal(stats.pendingWebsites, 1);
});

test('computeWebsiteProgress computes true task completion percentage', () => {
  assert.equal(computeWebsiteProgress([]), 0);
  assert.equal(
    computeWebsiteProgress([
      { id: '1', title: 'A', completed: true },
      { id: '2', title: 'B', completed: true },
      { id: '3', title: 'C', completed: false },
      { id: '4', title: 'D', completed: false },
    ]),
    50,
  );
  assert.equal(
    computeWebsiteProgress([
      { id: '1', title: 'A', completed: true },
      { id: '2', title: 'B', completed: true },
    ]),
    100,
  );
});

test('canTransitionBookingStatus enforces valid transitions', () => {
  assert.equal(canTransitionBookingStatus('Pending', 'Approved'), true);
  assert.equal(canTransitionBookingStatus('Completed', 'Cancelled'), false);
  assert.equal(canTransitionBookingStatus('Approved', 'Work In Progress'), true);
  assert.equal(canTransitionBookingStatus('Pending', 'Pending'), true);
  assert.equal(canTransitionBookingStatus('Cancelled', 'Completed'), false);
});

test('computeBookingAnalytics aggregates buckets and completion rates accurately', () => {
  const bookings: BookingRecord[] = [
    makeBooking({ preferredDate: '2026-11-01', status: 'Completed' }),
    makeBooking({ preferredDate: '2026-11-15', status: 'Pending' }),
    makeBooking({ preferredDate: '2026-12-01', status: 'Cancelled' }),
    makeBooking({ preferredDate: '2026-12-05', status: 'Approved' }),
  ];
  const monthly = computeBookingAnalytics(bookings, 'monthly');
  assert.equal(monthly.total, 4);
  assert.equal(monthly.completed, 1);
  assert.equal(monthly.completionRate, 25);
  assert.equal(monthly.cancellationRate, 25);
  assert.equal(monthly.series.length, 2);
});

test('escapeCsvCell and buildUserBookingsCsv neutralize formula injection', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeCsvCell('hello, world'), '"hello, world"');
  const csv = buildUserBookingsCsv([
    makeBooking({ websiteName: '=IMPORTXML("bad")', ownerNotes: 'Ready, great' }),
  ]);
  assert.match(csv, /'=IMPORTXML/);
  assert.match(csv, /"Ready, great"/);
});

test('buildBookingTimeline handles active and cancelled/rejected bookings', () => {
  const active = buildBookingTimeline(makeBooking({ status: 'Approved' }));
  assert.equal(active[3].state, 'current');
  assert.equal(active[0].state, 'done');
  assert.equal(active[5].state, 'upcoming');

  const stopped = buildBookingTimeline(makeBooking({ status: 'Cancelled', cancellationReason: 'Changed plan' }));
  assert.equal(stopped[2].label, 'Cancelled');
  assert.equal(stopped[2].state, 'stopped');
  assert.equal(stopped[2].detail, 'Changed plan');
});
