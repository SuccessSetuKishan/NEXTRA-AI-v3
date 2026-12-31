export type ThemeMode = 'dark' | 'light';

export type ComplexityLevel = 'Basic' | 'Standard' | 'Advanced';

export type LayoutType =
  | 'editorial'
  | 'storefront'
  | 'dashboard'
  | 'split'
  | 'magazine'
  | 'booking'
  | 'portfolio'
  | 'menu'
  | 'directory'
  | 'community';

export type BookingStatus =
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

export interface BookingHistoryEntry {
  status: string;
  changedBy: string;
  changedAt: string;
  note?: string;
}

export interface WebsiteTaskItem {
  id: string;
  title: string;
  completed: boolean;
  updatedAt?: string;
}

export interface WebsiteProjectRecord {
  id: string;
  bookingId?: string;
  bookingRef?: string;
  userId: string;
  websiteName: string;
  categoryName?: string;
  templateName?: string;
  status:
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
  progress: number;
  version: string;
  previewUrl?: string;
  liveUrl?: string;
  sourceUrl?: string;
  appliedCustomizations?: string[];
  appliedAnimations?: string[];
  tasks: WebsiteTaskItem[];
  activityHistory?: Array<{
    text: string;
    actor: string;
    at: string;
  }>;
  updatedAt?: unknown;
  createdAt?: unknown;
}

export type NotificationCategory =
  | 'Booking'
  | 'Website'
  | 'Admin Message'
  | 'Account'
  | 'Security'
  | 'System';

export interface UserNotificationRecord {
  id?: string;
  userId: string;
  category: NotificationCategory;
  title: string;
  message: string;
  bookingRef?: string;
  read: boolean;
  priority?: 'normal' | 'high' | 'critical';
  createdAt?: unknown;
}

export interface NotificationPreferences {
  bookingAlerts: boolean;
  websiteAlerts: boolean;
  messageAlerts: boolean;
  systemAlerts: boolean;
  emailAlerts: boolean;
  securityAlerts: true; // mandatory, always locked ON
  accountAlerts: true; // mandatory, always locked ON
}

export type AdminRole =
  | 'Super Admin'
  | 'Admin'
  | 'Booking Manager'
  | 'Support Manager'
  | 'Website Manager'
  | 'Security Manager'
  | 'Read-Only Viewer';

export interface AdminSecurityEventRecord {
  id: string;
  type:
    | 'login_success'
    | 'login_failed'
    | 'login_lockout'
    | 'password_changed'
    | 'session_revoked'
    | 'lockdown_toggled'
    | 'role_changed'
    | 'suspicious_login';
  severity: 'info' | 'warning' | 'critical';
  actor: string;
  device?: string;
  ip?: string;
  detail: string;
  createdAt: string;
}

export interface AdminAuditLogRecord {
  id?: string;
  action: string;
  actor: string;
  target?: string;
  detail?: string;
  createdAt?: unknown;
}

export interface CustomAdminSessionInfo {
  token: string;
  email: string;
  recoveryEmail: string;
  forcePasswordChange: boolean;
  role?: AdminRole;
  loginDevice?: string;
  twoFactorVerified?: boolean;
}

export interface CategoryInfo {
  id: string;
  name: string;
  shortName: string;
  count: number;
  description: string;
  baseMinDays: number;
  baseMaxDays: number;
  accent: string;
  layoutType: LayoutType;
  sampleImage?: string;
}

export interface DemoTemplate {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  style: string;
  complexity: ComplexityLevel;
  layoutType: LayoutType;
  accentColor: string;
  secondaryColor: string;
  bgMode: 'dark' | 'light';
  heroHeading: string;
  heroSub: string;
  description: string;
  features: string[];
  recommendedPages: string[];
  popularity: number;
  isNew: boolean;
  isFeatured?: boolean;
  isTrending?: boolean;
  typography?: string;
  objectPosition?: string;
  releaseIndex: number;
  previewImage?: string;
  isCustom?: boolean;
}

export interface FeatureItem {
  id: string;
  label: string;
  group: 'DESIGN' | 'USER FEATURES' | 'BUSINESS FEATURES' | 'ADVANCED FEATURES';
  description: string;
  daysImpact: number;
}

export interface WizardState {
  categoryId: string;
  websiteName: string;
  businessName: string;
  brandTagline: string;
  domainPref: string;
  logoFileName: string;
  faviconFileName: string;
  logoPreviewDataUrl: string;
  faviconPreviewDataUrl: string;
  templateId: string;
  themePref: 'dark' | 'light' | 'both' | 'custom';
  primaryColor: string;
  secondaryColor: string;
  typography: string;
  layoutStyle: string;
  headerStyle?: string;
  buttonStyle?: string;
  footerNote?: string;
  sectionOrder?: string[];
  animationLevel: 'subtle' | 'balanced' | 'showcase';
  designTone: 'modern' | 'classic' | 'editorial';
  selectedPages: string[];
  selectedFeatures: string[];
  specialRequirements: string;
}

