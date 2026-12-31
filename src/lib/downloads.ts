import { getAccessToken, type AppUser } from './firebase';
import type { BookingRecord, CustomAdminSessionInfo } from '../types';

export interface DownloadAuthContext {
  user?: AppUser | null;
  customAdminToken?: string | null;
  customAdminSession?: CustomAdminSessionInfo | null;
}

async function buildAuthHeaders(authCtx: DownloadAuthContext): Promise<HeadersInit> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const adminToken = authCtx.customAdminToken || authCtx.customAdminSession?.token;
  if (adminToken) {
    headers.Authorization = `Bearer ${adminToken}`;
  } else if (authCtx.user) {
    const token = await getAccessToken(authCtx.user);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadBookingPdf(booking: BookingRecord, authCtx: DownloadAuthContext): Promise<{ ok: boolean; error?: string }> {
  try {
    const headers = await buildAuthHeaders(authCtx);
    const res = await fetch('/api/bookings/pdf', {
      method: 'POST',
      headers,
      body: JSON.stringify({ booking }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return { ok: false, error: errData.error || `PDF download failed (${res.status})` };
    }
    const blob = await res.blob();
    triggerBlobDownload(blob, `NEXTRA-Booking-${booking.bookingRef}.pdf`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'PDF download failed.' };
  }
}

export async function downloadAdminExcelReport(
  payload: { bookings: BookingRecord[]; reviews?: unknown[]; enquiries?: unknown[]; filterLabel?: string },
  authCtx: DownloadAuthContext,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const headers = await buildAuthHeaders(authCtx);
    const res = await fetch('/api/reports/excel', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return { ok: false, error: errData.error || `Excel export failed (${res.status})` };
    }
    const blob = await res.blob();
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerBlobDownload(blob, `NEXTRA-AI-Report-${dateStamp}.xlsx`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Excel export failed.' };
  }
}

export async function downloadAdminPdfReport(
  payload: { bookings: BookingRecord[]; reviews?: unknown[]; enquiries?: unknown[]; filterLabel?: string },
  authCtx: DownloadAuthContext,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const headers = await buildAuthHeaders(authCtx);
    const res = await fetch('/api/reports/pdf', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return { ok: false, error: errData.error || `PDF export failed (${res.status})` };
    }
    const blob = await res.blob();
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerBlobDownload(blob, `NEXTRA-AI-Report-${dateStamp}.pdf`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'PDF export failed.' };
  }
}

export async function downloadAdminReport(
  format: 'excel' | 'pdf',
  bookings: BookingRecord[],
  filterLabel: string,
  authCtx: DownloadAuthContext,
): Promise<{ ok: boolean; error?: string }> {
  if (format === 'excel') {
    return downloadAdminExcelReport({ bookings, filterLabel }, authCtx);
  }
  return downloadAdminPdfReport({ bookings, filterLabel }, authCtx);
}
