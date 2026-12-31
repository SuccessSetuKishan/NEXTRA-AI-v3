import {
  doc,
  runTransaction,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import type { Auth } from 'firebase/auth';
import { db as defaultDb, auth as defaultAuth, handleFirestoreError, OperationType } from '../lib/firebase';

export interface CreateBookingInput {
  preferredDate: string; // YYYY-MM-DD
  preferredTime: string; // e.g., "04:00 PM"
  timezone?: string;
  fullName: string;
  email: string;
  phone: string;
  whatsapp?: string;
  address?: string;
  city?: string;
  state?: string;
  pinCode?: string;
  country?: string;
  websiteName?: string;
  businessName?: string;
  brandTagline?: string;
  domainPref?: string;
  categoryId?: string;
  categoryName?: string;
  templateId?: string;
  templateName?: string;
  themePref?: string;
  primaryColor?: string;
  secondaryColor?: string;
  typography?: string;
  layoutStyle?: string;
  headerStyle?: string;
  buttonStyle?: string;
  footerNote?: string;
  sectionOrder?: string[];
  animationLevel?: string;
  designTone?: string;
  selectedPages?: string[];
  selectedFeatures?: string[];
  estimatedDaysMin?: number;
  estimatedDaysMax?: number;
  estimatedDeliveryDate?: string;
  projectProgress?: number;
  source?: 'web_form' | 'chatbot' | 'admin';
  notes?: string;
  specialRequirements?: string;
  locationPermission?: string;
  latitude?: number;
  longitude?: number;
  locationUpdatedAt?: string;
}

export interface CreateBookingResult {
  bookingId: string;
  bookingRef: string;
  slotKey: string;
  userId: string;
  preferredDate: string;
  preferredTime: string;
  status: string;
  sequenceNumber: number;
}

export class BookingTransactionError extends Error {
  code: string;
  originalError?: unknown;

  constructor(code: string, message: string, originalError?: unknown) {
    super(message);
    this.name = 'BookingTransactionError';
    this.code = code;
    this.originalError = originalError;
  }
}

export function buildSlotKey(preferredDate: string, preferredTime: string): string {
  const cleanDate = preferredDate.trim().replace(/[^0-9-]/g, '');
  const cleanTime = preferredTime.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '');
  return `${cleanDate}__${cleanTime}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function clampStr(value: unknown, maxLen: number): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function sanitizeStrArray(arr: unknown, maxSize: number): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim().slice(0, 80))
    .slice(0, maxSize);
}

export function mapBookingError(err: unknown): BookingTransactionError {
  if (err instanceof BookingTransactionError) return err;

  const rawCode =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMessage =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: unknown }).message || '')
      : err instanceof Error
        ? err.message
        : String(err || 'Unknown booking error');

  const lower = `${rawCode} ${rawMessage}`.toLowerCase();

  if (lower.includes('slot-conflict') || lower.includes('slot_taken') || lower.includes('already reserved')) {
    return new BookingTransactionError(
      'slot-conflict',
      'This date and time slot is already reserved. Please select another available slot.',
      err,
    );
  }
  if (lower.includes('unauthenticated') || lower.includes('auth-required')) {
    return new BookingTransactionError(
      'auth-required',
      'Please sign in with Google or Email before confirming your booking.',
      err,
    );
  }
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return new BookingTransactionError(
      'permission-denied',
      'Booking was blocked by Firestore security rules. Please make sure you are signed in and every field is valid.',
      err,
    );
  }
  if (lower.includes('failed-precondition') || lower.includes('aborted')) {
    return new BookingTransactionError(
      'aborted',
      'Another booking happened at the exact same moment. Please try confirming again.',
      err,
    );
  }
  return new BookingTransactionError(rawCode || 'unknown', rawMessage, err);
}

/**
 * Atomic booking creation:
 * - Primary path: authenticated POST /api/bookings/create (Firebase ID token verified server-side,
 *   executed in a single atomic Admin Firestore transaction checking slotLocks, counters/bookings,
 *   bookings, and bookingLookup so users never hit client-side multi-doc rules denials).
 * - Fallback path (only when server returns 503 admin-unconfigured): client-side Firestore runTransaction.
 */
export async function createBookingTransaction(
  input: CreateBookingInput,
  db: Firestore = defaultDb,
  auth: Auth = defaultAuth,
): Promise<CreateBookingResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new BookingTransactionError(
      'auth-required',
      'Please sign in with Google or Email before booking a slot.',
    );
  }

  const preferredDate = clampStr(input.preferredDate, 10);
  const preferredTime = clampStr(input.preferredTime, 24);
  const fullName = clampStr(input.fullName, 120);
  const email = clampStr(input.email || user.email || '', 160).toLowerCase();
  const phone = clampStr(input.phone, 24);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
    throw new BookingTransactionError('invalid-input', 'Please select a valid date (YYYY-MM-DD).');
  }
  if (preferredTime.length < 2) {
    throw new BookingTransactionError('invalid-input', 'Please select a preferred time slot.');
  }
  if (fullName.length < 2) {
    throw new BookingTransactionError('invalid-input', 'Please enter your full name.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new BookingTransactionError('invalid-input', 'Please enter a valid email address.');
  }
  if (phone.length < 7) {
    throw new BookingTransactionError('invalid-input', 'Please enter a valid mobile / WhatsApp number.');
  }

  const slotKey = buildSlotKey(preferredDate, preferredTime);
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(slotKey)) {
    throw new BookingTransactionError('invalid-input', 'Invalid slot key generated from date and time.');
  }

  // Primary path: secure authenticated server-side atomic Firestore transaction
  const callServerCreate = async (forceRefresh: boolean) => {
    const idToken = await user.getIdToken(forceRefresh);
    const resp = await fetch('/api/bookings/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        ...input,
        preferredDate,
        preferredTime,
        fullName,
        email,
        phone,
      }),
    });
    const data = await resp.json().catch(() => ({} as Record<string, unknown>));
    return { resp, data };
  };

  try {
    let { resp, data } = await callServerCreate(false);
    if (resp.status === 401) {
      ({ resp, data } = await callServerCreate(true));
    }
    if (resp.ok && data?.ok && data?.bookingRef) {
      return {
        bookingId: String(data.bookingId || ''),
        bookingRef: String(data.bookingRef || ''),
        slotKey: String(data.slotKey || slotKey),
        userId: String(data.userId || user.uid),
        preferredDate: String(data.preferredDate || preferredDate),
        preferredTime: String(data.preferredTime || preferredTime),
        status: String(data.status || 'Pending'),
        sequenceNumber: Number(data.sequenceNumber || 1),
      };
    }
    if (resp.status !== 503 && resp.status !== 404) {
      throw new BookingTransactionError(
        String(data?.code || `http-${resp.status}`),
        String(data?.error || 'Could not confirm your booking right now. Please try again.'),
      );
    }
    // 503/404 -> fall through to client-side Firestore transaction below
  } catch (err) {
    if (err instanceof BookingTransactionError) throw err;
    // Network issue or unavailable backend endpoint -> fall through to client-side transaction
  }

  const year = preferredDate.slice(0, 4);
  const randSuffix = Math.random().toString(36).slice(2, 7).replace(/[^a-z0-9]/gi, 'x') || 'nx01';
  const websiteNameRaw = clampStr(input.websiteName || `${fullName}'s Website`, 120);
  const websiteName = websiteNameRaw.length >= 2 ? websiteNameRaw : 'Custom Website';
  const categoryName = clampStr(input.categoryName || 'Business & Corporate', 80);
  const templateName = clampStr(input.templateName || 'Custom Website', 120);

  const rawMin = Number(input.estimatedDaysMin ?? 3);
  const rawMax = Number(input.estimatedDaysMax ?? 7);
  const estimatedDaysMin = Number.isFinite(rawMin) ? Math.min(365, Math.max(1, Math.round(rawMin))) : 3;
  const estimatedDaysMax = Number.isFinite(rawMax)
    ? Math.min(365, Math.max(estimatedDaysMin, Math.round(rawMax)))
    : Math.max(estimatedDaysMin, 7);

  const rawProgress = Number(input.projectProgress ?? 5);
  const projectProgress = Number.isFinite(rawProgress) ? Math.min(100, Math.max(0, Math.round(rawProgress))) : 5;

  const allowedThemePrefs = ['dark', 'light', 'both', 'custom'];
  const allowedAnim = ['subtle', 'balanced', 'showcase'];
  const allowedTone = ['modern', 'classic', 'editorial'];
  const allowedLoc = ['not_asked', 'granted', 'denied', 'withdrawn'];
  const allowedSource = ['web_form', 'chatbot', 'admin'];

  const buildBookingDoc = (bookingId: string, bookingRef: string): Record<string, unknown> => {
    const payload: Record<string, unknown> = {
      bookingId,
      bookingRef,
      userId: user.uid,
      slotKey,
      preferredDate,
      preferredTime,
      timezone: clampStr(input.timezone || 'Asia/Kolkata', 64),
      fullName,
      email,
      phone,
      whatsapp: clampStr(input.whatsapp || phone, 24),
      address: clampStr(input.address, 300),
      city: clampStr(input.city, 100),
      state: clampStr(input.state, 100),
      pinCode: clampStr(input.pinCode, 20),
      country: clampStr(input.country || 'India', 80),
      websiteName,
      businessName: clampStr(input.businessName, 120),
      brandTagline: clampStr(input.brandTagline, 180),
      domainPref: clampStr(input.domainPref, 120),
      categoryId: clampStr(input.categoryId || 'business', 60),
      categoryName,
      templateId: clampStr(input.templateId || 'BUS-001', 40),
      templateName,
      estimatedDaysMin,
      estimatedDaysMax,
      estimatedDeliveryDate: clampStr(input.estimatedDeliveryDate, 40),
      status: 'Pending',
      projectProgress,
      source: input.source && allowedSource.includes(input.source) ? input.source : 'web_form',
      notes: clampStr(input.notes, 2500),
      specialRequirements: clampStr(input.specialRequirements, 2500),
      emailStatus: 'pending',
      emailRetryCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (input.themePref && allowedThemePrefs.includes(input.themePref)) {
      payload.themePref = input.themePref;
    }
    if (input.primaryColor) payload.primaryColor = clampStr(input.primaryColor, 24);
    if (input.secondaryColor) payload.secondaryColor = clampStr(input.secondaryColor, 24);
    if (input.typography) payload.typography = clampStr(input.typography, 60);
    if (input.layoutStyle) payload.layoutStyle = clampStr(input.layoutStyle, 40);
    if (input.headerStyle) payload.headerStyle = clampStr(input.headerStyle, 40);
    if (input.buttonStyle) payload.buttonStyle = clampStr(input.buttonStyle, 40);
    if (input.footerNote) payload.footerNote = clampStr(input.footerNote, 240);

    const sectionOrder = sanitizeStrArray(input.sectionOrder, 15);
    if (sectionOrder.length > 0) payload.sectionOrder = sectionOrder;

    if (input.animationLevel && allowedAnim.includes(input.animationLevel)) {
      payload.animationLevel = input.animationLevel;
    }
    if (input.designTone && allowedTone.includes(input.designTone)) {
      payload.designTone = input.designTone;
    }

    const selectedPages = sanitizeStrArray(input.selectedPages, 30);
    if (selectedPages.length > 0) payload.selectedPages = selectedPages;

    const selectedFeatures = sanitizeStrArray(input.selectedFeatures, 50);
    if (selectedFeatures.length > 0) payload.selectedFeatures = selectedFeatures;

    if (input.locationPermission && allowedLoc.includes(input.locationPermission)) {
      payload.locationPermission = input.locationPermission;
    }
    if (
      input.locationPermission === 'granted' &&
      typeof input.latitude === 'number' &&
      Number.isFinite(input.latitude) &&
      input.latitude >= -90 &&
      input.latitude <= 90 &&
      typeof input.longitude === 'number' &&
      Number.isFinite(input.longitude) &&
      input.longitude >= -180 &&
      input.longitude <= 180
    ) {
      payload.latitude = input.latitude;
      payload.longitude = input.longitude;
      if (input.locationUpdatedAt) {
        payload.locationUpdatedAt = clampStr(input.locationUpdatedAt, 50);
      }
    }
    return payload;
  };

  const slotLockRef = doc(db, 'slotLocks', slotKey);
  const counterRef = doc(db, 'counters', 'bookings');

  const runAtomicBooking = async (includeCounter: boolean): Promise<CreateBookingResult> => {
    return runTransaction(db, async (tx) => {
      // Phase 1: ALL reads before ANY writes
      const slotSnap = await tx.get(slotLockRef);
      if (slotSnap.exists() && String(slotSnap.data()?.status || '') !== 'RELEASED') {
        throw new BookingTransactionError(
          'slot-conflict',
          `The slot ${preferredDate} · ${preferredTime} is already reserved. Please pick another time slot.`,
        );
      }

      let nextSeq = Math.floor(100000 + Math.random() * 899999);
      let currentSeq = 0;

      if (includeCounter) {
        const counterSnap = await tx.get(counterRef);
        currentSeq =
          counterSnap.exists() && typeof counterSnap.data()?.seq === 'number'
            ? Math.trunc(counterSnap.data().seq)
            : 0;
        nextSeq = currentSeq + 1;
      }

      // Pick a guaranteed non-colliding bookingRef (NX-YYYY-NNNNNN)
      let bookingRef = `NX-${year}-${String(nextSeq).padStart(6, '0')}`;
      let lookupRef = doc(db, 'bookingLookup', bookingRef);
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const lookupSnap = await tx.get(lookupRef);
        if (!lookupSnap.exists()) break;
        nextSeq = includeCounter ? nextSeq + 1 : Math.floor(100000 + Math.random() * 899999);
        bookingRef = `NX-${year}-${String(nextSeq).padStart(6, '0')}`;
        lookupRef = doc(db, 'bookingLookup', bookingRef);
      }

      const bookingId = `bk_${year}_${String(nextSeq).padStart(6, '0')}_${randSuffix}`;
      const bookingDocRef = doc(db, 'bookings', bookingId);
      const bookingPayload = buildBookingDoc(bookingId, bookingRef);

      // Phase 2: ALL writes atomically
      // 1) Atomic slot lock (must match bookingId, ownerUserId, status='LOCKED')
      tx.set(slotLockRef, {
        slotKey,
        bookingId,
        ownerUserId: user.uid,
        status: 'LOCKED',
        createdAt: serverTimestamp(),
      });

      // 2) Counter increment (strict int >= existing + 1 when enabled)
      const counterSeqToWrite = includeCounter ? Math.max(currentSeq + 1, nextSeq) : nextSeq;
      if (includeCounter) {
        tx.set(counterRef, {
          seq: counterSeqToWrite,
          updatedAt: serverTimestamp(),
        });
      }

      // 3) Booking record
      tx.set(bookingDocRef, bookingPayload);

      // 4) Non-PII public lookup record
      tx.set(lookupRef, {
        bookingRef,
        websiteName,
        categoryName,
        templateName,
        preferredDate,
        preferredTime,
        estimatedDaysMin,
        estimatedDaysMax,
        estimatedDeliveryDate: clampStr(input.estimatedDeliveryDate, 40),
        status: 'Pending',
        projectProgress,
        isDelivered: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return {
        bookingId,
        bookingRef,
        slotKey,
        userId: user.uid,
        preferredDate,
        preferredTime,
        status: 'Pending',
        sequenceNumber: counterSeqToWrite,
      };
    });
  };

  const isPermissionDenied = (err: unknown): boolean => {
    const rawCode =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    const msg = err instanceof Error ? err.message : String(err || '');
    return rawCode === 'permission-denied' || msg.toLowerCase().includes('missing or insufficient permissions');
  };

  try {
    // Try full 4-doc atomic transaction first
    return await runAtomicBooking(true);
  } catch (firstErr) {
    if (firstErr instanceof BookingTransactionError) throw firstErr;
    if (!isPermissionDenied(firstErr)) throw mapBookingError(firstErr);

    // Retry after forcing a fresh Firebase Auth ID token
    try {
      await user.getIdToken(true);
      return await runAtomicBooking(true);
    } catch (retryErr) {
      if (retryErr instanceof BookingTransactionError) throw retryErr;
      if (!isPermissionDenied(retryErr)) throw mapBookingError(retryErr);
    }

    // Fallback: atomic 3-doc transaction (slotLocks + bookings + bookingLookup)
    // Protects against counters/bookings rule or legacy-seq drift while keeping slot locking 100% atomic.
    try {
      return await runAtomicBooking(false);
    } catch (fallbackErr) {
      if (fallbackErr instanceof BookingTransactionError) throw fallbackErr;
      if (isPermissionDenied(fallbackErr)) {
        try {
          handleFirestoreError(fallbackErr, OperationType.WRITE, 'slotLocks+bookings+bookingLookup');
        } catch {
          // Still surface a clean user-facing error after logging structured JSON errorInfo
        }
      }
      throw mapBookingError(fallbackErr);
    }
  }
}
