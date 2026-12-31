import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Calendar,
  Globe,
  Activity,
  BarChart3,
  Bell,
  MessageCircle,
  Star,
  UserCircle,
  ShieldCheck,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Send,
  MapPin,
  KeyRound,
  FileDown,
  ExternalLink,
  Copy,
  Code2,
  MonitorPlay,
  Trash2,
  CheckCheck,
  Lock,
  Search,
  Download,
  Clock,
  RefreshCw,
} from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  changeCurrentUserPassword,
  db,
  getAccessToken,
  getUserDisplayName,
  isEmailPasswordUser,
  signOutUser,
  type AppUser,
} from '../lib/firebase';
import { downloadBookingPdf } from '../lib/downloads';
import { sanitizeHttpUrl } from '../utils/websiteDelivery';
import {
  buildBookingTimeline,
  buildUserBookingsCsv,
  computeBookingAnalytics,
  computeUserDashboardStats,
  normalizeBookingBucket,
  normalizeWebsiteBucket,
  parseTimestampMs,
  type AnalyticsRange,
} from '../utils/trackingAnalytics';
import { BRAND, buildWhatsAppUrl } from '../data/brand';
import { DashboardShell, type DashboardNavGroup } from './DashboardShell';
import type {
  BookingRecord,
  ChatMessageRecord,
  LocationConsentStatus,
  NotificationCategory,
  NotificationPreferences,
  UserNotificationRecord,
  WebsiteProjectRecord,
} from '../types';

type UserTab =
  | 'overview'
  | 'bookings'
  | 'websites'
  | 'tracking'
  | 'analytics'
  | 'notifications'
  | 'messages'
  | 'reviews'
  | 'profile'
  | 'security';

interface CustomerDashboardProps {
  user: AppUser | null;
  onStartBooking: () => void;
  onOpenAuth?: (mode: 'signin' | 'signup') => void;
}

const DEFAULT_PREFS: NotificationPreferences = {
  bookingAlerts: true,
  websiteAlerts: true,
  messageAlerts: true,
  systemAlerts: true,
  emailAlerts: true,
  securityAlerts: true,
  accountAlerts: true,
};

