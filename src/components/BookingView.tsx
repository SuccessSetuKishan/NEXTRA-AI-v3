import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  Clock,
  CheckCircle2,
  Copy,
  Check,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Upload,
  MapPin,
  ShieldCheck,
  LogIn,
  FileDown,
} from 'lucide-react';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import {
  db,
  auth,
  signInWithGoogle,
  type AppUser,
} from '../lib/firebase';
import { BookingTransactionError, createBookingTransaction } from '../services/bookingService';
import { downloadBookingPdf } from '../lib/downloads';
import { BRAND, TIMEZONES, buildWhatsAppUrl } from '../data/brand';
import { CATEGORIES } from '../data/templates';
import {
  calculateDeliveryEstimate,
  isDateBookable,
  isValidEmailAddress,
  makeSlotKey,
} from '../utils/estimator';
import type {
  AvailabilityConfig,
  BookingRecord,
  DemoTemplate,
  EstimateRange,
  LocationConsentStatus,
  SlotLockRecord,
  WizardState,
} from '../types';

interface BookingViewProps {
  wizard: WizardState;
  templates: DemoTemplate[];
  availability: AvailabilityConfig;
  slotLocks: SlotLockRecord[];
  estimateOverrides: Record<string, EstimateRange>;
  currentUserId: string;
  currentUserEmail?: string | null;
  currentUserName?: string | null;
  currentUser?: AppUser | null;
  onBookingConfirmed: (booking: BookingRecord) => void;
  onEditWizard: () => void;
  onTrackBooking: (ref: string) => void;
  onOpenDashboard?: () => void;
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const BookingView: React.FC<BookingViewProps> = ({
  wizard,
  templates,
  availability,
  slotLocks,
  estimateOverrides,
  currentUserId,
  currentUserEmail,
  currentUserName,
  currentUser,
  onBookingConfirmed,
  onEditWizard,
  onTrackBooking,
  onOpenDashboard,
}) => {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const [calMonth, setCalMonth] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [timezone, setTimezone] = useState(availability.timezone || 'Asia/Kolkata');

  const [fullName, setFullName] = useState(currentUserName || '');
  const [email, setEmail] = useState(currentUserEmail || '');
  const [mobile, setMobile] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [country, setCountry] = useState('India');
  const [locationPermission, setLocationPermission] = useState<LocationConsentStatus>('not_asked');
  const [latitude, setLatitude] = useState<number | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);
  const [locationUpdatedAt, setLocationUpdatedAt] = useState('');
  const [locNotice, setLocNotice] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [websiteName, setWebsiteName] = useState(wizard.websiteName || '');
  const [specialNotes, setSpecialNotes] = useState(wizard.specialRequirements || '');
  const [refImageName, setRefImageName] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmed, setConfirmed] = useState<BookingRecord | null>(null);
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');

  // Hydrate saved customer profile when signed in
  React.useEffect(() => {
    if (!currentUserId) return;
    if (currentUserName && !fullName) setFullName(currentUserName);
    if (currentUserEmail && !email) setEmail(currentUserEmail);
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'users', currentUserId));
        if (snap.exists()) {
          const p = snap.data();
          if (p.displayName) setFullName(String(p.displayName));
          if (p.email) setEmail(String(p.email));
          if (p.phone) setMobile(String(p.phone));
          if (p.whatsapp) setWhatsapp(String(p.whatsapp));
          if (p.address) setAddress(String(p.address));
          if (p.city) setCity(String(p.city));
          if (p.state) setStateName(String(p.state));
          if (p.pinCode) setPinCode(String(p.pinCode));
          if (p.country) setCountry(String(p.country));
          if (p.locationPermission) setLocationPermission(p.locationPermission as LocationConsentStatus);
          if (typeof p.latitude === 'number') setLatitude(p.latitude);
          if (typeof p.longitude === 'number') setLongitude(p.longitude);
          if (p.locationUpdatedAt) setLocationUpdatedAt(String(p.locationUpdatedAt));
        }
      } catch {
        // Profile not created yet
      }
    })();
  }, [currentUserId]);

  const handleRequestLocation = () => {
    setLocNotice('');
    if (!navigator.geolocation) {
      setLocationPermission('denied');
      setLocNotice('Location is not supported by this browser. Continuing with manual address.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(5)));
        setLongitude(Number(pos.coords.longitude.toFixed(5)));
        setLocationPermission('granted');
        setLocationUpdatedAt(new Date().toISOString());
        setLocNotice('Approximate location shared with your explicit consent.');
      },
      () => {
        setLocationPermission('denied');
        setLatitude(undefined);
        setLongitude(undefined);
        setLocNotice('Location permission declined — you can continue booking with your manual address.');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const handleWithdrawLocation = () => {
    setLocationPermission('withdrawn');
    setLatitude(undefined);
    setLongitude(undefined);
    setLocationUpdatedAt(new Date().toISOString());
    setLocNotice('Location permission withdrawn and coordinates cleared.');
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setAuthBusy(true);
    const res = await signInWithGoogle();
    setAuthBusy(false);
    if (res.error) setErrorMsg(res.error);
  };

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === wizard.templateId) || templates[0],
    [templates, wizard.templateId],
  );
  const selectedCategory = useMemo(
    () => CATEGORIES.find((c) => c.id === wizard.categoryId) || CATEGORIES[0],
    [wizard.categoryId],
  );

  const estimate = useMemo(
    () =>
      calculateDeliveryEstimate({
        categoryId: wizard.categoryId,
        templateComplexity: selectedTemplate?.complexity,
        pageCount: wizard.selectedPages.length,
        selectedFeatureIds: wizard.selectedFeatures,
        animationLevel: wizard.animationLevel,
        hasCustomRequirements: specialNotes.trim().length > 20,
        overrides: estimateOverrides,
      }),
    [wizard, selectedTemplate, specialNotes, estimateOverrides],
  );

  const lockedMap = useMemo(() => {
    const map = new Map<string, SlotLockRecord>();
    slotLocks.forEach((l) => map.set(l.id, l));
    return map;
  }, [slotLocks]);

  // Calendar grid generation
  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { dateStr: string; day: number; bookable: boolean; full: boolean }[] = [];

    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push({ dateStr: '', day: 0, bookable: false, full: false });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const baseBookable = isDateBookable(dateStr, availability.workingDays, availability.blockedDates, todayStr);
      const openSlotsCount = availability.timeSlots.filter(
        (ts) => !lockedMap.has(makeSlotKey(dateStr, ts)),
      ).length;
      cells.push({
        dateStr,
        day: d,
        bookable: baseBookable && openSlotsCount > 0,
        full: baseBookable && openSlotsCount === 0,
      });
    }
    return cells;
  }, [calMonth, availability, lockedMap, todayStr]);

  const handleCopyRef = async (ref: string) => {
    try {
      await navigator.clipboard.writeText(ref);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (honeypot.trim() !== '') {
      setErrorMsg('Submission blocked.');
      return;
    }
    if (!selectedDate || !selectedTime) {
      setErrorMsg('Please choose an available date and time slot from the calendar.');
      return;
    }
    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!isValidEmailAddress(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!currentUserId) {
      setErrorMsg('Please sign in with Google before confirming your booking.');
      return;
    }
    if (mobile.trim().length < 7) {
      setErrorMsg('Please enter a valid mobile number.');
      return;
    }
    if (address.trim().length < 5 || city.trim().length < 2 || stateName.trim().length < 2 || pinCode.trim().length < 3 || country.trim().length < 2) {
      setErrorMsg('Please complete your address, city, state, PIN code, and country before booking.');
      return;
    }
    if (websiteName.trim().length < 2) {
      setErrorMsg('Please enter your website name.');
      return;
    }
    if (!privacyConsent) {
      setErrorMsg('Please confirm the privacy consent checkbox to submit your booking.');
      return;
    }

    setSubmitting(true);

    try {
      const cleanName = fullName.trim();
      const cleanEmail = email.trim().toLowerCase();
      const cleanPhone = mobile.trim();
      const cleanWhatsapp = (whatsapp || mobile).trim();
      const cleanSpecial = (specialNotes + (refImageName ? `\n[Reference image attached: ${refImageName}]` : '')).trim().slice(0, 2500);
      const customSummaryLines = [
        `Theme: ${wizard.themePref} | Colors: ${wizard.primaryColor} / ${wizard.secondaryColor}`,
        `Typography: ${wizard.typography} | Layout: ${wizard.layoutStyle}`,
        `Header: ${wizard.headerStyle || 'Minimal Sticky'} | Buttons: ${wizard.buttonStyle || 'Modern Soft'}`,
        `Animation: ${wizard.animationLevel} | Tone: ${wizard.designTone}`,
        wizard.sectionOrder && wizard.sectionOrder.length > 0 ? `Sections: ${wizard.sectionOrder.join(' → ')}` : '',
        wizard.footerNote ? `Footer: ${wizard.footerNote}` : '',
        `Pages (${wizard.selectedPages.length}): ${wizard.selectedPages.slice(0, 30).join(', ')}`,
        `Features (${wizard.selectedFeatures.length}): ${wizard.selectedFeatures.slice(0, 50).join(', ')}`,
        locationPermission === 'granted' && typeof latitude === 'number' && typeof longitude === 'number'
          ? `Location shared: ${latitude}, ${longitude}`
          : '',
      ]
        .filter(Boolean)
        .join('\n')
        .slice(0, 2500);

      // Atomic Firestore transaction:
      // 1) checks & locks slotLocks/{slotKey}
      // 2) increments counters/bookings (strict integer)
      // 3) writes bookings/{bookingId}
      // 4) writes non-PII bookingLookup/{bookingRef}
      const txResult = await createBookingTransaction(
        {
          preferredDate: selectedDate,
          preferredTime: selectedTime,
          timezone,
          fullName: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          whatsapp: cleanWhatsapp,
          address: address.trim().slice(0, 300),
          city: city.trim().slice(0, 100),
          state: stateName.trim().slice(0, 100),
          pinCode: pinCode.trim().slice(0, 20),
          country: country.trim().slice(0, 80),
          websiteName: websiteName.trim(),
          businessName: wizard.businessName.trim(),
          brandTagline: wizard.brandTagline.trim(),
          domainPref: wizard.domainPref.trim(),
          categoryId: wizard.categoryId,
          categoryName: selectedCategory.name,
          templateId: selectedTemplate.id,
          templateName: selectedTemplate.name,
          themePref: wizard.themePref,
          primaryColor: wizard.primaryColor,
          secondaryColor: wizard.secondaryColor,
          typography: wizard.typography,
          layoutStyle: wizard.layoutStyle,
          headerStyle: wizard.headerStyle || 'Minimal Sticky',
          buttonStyle: wizard.buttonStyle || 'Modern Soft',
          footerNote: (wizard.footerNote || '').slice(0, 240),
          sectionOrder: wizard.sectionOrder || [],
          animationLevel: wizard.animationLevel,
          designTone: wizard.designTone,
          selectedPages: wizard.selectedPages.slice(0, 30),
          selectedFeatures: wizard.selectedFeatures.slice(0, 50),
          estimatedDaysMin: estimate.minDays,
          estimatedDaysMax: estimate.maxDays,
          estimatedDeliveryDate: estimate.estimatedDeliveryDate,
          projectProgress: 5,
          source: 'web_form',
          notes: customSummaryLines,
          specialRequirements: cleanSpecial,
          locationPermission,
          ...(locationPermission === 'granted' && typeof latitude === 'number' && typeof longitude === 'number'
            ? { latitude, longitude, locationUpdatedAt }
            : {}),
        },
        db,
        auth,
      );

      const bookingRef = txResult.bookingRef;
      const bookingDocId = txResult.bookingId;
      const finalizedPayload: BookingRecord = {
        id: bookingDocId,
        bookingId: bookingDocId,
        bookingRef,
        userId: txResult.userId,
        customerName: cleanName,
        customerEmail: cleanEmail,
        mobile: cleanPhone,
        whatsapp: cleanWhatsapp,
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        source: 'web_form',
        notes: customSummaryLines,
        address: address.trim().slice(0, 300),
        city: city.trim().slice(0, 100),
        state: stateName.trim().slice(0, 100),
        pinCode: pinCode.trim().slice(0, 20),
        country: country.trim().slice(0, 80),
        locationPermission,
        ...(locationPermission === 'granted' && typeof latitude === 'number' && typeof longitude === 'number'
          ? { latitude, longitude, locationUpdatedAt }
          : {}),
        websiteName: websiteName.trim(),
        businessName: wizard.businessName.trim(),
        brandTagline: wizard.brandTagline.trim(),
        domainPref: wizard.domainPref.trim(),
        categoryId: wizard.categoryId,
        categoryName: selectedCategory.name,
        templateId: selectedTemplate.id,
        templateName: selectedTemplate.name,
        themePref: wizard.themePref,
        primaryColor: wizard.primaryColor,
        secondaryColor: wizard.secondaryColor,
        typography: wizard.typography,
        layoutStyle: wizard.layoutStyle,
        headerStyle: wizard.headerStyle || 'Minimal Sticky',
        buttonStyle: wizard.buttonStyle || 'Modern Soft',
        footerNote: (wizard.footerNote || '').slice(0, 240),
        sectionOrder: wizard.sectionOrder || [],
        animationLevel: wizard.animationLevel,
        designTone: wizard.designTone,
        selectedPages: wizard.selectedPages.slice(0, 30),
        selectedFeatures: wizard.selectedFeatures.slice(0, 50),
        specialRequirements: cleanSpecial,
        preferredDate: selectedDate,
        preferredTime: selectedTime,
        slotKey: txResult.slotKey,
        timezone,
        estimatedDaysMin: estimate.minDays,
        estimatedDaysMax: estimate.maxDays,
        estimatedDeliveryDate: estimate.estimatedDeliveryDate,
        status: 'Pending',
        projectProgress: 5,
        emailStatus: 'pending',
        emailRetryCount: 0,
      };

      // Persist customer profile cleanly without overwriting immutable uid/email/createdAt on update
      try {
        const userRef = doc(db, 'users', currentUserId);
        const existingProfile = await getDoc(userRef);
        const mutableFields: Record<string, unknown> = {
          displayName: finalizedPayload.customerName,
          phone: finalizedPayload.mobile,
          whatsapp: finalizedPayload.whatsapp,
          address: finalizedPayload.address || '',
          city: finalizedPayload.city || '',
          state: finalizedPayload.state || '',
          pinCode: finalizedPayload.pinCode || '',
          country: finalizedPayload.country || 'India',
          locationPermission,
          ...(locationPermission === 'granted' && typeof latitude === 'number' && typeof longitude === 'number'
            ? { latitude, longitude, locationUpdatedAt: locationUpdatedAt || new Date().toISOString() }
            : {}),
          updatedAt: serverTimestamp(),
        };
        if (existingProfile.exists()) {
          await updateDoc(userRef, mutableFields);
        } else {
          await setDoc(userRef, {
            uid: currentUserId,
            email: finalizedPayload.customerEmail,
            ...mutableFields,
            createdAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-blocking profile sync
      }

      // Trigger backend email notification without failing the booking if SMTP/Resend isn't configured
      let finalEmailStatus = 'queued_unconfigured';
      try {
        const res = await fetch('/api/notify/booking', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...finalizedPayload,
            companyWebsite: honeypot,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          finalEmailStatus = data.ownerResult?.status || 'queued_unconfigured';
        }
      } catch {
        finalEmailStatus = 'failed';
      }

      // Log email notification attempt in Firestore (admin-readable only)
      try {
        await setDoc(doc(db, 'emailLogs', `log_${bookingRef.replace(/-/g, '_')}_owner`), {
          bookingRef,
          recipient: BRAND.email,
          subject: `[NEXTRA AI] New Booking ${bookingRef} — ${finalizedPayload.websiteName}`.slice(0, 200),
          status: finalEmailStatus === 'sent' ? 'sent' : finalEmailStatus === 'failed' ? 'failed' : 'queued_unconfigured',
          provider: 'server-api',
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking audit log write
      }

      const confirmedRecord: BookingRecord = {
        ...finalizedPayload,
        id: bookingDocId,
        emailStatus: finalEmailStatus,
      };
      setConfirmed(confirmedRecord);
      onBookingConfirmed(confirmedRecord);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof BookingTransactionError) {
        setErrorMsg(err.message);
      } else if (err instanceof Error && err.message === 'SLOT_TAKEN') {
        setErrorMsg('That slot was just reserved by another visitor. Please select another open time slot.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Could not complete your booking right now. Please check your details and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Confirmation Page
  if (confirmed) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="rounded-3xl border border-[#D6B36A]/40 bg-white dark:bg-[#0B1530] p-8 sm:p-10 shadow-2xl text-center space-y-6"
        >
          <div className="w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-500 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
              Appointment Confirmed
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Thank you, {confirmed.customerName}. Your development slot is locked.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F3F6FC] dark:bg-[#050816] border border-slate-200 dark:border-[#D6B36A]/30 inline-flex flex-wrap items-center justify-center gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">Reference Number</span>
            <span className="font-mono text-xl font-bold text-[#1769D2] dark:text-[#4DA6FF] tracking-wider">
              {confirmed.bookingRef}
            </span>
            <button
              type="button"
              onClick={() => handleCopyRef(confirmed.bookingRef)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="text-left grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-y border-slate-200 dark:border-white/10 py-6">
            <div><span className="text-xs text-slate-500 block">Website</span><strong>{confirmed.websiteName}</strong></div>
            <div><span className="text-xs text-slate-500 block">Template</span><strong>{confirmed.templateName} ({confirmed.templateId})</strong></div>
            <div><span className="text-xs text-slate-500 block">Booking Date &amp; Time</span><strong>{confirmed.preferredDate} · {confirmed.preferredTime}</strong></div>
            <div><span className="text-xs text-slate-500 block">Estimated Delivery</span><strong>{confirmed.estimatedDaysMin}–{confirmed.estimatedDaysMax} days ({confirmed.estimatedDeliveryDate})</strong></div>
            <div><span className="text-xs text-slate-500 block">Status</span><strong className="text-amber-600 dark:text-amber-400">{confirmed.status}</strong></div>
            <div><span className="text-xs text-slate-500 block">Selected Features</span><strong>{(confirmed.selectedFeatures || []).length} selected</strong></div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {confirmed.emailStatus === 'sent'
              ? `Confirmation emails (with PDF receipt attached) sent to ${confirmed.customerEmail} and ${BRAND.email}.`
              : `Booking saved safely! Notification queued with PDF attachment for ${BRAND.email} (configure SMTP or Resend credentials in server environment to enable live email dispatch).`}
          </p>

          {pdfError && (
            <p className="text-xs text-rose-500">{pdfError}</p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={async () => {
                setPdfError('');
                setDownloadingPdf(true);
                const res = await downloadBookingPdf(confirmed, { user: currentUser });
                setDownloadingPdf(false);
                if (!res.ok) setPdfError(res.error || 'Could not download PDF.');
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-[#0B1530] dark:bg-[#D6B36A] text-white dark:text-[#050816] hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              {downloadingPdf ? 'Generating PDF...' : 'Download Confirmation PDF'}
            </button>
            <a
              href={buildWhatsAppUrl(`Hello! My booking reference is ${confirmed.bookingRef} for "${confirmed.websiteName}" scheduled on ${confirmed.preferredDate} at ${confirmed.preferredTime}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <MessageCircle className="w-4 h-4" />
              Message on WhatsApp
            </a>
            <button
              type="button"
              onClick={() => onTrackBooking(confirmed.bookingRef)}
              className="px-5 py-3 rounded-xl text-sm font-semibold border border-slate-300 dark:border-white/20 text-slate-800 dark:text-white cursor-pointer"
            >
              View My Booking
            </button>
            {onOpenDashboard && (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="px-5 py-3 rounded-xl text-sm font-semibold bg-[#1769D2] dark:bg-[#168BFF] text-white cursor-pointer"
              >
                Go to Dashboard
              </button>
            )}
          </div>
        </motion.div>
      </section>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#B58B40] dark:text-[#D6B36A] mb-2">
            Live Atomic Slot Reservation
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Book Your Development Slot
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Only open dates and unbooked time slots can be reserved. Each slot locks atomically to prevent double bookings.
          </p>
        </div>
        <button
          type="button"
          onClick={onEditWizard}
          className="text-xs font-semibold text-[#1769D2] dark:text-[#4DA6FF] hover:underline cursor-pointer whitespace-nowrap"
        >
          Modify Customization ({selectedTemplate.id})
        </button>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Calendar & Time Slots */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-slate-900 dark:text-white">
                <Calendar className="w-4 h-4 text-[#1769D2] dark:text-[#4DA6FF]" />
                <span>{calMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}
                  className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/15 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}
                  className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/15 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500">
              {DAY_LABELS.map((d) => <div key={d}>{d}</div>)}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                if (!cell.dateStr) return <div key={`empty-${idx}`} />;
                const isSelected = selectedDate === cell.dateStr;
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    disabled={!cell.bookable}
                    onClick={() => {
                      setSelectedDate(cell.dateStr);
                      setSelectedTime('');
                    }}
                    className={`h-10 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                      isSelected
                        ? 'bg-[#1769D2] dark:bg-[#168BFF] text-white cursor-pointer'
                        : cell.bookable
                          ? 'bg-slate-50 dark:bg-[#050816] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-white/10 hover:border-[#168BFF] cursor-pointer'
                          : cell.full
                            ? 'bg-rose-500/10 text-rose-500 line-through cursor-not-allowed'
                            : 'text-slate-300 dark:text-slate-700 cursor-not-allowed'
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 pt-2 border-t border-slate-100 dark:border-white/10">
              <span>Available</span>
              <span aria-hidden="true">·</span>
              <span className="text-rose-500">Full / Booked</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#1769D2] dark:text-[#4DA6FF] font-semibold">Selected</span>
            </div>

            {/* Timezone Selector */}
            <div>
              <label htmlFor="bk-tz" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Time Zone
              </label>
              <select
                id="bk-tz"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
              >
                {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
              </select>
            </div>

            {/* Time Slots */}
            {selectedDate ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-white">
                  <Clock className="w-3.5 h-3.5 text-[#B58B40] dark:text-[#D6B36A]" />
                  <span>Available Slots for {selectedDate}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {availability.timeSlots.map((ts) => {
                    const key = makeSlotKey(selectedDate, ts);
                    const lock = lockedMap.get(key);
                    const isTaken = Boolean(lock);
                    const isPicked = selectedTime === ts;
                    return (
                      <button
                        key={ts}
                        type="button"
                        disabled={isTaken}
                        onClick={() => setSelectedTime(ts)}
                        className={`py-2.5 rounded-lg text-xs font-semibold tabular-nums border transition-colors ${
                          isPicked
                            ? 'bg-[#1769D2] dark:bg-[#168BFF] text-white border-transparent cursor-pointer'
                            : isTaken
                              ? 'bg-slate-100 dark:bg-white/5 text-slate-400 border-transparent line-through cursor-not-allowed'
                              : 'border-slate-200 dark:border-white/15 text-slate-800 dark:text-slate-100 hover:border-[#168BFF] cursor-pointer'
                        }`}
                      >
                        {ts}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select an open date above to view available time slots.
              </p>
            )}
          </div>

          {/* Delivery Estimate Summary */}
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-[#D6B36A]/25 bg-[#F3F6FC] dark:bg-[#0B1530] space-y-2 text-xs">
            <div className="font-semibold text-[#B58B40] dark:text-[#D6B36A]">Project Scope Snapshot</div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">{selectedTemplate.name} ({selectedTemplate.id})</div>
            <div className="text-slate-600 dark:text-slate-400">
              {selectedCategory.name} · {wizard.selectedPages.length} pages · {wizard.selectedFeatures.length} features
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-white/10 text-slate-900 dark:text-white font-semibold tabular-nums">
              Estimated Delivery: {estimate.label} (Target {estimate.estimatedDeliveryDate})
            </div>
          </div>
        </div>

        {/* Right: Booking Form */}
        <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-5">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Your Details
          </h2>

          {/* Honeypot field for spam protection */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            className="hidden"
            aria-hidden="true"
          />

          {errorMsg && (
            <div role="alert" className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!currentUserId && (
            <div className="p-4 rounded-xl bg-[#1769D2]/10 dark:bg-[#168BFF]/15 border border-[#1769D2]/30 dark:border-[#168BFF]/40 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-800 dark:text-slate-100">
                <strong>Account Sign-In Required:</strong> Sign in with Google or Email first to save your mandatory profile, prevent fake bookings, and track your project in your dashboard.
              </div>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleGoogleSignIn()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1769D2] dark:bg-[#168BFF] disabled:opacity-60 cursor-pointer shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                {authBusy ? 'Opening...' : 'Continue with Google'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="bk-name" className="block text-xs font-semibold mb-1.5">Full Name *</label>
              <input id="bk-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
            </div>
            <div>
              <label htmlFor="bk-email" className="block text-xs font-semibold mb-1.5">Email Address *</label>
              <input id="bk-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
            </div>
            <div>
              <label htmlFor="bk-mobile" className="block text-xs font-semibold mb-1.5">Mobile Number *</label>
              <input id="bk-mobile" required value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="+91 9876543210" className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
            </div>
            <div>
              <label htmlFor="bk-wa" className="block text-xs font-semibold mb-1.5">WhatsApp Number</label>
              <input id="bk-wa" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="Same as mobile if blank" className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="bk-address" className="block text-xs font-semibold mb-1.5">Complete Address *</label>
              <input id="bk-address" required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House / Street / Area / Landmark" className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
            </div>
            <div>
              <label htmlFor="bk-city" className="block text-xs font-semibold mb-1.5">City *</label>
              <input id="bk-city" required value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g., Lucknow" className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
            </div>
            <div>
              <label htmlFor="bk-state" className="block text-xs font-semibold mb-1.5">State *</label>
              <input id="bk-state" required value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="e.g., Uttar Pradesh" className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
            </div>
            <div>
              <label htmlFor="bk-pin" className="block text-xs font-semibold mb-1.5">PIN Code *</label>
              <input id="bk-pin" required value={pinCode} onChange={(e) => setPinCode(e.target.value)} placeholder="e.g., 226001" className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
            </div>
            <div>
              <label htmlFor="bk-country" className="block text-xs font-semibold mb-1.5">Country *</label>
              <input id="bk-country" required value={country} onChange={(e) => setCountry(e.target.value)} placeholder="India" className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
            </div>

            {/* Privacy-Respecting Optional Device Location */}
            <div className="sm:col-span-2 p-4 rounded-xl bg-[#F3F6FC] dark:bg-[#050816] border border-slate-200 dark:border-white/10 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                  <MapPin className="w-4 h-4 text-[#B58B40] dark:text-[#D6B36A]" />
                  <span>Optional Location Sharing</span>
                </div>
                <div className="flex items-center gap-2">
                  {locationPermission === 'granted' ? (
                    <button
                      type="button"
                      onClick={handleWithdrawLocation}
                      className="px-3 py-1 rounded-lg text-[11px] font-semibold border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      Withdraw Permission
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRequestLocation}
                      className="px-3 py-1 rounded-lg text-[11px] font-semibold bg-[#0B1530] dark:bg-white/10 text-white hover:bg-[#1769D2] cursor-pointer"
                    >
                      Share My Location
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                <span>
                  Used only with your explicit permission for regional coordination — never tracked secretly or in the background. Denying location never blocks booking.
                </span>
              </p>
              {locNotice && <p className="text-[11px] text-[#1769D2] dark:text-[#4DA6FF]">{locNotice}</p>}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="bk-site" className="block text-xs font-semibold mb-1.5">Website Name *</label>
              <input id="bk-site" required value={websiteName} onChange={(e) => setWebsiteName(e.target.value)} placeholder="e.g., My Business Website" className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="bk-notes" className="block text-xs font-semibold mb-1.5">Special Requirements</label>
              <textarea id="bk-notes" rows={4} value={specialNotes} onChange={(e) => setSpecialNotes(e.target.value)} placeholder="Share any extra goals, references, or integrations..." className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]" />
            </div>
            <div className="sm:col-span-2">
              <label className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-white/20 flex items-center gap-3 cursor-pointer text-xs">
                <Upload className="w-4 h-4 text-slate-400" />
                <span className="truncate">{refImageName || 'Optional reference image (filename noted with booking)'}</span>
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => setRefImageName(e.target.files?.[0]?.name || '')} />
              </label>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={privacyConsent}
              onChange={(e) => setPrivacyConsent(e.target.checked)}
              className="mt-0.5 rounded"
            />
            <span>
              I agree to share these details privately with {BRAND.owner} at {BRAND.name} strictly for scheduling and building my website project.
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl text-sm font-semibold text-white bg-[#1769D2] dark:bg-[#168BFF] hover:bg-[#1255AE] disabled:opacity-60 cursor-pointer shadow-lg shadow-[#168BFF]/20"
          >
            {submitting ? 'Reserving Slot & Confirming...' : selectedDate && selectedTime ? `Confirm Booking (${selectedDate} · ${selectedTime})` : 'Confirm Website Booking'}
          </button>
        </div>
      </form>
    </section>
  );
};