export interface BookingRecord {
  id?: string;
  bookingRef: string;
  userId: string;
  bookingId?: string;
  customerName: string;
  customerEmail: string;
  mobile: string;
  whatsapp: string;
  fullName?: string;
  email?: string;
  phone?: string;
  source?: 'web_form' | 'chatbot' | 'admin';
  notes?: string;
  address?: string;
  city?: string;
  state?: string;
  pinCode?: string;
  country?: string;
  locationPermission?: LocationConsentStatus;
  latitude?: number;
  longitude?: number;
  locationUpdatedAt?: string;
  websiteName: string;
  businessName?: string;
  brandTagline?: string;
  domainPref?: string;
  categoryId: string;
  categoryName?: string;
  templateId: string;
  templateName?: string;
  themePref?: 'dark' | 'light' | 'both' | 'custom';
  primaryColor?: string;
  secondaryColor?: string;
  typography?: string;
  layoutStyle?: string;
  headerStyle?: string;
  buttonStyle?: string;
  footerNote?: string;
  sectionOrder?: string[];
  animationLevel?: 'subtle' | 'balanced' | 'showcase';
  designTone?: 'modern' | 'classic' | 'editorial';
  selectedPages?: string[];
  selectedFeatures?: string[];
  specialRequirements?: string;
  preferredDate: string;
  preferredTime: string;
  slotKey: string;
  timezone?: string;
  estimatedDaysMin?: number;
  estimatedDaysMax?: number;
  estimatedDeliveryDate?: string;
  status: BookingStatus;
  projectProgress?: number;
  previewUrl?: string;
  sourceUrl?: string;
  deliveryNotes?: string;
  deliveredAt?: string;
  ownerNotes?: string;
  rescheduleRequestedDate?: string;
  rescheduleRequestedTime?: string;
  cancellationReason?: string;
  emailStatus?: string;
  emailRetryCount?: number;
  statusHistory?: BookingHistoryEntry[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BookingLookupRecord {
  bookingRef: string;
  websiteName: string;
  categoryName?: string;
  templateName?: string;
  preferredDate: string;
  preferredTime: string;
  estimatedDaysMin?: number;
  estimatedDaysMax?: number;
  estimatedDeliveryDate?: string;
  status: BookingStatus;
  projectProgress?: number;
  isDelivered?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SlotLockRecord {
  id: string;
  slotKey?: string;
  bookingId?: string;
  ownerUserId?: string;
  date?: string;
  timeSlot?: string;
  status: 'LOCKED' | 'booked' | 'blocked';
  bookingRef?: string;
}

export interface AvailabilityConfig {
  workingDays: number[]; // 0=Sun..6=Sat
  blockedDates: string[];
  timeSlots: string[];
  timezone: string;
}

export interface EstimateRange {
  categoryId: string;
  minDays: number;
  maxDays: number;
  note?: string;
}

export interface ReviewRecord {
  id?: string;
  userId: string;
  authorName: string;
  role?: string;
  company?: string;
  rating: number;
  comment: string;
  bookingRef?: string;
  verified: boolean;
  approved: boolean;
  isDemoSeed?: boolean;
  createdAt?: unknown;
}

export interface ChatMessageRecord {
  id?: string;
  conversationId: string;
  userId: string;
  senderRole: 'customer' | 'admin';
  senderName: string;
  text: string;
  readByAdmin: boolean;
  readByCustomer: boolean;
  createdAt?: unknown;
}

export interface EmailLogRecord {
  id?: string;
  bookingRef: string;
  recipient: string;
  subject: string;
  status: 'sent' | 'queued_unconfigured' | 'failed';
  provider: string;
  error?: string;
  createdAt?: unknown;
}

export type LocationConsentStatus = 'not_asked' | 'granted' | 'denied' | 'withdrawn';

export interface CustomerProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  city?: string;
  state?: string;
  pinCode?: string;
  country?: string;
  businessName?: string;
  websiteUrl?: string;
  photoUrl?: string;
  termsAcceptedAt?: string;
  locationPermission?: LocationConsentStatus;
  latitude?: number;
  longitude?: number;
  locationUpdatedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppDevEnquiryRecord {
  id?: string;
  name: string;
  email: string;
  phone?: string;
  appType: string;
  notes?: string;
  createdAt?: unknown;
}

export interface ContactEnquiryRecord {
  id?: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  readByAdmin?: boolean;
  repliedAt?: string;
  createdAt?: unknown;
}

export interface SiteSettingsRecord {
  announcement: string;
  ownerName: string;
  whatsapp: string;
  instagram: string;
  email: string;
  appDevComingSoon?: boolean;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: string;
  caption: string;
  image?: string;
  accentFrom: string;
  accentTo: string;
  motif: string;
}

export type AppView =
  | 'home'
  | 'demos'
  | 'apps'
  | 'wizard'
  | 'booking'
  | 'lookup'
  | 'customer'
  | 'auth'
  | 'adminLogin'
  | 'admin'
  | 'about'
  | 'contact';

