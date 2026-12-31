import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Calendar,
  Layers,
  Clock,
  MessageSquare,
  Star,
  Mail,
  Settings,
  LogOut,
  ShieldCheck,
  CheckCircle2,
  Trash2,
  Plus,
  Users,
  Smartphone,
  MapPin,
  KeyRound,
  RefreshCw,
  FileSpreadsheet,
  FileDown,
  Search,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  FlaskConical,
  Globe,
  ExternalLink,
  Send,
  X,
  Eye,
  ListChecks,
  Inbox,
  MailOpen,
  MailCheck,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  db,
  getAccessToken,
  isUserAdmin,
  isUserEmailVerified,
  signInWithGoogle,
  signOutUser,
  type AppUser,
} from '../lib/firebase';
import { adminFetchJson } from '../lib/adminApi';
import { downloadAdminReport, downloadBookingPdf } from '../lib/downloads';
import { sanitizeHttpUrl } from '../utils/websiteDelivery';
import { AdminDeploymentPanel } from './AdminDeploymentPanel';
import { AdminTestingPanel } from './AdminTestingPanel';
import { AdminOverviewPanel } from './AdminOverviewPanel';
import { AdminBookingFeaturesModal, AdminDemoCatalogBrowser } from './AdminBookingDemoInspector';
import { FullWorkingDemoView } from './FullWorkingDemoView';
import { DashboardShell, type DashboardNavGroup } from './DashboardShell';
import { MandatoryPasswordChangeModal } from './MandatoryPasswordChangeModal';
import { AdminSecurityPanel } from './AdminSecurityPanel';
import { AdminWebsiteProjectsPanel } from './AdminWebsiteProjectsPanel';
import { buildDemoFromBooking } from '../utils/demoMotion';
import { EXTENDED_BOOKING_STATUSES } from '../utils/trackingAnalytics';
import { BRAND } from '../data/brand';
import { CATEGORIES, DEMO_TEMPLATES } from '../data/templates';
import type {
  AppDevEnquiryRecord,
  AvailabilityConfig,
  BookingRecord,
  BookingStatus,
  ChatMessageRecord,
  ContactEnquiryRecord,
  CustomAdminSessionInfo,
  CustomerProfileRecord,
  DemoTemplate,
  EmailLogRecord,
  EstimateRange,
  ReviewRecord,
  SiteSettingsRecord,
  SlotLockRecord,
  WebsiteProjectRecord,
} from '../types';

interface AdminDashboardProps {
  user: AppUser | null;
  customAdminSession?: CustomAdminSessionInfo | null;
  onUpdateCustomAdminSession?: (patch: Partial<CustomAdminSessionInfo>) => void;
  onClearCustomAdmin?: () => void;
  onOpenAdminLogin?: () => void;
  availability: AvailabilityConfig;
  slotLocks: SlotLockRecord[];
  estimateOverrides: Record<string, EstimateRange>;
  siteSettings: SiteSettingsRecord;
  onRefreshConfig: () => void;
}

type AdminTab = 'overview' | 'deployment' | 'testing' | 'bookings' | 'websites' | 'reports' | 'customers' | 'appEnquiries' | 'availability' | 'estimates' | 'templates' | 'messages' | 'reviews' | 'emails' | 'security' | 'settings';

const STATUS_OPTIONS: BookingStatus[] = EXTENDED_BOOKING_STATUSES;