export const CustomerDashboard: React.FC<CustomerDashboardProps> = ({
  user,
  onStartBooking,
  onOpenAuth,
}) => {
  const [tab, setTab] = useState<UserTab>('overview');
  const [bookingFilter, setBookingFilter] = useState<
    'all' | 'completed' | 'processing' | 'pending' | 'approved' | 'rejected' | 'cancelled'
  >('all');
  const [websiteFilter, setWebsiteFilter] = useState<
    'all' | 'published' | 'under_development' | 'pending' | 'completed'
  >('all');

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [websiteProjects, setWebsiteProjects] = useState<WebsiteProjectRecord[]>([]);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [notifications, setNotifications] = useState<UserNotificationRecord[]>([]);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(DEFAULT_PREFS);
  const [notifSearch, setNotifSearch] = useState('');
  const [notifCategory, setNotifCategory] = useState<'All' | NotificationCategory>('All');
  const [analyticsRange, setAnalyticsRange] = useState<AnalyticsRange>('monthly');

  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [notice, setNotice] = useState('');
  const [pdfBusyRef, setPdfBusyRef] = useState('');
  const [reportPdfBusy, setReportPdfBusy] = useState(false);
  const [copiedRef, setCopiedRef] = useState('');
  const [previewOpenId, setPreviewOpenId] = useState<string | null>(null);
  const [liveSyncedAt, setLiveSyncedAt] = useState('');

  const [rescheduleTarget, setRescheduleTarget] = useState<BookingRecord | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('11:00 AM');
  const [cancelTarget, setCancelTarget] = useState<BookingRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const [chatText, setChatText] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewRole, setReviewRole] = useState('');
  const [reviewCompany, setReviewCompany] = useState('');
  const [reviewSent, setReviewSent] = useState(false);

  // Profile fields
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [profileCity, setProfileCity] = useState('');
  const [profileState, setProfileState] = useState('');
  const [profilePin, setProfilePin] = useState('');
  const [profileCountry, setProfileCountry] = useState('India');
  const [locPerm, setLocPerm] = useState<LocationConsentStatus>('not_asked');
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Change password for email/password accounts
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMsg, setPassMsg] = useState('');

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  // Real-time Firestore onSnapshot listeners (no orderBy -> zero composite index errors!)
  useEffect(() => {
    if (!user?.uid) {
      setBookings([]);
      setWebsiteProjects([]);
      setMessages([]);
      setNotifications([]);
      setProfileLoaded(false);
      return;
    }
    const uid = user.uid;
    setLoading(true);

    const unsubBookings = onSnapshot(
      query(collection(db, 'bookings'), where('userId', '==', uid), limit(60)),
      (snap) => {
        const list: BookingRecord[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          list.push({
            id: docSnap.id,
            bookingRef: String(d.bookingRef || docSnap.id),
            userId: String(d.userId || uid),
            customerName: String(d.customerName || d.fullName || ''),
            customerEmail: String(d.customerEmail || d.email || ''),
            mobile: String(d.mobile || d.phone || ''),
            whatsapp: String(d.whatsapp || ''),
            address: String(d.address || ''),
            city: String(d.city || ''),
            state: String(d.state || ''),
            pinCode: String(d.pinCode || ''),
            country: String(d.country || 'India'),
            websiteName: String(d.websiteName || ''),
            businessName: String(d.businessName || ''),
            brandTagline: String(d.brandTagline || ''),
            domainPref: String(d.domainPref || ''),
            categoryId: String(d.categoryId || ''),
            categoryName: String(d.categoryName || ''),
            templateId: String(d.templateId || ''),
            templateName: String(d.templateName || ''),
            preferredDate: String(d.preferredDate || ''),
            preferredTime: String(d.preferredTime || ''),
            slotKey: String(d.slotKey || ''),
            estimatedDaysMin: Number(d.estimatedDaysMin || 3),
            estimatedDaysMax: Number(d.estimatedDaysMax || 7),
            estimatedDeliveryDate: String(d.estimatedDeliveryDate || ''),
            status: (d.status as BookingRecord['status']) || 'Pending',
            projectProgress: Number(d.projectProgress ?? 5),
            previewUrl: typeof d.previewUrl === 'string' ? d.previewUrl : undefined,
            sourceUrl: typeof d.sourceUrl === 'string' ? d.sourceUrl : undefined,
            deliveryNotes: typeof d.deliveryNotes === 'string' ? d.deliveryNotes : undefined,
            deliveredAt: typeof d.deliveredAt === 'string' ? d.deliveredAt : undefined,
            ownerNotes: typeof d.ownerNotes === 'string' ? d.ownerNotes : undefined,
            rescheduleRequestedDate:
              typeof d.rescheduleRequestedDate === 'string' ? d.rescheduleRequestedDate : undefined,
            rescheduleRequestedTime:
              typeof d.rescheduleRequestedTime === 'string' ? d.rescheduleRequestedTime : undefined,
            cancellationReason:
              typeof d.cancellationReason === 'string' ? d.cancellationReason : undefined,
            statusHistory: Array.isArray(d.statusHistory) ? d.statusHistory : undefined,
            selectedFeatures: Array.isArray(d.selectedFeatures) ? d.selectedFeatures : undefined,
            animationLevel: d.animationLevel as BookingRecord['animationLevel'],
            createdAt: d.createdAt,
            updatedAt: d.updatedAt,
          });
        });
        list.sort((a, b) => parseTimestampMs(b.createdAt) - parseTimestampMs(a.createdAt));
        setBookings(list);
        setLiveSyncedAt(new Date().toISOString());
        setLoading(false);
      },
      () => setLoading(false),
    );

    const unsubWebsites = onSnapshot(
      query(collection(db, 'websiteProjects'), where('userId', '==', uid), limit(60)),
      (snap) => {
        const list: WebsiteProjectRecord[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          list.push({
            id: docSnap.id,
            bookingId: typeof d.bookingId === 'string' ? d.bookingId : undefined,
            bookingRef: typeof d.bookingRef === 'string' ? d.bookingRef : undefined,
            userId: String(d.userId || uid),
            websiteName: String(d.websiteName || 'Website Project'),
            categoryName: typeof d.categoryName === 'string' ? d.categoryName : undefined,
            templateName: typeof d.templateName === 'string' ? d.templateName : undefined,
            status: (d.status as WebsiteProjectRecord['status']) || 'Setup Pending',
            progress: Number(d.progress ?? 0),
            version: String(d.version || 'v1.0.0'),
            previewUrl: typeof d.previewUrl === 'string' ? d.previewUrl : undefined,
            liveUrl: typeof d.liveUrl === 'string' ? d.liveUrl : undefined,
            sourceUrl: typeof d.sourceUrl === 'string' ? d.sourceUrl : undefined,
            appliedCustomizations: Array.isArray(d.appliedCustomizations)
              ? d.appliedCustomizations
              : [],
            appliedAnimations: Array.isArray(d.appliedAnimations) ? d.appliedAnimations : [],
            tasks: Array.isArray(d.tasks) ? d.tasks : [],
            activityHistory: Array.isArray(d.activityHistory) ? d.activityHistory : [],
            updatedAt: d.updatedAt,
            createdAt: d.createdAt,
          });
        });
        list.sort((a, b) => parseTimestampMs(b.updatedAt) - parseTimestampMs(a.updatedAt));
        setWebsiteProjects(list);
      },
      () => {},
    );

    const unsubMessages = onSnapshot(
      query(collection(db, 'messages'), where('userId', '==', uid), limit(100)),
      (snap) => {
        const msgList: ChatMessageRecord[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          msgList.push({
            id: docSnap.id,
            conversationId: String(d.conversationId || uid),
            userId: String(d.userId || uid),
            senderRole: d.senderRole === 'admin' ? 'admin' : 'customer',
            senderName: String(d.senderName || 'Customer'),
            text: String(d.text || ''),
            readByAdmin: Boolean(d.readByAdmin),
            readByCustomer: Boolean(d.readByCustomer),
            createdAt: d.createdAt,
          });
        });
        msgList.sort((a, b) => parseTimestampMs(a.createdAt) - parseTimestampMs(b.createdAt));
        setMessages(msgList);
      },
      () => {},
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'userNotifications'), where('userId', '==', uid), limit(100)),
      (snap) => {
        const list: UserNotificationRecord[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          list.push({
            id: docSnap.id,
            userId: String(d.userId || uid),
            category: (d.category as NotificationCategory) || 'System',
            title: String(d.title || 'Update'),
            message: String(d.message || ''),
            bookingRef: typeof d.bookingRef === 'string' ? d.bookingRef : undefined,
            read: Boolean(d.read),
            priority: d.priority === 'critical' || d.priority === 'high' ? d.priority : 'normal',
            createdAt: d.createdAt,
          });
        });
        list.sort((a, b) => parseTimestampMs(b.createdAt) - parseTimestampMs(a.createdAt));
        setNotifications(list);
      },
      () => {},
    );

    // Load profile & notification preferences once
    void (async () => {
      try {
        const [pSnap, prefSnap] = await Promise.all([
          getDoc(doc(db, 'users', uid)),
          getDoc(doc(db, 'notificationPreferences', uid)),
        ]);
        if (pSnap.exists()) {
          const p = pSnap.data();
          setProfileName(String(p.displayName || getUserDisplayName(user) || ''));
          setProfilePhone(String(p.phone || ''));
          setProfileAddress(String(p.address || ''));
          setProfileCity(String(p.city || ''));
          setProfileState(String(p.state || ''));
          setProfilePin(String(p.pinCode || ''));
          setProfileCountry(String(p.country || 'India'));
          setLocPerm((p.locationPermission as LocationConsentStatus) || 'not_asked');
        } else {
          setProfileName(getUserDisplayName(user) || '');
        }
        if (prefSnap.exists()) {
          const pr = prefSnap.data();
          setNotifPrefs({
            bookingAlerts: pr.bookingAlerts !== false,
            websiteAlerts: pr.websiteAlerts !== false,
            messageAlerts: pr.messageAlerts !== false,
            systemAlerts: pr.systemAlerts !== false,
            emailAlerts: pr.emailAlerts !== false,
            securityAlerts: true,
            accountAlerts: true,
          });
        }
      } catch {
        // non-blocking
      } finally {
        setProfileLoaded(true);
      }
    })();

    return () => {
      unsubBookings();
      unsubWebsites();
      unsubMessages();
      unsubNotifs();
    };
  }, [user?.uid]);

  const stats = useMemo(
    () => computeUserDashboardStats(bookings, websiteProjects),
    [bookings, websiteProjects],
  );

  const analytics = useMemo(
    () => computeBookingAnalytics(bookings, analyticsRange),
    [bookings, analyticsRange],
  );

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const unreadAdminChatCount = useMemo(
    () => messages.filter((m) => m.senderRole === 'admin' && !m.readByCustomer).length,
    [messages],
  );

  const filteredBookings = useMemo(() => {
    if (bookingFilter === 'all') return bookings;
    return bookings.filter((b) => normalizeBookingBucket(b.status) === bookingFilter);
  }, [bookings, bookingFilter]);

  const deliveredBookings = useMemo(
    () => bookings.filter((b) => Boolean(sanitizeHttpUrl(b.previewUrl))),
    [bookings],
  );

  const projectByRef = useMemo(() => {
    const map = new Map<string, WebsiteProjectRecord>();
    for (const p of websiteProjects) {
      if (p.bookingRef) map.set(p.bookingRef, p);
    }
    return map;
  }, [websiteProjects]);

  const trackedWebsites = useMemo(() => {
    const merged: Array<{
      key: string;
      name: string;
      bookingRef?: string;
      status: string;
      progress: number;
      version: string;
      liveUrl?: string;
      previewUrl?: string;
      sourceUrl?: string;
      customizations: string[];
      animations: string[];
      tasks: WebsiteProjectRecord['tasks'];
      history: WebsiteProjectRecord['activityHistory'];
      bucket: ReturnType<typeof normalizeWebsiteBucket>;
    }> = [];

    const seenRefs = new Set<string>();
    for (const bk of bookings) {
      const p = projectByRef.get(bk.bookingRef);
      const bBucket = normalizeBookingBucket(bk.status);
      if (!p && (bBucket === 'cancelled' || bBucket === 'rejected')) continue;
      seenRefs.add(bk.bookingRef);
      const liveUrl = sanitizeHttpUrl(p?.liveUrl || bk.previewUrl);
      const previewUrl = sanitizeHttpUrl(p?.previewUrl || bk.previewUrl);
      const sourceUrl = sanitizeHttpUrl(p?.sourceUrl || bk.sourceUrl);
      merged.push({
        key: p?.id || bk.bookingRef,
        name: p?.websiteName || bk.websiteName || 'Custom Website',
        bookingRef: bk.bookingRef,
        status: p?.status || (bk.status === 'Completed' ? 'Published' : bk.status === 'Approved' ? 'Design Stage' : 'Setup Pending'),
        progress: p ? p.progress : bk.projectProgress ?? 5,
        version: p?.version || 'v1.0.0',
        liveUrl: liveUrl || undefined,
        previewUrl: previewUrl || undefined,
        sourceUrl: sourceUrl || undefined,
        customizations: p?.appliedCustomizations?.length ? p.appliedCustomizations : bk.selectedFeatures || [],
        animations: p?.appliedAnimations?.length ? p.appliedAnimations : bk.animationLevel ? [bk.animationLevel] : [],
        tasks: p?.tasks || [],
        history: p?.activityHistory || [],
        bucket: normalizeWebsiteBucket(p?.status, bk.status, Boolean(liveUrl)),
      });
    }

    for (const p of websiteProjects) {
      if (p.bookingRef && seenRefs.has(p.bookingRef)) continue;
      const liveUrl = sanitizeHttpUrl(p.liveUrl);
      merged.push({
        key: p.id,
        name: p.websiteName,
        bookingRef: p.bookingRef,
        status: p.status,
        progress: p.progress,
        version: p.version,
        liveUrl: liveUrl || undefined,
        previewUrl: sanitizeHttpUrl(p.previewUrl) || undefined,
        sourceUrl: sanitizeHttpUrl(p.sourceUrl) || undefined,
        customizations: p.appliedCustomizations || [],
        animations: p.appliedAnimations || [],
        tasks: p.tasks || [],
        history: p.activityHistory || [],
        bucket: normalizeWebsiteBucket(p.status, undefined, Boolean(liveUrl)),
      });
    }

    if (websiteFilter === 'all') return merged;
    return merged.filter((w) => w.bucket === websiteFilter);
  }, [bookings, websiteProjects, projectByRef, websiteFilter]);

  const filteredNotifications = useMemo(() => {
    const q = notifSearch.trim().toLowerCase();
    return notifications.filter((n) => {
      if (notifCategory !== 'All' && n.category !== notifCategory) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q) ||
        (n.bookingRef || '').toLowerCase().includes(q)
      );
    });
  }, [notifications, notifSearch, notifCategory]);

  const missingProfileFields =
    profileLoaded &&
    (!profilePhone.trim() ||
      !profileAddress.trim() ||
      !profileCity.trim() ||
      !profileState.trim() ||
      !profilePin.trim());

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setAuthError('');
    try {
      const userRef = doc(db, 'users', user.uid);
      const snap = await getDoc(userRef);
      const mutableFields = {
        displayName: (profileName.trim() || getUserDisplayName(user) || 'Customer').slice(0, 120),
        phone: profilePhone.trim().slice(0, 30),
        whatsapp: profilePhone.trim().slice(0, 30),
        address: profileAddress.trim().slice(0, 300),
        city: profileCity.trim().slice(0, 100),
        state: profileState.trim().slice(0, 100),
        pinCode: profilePin.trim().slice(0, 20),
        country: (profileCountry.trim() || 'India').slice(0, 80),
        locationPermission: locPerm,
        updatedAt: serverTimestamp(),
      };
      if (snap.exists()) {
        await updateDoc(userRef, mutableFields);
      } else {
        await setDoc(userRef, {
          uid: user.uid,
          email: (user.email || 'user@example.com').slice(0, 160),
          ...mutableFields,
          createdAt: serverTimestamp(),
        });
      }
      showToast('Profile saved successfully.');
    } catch {
      setAuthError('Could not save profile details.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleLocation = () => {
    if (!user) return;
    const persistLoc = async (patch: Record<string, unknown>) => {
      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          await updateDoc(userRef, { ...patch, updatedAt: serverTimestamp() });
        } else {
          await setDoc(userRef, {
            uid: user.uid,
            displayName: (profileName.trim() || getUserDisplayName(user) || 'Customer').slice(0, 120),
            email: (user.email || 'user@example.com').slice(0, 160),
            ...patch,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // non-blocking
      }
    };
    if (locPerm === 'granted') {
      setLocPerm('withdrawn');
      void persistLoc({ locationPermission: 'withdrawn', locationUpdatedAt: new Date().toISOString() });
      showToast('Location consent withdrawn.');
      return;
    }
    if (!navigator.geolocation) {
      showToast('Geolocation is not available in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocPerm('granted');
        void persistLoc({
          locationPermission: 'granted',
          latitude: Number(pos.coords.latitude.toFixed(5)),
          longitude: Number(pos.coords.longitude.toFixed(5)),
          locationUpdatedAt: new Date().toISOString(),
        });
        showToast('Approximate location saved with your consent.');
      },
      () => {
        setLocPerm('denied');
        showToast('Location permission declined.');
      },
    );
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg('');
    if (newPass.length < 6) {
      setPassMsg('New password must be at least 6 characters.');
      return;
    }
    const res = await changeCurrentUserPassword(curPass, newPass);
    if (!res.ok) {
      setPassMsg(res.error || 'Could not update password.');
      return;
    }
    setCurPass('');
    setNewPass('');
    setPassMsg('Password updated successfully.');
  };

  const submitReschedule = async () => {
    if (!rescheduleTarget?.id || !newDate) return;
    try {
      await updateDoc(doc(db, 'bookings', rescheduleTarget.id), {
        rescheduleRequestedDate: newDate.slice(0, 20),
        rescheduleRequestedTime: newTime.slice(0, 20),
        updatedAt: serverTimestamp(),
      });
      showToast(`Reschedule request sent for ${rescheduleTarget.bookingRef}.`);
      setRescheduleTarget(null);
    } catch {
      showToast('Unable to send reschedule request.');
    }
  };

  const submitCancel = async () => {
    if (!cancelTarget?.id) return;
    try {
      await updateDoc(doc(db, 'bookings', cancelTarget.id), {
        cancellationReason: (cancelReason.trim() || 'Requested by customer').slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      showToast(`Cancellation request sent for ${cancelTarget.bookingRef}.`);
      setCancelTarget(null);
      setCancelReason('');
    } catch {
      showToast('Unable to send cancellation request.');
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !chatText.trim()) return;
    try {
      await addDoc(collection(db, 'messages'), {
        conversationId: user.uid,
        userId: user.uid,
        senderRole: 'customer',
        senderName: (profileName.trim() || getUserDisplayName(user) || 'Customer').slice(0, 100),
        text: chatText.trim().slice(0, 1500),
        readByAdmin: false,
        readByCustomer: true,
        createdAt: serverTimestamp(),
      });
      setChatText('');
    } catch {
      showToast('Could not send message. Please try again.');
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || reviewComment.trim().length < 5) return;
    try {
      await addDoc(collection(db, 'reviews'), {
        userId: user.uid,
        authorName: (profileName.trim() || getUserDisplayName(user) || 'Customer').slice(0, 100),
        role: reviewRole.trim().slice(0, 100),
        company: reviewCompany.trim().slice(0, 100),
        rating: Math.min(5, Math.max(1, reviewRating)),
        comment: reviewComment.trim().slice(0, 1000),
        verified: false,
        approved: false,
        createdAt: serverTimestamp(),
      });
      setReviewComment('');
      setReviewSent(true);
      showToast('Review submitted for owner approval. Thank you!');
    } catch {
      showToast('Could not submit review right now. Please verify your email first.');
    }
  };

  const handleMarkNotifRead = async (id?: string, markAll = false) => {
    if (!user) return;
    const token = await getAccessToken(user);
    if (!token) return;
    await fetch('/api/user/notifications/mark-read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(markAll ? { markAll: true } : { id, read: true }),
    });
  };

  const handleDeleteNotif = async (id: string) => {
    if (!user) return;
    const token = await getAccessToken(user);
    if (!token) return;
    await fetch('/api/user/notifications/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ id }),
    });
  };

  const handleSaveNotifPrefs = async (next: NotificationPreferences) => {
    const locked: NotificationPreferences = { ...next, securityAlerts: true, accountAlerts: true };
    setNotifPrefs(locked);
    if (!user) return;
    const token = await getAccessToken(user);
    if (!token) return;
    const res = await fetch('/api/user/notifications/preferences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(locked),
    });
    if (res.ok) showToast('Notification preferences updated.');
  };

  const handleDownloadCsv = () => {
    const csv = buildUserBookingsCsv(bookings);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NEXTRA-My-Bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported bookings CSV.');
  };

  const handleDownloadPersonalPdf = async () => {
    if (!user) return;
    const token = await getAccessToken(user);
    if (!token) return;
    setReportPdfBusy(true);
    try {
      const res = await fetch('/api/user/reports/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ filterLabel: `Personal Report (${analyticsRange.toUpperCase()})` }),
      });
      if (!res.ok) {
        showToast('Could not generate PDF report right now.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `NEXTRA-My-Bookings-${new Date().toISOString().slice(0, 10)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Downloaded personal PDF report.');
    } finally {
      setReportPdfBusy(false);
    }
  };

  if (!user) {
    return (
      <section className="max-w-lg mx-auto px-4 py-20 text-center space-y-5">
        <div className="p-8 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-[#D6B36A]/25 space-y-4 shadow-sm">
          <UserCircle className="w-12 h-12 mx-auto text-[#1769D2] dark:text-[#4DA6FF]" />
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Customer Portal
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Sign in to view live booking tracking, analytics, website progress, notifications, delivered websites, and direct chat with {BRAND.owner}.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenAuth?.('signin')}
              className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-[#168BFF] to-[#793CFF] cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth?.('signup')}
              className="px-6 py-2.5 rounded-xl text-sm font-semibold border border-slate-300 dark:border-white/20 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Categorized User Sidebar (7 groups — Module R)
  const navGroups: DashboardNavGroup<UserTab>[] = [
    {
      id: 'overview',
      label: 'My Overview',
      items: [
        { id: 'overview', label: 'Dashboard Summary', icon: <LayoutDashboard className="w-4 h-4" /> },
      ],
    },
    {
      id: 'bookings',
      label: 'My Bookings',
      items: [
        { id: 'bookings', label: 'Booking Timeline', icon: <Calendar className="w-4 h-4" />, badge: stats.totalBookings || undefined },
      ],
    },
    {
      id: 'websites',
      label: 'My Websites',
      items: [
        { id: 'websites', label: 'Delivered Websites', icon: <Globe className="w-4 h-4" />, badge: deliveredBookings.length || undefined, badgeTone: 'emerald' },
      ],
    },
    {
      id: 'tracking',
      label: 'Live Tracking',
      items: [
        { id: 'tracking', label: 'Website Live Status', icon: <Activity className="w-4 h-4" />, badge: stats.underDevelopmentWebsites || undefined, badgeTone: 'blue' },
      ],
    },
    {
      id: 'reports',
      label: 'Reports & Analytics',
      items: [
        { id: 'analytics', label: 'Booking Analytics', icon: <BarChart3 className="w-4 h-4" /> },
      ],
    },
    {
      id: 'communication',
      label: 'Communication',
      items: [
        { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" />, badge: unreadNotifCount || undefined, badgeTone: 'rose' },
        { id: 'messages', label: 'Chat With Admin', icon: <MessageCircle className="w-4 h-4" />, badge: unreadAdminChatCount || undefined, badgeTone: 'rose' },
        { id: 'reviews', label: 'Write A Review', icon: <Star className="w-4 h-4" /> },
      ],
    },
    {
      id: 'account',
      label: 'Account & Security',
      items: [
        { id: 'profile', label: 'Profile & Address', icon: <UserCircle className="w-4 h-4" /> },
        { id: 'security', label: 'Password & Privacy', icon: <ShieldCheck className="w-4 h-4" /> },
      ],
    },
  ];

  const kpiCards: Array<{
    label: string;
    value: number;
    accent: string;
    onClick: () => void;
  }> = [
    { label: 'Total Bookings', value: stats.totalBookings, accent: 'text-[#168BFF]', onClick: () => { setBookingFilter('all'); setTab('bookings'); } },
    { label: 'Completed Bookings', value: stats.completedBookings, accent: 'text-emerald-500', onClick: () => { setBookingFilter('completed'); setTab('bookings'); } },
    { label: 'Processing Bookings', value: stats.processingBookings, accent: 'text-indigo-400', onClick: () => { setBookingFilter('processing'); setTab('bookings'); } },
    { label: 'Pending Bookings', value: stats.pendingBookings, accent: 'text-amber-500', onClick: () => { setBookingFilter('pending'); setTab('bookings'); } },
    { label: 'Approved Bookings', value: stats.approvedBookings, accent: 'text-sky-400', onClick: () => { setBookingFilter('approved'); setTab('bookings'); } },
    { label: 'Rejected Bookings', value: stats.rejectedBookings, accent: 'text-rose-500', onClick: () => { setBookingFilter('rejected'); setTab('bookings'); } },
    { label: 'Cancelled Bookings', value: stats.cancelledBookings, accent: 'text-slate-400', onClick: () => { setBookingFilter('cancelled'); setTab('bookings'); } },
    { label: 'Total Websites', value: stats.totalWebsites, accent: 'text-[#793CFF]', onClick: () => { setWebsiteFilter('all'); setTab('tracking'); } },
    { label: 'Published Websites', value: stats.publishedWebsites, accent: 'text-emerald-500', onClick: () => { setWebsiteFilter('published'); setTab('tracking'); } },
    { label: 'Under Development', value: stats.underDevelopmentWebsites, accent: 'text-[#168BFF]', onClick: () => { setWebsiteFilter('under_development'); setTab('tracking'); } },
    { label: 'Pending Websites', value: stats.pendingWebsites, accent: 'text-amber-500', onClick: () => { setWebsiteFilter('pending'); setTab('tracking'); } },
    { label: 'Completed Websites', value: stats.completedWebsites, accent: 'text-teal-400', onClick: () => { setWebsiteFilter('completed'); setTab('tracking'); } },
  ];

  const statusBadgeColor = (status: string) => {
    const b = normalizeBookingBucket(status);
    if (b === 'completed') return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30';
    if (b === 'approved') return 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30';
    if (b === 'processing') return 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/30';
    if (b === 'rejected') return 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30';
    if (b === 'cancelled') return 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30';
    return 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30';
  };

  return (
    <DashboardShell
      storagePrefix="nextra-user-sidebar"
      layoutIdPrefix="user-nav"
      brandTitle="My Portal"
      brandSubtitle={getUserDisplayName(user) || user.email || 'Member'}
      brandIcon={<UserCircle className="w-5 h-5" />}
      groups={navGroups}
      activeId={tab}
      onSelect={setTab}
      headerMeta={
        liveSyncedAt ? (
          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-500 ml-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live Sync
          </span>
        ) : null
      }
      headerActions={
        <>
          <button
            type="button"
            onClick={onStartBooking}
            className="px-3.5 py-2 rounded-lg text-xs font-bold text-white bg-gradient-to-r from-[#168BFF] to-[#793CFF] hover:brightness-110 cursor-pointer"
          >
            + New Booking
          </button>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/15 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>
        </>
      }
    >
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {notice}
        </div>
      )}
      {authError && (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> {authError}
        </div>
      )}

      {missingProfileFields && tab === 'overview' && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-200">
          <span>Complete your phone and address once to speed up slot reservations and invoices.</span>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className="px-3 py-1.5 rounded-lg bg-[#D6B36A] text-[#050816] font-bold cursor-pointer"
          >
            Complete Profile
          </button>
        </div>
      )}

      {/* ============ OVERVIEW: 12 CLICKABLE REAL-DB STATS ============ */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {kpiCards.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={c.onClick}
                className="text-left p-4 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 hover:border-[#168BFF] transition-all cursor-pointer group"
              >
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                  {c.label}
                </p>
                <p className={`font-display text-2xl sm:text-3xl font-extrabold mt-1 tabular-nums ${c.accent}`}>
                  {loading ? '—' : c.value}
                </p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Recent Booking Activity
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('bookings')}
                  className="text-xs font-semibold text-[#168BFF] hover:underline cursor-pointer"
                >
                  View All
                </button>
              </div>
              {bookings.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">No bookings yet. Reserve your first website slot to begin live tracking!</p>
              ) : (
                <div className="space-y-2.5">
                  {bookings.slice(0, 4).map((b) => (
                    <div
                      key={b.bookingRef}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {b.websiteName || 'Custom Website'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {b.bookingRef} · {b.preferredDate} · {b.preferredTime}
                        </p>
                      </div>
                      <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold border shrink-0 ${statusBadgeColor(b.status)}`}>
                        {b.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Recent Notifications
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('notifications')}
                  className="text-xs font-semibold text-[#168BFF] hover:underline cursor-pointer"
                >
                  Open Center ({unreadNotifCount})
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">No alerts yet. Real-time updates on bookings, websites, and replies appear here.</p>
              ) : (
                <div className="space-y-2.5">
                  {notifications.slice(0, 4).map((n) => (
                    <div
                      key={n.id}
                      className={`p-3 rounded-xl border text-xs ${
                        n.read
                          ? 'bg-slate-50 dark:bg-[#050816] border-slate-200 dark:border-white/10'
                          : 'bg-[#168BFF]/10 border-[#168BFF]/35'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">{n.title}</span>
                        <span className="text-[10px] font-semibold text-[#168BFF]">{n.category}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                        {n.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============ BOOKINGS TIMELINE & HISTORY ============ */}
      {tab === 'bookings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'pending', 'approved', 'processing', 'completed', 'rejected', 'cancelled'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setBookingFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer border transition-colors ${
                  bookingFilter === f
                    ? 'bg-[#168BFF] text-white border-[#168BFF]'
                    : 'bg-white dark:bg-[#0B1530] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {filteredBookings.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 text-center text-xs text-slate-400">
              No bookings match this filter.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredBookings.map((bk) => {
                const timeline = buildBookingTimeline(bk, bk.statusHistory || []);
                const safeLive = sanitizeHttpUrl(bk.previewUrl);
                return (
                  <div
                    key={bk.bookingRef}
                    className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#1769D2] dark:text-[#4DA6FF]">
                            {bk.bookingRef}
                          </span>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${statusBadgeColor(bk.status)}`}>
                            {bk.status}
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                          {bk.websiteName || 'Custom Website'}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Slot: {bk.preferredDate} · {bk.preferredTime} · Est. {bk.estimatedDaysMin}-{bk.estimatedDaysMax} days
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] uppercase font-bold text-slate-400">Progress</p>
                        <p className="font-display text-2xl font-extrabold text-[#168BFF] tabular-nums">
                          {bk.projectProgress ?? 0}%
                        </p>
                      </div>
                    </div>

                    {/* Visual Status Timeline */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2">
                      {timeline.map((step, i) => (
                        <div
                          key={`${bk.bookingRef}-${step.label}-${i}`}
                          className={`p-2.5 rounded-xl border text-[11px] ${
                            step.state === 'done'
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                              : step.state === 'current'
                                ? 'bg-[#168BFF]/15 border-[#168BFF] text-[#1769D2] dark:text-[#4DA6FF] font-bold'
                                : step.state === 'stopped'
                                  ? 'bg-rose-500/10 border-rose-500/35 text-rose-600 dark:text-rose-300 font-bold'
                                  : 'bg-slate-50 dark:bg-[#050816] border-slate-200 dark:border-white/10 text-slate-400'
                          }`}
                        >
                          <p className="truncate font-semibold">{step.label}</p>
                          {step.detail && (
                            <p className="text-[10px] opacity-80 truncate mt-0.5" title={step.detail}>
                              {step.detail}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>

                    {bk.ownerNotes && (
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10 text-xs">
                        <span className="font-bold text-[#B58B40] dark:text-[#D6B36A]">Admin Remark: </span>
                        <span className="text-slate-700 dark:text-slate-300">{bk.ownerNotes}</span>
                      </div>
                    )}

                    {/* Status Change History */}
                    {bk.statusHistory && bk.statusHistory.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Status Change History
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {bk.statusHistory.slice(-5).map((h, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-1 rounded-md text-[10px] bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 inline-flex items-center gap-1"
                            >
                              <Clock className="w-3 h-3" /> {h.status} · {new Date(h.changedAt).toLocaleDateString()}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
                      <button
                        type="button"
                        disabled={pdfBusyRef === bk.bookingRef}
                        onClick={async () => {
                          setPdfBusyRef(bk.bookingRef);
                          const res = await downloadBookingPdf(bk, { user });
                          setPdfBusyRef('');
                          if (!res.ok) showToast(res.error || 'Could not download receipt PDF.');
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/15 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        {pdfBusyRef === bk.bookingRef ? 'Generating...' : 'PDF Receipt'}
                      </button>

                      {normalizeBookingBucket(bk.status) !== 'completed' &&
                        normalizeBookingBucket(bk.status) !== 'cancelled' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setRescheduleTarget(bk);
                                setNewDate(bk.preferredDate);
                                setNewTime(bk.preferredTime);
                              }}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/15 cursor-pointer"
                            >
                              Request Reschedule
                            </button>
                            <button
                              type="button"
                              onClick={() => setCancelTarget(bk)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-500 border border-rose-500/30 hover:bg-rose-500/10 cursor-pointer"
                            >
                              Cancel Request
                            </button>
                          </>
                        )}

                      <button
                        type="button"
                        onClick={() => setTab('messages')}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#168BFF] border border-[#168BFF]/30 hover:bg-[#168BFF]/10 cursor-pointer"
                      >
                        Contact Admin
                      </button>

                      {safeLive && (
                        <a
                          href={safeLive}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-auto px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white inline-flex items-center gap-1.5"
                        >
                          Open Live Site <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============ DELIVERED WEBSITES ============ */}
      {tab === 'websites' && (
        <div className="space-y-4">
          {deliveredBookings.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 text-center space-y-2">
              <Globe className="w-8 h-8 mx-auto text-slate-400" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">No Delivered Websites Yet</p>
              <p className="text-xs text-slate-500">
                Once Kishan Kumar delivers your completed website, its live URL, source link, and interactive preview appear right here.
              </p>
            </div>
          ) : (
            deliveredBookings.map((bk) => {
              const safeUrl = sanitizeHttpUrl(bk.previewUrl);
              const safeSrc = sanitizeHttpUrl(bk.sourceUrl);
              const previewOpen = previewOpenId === bk.bookingRef;
              return (
                <div
                  key={bk.bookingRef}
                  className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-emerald-500/35 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-emerald-500">Your Website Is Ready!</span>
                      <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                        {bk.websiteName}
                      </h3>
                      <p className="text-xs text-slate-500">{bk.bookingRef}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {safeUrl && (
                        <>
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white inline-flex items-center gap-1.5"
                          >
                            Open Live Website <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => setPreviewOpenId(previewOpen ? null : bk.bookingRef)}
                            className="px-3 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-white/20 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <MonitorPlay className="w-3.5 h-3.5" /> {previewOpen ? 'Hide Preview' : 'Use Here'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(safeUrl);
                              setCopiedRef(bk.bookingRef);
                              setTimeout(() => setCopiedRef(''), 2000);
                            }}
                            className="px-3 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-white/20 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" /> {copiedRef === bk.bookingRef ? 'Copied!' : 'Copy URL'}
                          </button>
                        </>
                      )}
                      {safeSrc && (
                        <a
                          href={safeSrc}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-white/20 inline-flex items-center gap-1.5"
                        >
                          <Code2 className="w-3.5 h-3.5" /> Source Code
                        </a>
                      )}
                    </div>
                  </div>
                  {bk.deliveryNotes && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#050816] p-3 rounded-xl border border-slate-200 dark:border-white/10 whitespace-pre-wrap">
                      {bk.deliveryNotes}
                    </p>
                  )}
                  {previewOpen && safeUrl && (
                    <iframe
                      title={`${bk.websiteName} Live Preview`}
                      src={safeUrl}
                      sandbox="allow-scripts allow-same-origin allow-forms"
                      className="w-full h-[520px] rounded-xl border border-slate-200 dark:border-white/15 bg-white"
                    />
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ============ LIVE WEBSITE TRACKING ============ */}
      {tab === 'tracking' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['all', 'published', 'under_development', 'completed', 'pending'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setWebsiteFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer border ${
                  websiteFilter === f
                    ? 'bg-[#793CFF] text-white border-[#793CFF]'
                    : 'bg-white dark:bg-[#0B1530] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                {f.replace(/_/g, ' ')}
              </button>
            ))}
          </div>

          {trackedWebsites.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 text-center text-xs text-slate-400">
              No website tracking projects match this filter yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {trackedWebsites.map((w) => (
                <div
                  key={w.key}
                  className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-[#168BFF]">{w.status}</p>
                      <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                        {w.name}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        {w.bookingRef ? `${w.bookingRef} · ` : ''}Version {w.version}
                      </p>
                    </div>
                    <span className="font-display text-xl font-extrabold text-[#168BFF] tabular-nums">
                      {w.progress}%
                    </span>
                  </div>

                  <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#168BFF] to-[#793CFF] transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, w.progress))}%` }}
                    />
                  </div>

                  {w.tasks.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold uppercase text-slate-400">Task Progress</p>
                      {w.tasks.map((t) => (
                        <div key={t.id} className="text-xs flex items-center gap-2 text-slate-600 dark:text-slate-300">
                          <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${t.completed ? 'text-emerald-500' : 'text-slate-400/50'}`} />
                          <span className={t.completed ? 'line-through opacity-70' : ''}>{t.title}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {(w.customizations.length > 0 || w.animations.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {w.animations.map((a) => (
                        <span key={a} className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#793CFF]/15 text-[#7544D6] dark:text-[#C4A8FF]">
                          Motion: {a}
                        </span>
                      ))}
                      {w.customizations.slice(0, 6).map((c) => (
                        <span key={c} className="px-2 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                          {c}
                        </span>
                      ))}
                    </div>
                  )}

                  {w.liveUrl && (
                    <a
                      href={w.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-500 hover:underline pt-1"
                    >
                      Open Live Website <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ============ BOOKING ANALYTICS & EXPORTS ============ */}
      {tab === 'analytics' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 bg-white dark:bg-[#0B1530] p-1 rounded-xl border border-slate-200 dark:border-white/10">
              {(['daily', 'weekly', 'monthly', 'yearly'] as AnalyticsRange[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setAnalyticsRange(r)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                    analyticsRange === r ? 'bg-[#168BFF] text-white' : 'text-slate-500 dark:text-slate-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/15 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
              <button
                type="button"
                disabled={reportPdfBusy}
                onClick={() => void handleDownloadPersonalPdf()}
                className="px-3.5 py-2 rounded-lg text-xs font-bold bg-[#168BFF] text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <FileDown className="w-3.5 h-3.5" /> {reportPdfBusy ? 'Building PDF...' : 'Export PDF'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10">
              <p className="text-[11px] text-slate-500">Completion Rate</p>
              <p className="font-display text-2xl font-extrabold text-emerald-500 mt-1 tabular-nums">
                {analytics.completionRate}%
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10">
              <p className="text-[11px] text-slate-500">Approval / Active Rate</p>
              <p className="font-display text-2xl font-extrabold text-[#168BFF] mt-1 tabular-nums">
                {analytics.approvalRate}%
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10">
              <p className="text-[11px] text-slate-500">Cancellation Rate</p>
              <p className="font-display text-2xl font-extrabold text-rose-500 mt-1 tabular-nums">
                {analytics.cancellationRate}%
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10">
              <p className="text-[11px] text-slate-500">Completed vs Pending</p>
              <p className="font-display text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {analytics.completed} / {analytics.pending}
              </p>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-4">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Booking Volume Trend ({analyticsRange})
            </h3>
            {analytics.series.length === 0 ? (
              <p className="text-xs text-slate-400">No bookings yet to graph.</p>
            ) : (
              <div className="flex items-end gap-3 h-48 pt-4 overflow-x-auto">
                {analytics.series.map((pt) => {
                  const maxTotal = Math.max(1, ...analytics.series.map((s) => s.total));
                  const pct = Math.max(8, Math.round((pt.total / maxTotal) * 100));
                  return (
                    <div key={pt.key} className="flex flex-col items-center gap-1.5 min-w-[44px] flex-1 h-full justify-end">
                      <span className="text-[10px] font-bold text-slate-500 tabular-nums">{pt.total}</span>
                      <div
                        className="w-full max-w-[42px] rounded-t-lg bg-gradient-to-t from-[#168BFF] to-[#793CFF] transition-all"
                        style={{ height: `${pct}%` }}
                        title={`${pt.label}: ${pt.total} total (${pt.completed} completed, ${pt.pending} pending)`}
                      />
                      <span className="text-[10px] text-slate-400 truncate max-w-[54px]">{pt.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============ DEDICATED NOTIFICATION CENTER ============ */}
      {tab === 'notifications' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={notifSearch}
                onChange={(e) => setNotifSearch(e.target.value)}
                placeholder="Search notifications..."
                className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10"
              />
            </div>
            <select
              value={notifCategory}
              onChange={(e) => setNotifCategory(e.target.value as 'All' | NotificationCategory)}
              className="px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10"
            >
              {(['All', 'Booking', 'Website', 'Admin Message', 'Account', 'Security', 'System'] as const).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {unreadNotifCount > 0 && (
              <button
                type="button"
                onClick={() => void handleMarkNotifRead(undefined, true)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-white/15 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark All Read
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {filteredNotifications.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 text-center text-xs text-slate-400">
                No notifications found.
              </div>
            ) : (
              filteredNotifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                    n.read
                      ? 'bg-white dark:bg-[#0B1530] border-slate-200 dark:border-white/10'
                      : 'bg-[#168BFF]/10 border-[#168BFF]/35'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase text-[#168BFF]">{n.category}</span>
                      {n.bookingRef && (
                        <span className="font-mono text-[10px] text-slate-400">{n.bookingRef}</span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{n.title}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!n.read && n.id && (
                      <button
                        type="button"
                        onClick={() => void handleMarkNotifRead(n.id)}
                        className="px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-[#168BFF] text-white cursor-pointer"
                      >
                        Mark Read
                      </button>
                    )}
                    {n.id && (
                      <button
                        type="button"
                        aria-label="Delete notification"
                        onClick={() => void handleDeleteNotif(n.id!)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Notification Preferences
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {(
                [
                  ['bookingAlerts', 'Booking Status Updates'],
                  ['websiteAlerts', 'Website Milestone Updates'],
                  ['messageAlerts', 'Admin Chat Replies'],
                  ['systemAlerts', 'Platform System Updates'],
                  ['emailAlerts', 'Email Copy Notifications'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10 flex items-center justify-between cursor-pointer"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={notifPrefs[key]}
                    onChange={(e) => void handleSaveNotifPrefs({ ...notifPrefs, [key]: e.target.checked })}
                  />
                </label>
              ))}
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-emerald-700 dark:text-emerald-300">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Lock className="w-3.5 h-3.5" /> Security &amp; Account Alerts
                </span>
                <span className="text-[10px] font-bold">LOCKED ON</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============ CHAT WITH ADMIN ============ */}
      {tab === 'messages' && (
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Direct Chat With {BRAND.owner}
            </h3>
            <a
              href={buildWhatsAppUrl('Hi Kishan, I need help with my NEXTRA AI website booking.')}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-emerald-500 hover:underline"
            >
              WhatsApp {BRAND.whatsappNumber}
            </a>
          </div>
          <div className="h-80 overflow-y-auto nx-sidebar-scroll space-y-2.5 p-3 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/10">
            {messages.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">Start a conversation with Kishan Kumar.</p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[80%] p-3 rounded-xl text-xs ${
                    m.senderRole === 'customer'
                      ? 'ml-auto bg-[#168BFF] text-white'
                      : 'mr-auto bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <p className="font-bold text-[10px] opacity-80 mb-0.5">{m.senderName}</p>
                  <p className="whitespace-pre-wrap">{m.text}</p>
                </div>
              ))
            )}
          </div>
          <form onSubmit={(e) => void sendMessage(e)} className="flex gap-2">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Write your message to admin..."
              className="flex-1 px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#168BFF] to-[#793CFF] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" /> Send
            </button>
          </form>
        </div>
      )}

      {/* ============ REVIEWS ============ */}
      {tab === 'reviews' && (
        <form
          onSubmit={(e) => void submitReview(e)}
          className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-4 max-w-2xl"
        >
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">Share Your Experience</h3>
          {reviewSent && (
            <p className="text-xs text-emerald-500 font-semibold">Thank you! Your review is awaiting approval.</p>
          )}
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setReviewRating(n)}
                className="cursor-pointer"
                aria-label={`Rate ${n} stars`}
              >
                <Star className={`w-6 h-6 ${n <= reviewRating ? 'text-amber-400 fill-amber-400' : 'text-slate-400'}`} />
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input
              type="text"
              value={reviewRole}
              onChange={(e) => setReviewRole(e.target.value)}
              placeholder="Your Role (optional)"
              className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            />
            <input
              type="text"
              value={reviewCompany}
              onChange={(e) => setReviewCompany(e.target.value)}
              placeholder="Business / Company (optional)"
              className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            />
          </div>
          <textarea
            rows={4}
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
            placeholder="Write your honest feedback..."
            className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#168BFF] to-[#793CFF] cursor-pointer"
          >
            Submit Review
          </button>
        </form>
      )}

      {/* ============ PROFILE & ADDRESS ============ */}
      {tab === 'profile' && (
        <form
          onSubmit={(e) => void saveProfile(e)}
          className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-4 max-w-2xl"
        >
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">Profile &amp; Billing Address</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Full Name"
              className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            />
            <input
              type="text"
              value={profilePhone}
              onChange={(e) => setProfilePhone(e.target.value)}
              placeholder="Phone / WhatsApp"
              className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            />
            <input
              type="text"
              value={profileAddress}
              onChange={(e) => setProfileAddress(e.target.value)}
              placeholder="Street Address"
              className="sm:col-span-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            />
            <input
              type="text"
              value={profileCity}
              onChange={(e) => setProfileCity(e.target.value)}
              placeholder="City"
              className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            />
            <input
              type="text"
              value={profileState}
              onChange={(e) => setProfileState(e.target.value)}
              placeholder="State"
              className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            />
            <input
              type="text"
              value={profilePin}
              onChange={(e) => setProfilePin(e.target.value)}
              placeholder="PIN Code"
              className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            />
            <input
              type="text"
              value={profileCountry}
              onChange={(e) => setProfileCountry(e.target.value)}
              placeholder="Country"
              className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleToggleLocation}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/15 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              {locPerm === 'granted' ? 'Withdraw GPS Consent' : 'Save Approximate Location'}
            </button>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#168BFF] to-[#793CFF] cursor-pointer disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      )}

      {/* ============ ACCOUNT SECURITY ============ */}
      {tab === 'security' && (
        <div className="space-y-4 max-w-xl">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-2 text-xs">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" /> Account Status
            </h3>
            <p className="text-slate-600 dark:text-slate-300">
              Signed in as: <strong>{user.email}</strong>
            </p>
            <p className="text-slate-500">
              Mandatory Security &amp; Account Alerts are locked ON so you are notified immediately about important account events.
            </p>
          </div>

          {isEmailPasswordUser(user) ? (
            <form
              onSubmit={(e) => void handlePasswordChange(e)}
              className="p-5 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 space-y-3 text-xs"
            >
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#168BFF]" /> Change Password
              </h3>
              {passMsg && <p className="font-semibold text-[#168BFF]">{passMsg}</p>}
              <input
                type="password"
                value={curPass}
                onChange={(e) => setCurPass(e.target.value)}
                placeholder="Current password"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
              />
              <input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="New password"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#168BFF] cursor-pointer"
              >
                Update Password
              </button>
            </form>
          ) : (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 text-xs text-slate-500 flex items-center gap-2">
              <RefreshCw className="w-4 h-4" /> Your account uses Google Sign-In. Password security is managed through your Google account.
            </div>
          )}
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/15 space-y-4 text-xs">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Request Reschedule ({rescheduleTarget.bookingRef})
            </h3>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            />
            <select
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            >
              {['10:00 AM', '11:00 AM', '12:00 PM', '02:00 PM', '04:00 PM', '06:00 PM'].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-white/15 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void submitReschedule()}
                className="px-4 py-2 rounded-lg bg-[#168BFF] text-white font-bold cursor-pointer"
              >
                Send Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Request Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/15 space-y-4 text-xs">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Cancel Booking ({cancelTarget.bookingRef})
            </h3>
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Optional reason for cancellation..."
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-white/15 cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="button"
                onClick={() => void submitCancel()}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
              >
                Submit Cancellation
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
};