interface ActiveAdminSession {
  id: string;
  email: string;
  userAgent: string;
  createdAt: string;
  lastSeenAt: string;
  isCurrent: boolean;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  customAdminSession,
  onUpdateCustomAdminSession,
  onClearCustomAdmin,
  onOpenAdminLogin,
  availability,
  slotLocks,
  estimateOverrides,
  siteSettings,
  onRefreshConfig,
}) => {
  const googleAuthorized = isUserAdmin(user?.email, isUserEmailVerified(user));
  const authorized = googleAuthorized || Boolean(customAdminSession?.token);
  const [tab, setTab] = useState<AdminTab>(customAdminSession?.forcePasswordChange ? 'security' : 'overview');
  const [toast, setToast] = useState('');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Security & Sessions state
  const [sessions, setSessions] = useState<ActiveAdminSession[]>([]);
  const [secCurrentPass, setSecCurrentPass] = useState('');
  const [secNewEmail, setSecNewEmail] = useState(customAdminSession?.email || BRAND.email);
  const [secRecoveryEmail, setSecRecoveryEmail] = useState(customAdminSession?.recoveryEmail || BRAND.email);
  const [secNewPass, setSecNewPass] = useState('');
  const [secConfirmNewPass, setSecConfirmNewPass] = useState('');
  const [secShowPass, setSecShowPass] = useState(false);
  const [retryingLogId, setRetryingLogId] = useState('');

  const handleOwnerSignIn = async () => {
    setAuthError('');
    setSigningIn(true);
    const result = await signInWithGoogle();
    setSigningIn(false);
    if (result.error) {
      setAuthError(result.error);
    }
  };

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [contactEnquiries, setContactEnquiries] = useState<ContactEnquiryRecord[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLogRecord[]>([]);
  const [customTemplates, setCustomTemplates] = useState<DemoTemplate[]>([]);
  const [customers, setCustomers] = useState<CustomerProfileRecord[]>([]);
  const [appEnquiries, setAppEnquiries] = useState<AppDevEnquiryRecord[]>([]);
  const [websiteProjects, setWebsiteProjects] = useState<WebsiteProjectRecord[]>([]);
  const [securityAlertsCount, setSecurityAlertsCount] = useState(0);
  const [liveSyncedAt, setLiveSyncedAt] = useState('');
  const [apiSyncFailed, setApiSyncFailed] = useState(false);

  // Filters, sorting, pagination & export controls
  const [bkSearch, setBkSearch] = useState('');
  const [bkStatusFilter, setBkStatusFilter] = useState<'All' | BookingStatus>('All');
  const [bkCategoryFilter, setBkCategoryFilter] = useState<string>('All');
  const [bkTimeFilter, setBkTimeFilter] = useState<string>('All');
  const [bkPeriod, setBkPeriod] = useState<'all' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'>('all');
  const [bkDateFrom, setBkDateFrom] = useState('');
  const [bkDateTo, setBkDateTo] = useState('');
  const [bkSort, setBkSort] = useState<'order_desc' | 'slot_asc' | 'name_asc' | 'status_asc'>('order_desc');
  const [bkPage, setBkPage] = useState(1);
  const [exportingFormat, setExportingFormat] = useState<'' | 'excel' | 'pdf'>('');
  const [pdfBusyRef, setPdfBusyRef] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [bkOnlyDelivered, setBkOnlyDelivered] = useState(false);

  // Admin Website Demo Inspector state
  const [inspectFeaturesBooking, setInspectFeaturesBooking] = useState<BookingRecord | null>(null);
  const [livePreviewBooking, setLivePreviewBooking] = useState<BookingRecord | null>(null);
  const [livePreviewTemplate, setLivePreviewTemplate] = useState<DemoTemplate | null>(null);
  const allTemplates = useMemo(() => [...customTemplates, ...DEMO_TEMPLATES], [customTemplates]);

  // Website Delivery Handover modal state
  const [deliveryTarget, setDeliveryTarget] = useState<BookingRecord | null>(null);
  const [delLiveUrl, setDelLiveUrl] = useState('');
  const [delSourceUrl, setDelSourceUrl] = useState('');
  const [delNotes, setDelNotes] = useState('');
  const [delSendEmail, setDelSendEmail] = useState(true);
  const [delSaving, setDelSaving] = useState(false);
  const [delError, setDelError] = useState('');

  // Availability form
  const [blockedDateInput, setBlockedDateInput] = useState('');
  const [newSlotInput, setNewSlotInput] = useState('');
  const [localAvail, setLocalAvail] = useState<AvailabilityConfig>(availability);

  // Settings form
  const [localSettings, setLocalSettings] = useState<SiteSettingsRecord>(siteSettings);

  // Estimate editor
  const [selectedEstCat, setSelectedEstCat] = useState(CATEGORIES[0].id);
  const [estMin, setEstMin] = useState(CATEGORIES[0].baseMinDays);
  const [estMax, setEstMax] = useState(CATEGORIES[0].baseMaxDays);

  // Custom template form
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplCat, setTplCat] = useState(CATEGORIES[0].id);
  const [tplStyle, setTplStyle] = useState('Modern Luxury');
  const [tplComplexity, setTplComplexity] = useState<'Basic' | 'Standard' | 'Advanced'>('Standard');
  const [tplDesc, setTplDesc] = useState('');
  const [tplAccent, setTplAccent] = useState('#168BFF');
  const [tplBg, setTplBg] = useState<'dark' | 'light'>('dark');
  const [tplImageUrl, setTplImageUrl] = useState('');
  const [tplFeatured, setTplFeatured] = useState(false);
  const [tplTrending, setTplTrending] = useState(false);

  // Admin message reply & enquiry reply state
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [replyNotifyEmail, setReplyNotifyEmail] = useState<Record<string, boolean>>({});
  const [msgView, setMsgView] = useState<'all' | 'chats' | 'enquiries'>('all');
  const [enqReplyDraft, setEnqReplyDraft] = useState<Record<string, string>>({});
  const [enqReplyBusy, setEnqReplyBusy] = useState('');

  useEffect(() => {
    setLocalAvail(availability);
  }, [availability]);

  useEffect(() => {
    setLocalSettings(siteSettings);
  }, [siteSettings]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadSessions = async () => {
    if (!customAdminSession?.token) return;
    try {
      const res = await fetch('/api/admin/sessions', {
        headers: { Authorization: `Bearer ${customAdminSession.token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions || []);
      }
    } catch {
      // Ignore
    }
  };

  const toSec = (val: unknown): number => {
    if (val && typeof val === 'object' && 'seconds' in val) {
      return Number((val as { seconds?: unknown }).seconds || 0);
    }
    if (typeof val === 'string') {
      const ms = Date.parse(val);
      return Number.isFinite(ms) ? Math.floor(ms / 1000) : 0;
    }
    return 0;
  };

  const mapBookingDoc = (id: string, d: Record<string, unknown>): BookingRecord => ({
    id,
    bookingRef: String(d.bookingRef || id),
    userId: String(d.userId || ''),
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
    themePref: typeof d.themePref === 'string' ? (d.themePref as BookingRecord['themePref']) : undefined,
    primaryColor: typeof d.primaryColor === 'string' ? d.primaryColor : undefined,
    secondaryColor: typeof d.secondaryColor === 'string' ? d.secondaryColor : undefined,
    typography: typeof d.typography === 'string' ? d.typography : undefined,
    layoutStyle: typeof d.layoutStyle === 'string' ? d.layoutStyle : undefined,
    headerStyle: typeof d.headerStyle === 'string' ? d.headerStyle : undefined,
    buttonStyle: typeof d.buttonStyle === 'string' ? d.buttonStyle : undefined,
    footerNote: typeof d.footerNote === 'string' ? d.footerNote : undefined,
    sectionOrder: Array.isArray(d.sectionOrder) ? d.sectionOrder.map(String) : undefined,
    animationLevel: typeof d.animationLevel === 'string' ? (d.animationLevel as BookingRecord['animationLevel']) : undefined,
    designTone: typeof d.designTone === 'string' ? (d.designTone as BookingRecord['designTone']) : undefined,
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
    rescheduleRequestedDate: typeof d.rescheduleRequestedDate === 'string' ? d.rescheduleRequestedDate : undefined,
    rescheduleRequestedTime: typeof d.rescheduleRequestedTime === 'string' ? d.rescheduleRequestedTime : undefined,
    cancellationReason: typeof d.cancellationReason === 'string' ? d.cancellationReason : undefined,
    specialRequirements: typeof d.specialRequirements === 'string' ? d.specialRequirements : undefined,
    notes: typeof d.notes === 'string' ? d.notes : undefined,
    selectedPages: Array.isArray(d.selectedPages) ? d.selectedPages.map(String) : undefined,
    selectedFeatures: Array.isArray(d.selectedFeatures) ? d.selectedFeatures.map(String) : undefined,
    createdAt: d.createdAt,
  });

  const mapMessageDoc = (id: string, d: Record<string, unknown>): ChatMessageRecord => ({
    id,
    conversationId: String(d.conversationId || d.userId || ''),
    userId: String(d.userId || ''),
    senderRole: d.senderRole === 'admin' ? 'admin' : 'customer',
    senderName: String(d.senderName || 'Customer'),
    text: String(d.text || ''),
    readByAdmin: Boolean(d.readByAdmin),
    readByCustomer: Boolean(d.readByCustomer),
    createdAt: d.createdAt,
  });

  const mapEnquiryDoc = (id: string, d: Record<string, unknown>): ContactEnquiryRecord => ({
    id,
    name: String(d.name || 'Visitor'),
    email: String(d.email || ''),
    phone: typeof d.phone === 'string' ? d.phone : undefined,
    subject: String(d.subject || 'General Enquiry'),
    message: String(d.message || ''),
    readByAdmin: Boolean(d.readByAdmin),
    repliedAt: typeof d.repliedAt === 'string' ? d.repliedAt : undefined,
    createdAt: d.createdAt,
  });

  const loadAdminData = async () => {
    if (!authorized) return;

    // 1. Primary path: unified server API (works for BOTH Custom Admin Password AND Google Owner)
    try {
      const apiRes = await adminFetchJson<{
        ok?: boolean;
        code?: string;
        syncedAt?: string;
        securityAlertsCount?: number;
        bookings?: Array<Record<string, unknown>>;
        messages?: Array<Record<string, unknown>>;
        contactEnquiries?: Array<Record<string, unknown>>;
        reviews?: Array<Record<string, unknown>>;
        emailLogs?: Array<Record<string, unknown>>;
        customTemplates?: Array<Record<string, unknown>>;
        users?: Array<Record<string, unknown>>;
        appDevEnquiries?: Array<Record<string, unknown>>;
        websiteProjects?: Array<Record<string, unknown>>;
      }>('/api/admin/dashboard-data', { user, customAdminSession });

      if (apiRes.status === 403 && apiRes.data?.code === 'password-change-required') {
        onUpdateCustomAdminSession?.({ forcePasswordChange: true });
        return;
      }

      if (apiRes.ok && apiRes.data?.ok) {
        setApiSyncFailed(false);
        setLiveSyncedAt(apiRes.data.syncedAt || new Date().toISOString());
        setSecurityAlertsCount(Number(apiRes.data.securityAlertsCount || 0));
        if (Array.isArray(apiRes.data.websiteProjects)) {
          setWebsiteProjects(apiRes.data.websiteProjects as unknown as WebsiteProjectRecord[]);
        }

        const bkList = (apiRes.data.bookings || []).map((d) => mapBookingDoc(String(d.id || ''), d));
        bkList.sort((a, b) => toSec(b.createdAt) - toSec(a.createdAt));
        setBookings(bkList);

        const msgList = (apiRes.data.messages || []).map((d) => mapMessageDoc(String(d.id || ''), d));
        msgList.sort((a, b) => toSec(a.createdAt) - toSec(b.createdAt));
        setMessages(msgList);

        const cList = (apiRes.data.contactEnquiries || []).map((d) => mapEnquiryDoc(String(d.id || ''), d));
        cList.sort((a, b) => toSec(b.createdAt) - toSec(a.createdAt));
        setContactEnquiries(cList);

        setReviews(
          (apiRes.data.reviews || []).map((d) => ({
            id: String(d.id || ''),
            userId: String(d.userId || ''),
            authorName: String(d.authorName || 'Customer'),
            role: typeof d.role === 'string' ? d.role : '',
            company: typeof d.company === 'string' ? d.company : '',
            rating: Number(d.rating || 5),
            comment: String(d.comment || ''),
            bookingRef: typeof d.bookingRef === 'string' ? d.bookingRef : undefined,
            verified: Boolean(d.verified),
            approved: Boolean(d.approved),
          })),
        );

        const eList: EmailLogRecord[] = (apiRes.data.emailLogs || []).map((d) => ({
          id: String(d.id || ''),
          bookingRef: String(d.bookingRef || ''),
          recipient: String(d.recipient || ''),
          subject: String(d.subject || ''),
          status: (d.status as EmailLogRecord['status']) || 'queued_unconfigured',
          provider: String(d.provider || 'resend'),
          error: typeof d.error === 'string' ? d.error : undefined,
          createdAt: d.createdAt,
        }));
        eList.sort((a, b) => toSec(b.createdAt) - toSec(a.createdAt));
        setEmailLogs(eList);

        setCustomers(
          (apiRes.data.users || []).map((d) => ({
            uid: String(d.uid || d.id || ''),
            displayName: String(d.displayName || 'Customer'),
            email: String(d.email || ''),
            phone: typeof d.phone === 'string' ? d.phone : undefined,
            whatsapp: typeof d.whatsapp === 'string' ? d.whatsapp : undefined,
            address: typeof d.address === 'string' ? d.address : undefined,
            city: typeof d.city === 'string' ? d.city : undefined,
            state: typeof d.state === 'string' ? d.state : undefined,
            pinCode: typeof d.pinCode === 'string' ? d.pinCode : undefined,
            country: typeof d.country === 'string' ? d.country : undefined,
            locationPermission: d.locationPermission as CustomerProfileRecord['locationPermission'],
            latitude: typeof d.latitude === 'number' ? d.latitude : undefined,
            longitude: typeof d.longitude === 'number' ? d.longitude : undefined,
            createdAt: d.createdAt,
          })),
        );

        const aList: AppDevEnquiryRecord[] = (apiRes.data.appDevEnquiries || []).map((d) => ({
          id: String(d.id || ''),
          name: String(d.name || ''),
          email: String(d.email || ''),
          phone: typeof d.phone === 'string' ? d.phone : undefined,
          appType: String(d.appType || ''),
          notes: typeof d.notes === 'string' ? d.notes : undefined,
          createdAt: d.createdAt,
        }));
        aList.sort((a, b) => toSec(b.createdAt) - toSec(a.createdAt));
        setAppEnquiries(aList);

        setCustomTemplates(
          (apiRes.data.customTemplates || []).map((d) => {
            const tid = String(d.templateId || d.id || '');
            return {
              id: tid,
              name: String(d.name || 'Custom Template'),
              categoryId: String(d.categoryId || 'business'),
              categoryName: String(d.categoryName || d.categoryId || 'Business'),
              style: String(d.style || 'Modern Luxury'),
              complexity: d.complexity === 'Basic' || d.complexity === 'Advanced' ? d.complexity : 'Standard',
              description: String(d.description || ''),
              features: Array.isArray(d.features) ? d.features.map(String) : ['Responsive Design', 'SEO Optimization'],
              recommendedPages: Array.isArray(d.recommendedPages) ? d.recommendedPages.map(String) : ['Home', 'About Us', 'Services', 'Contact Us'],
              accentColor: String(d.accentColor || '#168BFF'),
              secondaryColor: String(d.secondaryColor || '#D6B36A'),
              bgMode: d.bgMode === 'light' ? 'light' : 'dark',
              layoutType: (typeof d.layoutType === 'string' && d.layoutType ? d.layoutType : 'editorial') as DemoTemplate['layoutType'],
              previewImage: typeof d.previewImage === 'string' && d.previewImage ? d.previewImage : undefined,
              isFeatured: Boolean(d.isFeatured),
              isTrending: Boolean(d.isTrending),
              heroHeading: String(d.heroHeading || d.name || 'Custom Website'),
              heroSub: String(d.heroSub || d.description || 'Tailored website design built by NEXTRA AI.'),
              popularity: Number(d.popularity ?? 85),
              isNew: Boolean(d.isNew ?? true),
              releaseIndex: Number(d.releaseIndex ?? 999),
            };
          }),
        );
        return;
      }
      setApiSyncFailed(true);
    } catch {
      setApiSyncFailed(true);
    }

    // 2. Fallback: direct Firestore reads when Google Owner is linked
    if (!googleAuthorized) return;
    try {
      const [bSnap, rSnap, mSnap, cSnap, eSnap, tSnap, uSnap, aSnap] = await Promise.all([
        getDocs(query(collection(db, 'bookings'), limit(150))),
        getDocs(query(collection(db, 'reviews'), limit(100))),
        getDocs(query(collection(db, 'messages'), limit(200))),
        getDocs(query(collection(db, 'contactEnquiries'), limit(150))),
        getDocs(query(collection(db, 'emailLogs'), limit(100))),
        getDocs(query(collection(db, 'customTemplates'), limit(100))),
        getDocs(query(collection(db, 'users'), limit(150))),
        getDocs(query(collection(db, 'appDevEnquiries'), limit(100))),
      ]);

      const bkList = bSnap.docs.map((snap) => mapBookingDoc(snap.id, snap.data()));
      bkList.sort((a, b) => toSec(b.createdAt) - toSec(a.createdAt));
      setBookings(bkList);

      const msgList = mSnap.docs.map((snap) => mapMessageDoc(snap.id, snap.data()));
      msgList.sort((a, b) => toSec(a.createdAt) - toSec(b.createdAt));
      setMessages(msgList);

      const cList = cSnap.docs.map((snap) => mapEnquiryDoc(snap.id, snap.data()));
      cList.sort((a, b) => toSec(b.createdAt) - toSec(a.createdAt));
      setContactEnquiries(cList);

      setReviews(
        rSnap.docs.map((snap) => {
          const d = snap.data();
          return {
            id: snap.id,
            userId: String(d.userId || ''),
            authorName: String(d.authorName || 'Customer'),
            role: typeof d.role === 'string' ? d.role : '',
            company: typeof d.company === 'string' ? d.company : '',
            rating: Number(d.rating || 5),
            comment: String(d.comment || ''),
            bookingRef: typeof d.bookingRef === 'string' ? d.bookingRef : undefined,
            verified: Boolean(d.verified),
            approved: Boolean(d.approved),
          };
        }),
      );

      const eList: EmailLogRecord[] = eSnap.docs.map((snap) => {
        const d = snap.data();
        return {
          id: snap.id,
          bookingRef: String(d.bookingRef || ''),
          recipient: String(d.recipient || ''),
          subject: String(d.subject || ''),
          status: (d.status as EmailLogRecord['status']) || 'queued_unconfigured',
          provider: String(d.provider || 'resend'),
          error: typeof d.error === 'string' ? d.error : undefined,
          createdAt: d.createdAt,
        };
      });
      eList.sort((a, b) => toSec(b.createdAt) - toSec(a.createdAt));
      setEmailLogs(eList);

      setCustomers(
        uSnap.docs.map((snap) => {
          const d = snap.data();
          return {
            uid: String(d.uid || snap.id),
            displayName: String(d.displayName || 'Customer'),
            email: String(d.email || ''),
            phone: typeof d.phone === 'string' ? d.phone : undefined,
            whatsapp: typeof d.whatsapp === 'string' ? d.whatsapp : undefined,
            address: typeof d.address === 'string' ? d.address : undefined,
            city: typeof d.city === 'string' ? d.city : undefined,
            state: typeof d.state === 'string' ? d.state : undefined,
            pinCode: typeof d.pinCode === 'string' ? d.pinCode : undefined,
            country: typeof d.country === 'string' ? d.country : undefined,
            locationPermission: d.locationPermission as CustomerProfileRecord['locationPermission'],
            latitude: typeof d.latitude === 'number' ? d.latitude : undefined,
            longitude: typeof d.longitude === 'number' ? d.longitude : undefined,
            createdAt: d.createdAt,
          };
        }),
      );

      const aList: AppDevEnquiryRecord[] = aSnap.docs.map((snap) => {
        const d = snap.data();
        return {
          id: snap.id,
          name: String(d.name || ''),
          email: String(d.email || ''),
          phone: typeof d.phone === 'string' ? d.phone : undefined,
          appType: String(d.appType || ''),
          notes: typeof d.notes === 'string' ? d.notes : undefined,
          createdAt: d.createdAt,
        };
      });
      aList.sort((a, b) => toSec(b.createdAt) - toSec(a.createdAt));
      setAppEnquiries(aList);

      setCustomTemplates(
        tSnap.docs.map((snap) => {
          const d = snap.data();
          const tid = String(d.templateId || snap.id);
          return {
            id: tid,
            name: String(d.name || 'Custom Template'),
            categoryId: String(d.categoryId || 'business'),
            categoryName: String(d.categoryName || d.categoryId || 'Business'),
            style: String(d.style || 'Modern Luxury'),
            complexity: d.complexity === 'Basic' || d.complexity === 'Advanced' ? d.complexity : 'Standard',
            description: String(d.description || ''),
            features: Array.isArray(d.features) ? d.features : ['Responsive Design', 'SEO Optimization'],
            recommendedPages: Array.isArray(d.recommendedPages) ? d.recommendedPages : ['Home', 'About Us', 'Services', 'Contact Us'],
            accentColor: String(d.accentColor || '#168BFF'),
            secondaryColor: String(d.secondaryColor || '#D6B36A'),
            bgMode: d.bgMode === 'light' ? 'light' : 'dark',
            layoutType: (typeof d.layoutType === 'string' && d.layoutType ? d.layoutType : 'editorial') as DemoTemplate['layoutType'],
            previewImage: typeof d.previewImage === 'string' && d.previewImage ? d.previewImage : undefined,
            isFeatured: Boolean(d.isFeatured),
            isTrending: Boolean(d.isTrending),
            heroHeading: String(d.heroHeading || d.name || 'Custom Website'),
            heroSub: String(d.heroSub || d.description || 'Tailored website design built by NEXTRA AI.'),
            popularity: Number(d.popularity ?? 85),
            isNew: Boolean(d.isNew ?? true),
            releaseIndex: Number(d.releaseIndex ?? 999),
          };
        }),
      );
      setLiveSyncedAt(new Date().toISOString());
    } catch {
      showToast('Some Firestore collections loaded with empty state.');
    }
  };

  useEffect(() => {
    void loadAdminData();
    void loadSessions();
  }, [googleAuthorized, customAdminSession?.token]);

  // Real-time live sync: Firestore onSnapshot listeners for Google Owner + 25s poll for Custom Admin
  useEffect(() => {
    if (!authorized) return;

    if (googleAuthorized) {
      const unsubBookings = onSnapshot(
        query(collection(db, 'bookings'), limit(200)),
        (snap) => {
          const list = snap.docs.map((d) => mapBookingDoc(d.id, d.data()));
          list.sort((a, b) => toSec(b.createdAt) - toSec(a.createdAt));
          setBookings(list);
          setLiveSyncedAt(new Date().toISOString());
        },
        () => {},
      );
      const unsubMessages = onSnapshot(
        query(collection(db, 'messages'), limit(300)),
        (snap) => {
          const list = snap.docs.map((d) => mapMessageDoc(d.id, d.data()));
          list.sort((a, b) => toSec(a.createdAt) - toSec(b.createdAt));
          setMessages(list);
          setLiveSyncedAt(new Date().toISOString());
        },
        () => {},
      );
      const unsubEnquiries = onSnapshot(
        query(collection(db, 'contactEnquiries'), limit(150)),
        (snap) => {
          const list = snap.docs.map((d) => mapEnquiryDoc(d.id, d.data()));
          list.sort((a, b) => toSec(b.createdAt) - toSec(a.createdAt));
          setContactEnquiries(list);
          setLiveSyncedAt(new Date().toISOString());
        },
        () => {},
      );
      return () => {
        unsubBookings();
        unsubMessages();
        unsubEnquiries();
      };
    }

    const timer = window.setInterval(() => {
      void loadAdminData();
    }, 25_000);
    return () => window.clearInterval(timer);
  }, [authorized, googleAuthorized, customAdminSession?.token]);

  const handleRetryEmail = async (log: EmailLogRecord) => {
    if (!log.id) return;
    setRetryingLogId(log.id);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (customAdminSession?.token) {
        headers.Authorization = `Bearer ${customAdminSession.token}`;
      } else if (user) {
        const token = await getAccessToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch('/api/notify/retry', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          bookingRef: log.bookingRef,
          recipient: log.recipient,
          subject: log.subject,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Email retry requires admin sign-in.');
        return;
      }
      const nextStatus = data.result?.status || 'failed';
      await updateDoc(doc(db, 'emailLogs', log.id), { status: nextStatus }).catch(() => {});
      showToast(nextStatus === 'sent' ? `Email resent to ${log.recipient}.` : `Retry status: ${nextStatus}.`);
      void loadAdminData();
    } catch {
      showToast('Email retry failed.');
    } finally {
      setRetryingLogId('');
    }
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customAdminSession?.token) return;
    if (secNewPass && secNewPass.length < 8) {
      showToast('New password must be at least 8 characters long.');
      return;
    }
    if (secNewPass && secNewPass !== secConfirmNewPass) {
      showToast('New Password and Confirm Password do not match.');
      return;
    }
    try {
      const res = await fetch('/api/admin/change-credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${customAdminSession.token}`,
        },
        body: JSON.stringify({
          currentPassword: secCurrentPass,
          newEmail: secNewEmail,
          recoveryEmail: secRecoveryEmail,
          newPassword: secNewPass || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Could not update credentials.');
        return;
      }
      setSecCurrentPass('');
      setSecNewPass('');
      setSecConfirmNewPass('');
      onUpdateCustomAdminSession?.({
        email: data.email || secNewEmail,
        recoveryEmail: data.recoveryEmail || secRecoveryEmail,
        forcePasswordChange: Boolean(data.forcePasswordChange),
      });
      showToast('Admin password & credentials updated securely.');
    } catch {
      showToast('Network error updating credentials.');
    }
  };

  const handleRevokeOthers = async () => {
    if (!customAdminSession?.token) return;
    await fetch('/api/admin/sessions/revoke', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customAdminSession.token}`,
      },
      body: JSON.stringify({ sessionId: 'others' }),
    });
    showToast('Other admin sessions signed out.');
    void loadSessions();
  };

  const handleFullLogout = async () => {
    if (customAdminSession?.token) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${customAdminSession.token}` },
      }).catch(() => {});
      onClearCustomAdmin?.();
    }
    if (user) {
      await signOutUser();
    }
  };

  const kpis = useMemo(() => {
    const total = bookings.length;
    const pending = bookings.filter((b) => b.status === 'Pending' || b.status === 'Under Review').length;
    const approved = bookings.filter((b) => b.status === 'Approved').length;
    const active = bookings.filter((b) => b.status === 'In Progress' || b.status === 'Waiting for Customer').length;
    const completed = bookings.filter((b) => b.status === 'Completed').length;
    const cancelled = bookings.filter((b) => b.status === 'Cancelled').length;
    return { total, pending, approved, active, completed, cancelled };
  }, [bookings]);

  const getBookingOrderIso = (bk: BookingRecord): string => {
    const raw = (bk as unknown as { createdAt?: { toDate?: () => Date; seconds?: number } | string }).createdAt;
    if (typeof raw === 'string') return raw;
    if (raw && typeof raw.toDate === 'function') return raw.toDate().toISOString();
    if (raw && typeof raw.seconds === 'number') return new Date(raw.seconds * 1000).toISOString();
    return bk.preferredDate || '';
  };

  const uniqueTimeSlots = useMemo(() => {
    const set = new Set<string>(availability.timeSlots);
    bookings.forEach((b) => {
      if (b.preferredTime) set.add(b.preferredTime);
    });
    return Array.from(set);
  }, [availability.timeSlots, bookings]);

  const filteredBookings = useMemo(() => {
    const q = bkSearch.trim().toLowerCase();
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const weekAgo = new Date(today.getTime() - 7 * 86400_000).toISOString().slice(0, 10);
    const monthPrefix = todayStr.slice(0, 7);
    const yearPrefix = todayStr.slice(0, 4);

    const list = bookings.filter((b) => {
      if (bkStatusFilter !== 'All' && b.status !== bkStatusFilter) return false;
      if (bkCategoryFilter !== 'All' && b.categoryId !== bkCategoryFilter) return false;
      if (bkTimeFilter !== 'All' && b.preferredTime !== bkTimeFilter) return false;
      if (bkOnlyDelivered && !sanitizeHttpUrl(b.previewUrl)) return false;

      const d = b.preferredDate || '';
      if (bkPeriod === 'daily' && d !== todayStr) return false;
      if (bkPeriod === 'weekly' && d < weekAgo) return false;
      if (bkPeriod === 'monthly' && !d.startsWith(monthPrefix)) return false;
      if (bkPeriod === 'yearly' && !d.startsWith(yearPrefix)) return false;
      if (bkPeriod === 'custom') {
        if (bkDateFrom && d < bkDateFrom) return false;
        if (bkDateTo && d > bkDateTo) return false;
      }

      if (q) {
        const hay = `${b.bookingRef} ${b.customerName} ${b.customerEmail} ${b.mobile} ${b.websiteName} ${b.templateName} ${b.categoryName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (bkSort === 'slot_asc') return `${a.preferredDate} ${a.preferredTime}`.localeCompare(`${b.preferredDate} ${b.preferredTime}`);
      if (bkSort === 'name_asc') return (a.customerName || '').localeCompare(b.customerName || '');
      if (bkSort === 'status_asc') return (a.status || '').localeCompare(b.status || '');
      return getBookingOrderIso(b).localeCompare(getBookingOrderIso(a));
    });
  }, [bookings, bkSearch, bkStatusFilter, bkCategoryFilter, bkTimeFilter, bkOnlyDelivered, bkPeriod, bkDateFrom, bkDateTo, bkSort]);

  const filterLabel = useMemo(() => {
    const parts: string[] = [];
    if (bkPeriod === 'daily') parts.push('Daily (Today)');
    else if (bkPeriod === 'weekly') parts.push('Weekly (Last 7d)');
    else if (bkPeriod === 'monthly') parts.push('Monthly');
    else if (bkPeriod === 'yearly') parts.push('Yearly');
    else if (bkPeriod === 'custom') parts.push(`Custom (${bkDateFrom || '...'} to ${bkDateTo || '...'})`);
    else parts.push('All Dates');
    if (bkStatusFilter !== 'All') parts.push(`Status: ${bkStatusFilter}`);
    if (bkTimeFilter !== 'All') parts.push(`Slot: ${bkTimeFilter}`);
    if (bkCategoryFilter !== 'All') {
      const cat = CATEGORIES.find((c) => c.id === bkCategoryFilter);
      parts.push(`Category: ${cat?.shortName || bkCategoryFilter}`);
    }
    return parts.join(' | ');
  }, [bkPeriod, bkDateFrom, bkDateTo, bkStatusFilter, bkTimeFilter, bkCategoryFilter]);

  const BK_PAGE_SIZE = 10;
  const bkTotalPages = Math.max(1, Math.ceil(filteredBookings.length / BK_PAGE_SIZE));
  const bkSafePage = Math.min(bkPage, bkTotalPages);
  const pagedBookings = filteredBookings.slice((bkSafePage - 1) * BK_PAGE_SIZE, bkSafePage * BK_PAGE_SIZE);

  const handleExport = async (format: 'excel' | 'pdf', overrideList?: BookingRecord[], overrideLabel?: string) => {
    setExportingFormat(format);
    const list = overrideList ?? filteredBookings;
    const label = overrideLabel ?? filterLabel;
    const res = await downloadAdminReport(format, list, label, { user, customAdminSession });
    setExportingFormat('');
    if (res.ok) {
      showToast(`Exported ${list.length} bookings as real ${format === 'excel' ? 'Excel (.xlsx)' : 'PDF (.pdf)'}.`);
    } else {
      showToast(res.error || `Failed to export ${format.toUpperCase()} report.`);
    }
  };

  const saveOwnerNote = async (bk: BookingRecord) => {
    if (!bk.id) return;
    const note = (noteDrafts[bk.id] ?? bk.ownerNotes ?? '').trim().slice(0, 1500);
    try {
      const apiRes = await adminFetchJson<{ ok?: boolean }>(
        '/api/admin/bookings/update',
        { user, customAdminSession },
        { method: 'POST', body: JSON.stringify({ id: bk.id, bookingRef: bk.bookingRef, ownerNotes: note }) },
      );
      if (apiRes.ok) {
        showToast(`Saved note on ${bk.bookingRef}.`);
        void loadAdminData();
        return;
      }
      await updateDoc(doc(db, 'bookings', bk.id), {
        ownerNotes: note,
        updatedAt: serverTimestamp(),
      });
      showToast(`Saved note on ${bk.bookingRef}.`);
      void loadAdminData();
    } catch {
      showToast('Failed to save owner note.');
    }
  };

  const conversations = useMemo(() => {
    const map = new Map<string, ChatMessageRecord[]>();
    messages.forEach((m) => {
      const list = map.get(m.conversationId) || [];
      list.push(m);
      map.set(m.conversationId, list);
    });
    return Array.from(map.entries());
  }, [messages]);

  const unreadChatsCount = useMemo(
    () => messages.filter((m) => m.senderRole === 'customer' && !m.readByAdmin).length,
    [messages],
  );
  const unreadEnquiriesCount = useMemo(
    () => contactEnquiries.filter((e) => !e.readByAdmin).length,
    [contactEnquiries],
  );
  const totalUnreadMessages = unreadChatsCount + unreadEnquiriesCount;

  const updateBooking = async (bk: BookingRecord, status: BookingStatus, progress: number) => {
    if (!bk.id) return;
    try {
      const apiRes = await adminFetchJson<{ ok?: boolean }>(
        '/api/admin/bookings/update',
        { user, customAdminSession },
        { method: 'POST', body: JSON.stringify({ id: bk.id, bookingRef: bk.bookingRef, status, projectProgress: progress }) },
      );
      if (apiRes.ok) {
        showToast(`Updated ${bk.bookingRef} to ${status}.`);
        void loadAdminData();
        return;
      }
      await updateDoc(doc(db, 'bookings', bk.id), {
        status,
        projectProgress: progress,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'bookingLookup', bk.bookingRef), {
        status,
        projectProgress: progress,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      showToast(`Updated ${bk.bookingRef} to ${status}.`);
      void loadAdminData();
    } catch {
      showToast('Failed to update booking.');
    }
  };

  const openDeliveryModal = (bk: BookingRecord) => {
    setDeliveryTarget(bk);
    setDelLiveUrl(bk.previewUrl || '');
    setDelSourceUrl(bk.sourceUrl || '');
    setDelNotes(bk.deliveryNotes || '');
    setDelSendEmail(true);
    setDelError('');
  };

  const handleDeliverWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliveryTarget?.id) return;
    setDelError('');

    const safeLiveUrl = sanitizeHttpUrl(delLiveUrl);
    if (!safeLiveUrl) {
      setDelError('Please enter a valid Live Website URL starting with https:// or http://.');
      return;
    }

    const rawSource = delSourceUrl.trim();
    const safeSourceUrl = rawSource ? sanitizeHttpUrl(rawSource) : '';
    if (rawSource && !safeSourceUrl) {
      setDelError('Source / GitHub URL must start with https:// or http:// (or leave blank).');
      return;
    }

    const cleanNotes = delNotes.trim().slice(0, 1500);
    const deliveredAt = new Date().toISOString();
    setDelSaving(true);

    try {
      await updateDoc(doc(db, 'bookings', deliveryTarget.id), {
        previewUrl: safeLiveUrl,
        sourceUrl: safeSourceUrl,
        deliveryNotes: cleanNotes,
        deliveredAt,
        status: 'Completed',
        projectProgress: 100,
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'bookingLookup', deliveryTarget.bookingRef), {
        status: 'Completed',
        projectProgress: 100,
        isDelivered: true,
        updatedAt: serverTimestamp(),
      }).catch(() => {});

      let emailFeedback = '';
      if (delSendEmail && deliveryTarget.customerEmail) {
        const res = await adminFetchJson<{ ok?: boolean; result?: { status?: string } }>(
          '/api/notify/status',
          { user, customAdminSession },
          {
            method: 'POST',
            body: JSON.stringify({
              bookingRef: deliveryTarget.bookingRef,
              customerEmail: deliveryTarget.customerEmail,
              customerName: deliveryTarget.customerName,
              status: 'Completed',
              previewUrl: safeLiveUrl,
              sourceUrl: safeSourceUrl || undefined,
              deliveryNotes: cleanNotes || undefined,
              note: cleanNotes || undefined,
            }),
          },
        );
        if (res.ok && res.data?.result?.status === 'sent') {
          emailFeedback = ' Email notification sent to customer.';
        } else if (res.ok) {
          emailFeedback = ' Website saved (configure email service secret to send live emails).';
        } else {
          emailFeedback = ' Website saved (email notification skipped).';
        }
      }

      showToast(`Delivered live website for ${deliveryTarget.bookingRef}!${emailFeedback}`);
      setDeliveryTarget(null);
      void loadAdminData();
    } catch {
      setDelError('Failed to save website delivery. Verify your verified Google Owner sign-in.');
    } finally {
      setDelSaving(false);
    }
  };

  const saveAvailability = async (next: AvailabilityConfig) => {
    try {
      await setDoc(doc(db, 'availabilitySettings', 'default'), {
        workingDays: next.workingDays,
        blockedDates: next.blockedDates,
        timeSlots: next.timeSlots,
        timezone: next.timezone,
        updatedAt: serverTimestamp(),
      });
      setLocalAvail(next);
      onRefreshConfig();
      showToast('Availability schedule saved.');
    } catch {
      showToast('Could not save availability settings.');
    }
  };

  const releaseSlotLock = async (slotId: string) => {
    try {
      await deleteDoc(doc(db, 'slotLocks', slotId));
      onRefreshConfig();
      showToast('Slot reopened.');
    } catch {
      showToast('Could not reopen slot.');
    }
  };

  const saveEstimate = async () => {
    try {
      await setDoc(doc(db, 'estimateConfig', selectedEstCat), {
        categoryId: selectedEstCat,
        minDays: Number(estMin),
        maxDays: Number(estMax),
        updatedAt: serverTimestamp(),
      });
      onRefreshConfig();
      showToast('Delivery estimate updated.');
    } catch {
      showToast('Could not update estimate.');
    }
  };

  const addCustomTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim() || !tplDesc.trim()) return;
    const trimmedImg = tplImageUrl.trim();
    if (trimmedImg && !/^https:\/\/.+/i.test(trimmedImg)) {
      showToast('Thumbnail URL must start with https://');
      return;
    }
    const id = editingTplId || `CST-${Date.now().toString().slice(-4)}`;
    try {
      await setDoc(doc(db, 'customTemplates', id), {
        templateId: id,
        name: tplName.trim().slice(0, 120),
        categoryId: tplCat,
        style: (tplStyle.trim() || 'Modern Luxury').slice(0, 60),
        complexity: tplComplexity,
        description: tplDesc.trim().slice(0, 500),
        features: ['Responsive Design', 'SEO Optimization'],
        accentColor: tplAccent,
        secondaryColor: '#D6B36A',
        bgMode: tplBg,
        previewImage: trimmedImg,
        isFeatured: tplFeatured,
        isTrending: tplTrending,
        createdAt: serverTimestamp(),
      });
      setEditingTplId(null);
      setTplName('');
      setTplDesc('');
      setTplImageUrl('');
      setTplFeatured(false);
      setTplTrending(false);
      onRefreshConfig();
      void loadAdminData();
      showToast(editingTplId ? `Updated custom template ${id}.` : `Added custom template ${id}.`);
    } catch {
      showToast('Failed to save custom template.');
    }
  };

  const saveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'siteSettings', 'main'), {
        announcement: localSettings.announcement,
        ownerName: localSettings.ownerName,
        whatsapp: localSettings.whatsapp,
        instagram: localSettings.instagram,
        email: localSettings.email,
        appDevComingSoon: localSettings.appDevComingSoon ?? true,
        updatedAt: serverTimestamp(),
      });
      onRefreshConfig();
      showToast('Website settings saved.');
    } catch {
      showToast('Failed to save site settings.');
    }
  };

  const sendAdminReply = async (convId: string) => {
    const txt = (replyText[convId] || '').trim().slice(0, 1500);
    if (!txt) return;
    const customer = customers.find((c) => c.uid === convId);
    const shouldEmail = Boolean(replyNotifyEmail[convId] && customer?.email);
    try {
      const apiRes = await adminFetchJson<{ ok?: boolean; emailResult?: { delivered?: boolean; status?: string } | null }>(
        '/api/admin/messages/reply',
        { user, customAdminSession },
        {
          method: 'POST',
          body: JSON.stringify({
            conversationId: convId,
            text: txt,
            notifyEmail: shouldEmail,
            customerEmail: customer?.email || '',
          }),
        },
      );
      if (apiRes.ok) {
        setReplyText((prev) => ({ ...prev, [convId]: '' }));
        const emailNote = shouldEmail
          ? apiRes.data?.emailResult?.delivered
            ? ' Email sent.'
            : ' Reply saved (email provider not configured for this recipient).'
          : '';
        showToast(`Reply sent to customer.${emailNote}`);
        void loadAdminData();
        return;
      }
      await addDoc(collection(db, 'messages'), {
        conversationId: convId,
        userId: convId,
        senderRole: 'admin',
        senderName: BRAND.owner,
        text: txt,
        readByAdmin: true,
        readByCustomer: false,
        createdAt: serverTimestamp(),
      });
      setReplyText((prev) => ({ ...prev, [convId]: '' }));
      showToast('Reply sent.');
      void loadAdminData();
    } catch {
      showToast('Failed to send reply.');
    }
  };

  const toggleThreadRead = async (convId: string, markRead: boolean) => {
    try {
      const apiRes = await adminFetchJson<{ ok?: boolean }>(
        '/api/admin/messages/mark-read',
        { user, customAdminSession },
        { method: 'POST', body: JSON.stringify({ conversationId: convId, read: markRead }) },
      );
      if (apiRes.ok) {
        setMessages((prev) =>
          prev.map((m) =>
            m.conversationId === convId && m.senderRole === 'customer'
              ? { ...m, readByAdmin: markRead }
              : m,
          ),
        );
        showToast(markRead ? 'Marked conversation as read.' : 'Marked conversation as unread.');
      } else {
        showToast('Could not update read state.');
      }
    } catch {
      showToast('Could not update read state.');
    }
  };

  const toggleEnquiryRead = async (enq: ContactEnquiryRecord) => {
    if (!enq.id) return;
    const next = !enq.readByAdmin;
    try {
      const apiRes = await adminFetchJson<{ ok?: boolean }>(
        '/api/admin/contact-enquiries/update',
        { user, customAdminSession },
        { method: 'POST', body: JSON.stringify({ id: enq.id, readByAdmin: next }) },
      );
      if (apiRes.ok) {
        setContactEnquiries((prev) =>
          prev.map((item) => (item.id === enq.id ? { ...item, readByAdmin: next } : item)),
        );
      } else {
        showToast('Could not update enquiry status.');
      }
    } catch {
      showToast('Could not update enquiry status.');
    }
  };

  const deleteEnquiry = async (enq: ContactEnquiryRecord) => {
    if (!enq.id) return;
    try {
      const apiRes = await adminFetchJson<{ ok?: boolean }>(
        '/api/admin/contact-enquiries/delete',
        { user, customAdminSession },
        { method: 'POST', body: JSON.stringify({ id: enq.id }) },
      );
      if (apiRes.ok) {
        setContactEnquiries((prev) => prev.filter((item) => item.id !== enq.id));
        showToast('Contact enquiry deleted.');
      } else if (googleAuthorized) {
        await deleteDoc(doc(db, 'contactEnquiries', enq.id));
        setContactEnquiries((prev) => prev.filter((item) => item.id !== enq.id));
        showToast('Contact enquiry deleted.');
      } else {
        showToast('Could not delete enquiry.');
      }
    } catch {
      showToast('Could not delete enquiry.');
    }
  };

  const replyToEnquiry = async (enq: ContactEnquiryRecord) => {
    if (!enq.id) return;
    const msg = (enqReplyDraft[enq.id] || '').trim();
    if (msg.length < 2) return;
    setEnqReplyBusy(enq.id);
    try {
      const apiRes = await adminFetchJson<{ ok?: boolean; result?: { delivered?: boolean; error?: string } }>(
        '/api/admin/contact-enquiries/reply',
        { user, customAdminSession },
        {
          method: 'POST',
          body: JSON.stringify({ id: enq.id, to: enq.email, subject: enq.subject, message: msg }),
        },
      );
      if (apiRes.ok && apiRes.data?.result?.delivered) {
        setEnqReplyDraft((prev) => ({ ...prev, [enq.id!]: '' }));
        setContactEnquiries((prev) =>
          prev.map((item) =>
            item.id === enq.id ? { ...item, readByAdmin: true, repliedAt: new Date().toISOString() } : item,
          ),
        );
        showToast(`Email reply sent to ${enq.email}.`);
      } else {
        showToast('Email delivery is not configured for this recipient yet (check Gmail SMTP or Resend domain).');
      }
    } catch {
      showToast('Failed to send email reply.');
    } finally {
      setEnqReplyBusy('');
    }
  };

  if (!authorized) {
    return (
      <section className="max-w-lg mx-auto px-4 py-20 text-center space-y-6">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#168BFF] to-[#793CFF] ring-1 ring-[#D6B36A]/55 mx-auto flex items-center justify-center shadow-lg">
          <ShieldCheck className="w-7 h-7 text-white" />
        </div>
        <div>
          <p className="text-xs font-medium text-[#B58B40] dark:text-[#D6B36A] mb-1">Owner Console</p>
          <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            Admin Access Required
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
            Only the authorized verified owner account ({BRAND.owner}) may access bookings, slot controls, email logs, and platform settings.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {authError && (
            <p className="text-xs text-rose-500 w-full">{authError}</p>
          )}
          {onOpenAdminLogin && (
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#1769D2] to-[#7544D6] cursor-pointer"
            >
              Open Admin Login (/admin/login)
            </button>
          )}
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleOwnerSignIn()}
            className="px-5 py-3 rounded-xl text-sm font-semibold border border-[#D6B36A]/50 text-slate-900 dark:text-[#D6B36A] cursor-pointer"
          >
            {signingIn ? 'Opening Google...' : 'Google Owner Sign-In'}
          </button>
        </div>
      </section>
    );
  }

  // Mandatory Password Change Security Gate (blocks ALL Admin UI until password rotated)
  if (customAdminSession?.token && customAdminSession.forcePasswordChange) {
    return (
      <MandatoryPasswordChangeModal
        session={customAdminSession}
        onUnlocked={(patch) => {
          onUpdateCustomAdminSession?.(patch);
          showToast('Password updated securely. Admin Console unlocked.');
          void loadAdminData();
        }}
        onLogout={() => void handleFullLogout()}
      />
    );
  }

  const pendingBookingsCount = bookings.filter((b) => String(b.status) === 'Pending' || String(b.status) === 'Submitted').length;
  const failedEmailsCount = emailLogs.filter((l) => l.status === 'failed').length;
  const unapprovedReviewsCount = reviews.filter((r) => !r.approved).length;

  // Categorized Admin Sidebar (6 enterprise groups — Module R)
  const navGroups: DashboardNavGroup<AdminTab>[] = [
    {
      id: 'overview',
      label: 'Overview',
      items: [
        { id: 'overview', label: 'Dashboard Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
      ],
    },
    {
      id: 'websites',
      label: 'Website Management',
      items: [
        { id: 'websites', label: 'Website Live Tracking', icon: <Globe className="w-4 h-4" />, badge: websiteProjects.length || undefined, badgeTone: 'blue' },
        { id: 'templates', label: 'Demo Templates', icon: <Layers className="w-4 h-4" /> },
        { id: 'deployment', label: 'Live Deployment', icon: <CloudUpload className="w-4 h-4" /> },
      ],
    },
    {
      id: 'business',
      label: 'Business Management',
      items: [
        { id: 'bookings', label: 'Bookings', icon: <Calendar className="w-4 h-4" />, badge: pendingBookingsCount || bookings.length || undefined, badgeTone: pendingBookingsCount > 0 ? 'amber' : 'blue' },
        { id: 'customers', label: 'Customers', icon: <Users className="w-4 h-4" />, badge: customers.length || undefined },
        { id: 'messages', label: 'Messages & Enquiries', icon: <MessageSquare className="w-4 h-4" />, badge: totalUnreadMessages || undefined, badgeTone: 'rose' },
        { id: 'appEnquiries', label: 'App Waitlist', icon: <Smartphone className="w-4 h-4" />, badge: appEnquiries.length || undefined },
        { id: 'reviews', label: 'Reviews', icon: <Star className="w-4 h-4" />, badge: unapprovedReviewsCount || undefined, badgeTone: 'amber' },
        { id: 'availability', label: 'Slots & Dates', icon: <Clock className="w-4 h-4" /> },
        { id: 'estimates', label: 'Estimates', icon: <Clock className="w-4 h-4" /> },
      ],
    },
    {
      id: 'monitoring',
      label: 'Monitoring & Reports',
      items: [
        { id: 'reports', label: 'Reports & Exports', icon: <BarChart3 className="w-4 h-4" /> },
        { id: 'emails', label: 'Email Logs', icon: <Mail className="w-4 h-4" />, badge: failedEmailsCount || undefined, badgeTone: 'rose' },
        { id: 'testing', label: 'Automated Testing', icon: <FlaskConical className="w-4 h-4" /> },
      ],
    },
    {
      id: 'security',
      label: 'Security',
      items: [
        { id: 'security', label: 'Security & Audit Logs', icon: <KeyRound className="w-4 h-4" />, badge: securityAlertsCount || undefined, badgeTone: 'rose' },
      ],
    },
    {
      id: 'settings',
      label: 'Settings',
      items: [
        { id: 'settings', label: 'Website Settings', icon: <Settings className="w-4 h-4" /> },
      ],
    },
  ];

  return (
    <>
      <DashboardShell
        storagePrefix="nextra-admin-sidebar"
        layoutIdPrefix="admin-nav"
        brandTitle="Admin Console"
        brandSubtitle={BRAND.owner}
        brandIcon={<ShieldCheck className="w-5 h-5" />}
        groups={navGroups}
        activeId={tab}
        onSelect={setTab}
        headerMeta={
          liveSyncedAt ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-500 ml-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Synced {new Date(liveSyncedAt).toLocaleTimeString()}
            </span>
          ) : null
        }
        headerActions={
          <>
            <button
              type="button"
              onClick={() => void loadAdminData()}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/20 hover:border-[#168BFF] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <button
              type="button"
              onClick={() => void handleFullLogout()}
              className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/20 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Logout
            </button>
          </>
        }
      >
        {!googleAuthorized && customAdminSession && apiSyncFailed && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-3">
            <span>Server database sync needs attention. You can also link your verified Google Owner account for direct real-time Firestore access.</span>
            <button type="button" onClick={() => void handleOwnerSignIn()} className="px-3 py-1.5 rounded-lg bg-[#D6B36A] text-[#050816] font-semibold cursor-pointer">
              Link Google Owner
            </button>
          </div>
        )}

        {toast && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {toast}
          </div>
        )}

        <div className="min-w-0 space-y-6">
          {tab === 'websites' && (
            <AdminWebsiteProjectsPanel
              authCtx={{ user, customAdminSession }}
              bookings={bookings}
              projects={websiteProjects}
              onRefresh={() => void loadAdminData()}
              onNotify={showToast}
            />
          )}
          {tab === 'overview' && (
            <AdminOverviewPanel
              adminEmail={user?.email || customAdminSession?.email || BRAND.email}
              kpis={kpis}
              bookings={bookings}
              onNavigateTab={(t) => setTab(t)}
            />
          )}

          {tab === 'deployment' && (
            <AdminDeploymentPanel
              authCtx={{ user, customAdminSession }}
              onNotify={showToast}
            />
          )}

          {tab === 'testing' && (
            <AdminTestingPanel
              authCtx={{ user, customAdminSession }}
              onNotify={showToast}
            />
          )}

          {tab === 'bookings' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold">
                  Bookings ({filteredBookings.length} of {bookings.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={exportingFormat !== ''}
                    onClick={() => void handleExport('excel')}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    {exportingFormat === 'excel' ? 'Exporting...' : 'Export Excel (.xlsx)'}
                  </button>
                  <button
                    type="button"
                    disabled={exportingFormat !== ''}
                    onClick={() => void handleExport('pdf')}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0B1530] dark:bg-[#D6B36A] text-white dark:text-[#050816] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    {exportingFormat === 'pdf' ? 'Exporting...' : 'Export PDF (.pdf)'}
                  </button>
                </div>
              </div>

              {/* Filter Toolbar */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-[#F3F6FC] dark:bg-[#0B1530] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
                <div className="relative sm:col-span-2">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={bkSearch}
                    onChange={(e) => { setBkSearch(e.target.value); setBkPage(1); }}
                    placeholder="Search ref, name, email, website..."
                    className="w-full pl-8 pr-3 py-2 rounded-lg bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                  />
                </div>
                <select value={bkPeriod} onChange={(e) => { setBkPeriod(e.target.value as typeof bkPeriod); setBkPage(1); }} className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15">
                  <option value="all">All Dates</option>
                  <option value="daily">Daily (Today)</option>
                  <option value="weekly">Weekly (7d)</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  <option value="custom">Custom Range</option>
                </select>
                <select value={bkStatusFilter} onChange={(e) => { setBkStatusFilter(e.target.value as 'All' | BookingStatus); setBkPage(1); }} className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15">
                  <option value="All">All Statuses</option>
                  {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <select value={bkTimeFilter} onChange={(e) => { setBkTimeFilter(e.target.value); setBkPage(1); }} className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15">
                  <option value="All">All Time Slots</option>
                  {uniqueTimeSlots.map((ts) => <option key={ts} value={ts}>{ts}</option>)}
                </select>
                <select value={bkSort} onChange={(e) => setBkSort(e.target.value as typeof bkSort)} className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15">
                  <option value="order_desc">Sort: Newest Order</option>
                  <option value="slot_asc">Sort: Slot Date</option>
                  <option value="name_asc">Sort: Customer A–Z</option>
                  <option value="status_asc">Sort: Status</option>
                </select>
                <select value={bkCategoryFilter} onChange={(e) => { setBkCategoryFilter(e.target.value); setBkPage(1); }} className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15">
                  <option value="All">All Categories ({CATEGORIES.length})</option>
                  {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <button
                  type="button"
                  onClick={() => { setBkOnlyDelivered((v) => !v); setBkPage(1); }}
                  className={`px-3 py-2 rounded-lg font-semibold inline-flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${
                    bkOnlyDelivered
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-[#050816] border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  {bkOnlyDelivered ? 'Delivered Only: ON' : 'Only Delivered'}
                </button>
                {bkPeriod === 'custom' && (
                  <>
                    <input type="date" value={bkDateFrom} onChange={(e) => { setBkDateFrom(e.target.value); setBkPage(1); }} className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15" aria-label="From date" />
                    <input type="date" value={bkDateTo} onChange={(e) => { setBkDateTo(e.target.value); setBkPage(1); }} className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15" aria-label="To date" />
                  </>
                )}
              </div>

              {pagedBookings.length === 0 ? (
                <p className="text-sm text-slate-500 p-8 rounded-xl border border-dashed border-slate-300 dark:border-white/15">No matching bookings found.</p>
              ) : (
                pagedBookings.map((bk) => {
                  const orderIso = getBookingOrderIso(bk);
                  const orderDateDisplay = orderIso ? orderIso.slice(0, 16).replace('T', ' ') : '—';
                  const safeDeliveredUrl = sanitizeHttpUrl(bk.previewUrl);
                  return (
                    <div key={bk.id} className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-500">
                            <span className="font-bold text-[#1769D2] dark:text-[#4DA6FF]">{bk.bookingRef}</span>
                            <span>· Ordered: {orderDateDisplay}</span>
                            {safeDeliveredUrl && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-sans font-semibold inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Website Delivered
                              </span>
                            )}
                          </div>
                          <div className="font-display text-base font-bold mt-0.5">{bk.websiteName} — {bk.customerName}</div>
                          <div className="text-xs text-slate-500">{bk.customerEmail} · {bk.mobile} · Slot: {bk.preferredDate} {bk.preferredTime}</div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setInspectFeaturesBooking(bk)}
                            className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[#1769D2]/10 dark:bg-[#168BFF]/15 text-[#1769D2] dark:text-[#7CC4FF] border border-[#1769D2]/30 hover:bg-[#1769D2]/20 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <ListChecks className="w-3.5 h-3.5" />
                            All Features ({(bk.selectedFeatures || []).length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setLivePreviewBooking(bk)}
                            className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-purple-600 hover:bg-purple-500 text-white inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Live Demo
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeliveryModal(bk)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                              safeDeliveredUrl
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                : 'bg-gradient-to-r from-[#168BFF] to-[#793CFF] text-white'
                            }`}
                          >
                            <Globe className="w-3.5 h-3.5" />
                            {safeDeliveredUrl ? 'Update Delivery' : 'Deliver Website'}
                          </button>
                          <button
                            type="button"
                            disabled={pdfBusyRef === bk.bookingRef}
                            onClick={async () => {
                              setPdfBusyRef(bk.bookingRef);
                              const res = await downloadBookingPdf(bk, { user, customAdminSession });
                              setPdfBusyRef('');
                              showToast(res.ok ? `Downloaded PDF for ${bk.bookingRef}.` : res.error || 'PDF failed.');
                            }}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-300 dark:border-white/20 inline-flex items-center gap-1 cursor-pointer hover:border-[#168BFF]"
                          >
                            <FileDown className="w-3 h-3" /> PDF
                          </button>
                          <select
                            aria-label={`Status for ${bk.bookingRef}`}
                            value={bk.status}
                            onChange={(e) => {
                              const s = e.target.value as BookingStatus;
                              const prog = s === 'Completed' ? 100 : s === 'In Progress' ? 50 : s === 'Approved' ? 20 : bk.projectProgress ?? 5;
                              void updateBooking(bk, s, prog);
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                          >
                            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200/80 dark:border-white/10 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600 dark:text-slate-300">
                          <span><strong>Category:</strong> {bk.categoryName || bk.categoryId}</span>
                          <span><strong>Template:</strong> {bk.templateName} ({bk.templateId})</span>
                          <span><strong>Pages:</strong> {(bk.selectedPages || []).length || 'Standard'}</span>
                          <span><strong>Motion:</strong> <span className="capitalize">{bk.animationLevel || 'balanced'}</span></span>
                          {(bk.primaryColor || bk.secondaryColor) && (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                              <span className="w-3 h-3 rounded-full border border-white/25" style={{ backgroundColor: bk.primaryColor || '#168BFF' }} />
                              <span className="w-3 h-3 rounded-full border border-white/25" style={{ backgroundColor: bk.secondaryColor || '#D6B36A' }} />
                            </span>
                          )}
                        </div>
                        {(bk.selectedFeatures || []).length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {(bk.selectedFeatures || []).map((feat) => (
                              <span
                                key={feat}
                                className="px-2 py-0.5 rounded-md bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/15 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                              >
                                {feat}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      {safeDeliveredUrl && (
                        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                              <Globe className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">Live: {safeDeliveredUrl}</span>
                            </div>
                            {bk.deliveryNotes && (
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-1">{bk.deliveryNotes}</p>
                            )}
                          </div>
                          <a
                            href={safeDeliveredUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                          >
                            <ExternalLink className="w-3 h-3" /> Open
                          </a>
                        </div>
                      )}
                      {bk.id && (
                        <div className="flex flex-wrap gap-2 items-center">
                          <input
                            value={noteDrafts[bk.id] ?? bk.ownerNotes ?? ''}
                            onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [bk.id!]: e.target.value }))}
                            placeholder="Add internal/customer owner note..."
                            className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                          />
                          <button type="button" onClick={() => void saveOwnerNote(bk)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1769D2] text-white cursor-pointer">
                            Save Note
                          </button>
                        </div>
                      )}
                      {bk.rescheduleRequestedDate && (
                        <div className="text-xs text-amber-600 dark:text-amber-400">
                          Reschedule requested: {bk.rescheduleRequestedDate} {bk.rescheduleRequestedTime}
                        </div>
                      )}
                      {bk.cancellationReason && (
                        <div className="text-xs text-rose-500">
                          Cancellation requested: {bk.cancellationReason}
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {bkTotalPages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button type="button" disabled={bkSafePage <= 1} onClick={() => setBkPage((p) => Math.max(1, p - 1))} className="w-9 h-9 rounded-lg border border-slate-200 dark:border-white/15 flex items-center justify-center disabled:opacity-40 cursor-pointer" aria-label="Previous bookings page">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-mono">Page {bkSafePage} of {bkTotalPages}</span>
                  <button type="button" disabled={bkSafePage >= bkTotalPages} onClick={() => setBkPage((p) => Math.min(bkTotalPages, p + 1))} className="w-9 h-9 rounded-lg border border-slate-200 dark:border-white/15 flex items-center justify-center disabled:opacity-40 cursor-pointer" aria-label="Next bookings page">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'reports' && (
            <div className="space-y-6">
              <div className="p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold">Reports &amp; Real Excel / PDF Exports</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Generates real multi-sheet Excel workbooks (.xlsx via ExcelJS) and printable landscape PDF reports (.pdf via PDFKit) directly on the server.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {([
                    { label: 'Daily Report (Today)', period: 'daily' },
                    { label: 'Weekly Report (7 Days)', period: 'weekly' },
                    { label: 'Monthly Report', period: 'monthly' },
                    { label: 'Yearly Report', period: 'yearly' },
                  ] as const).map((preset) => {
                    const today = new Date();
                    const todayStr = today.toISOString().slice(0, 10);
                    const weekAgo = new Date(today.getTime() - 7 * 86400_000).toISOString().slice(0, 10);
                    const subset = bookings.filter((b) => {
                      const d = b.preferredDate || '';
                      if (preset.period === 'daily') return d === todayStr;
                      if (preset.period === 'weekly') return d >= weekAgo;
                      if (preset.period === 'monthly') return d.startsWith(todayStr.slice(0, 7));
                      return d.startsWith(todayStr.slice(0, 4));
                    });
                    return (
                      <div key={preset.period} className="p-4 rounded-xl bg-[#F3F6FC] dark:bg-[#050816] border border-slate-200 dark:border-white/10 space-y-3">
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">{preset.label}</div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5">{subset.length} bookings</div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={exportingFormat !== ''}
                            onClick={() => void handleExport('excel', subset, preset.label)}
                            className="flex-1 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-700 text-white cursor-pointer disabled:opacity-60"
                          >
                            .xlsx
                          </button>
                          <button
                            type="button"
                            disabled={exportingFormat !== ''}
                            onClick={() => void handleExport('pdf', subset, preset.label)}
                            className="flex-1 py-1.5 rounded-lg text-[11px] font-semibold bg-[#0B1530] dark:bg-[#D6B36A] text-white dark:text-[#050816] cursor-pointer disabled:opacity-60"
                          >
                            .pdf
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    Active filtered view: <strong>{filterLabel}</strong> ({filteredBookings.length} records)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={exportingFormat !== ''}
                      onClick={() => void handleExport('excel', filteredBookings, filterLabel)}
                      className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> Export Filtered Excel
                    </button>
                    <button
                      type="button"
                      disabled={exportingFormat !== ''}
                      onClick={() => void handleExport('pdf', filteredBookings, filterLabel)}
                      className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#0B1530] dark:bg-[#D6B36A] text-white dark:text-[#050816] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <FileDown className="w-3.5 h-3.5" /> Export Filtered PDF
                    </button>
                  </div>
                </div>
              </div>

              {/* Activity Log derived from bookings & email logs */}
              <div className="p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-3">
                <h3 className="font-display text-lg font-bold">Recent Activity Log</h3>
                {bookings.length === 0 && emailLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">No recent booking or notification events yet.</p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                    {bookings.slice(0, 12).map((b) => (
                      <div key={`act-b-${b.id}`} className="p-3 rounded-lg bg-slate-50 dark:bg-[#050816] flex flex-wrap justify-between gap-2">
                        <span><strong>{b.bookingRef}</strong> ({b.customerName}) — Status: <span className="text-[#1769D2] dark:text-[#4DA6FF] font-semibold">{b.status}</span></span>
                        <span className="font-mono text-[11px] text-slate-500">{b.preferredDate} {b.preferredTime}</span>
                      </div>
                    ))}
                    {emailLogs.slice(0, 10).map((e) => (
                      <div key={`act-e-${e.id}`} className="p-3 rounded-lg bg-slate-50 dark:bg-[#050816] flex flex-wrap justify-between gap-2">
                        <span>Email <strong>{e.bookingRef}</strong> → {e.recipient}</span>
                        <span className="font-mono text-[11px] text-slate-500">{e.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'availability' && (
            <div className="space-y-6 p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530]">
              <h2 className="font-display text-xl font-bold">Availability &amp; Time Slots</h2>
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-slate-500">Blocked Dates</h3>
                <div className="flex gap-2">
                  <input type="date" value={blockedDateInput} onChange={(e) => setBlockedDateInput(e.target.value)} className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                  <button
                    type="button"
                    onClick={() => {
                      if (!blockedDateInput || localAvail.blockedDates.includes(blockedDateInput)) return;
                      void saveAvailability({ ...localAvail, blockedDates: [...localAvail.blockedDates, blockedDateInput] });
                      setBlockedDateInput('');
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#1769D2] text-white cursor-pointer"
                  >
                    Block Date
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {localAvail.blockedDates.map((d) => (
                    <button key={d} type="button" onClick={() => void saveAvailability({ ...localAvail, blockedDates: localAvail.blockedDates.filter((x) => x !== d) })} className="px-3 py-1 rounded-lg text-xs bg-rose-500/15 text-rose-500 inline-flex items-center gap-1 cursor-pointer">
                      {d} ×
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/10">
                <h3 className="text-xs font-semibold text-slate-500">Daily Time Slots</h3>
                <div className="flex gap-2">
                  <input value={newSlotInput} onChange={(e) => setNewSlotInput(e.target.value)} placeholder="e.g., 08:00 PM" className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newSlotInput.trim()) return;
                      void saveAvailability({ ...localAvail, timeSlots: [...localAvail.timeSlots, newSlotInput.trim()] });
                      setNewSlotInput('');
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#1769D2] text-white cursor-pointer"
                  >
                    Add Slot
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {localAvail.timeSlots.map((ts) => (
                    <button key={ts} type="button" onClick={() => void saveAvailability({ ...localAvail, timeSlots: localAvail.timeSlots.filter((x) => x !== ts) })} className="px-3 py-1 rounded-lg text-xs bg-slate-100 dark:bg-white/10 cursor-pointer">
                      {ts} ×
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-4 border-t border-slate-200 dark:border-white/10">
                <h3 className="text-xs font-semibold text-slate-500">Active Reserved Slot Locks ({slotLocks.length})</h3>
                {slotLocks.map((l) => (
                  <div key={l.id} className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-slate-50 dark:bg-[#050816]">
                    <span className="font-mono">{l.date ? `${l.date} · ${l.timeSlot || ''}` : l.slotKey || l.id} ({l.bookingRef || l.bookingId || l.status})</span>
                    <button type="button" onClick={() => void releaseSlotLock(l.id)} className="text-rose-500 hover:underline cursor-pointer">Reopen</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'estimates' && (
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-4">
              <h2 className="font-display text-xl font-bold">Edit Delivery Time Estimates</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={selectedEstCat}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedEstCat(id);
                    const c = CATEGORIES.find((x) => x.id === id);
                    setEstMin(estimateOverrides[id]?.minDays ?? c?.baseMinDays ?? 3);
                    setEstMax(estimateOverrides[id]?.maxDays ?? c?.baseMaxDays ?? 5);
                  }}
                  className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                >
                  {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input type="number" min={1} value={estMin} onChange={(e) => setEstMin(Number(e.target.value))} placeholder="Min days" className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                <input type="number" min={1} value={estMax} onChange={(e) => setEstMax(Number(e.target.value))} placeholder="Max days" className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
              </div>
              <button type="button" onClick={() => void saveEstimate()} className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white bg-[#1769D2] cursor-pointer">
                Save Estimate Range
              </button>
            </div>
          )}

          {tab === 'templates' && (
            <div className="space-y-6">
            <div className="space-y-6 p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold">
                  {editingTplId ? `Edit Template ${editingTplId}` : 'Add Custom Website Template'}
                </h2>
                {editingTplId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTplId(null);
                      setTplName('');
                      setTplDesc('');
                      setTplImageUrl('');
                      setTplFeatured(false);
                      setTplTrending(false);
                    }}
                    className="text-xs px-3 py-1 rounded-lg border border-slate-300 dark:border-white/15 cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
              <form onSubmit={addCustomTemplate} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="Template Name" className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                <select value={tplCat} onChange={(e) => setTplCat(e.target.value)} className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15">
                  {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input value={tplStyle} onChange={(e) => setTplStyle(e.target.value)} placeholder="Style label" className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                <select value={tplComplexity} onChange={(e) => setTplComplexity(e.target.value as 'Basic' | 'Standard' | 'Advanced')} className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15">
                  <option value="Basic">Basic</option>
                  <option value="Standard">Standard</option>
                  <option value="Advanced">Advanced</option>
                </select>
                <input type="url" value={tplImageUrl} onChange={(e) => setTplImageUrl(e.target.value)} placeholder="Optional HTTPS Thumbnail URL (https://...)" className="sm:col-span-2 px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-xs">
                    Accent
                    <input type="color" value={tplAccent} onChange={(e) => setTplAccent(e.target.value)} className="h-8 w-14 rounded" />
                  </label>
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                    <input type="checkbox" checked={tplFeatured} onChange={(e) => setTplFeatured(e.target.checked)} /> Featured
                  </label>
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                    <input type="checkbox" checked={tplTrending} onChange={(e) => setTplTrending(e.target.checked)} /> Trending
                  </label>
                </div>
                <select value={tplBg} onChange={(e) => setTplBg(e.target.value as 'dark' | 'light')} className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15">
                  <option value="dark">Dark Theme</option>
                  <option value="light">Light Theme</option>
                </select>
                <textarea required value={tplDesc} onChange={(e) => setTplDesc(e.target.value)} placeholder="Description" className="sm:col-span-2 px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" rows={2} />
                <button type="submit" className="sm:col-span-2 py-2.5 rounded-lg text-xs font-semibold text-white bg-[#1769D2] inline-flex items-center justify-center gap-1 cursor-pointer">
                  <Plus className="w-4 h-4" /> {editingTplId ? 'Save Template Changes' : 'Publish Template to Catalog'}
                </button>
              </form>
              {customTemplates.length > 0 && (
                <div className="space-y-2 pt-4 border-t border-slate-200 dark:border-white/10">
                  {customTemplates.map((ct) => (
                    <div key={ct.id} className="flex flex-wrap items-center justify-between gap-2 text-xs p-2.5 rounded-lg bg-slate-50 dark:bg-[#050816]">
                      <span className="flex flex-wrap items-center gap-2">
                        <strong>{ct.name}</strong> ({ct.id}) · {ct.categoryName}
                        {ct.isFeatured && <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-500 font-semibold">Featured</span>}
                        {ct.isTrending && <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-400 font-semibold">Trending</span>}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTplId(ct.id);
                            setTplName(ct.name);
                            setTplCat(ct.categoryId);
                            setTplStyle(ct.style);
                            setTplComplexity(ct.complexity);
                            setTplDesc(ct.description);
                            setTplAccent(ct.accentColor);
                            setTplBg(ct.bgMode);
                            setTplImageUrl(ct.previewImage || '');
                            setTplFeatured(Boolean(ct.isFeatured));
                            setTplTrending(Boolean(ct.isTrending));
                          }}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-white/15 hover:border-[#168BFF] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button type="button" onClick={async () => { await deleteDoc(doc(db, 'customTemplates', ct.id)); onRefreshConfig(); void loadAdminData(); }} className="text-rose-500 cursor-pointer" aria-label={`Delete ${ct.name}`}><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <AdminDemoCatalogBrowser
              templates={allTemplates}
              onPreviewTemplate={(tpl) => setLivePreviewTemplate(tpl)}
            />
            </div>
          )}

          {tab === 'messages' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold flex items-center gap-2">
                    Messages &amp; Enquiries
                    {totalUnreadMessages > 0 && (
                      <span className="px-2 py-0.5 rounded-md text-xs bg-rose-500 text-white font-bold">
                        {totalUnreadMessages} Unread
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live customer chat threads ({conversations.length}) and Contact Us form enquiries ({contactEnquiries.length}).
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#050816] border border-slate-200 dark:border-white/10 text-xs">
                  {([
                    { id: 'all', label: 'All' },
                    { id: 'chats', label: `Live Chats (${unreadChatsCount})` },
                    { id: 'enquiries', label: `Contact Form (${unreadEnquiriesCount})` },
                  ] as const).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setMsgView(sub.id)}
                      className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                        msgView === sub.id ? 'bg-[#1769D2] text-white' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              </div>

              {(msgView === 'all' || msgView === 'enquiries') && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#B58B40] dark:text-[#D6B36A]">
                    <Inbox className="w-4 h-4" />
                    <span>Contact Form Enquiries ({contactEnquiries.length})</span>
                  </div>
                  {contactEnquiries.length === 0 ? (
                    <div className="p-5 rounded-xl border border-dashed border-slate-300 dark:border-white/15 text-xs text-slate-500">
                      No Contact Us form enquiries yet.
                    </div>
                  ) : (
                    contactEnquiries.map((enq) => (
                      <div
                        key={enq.id}
                        className={`p-5 rounded-2xl border bg-white dark:bg-[#0B1530] space-y-3 ${
                          !enq.readByAdmin
                            ? 'border-[#168BFF]/60 ring-1 ring-[#168BFF]/20'
                            : 'border-slate-200 dark:border-white/10'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold flex items-center gap-2">
                              {!enq.readByAdmin && <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />}
                              <span>{enq.subject}</span>
                              {enq.repliedAt && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-semibold">
                                  Replied
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              <strong>{enq.name}</strong> · <a href={`mailto:${enq.email}`} className="underline">{enq.email}</a>
                              {enq.phone ? ` · ${enq.phone}` : ''}
                              {enq.createdAt ? ` · ${new Date(toSec(enq.createdAt) * 1000).toLocaleString()}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void toggleEnquiryRead(enq)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-300 dark:border-white/15 inline-flex items-center gap-1 cursor-pointer hover:border-[#168BFF]"
                            >
                              {enq.readByAdmin ? <MailOpen className="w-3.5 h-3.5" /> : <MailCheck className="w-3.5 h-3.5" />}
                              {enq.readByAdmin ? 'Mark Unread' : 'Mark Read'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteEnquiry(enq)}
                              aria-label={`Delete enquiry from ${enq.name}`}
                              className="p-1.5 rounded-lg border border-rose-500/30 text-rose-500 cursor-pointer hover:bg-rose-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap p-3 rounded-xl bg-slate-50 dark:bg-[#050816] border border-slate-200/70 dark:border-white/10">
                          {enq.message}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <input
                            value={enqReplyDraft[enq.id || ''] || ''}
                            onChange={(e) => setEnqReplyDraft((prev) => ({ ...prev, [enq.id || '']: e.target.value }))}
                            placeholder={`Email reply to ${enq.email}...`}
                            className="flex-1 min-w-[200px] px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                          />
                          <button
                            type="button"
                            disabled={enqReplyBusy === enq.id || !(enqReplyDraft[enq.id || ''] || '').trim()}
                            onClick={() => void replyToEnquiry(enq)}
                            className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1769D2] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {enqReplyBusy === enq.id ? 'Sending...' : 'Send Email Reply'}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {(msgView === 'all' || msgView === 'chats') && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#1769D2] dark:text-[#4DA6FF]">
                    <MessageSquare className="w-4 h-4" />
                    <span>Customer Live Chat Threads ({conversations.length})</span>
                  </div>
                  {conversations.length === 0 ? (
                    <div className="p-5 rounded-xl border border-dashed border-slate-300 dark:border-white/15 text-xs text-slate-500">
                      No live customer chat conversations yet.
                    </div>
                  ) : (
                    conversations.map(([convId, list]) => {
                      const unreadInThread = list.filter((m) => m.senderRole === 'customer' && !m.readByAdmin).length;
                      const matchedCustomer = customers.find((c) => c.uid === convId);
                      return (
                        <div
                          key={convId}
                          className={`p-5 rounded-2xl border bg-white dark:bg-[#0B1530] space-y-3 ${
                            unreadInThread > 0
                              ? 'border-[#168BFF]/60 ring-1 ring-[#168BFF]/20'
                              : 'border-slate-200 dark:border-white/10'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs">
                              <div className="font-bold flex items-center gap-2">
                                {unreadInThread > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[10px] font-bold">
                                    {unreadInThread} NEW
                                  </span>
                                )}
                                <span>{matchedCustomer?.displayName || list.find((m) => m.senderRole === 'customer')?.senderName || `User ${convId.slice(0, 8)}`}</span>
                              </div>
                              <div className="font-mono text-[10px] text-slate-500">
                                {matchedCustomer?.email ? `${matchedCustomer.email} · ` : ''}ID: {convId.slice(0, 12)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void toggleThreadRead(convId, unreadInThread > 0)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-300 dark:border-white/15 inline-flex items-center gap-1 cursor-pointer hover:border-[#168BFF]"
                            >
                              {unreadInThread > 0 ? <MailCheck className="w-3.5 h-3.5" /> : <MailOpen className="w-3.5 h-3.5" />}
                              {unreadInThread > 0 ? 'Mark Read' : 'Mark Unread'}
                            </button>
                          </div>
                          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                            {list.map((m) => (
                              <div
                                key={m.id}
                                className={`p-2.5 rounded-lg text-xs ${
                                  m.senderRole === 'admin'
                                    ? 'bg-[#1769D2]/15 ml-8 border border-[#168BFF]/20'
                                    : 'bg-slate-100 dark:bg-[#050816] mr-8 border border-slate-200/70 dark:border-white/10'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 mb-0.5">
                                  <strong>{m.senderName}</strong>
                                  <span className="text-[10px] text-slate-500">
                                    {m.createdAt ? new Date(toSec(m.createdAt) * 1000).toLocaleString() : ''}
                                  </span>
                                </div>
                                <p className="whitespace-pre-wrap">{m.text}</p>
                              </div>
                            ))}
                          </div>
                          <div className="space-y-2">
                            <div className="flex gap-2">
                              <input
                                value={replyText[convId] || ''}
                                onChange={(e) => setReplyText((prev) => ({ ...prev, [convId]: e.target.value }))}
                                placeholder="Reply to customer..."
                                className="flex-1 px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                              />
                              <button
                                type="button"
                                onClick={() => void sendAdminReply(convId)}
                                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1769D2] inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5" /> Reply
                              </button>
                            </div>
                            {matchedCustomer?.email && (
                              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(replyNotifyEmail[convId])}
                                  onChange={(e) => setReplyNotifyEmail((prev) => ({ ...prev, [convId]: e.target.checked }))}
                                />
                                Also send email notification to {matchedCustomer.email}
                              </label>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'reviews' && (
            <div className="space-y-3">
              <h2 className="font-display text-xl font-bold">Reviews Moderation</h2>
              {reviews.map((r) => (
                <div key={r.id} className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] flex flex-wrap items-center justify-between gap-3">
                  <div className="max-w-xl">
                    <div className="text-sm font-bold">{r.authorName} · {r.rating}★</div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{r.comment}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!r.id) return;
                        await updateDoc(doc(db, 'reviews', r.id), { approved: !r.approved, verified: true });
                        void loadAdminData();
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white cursor-pointer"
                    >
                      {r.approved ? 'Approved' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!r.id) return;
                        await deleteDoc(doc(db, 'reviews', r.id));
                        void loadAdminData();
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs border border-rose-500/30 text-rose-500 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'emails' && (
            <div className="space-y-3">
              <h2 className="font-display text-xl font-bold">Email Notification Logs</h2>
              {emailLogs.length === 0 ? (
                <p className="text-sm text-slate-500">No email notifications logged yet.</p>
              ) : (
                emailLogs.map((log) => (
                  <div key={log.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold">{log.subject}</div>
                      <div className="text-slate-500">{log.recipient} · {log.bookingRef}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono">{log.status}</span>
                      <button
                        type="button"
                        disabled={retryingLogId === log.id}
                        onClick={() => void handleRetryEmail(log)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-white/15 inline-flex items-center gap-1 hover:border-[#168BFF] cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3 h-3 ${retryingLogId === log.id ? 'animate-spin' : ''}`} /> Retry
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'security' && (
            <div className="space-y-6">
              <AdminSecurityPanel
                authCtx={{ user, customAdminSession }}
                onNotify={showToast}
                onForceLogout={() => void handleFullLogout()}
              />
              <div className="p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-4">
                <h2 className="font-display text-lg font-bold">Owner Email &amp; Recovery Credentials</h2>
                {customAdminSession?.forcePasswordChange && (
                  <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-800 dark:text-amber-200">
                    For security, please change your initial server password immediately.
                  </div>
                )}
                {customAdminSession?.token ? (
                  <form onSubmit={handleSaveCredentials} className="space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">Primary Admin Email</span>
                        <input type="email" value={secNewEmail} onChange={(e) => setSecNewEmail(e.target.value)} placeholder="Owner Login Email" className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">Recovery Email</span>
                        <input type="email" value={secRecoveryEmail} onChange={(e) => setSecRecoveryEmail(e.target.value)} placeholder="Recovery Email" className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">Current Password *</span>
                        <input type={secShowPass ? 'text' : 'password'} required value={secCurrentPass} onChange={(e) => setSecCurrentPass(e.target.value)} placeholder="Enter current password" className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">New Password (12+ chars)</span>
                        <input type={secShowPass ? 'text' : 'password'} minLength={12} value={secNewPass} onChange={(e) => setSecNewPass(e.target.value)} placeholder="Enter new password" className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">Confirm New Password</span>
                        <input type={secShowPass ? 'text' : 'password'} minLength={12} value={secConfirmNewPass} onChange={(e) => setSecConfirmNewPass(e.target.value)} placeholder="Repeat new password" className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="inline-flex items-center gap-2 text-slate-500 dark:text-slate-400 cursor-pointer">
                        <input type="checkbox" checked={secShowPass} onChange={(e) => setSecShowPass(e.target.checked)} />
                        Show passwords
                      </label>
                      <button type="submit" className="px-5 py-2.5 rounded-lg font-semibold text-white bg-[#1769D2] hover:bg-[#1255AE] cursor-pointer">
                        Change Password &amp; Save Credentials
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Both <strong>nextraai.team@gmail.com</strong> and <strong>codewrites.kpdev@gmail.com</strong> are authorized admin emails. Note: if <code className="font-mono">ADMIN_INITIAL_PASSWORD</code> is set in Settings → Secrets, update or remove it after changing your password so server restarts keep your new password.
                    </p>
                  </form>
                ) : (
                  <p className="text-xs text-slate-500">
                    You are signed in via verified Google Owner authentication. Google handles password, passkey, and 2-Step Verification protections directly on your account.
                  </p>
                )}
              </div>

              {customAdminSession?.token && (
                <div className="p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold">Active Admin Sessions ({sessions.length})</h3>
                    <button type="button" onClick={() => void handleRevokeOthers()} className="px-3 py-1.5 rounded-lg text-xs border border-rose-500/35 text-rose-500 cursor-pointer">
                      Sign Out Other Sessions
                    </button>
                  </div>
                  <div className="space-y-2 text-xs">
                    {sessions.map((s) => (
                      <div key={s.id} className="p-3 rounded-lg bg-slate-50 dark:bg-[#050816] flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold">{s.email} {s.isCurrent && <span className="text-emerald-500">(Current)</span>}</div>
                          <div className="text-slate-500 truncate max-w-md">{s.userAgent}</div>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400">{new Date(s.lastSeenAt).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'customers' && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold">Customer Directory &amp; Consented Locations ({customers.length})</h2>
              {customers.length === 0 ? (
                <p className="text-sm text-slate-500">No customer profiles registered yet.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {customers.map((c) => (
                    <div key={c.uid} className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">{c.displayName}</span>
                        <span className="font-mono text-[11px] text-[#B58B40] dark:text-[#D6B36A]">
                          Location: {c.locationPermission || 'not_asked'}
                        </span>
                      </div>
                      <div className="text-slate-600 dark:text-slate-300">
                        {c.email} · {c.phone || 'No mobile'} {c.whatsapp ? `(WA: ${c.whatsapp})` : ''}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {[c.address, c.city, c.state, c.pinCode, c.country].filter(Boolean).join(', ') || 'No address submitted yet'}
                      </div>
                      {c.locationPermission === 'granted' && typeof c.latitude === 'number' && typeof c.longitude === 'number' && (
                        <a
                          href={`https://www.google.com/maps?q=${encodeURIComponent(`${c.latitude},${c.longitude}`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1769D2] dark:text-[#4DA6FF] font-semibold hover:underline pt-1"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          View Shared Location ({c.latitude}, {c.longitude})
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'appEnquiries' && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold">App Development Waitlist Enquiries ({appEnquiries.length})</h2>
              {appEnquiries.length === 0 ? (
                <p className="text-sm text-slate-500">No app development enquiries received yet.</p>
              ) : (
                <div className="space-y-3">
                  {appEnquiries.map((eq) => (
                    <div key={eq.id} className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">{eq.name}</span>
                        <span className="px-2 py-0.5 rounded bg-[#168BFF]/15 text-[#1769D2] dark:text-[#4DA6FF] font-semibold">{eq.appType}</span>
                      </div>
                      <div className="text-slate-600 dark:text-slate-300">{eq.email} {eq.phone ? `· ${eq.phone}` : ''}</div>
                      {eq.notes && <p className="text-slate-500 dark:text-slate-400 pt-1">{eq.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'settings' && (
            <form onSubmit={saveSiteSettings} className="p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-4">
              <h2 className="font-display text-xl font-bold">Website Settings</h2>
              <div>
                <label className="block text-xs font-semibold mb-1">Announcement Bar Copy</label>
                <input value={localSettings.announcement} onChange={(e) => setLocalSettings({ ...localSettings, announcement: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Owner Name</label>
                  <input value={localSettings.ownerName} onChange={(e) => setLocalSettings({ ...localSettings, ownerName: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">WhatsApp Number</label>
                  <input value={localSettings.whatsapp} onChange={(e) => setLocalSettings({ ...localSettings, whatsapp: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Instagram</label>
                  <input value={localSettings.instagram} onChange={(e) => setLocalSettings({ ...localSettings, instagram: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Official Email</label>
                  <input value={localSettings.email} onChange={(e) => setLocalSettings({ ...localSettings, email: e.target.value })} className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15" />
                </div>
              </div>
              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={localSettings.appDevComingSoon ?? true}
                  onChange={(e) => setLocalSettings({ ...localSettings, appDevComingSoon: e.target.checked })}
                  className="rounded"
                />
                <span>Keep App Development marked as <strong>Coming Soon</strong> (disables standard app booking until launch)</span>
              </label>
              <button type="submit" className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white bg-[#1769D2] cursor-pointer">
                Save Settings
              </button>
            </form>
          )}
        </div>
      </DashboardShell>

      {/* Website Delivery Handover Modal */}
      {deliveryTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Deliver Live Website">
          <form onSubmit={handleDeliverWebsite} className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-[#D6B36A]/45 shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">Website Delivery Handover</p>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {deliveryTarget.websiteName} ({deliveryTarget.bookingRef})
                </h3>
                <p className="text-xs text-slate-500">For: {deliveryTarget.customerName} · {deliveryTarget.customerEmail}</p>
              </div>
              <button
                type="button"
                onClick={() => setDeliveryTarget(null)}
                aria-label="Close delivery modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {delError && (
              <div role="alert" className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs">
                {delError}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                  Live Website URL (https://...) *
                </label>
                <input
                  type="url"
                  required
                  value={delLiveUrl}
                  onChange={(e) => setDelLiveUrl(e.target.value)}
                  placeholder="https://customer-site.vercel.app"
                  className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                  Source Code / GitHub Repo URL (optional)
                </label>
                <input
                  type="url"
                  value={delSourceUrl}
                  onChange={(e) => setDelSourceUrl(e.target.value)}
                  placeholder="https://github.com/owner/customer-site"
                  className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                  Handover &amp; Usage Notes (optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={delNotes}
                  onChange={(e) => setDelNotes(e.target.value)}
                  placeholder="Login details, instructions to edit pages, custom domain DNS steps, or thank-you message..."
                  className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#168BFF]"
                />
              </div>

              <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={delSendEmail}
                  onChange={(e) => setDelSendEmail(e.target.checked)}
                  className="rounded"
                />
                <span>Email customer their live website link &amp; handover notes</span>
              </label>

              <p className="text-[11px] text-slate-500 bg-slate-50 dark:bg-[#050816] p-2.5 rounded-lg border border-slate-200 dark:border-white/10">
                Saving marks this booking as <strong>Completed (100%)</strong> and immediately unlocks the live website inside the customer&apos;s Dashboard.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeliveryTarget(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/20 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={delSaving}
                className="px-5 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {delSaving ? 'Delivering...' : 'Deliver Website Now'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Complete Customer Features Modal */}
      <AdminBookingFeaturesModal
        booking={inspectFeaturesBooking}
        onClose={() => setInspectFeaturesBooking(null)}
        onOpenLiveDemo={(bk) => setLivePreviewBooking(bk)}
      />

      {/* Exact Customer Booking Live Animated Demo Preview (Admin Mode) */}
      {livePreviewBooking && (() => {
        const reconstructed = buildDemoFromBooking(livePreviewBooking, allTemplates);
        return (
          <FullWorkingDemoView
            template={reconstructed.template}
            customization={reconstructed.customization}
            mode="admin"
            onClose={() => setLivePreviewBooking(null)}
          />
        );
      })()}

      {/* Any Built-in or Custom Website Demo Live Preview (Admin Mode) */}
      {livePreviewTemplate && (
        <FullWorkingDemoView
          template={livePreviewTemplate}
          mode="admin"
          onClose={() => setLivePreviewTemplate(null)}
        />
      )}
    </>
  );
};
