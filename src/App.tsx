import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  getUserDisplayName,
  isUserAdmin,
  isUserEmailVerified,
  testFirestoreConnection,
  type AppUser,
} from './lib/firebase';
import { BRAND, DEFAULT_TIME_SLOTS, INITIAL_VERIFIED_REVIEWS } from './data/brand';
import { CATEGORIES, DEMO_TEMPLATES } from './data/templates';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ScrollProgressBar } from './components/ScrollProgressBar';
import { LoadingScreen } from './components/LoadingScreen';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { HomeView } from './components/HomeView';
import { DemoLibraryView } from './components/DemoLibraryView';
import { TemplatePreviewModal } from './components/TemplatePreviewModal';
import { CustomizationWizard } from './components/CustomizationWizard';
import { BookingView } from './components/BookingView';
import { BookingLookupView } from './components/BookingLookupView';
import { CustomerDashboard } from './components/CustomerDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthView } from './components/AuthView';
import { AdminLoginView } from './components/AdminLoginView';
import { AboutView, ContactView } from './components/AboutContactViews';
import { AppDevelopmentView } from './components/AppDevelopmentView';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { LiveChatWidget } from './components/LiveChatWidget';
import { NextraChatbot, type ChatbotAction } from './components/NextraChatbot';
import type {
  AppView,
  AvailabilityConfig,
  CustomAdminSessionInfo,
  DemoTemplate,
  EstimateRange,
  ReviewRecord,
  SiteSettingsRecord,
  SlotLockRecord,
  ThemeMode,
  WizardState,
} from './types';

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center bg-[#050816] text-white space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#168BFF] to-[#793CFF] flex items-center justify-center font-display text-lg font-extrabold text-white shadow-lg">NA</div>
          <h1 className="font-display text-2xl font-bold">Something went wrong</h1>
          <p className="text-sm text-slate-400">Please reload the page to continue exploring NEXTRA AI.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-xl bg-[#168BFF] text-white text-sm font-semibold cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const DEFAULT_WIZARD: WizardState = {
  categoryId: 'business',
  websiteName: '',
  businessName: '',
  brandTagline: '',
  domainPref: '',
  logoFileName: '',
  faviconFileName: '',
  logoPreviewDataUrl: '',
  faviconPreviewDataUrl: '',
  templateId: DEMO_TEMPLATES[0].id,
  themePref: 'dark',
  primaryColor: '#168BFF',
  secondaryColor: '#D6B36A',
  typography: 'Plus Jakarta Sans + DM Sans',
  layoutStyle: 'Modern Full-Width',
  animationLevel: 'balanced',
  designTone: 'modern',
  selectedPages: ['Home', 'About Us', 'Services', 'Contact Us', 'FAQ'],
  selectedFeatures: ['Responsive Design', 'Modern UI', 'Dark Mode', 'WhatsApp Integration', 'SEO Optimization'],
  specialRequirements: '',
};

const DEFAULT_AVAILABILITY: AvailabilityConfig = {
  workingDays: [1, 2, 3, 4, 5, 6],
  blockedDates: [],
  timeSlots: DEFAULT_TIME_SLOTS,
  timezone: 'Asia/Kolkata',
};

const DEFAULT_SITE_SETTINGS: SiteSettingsRecord = {
  announcement: BRAND.defaultAnnouncement,
  ownerName: BRAND.owner,
  whatsapp: BRAND.whatsappNumber,
  instagram: BRAND.instagramHandle,
  email: BRAND.email,
};

export default function App() {
  const skipLoader = typeof window !== 'undefined' && window.location.search.includes('autostart=1');
  const [loading, setLoading] = useState(!skipLoader);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('nextra_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    }
    return 'dark';
  });

  const [activeView, setActiveView] = useState<AppView>(() => {
    if (typeof window !== 'undefined' && window.location.pathname === '/admin/login') {
      return 'adminLogin';
    }
    return 'home';
  });
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [customAdminSession, setCustomAdminSession] = useState<CustomAdminSessionInfo | null>(null);
  const [demoCategoryFilter, setDemoCategoryFilter] = useState<string>('all');
  const [demoSearchSeed, setDemoSearchSeed] = useState<string>('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<DemoTemplate | null>(null);
  const [lookupRef, setLookupRef] = useState('');
  const [latestBookingRef, setLatestBookingRef] = useState<string | null>(null);
  const [humanChatOpen, setHumanChatOpen] = useState(false);

  const navigateView = (view: AppView) => {
    setActiveView(view);
    if (typeof window !== 'undefined') {
      const targetPath = view === 'adminLogin' ? '/admin/login' : '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ view }, '', targetPath);
      }
    }
  };

  useEffect(() => {
    const onPop = () => {
      if (window.location.pathname === '/admin/login') {
        setActiveView('adminLogin');
      } else {
        setActiveView('home');
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const [favorites, setFavorites] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        return JSON.parse(localStorage.getItem('nextra_favorites') || '[]');
      } catch {
        return [];
      }
    }
    return [];
  });

  const [recentDemoIds, setRecentDemoIds] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const parsed = JSON.parse(localStorage.getItem('nextra_recent_demos') || '[]');
        return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
      } catch {
        return [];
      }
    }
    return [];
  });

  const [wizard, setWizard] = useState<WizardState>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('nextra-wizard-draft');
        if (saved) return { ...DEFAULT_WIZARD, ...JSON.parse(saved) };
      } catch {
        // ignore invalid draft
      }
    }
    return DEFAULT_WIZARD;
  });
  const [user, setUser] = useState<AppUser | null>(null);

  const [availability, setAvailability] = useState<AvailabilityConfig>(DEFAULT_AVAILABILITY);
  const [slotLocks, setSlotLocks] = useState<SlotLockRecord[]>([]);
  const [estimateOverrides, setEstimateOverrides] = useState<Record<string, EstimateRange>>({});
  const [siteSettings, setSiteSettings] = useState<SiteSettingsRecord>(DEFAULT_SITE_SETTINGS);
  const [customTemplates, setCustomTemplates] = useState<DemoTemplate[]>([]);
  const [approvedReviews, setApprovedReviews] = useState<ReviewRecord[]>(INITIAL_VERIFIED_REVIEWS);

  const allTemplates = useMemo(() => [...customTemplates, ...DEMO_TEMPLATES], [customTemplates]);

  // Brief splash loader
  useEffect(() => {
    if (skipLoader) return;
    const t = setTimeout(() => setLoading(false), 900);
    return () => clearTimeout(t);
  }, [skipLoader]);

  // Theme class sync on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('nextra_theme', theme);
  }, [theme]);

  // Persist favorites and recently viewed demos locally
  useEffect(() => {
    localStorage.setItem('nextra_favorites', JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    localStorage.setItem('nextra_recent_demos', JSON.stringify(recentDemoIds));
  }, [recentDemoIds]);

  const recentTemplates = useMemo(() => {
    return recentDemoIds
      .map((id) => allTemplates.find((t) => t.id === id))
      .filter((t): t is DemoTemplate => Boolean(t));
  }, [recentDemoIds, allTemplates]);

  const handlePreviewTemplate = (tpl: DemoTemplate) => {
    setPreviewTemplate(tpl);
    setRecentDemoIds((prev) => [tpl.id, ...prev.filter((x) => x !== tpl.id)].slice(0, 8));
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('demo', tpl.id);
      window.history.replaceState(window.history.state, '', url.toString());
    }
  };

  const handleClosePreviewTemplate = () => {
    setPreviewTemplate(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('demo')) {
        url.searchParams.delete('demo');
        window.history.replaceState(window.history.state, '', url.toString());
      }
    }
  };

  // Open shared ?demo=<id> deep-link preview automatically without requiring login
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const demoId = new URLSearchParams(window.location.search).get('demo')?.trim();
    if (!demoId) return;
    const match = allTemplates.find((t) => t.id.toLowerCase() === demoId.toLowerCase());
    if (match) {
      setPreviewTemplate(match);
      setLoading(false);
    }
  }, [allTemplates]);

  // Firebase Auth listener + initial Firestore connection probe
  useEffect(() => {
    void testFirestoreConnection();
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
    });
    return () => unsubscribe();
  }, []);

  const loadPublicConfig = async () => {
    try {
      const [availSnap, settingsSnap, lockSnap, estSnap, tplSnap, revSnap] = await Promise.all([
        getDoc(doc(db, 'availabilitySettings', 'default')),
        getDoc(doc(db, 'siteSettings', 'main')),
        getDocs(query(collection(db, 'slotLocks'), limit(300))),
        getDocs(query(collection(db, 'estimateConfig'), limit(30))),
        getDocs(query(collection(db, 'customTemplates'), limit(100))),
        getDocs(query(collection(db, 'reviews'), where('approved', '==', true), limit(20))),
      ]);

      if (availSnap.exists()) {
        const d = availSnap.data();
        setAvailability({
          workingDays: Array.isArray(d.workingDays) ? d.workingDays : DEFAULT_AVAILABILITY.workingDays,
          blockedDates: Array.isArray(d.blockedDates) ? d.blockedDates : [],
          timeSlots: Array.isArray(d.timeSlots) && d.timeSlots.length > 0 ? d.timeSlots : DEFAULT_AVAILABILITY.timeSlots,
          timezone: typeof d.timezone === 'string' && d.timezone ? d.timezone : DEFAULT_AVAILABILITY.timezone,
        });
      }
      if (settingsSnap.exists()) {
        const d = settingsSnap.data();
        setSiteSettings({
          announcement: typeof d.announcement === 'string' ? d.announcement : DEFAULT_SITE_SETTINGS.announcement,
          ownerName: typeof d.ownerName === 'string' ? d.ownerName : DEFAULT_SITE_SETTINGS.ownerName,
          whatsapp: typeof d.whatsapp === 'string' ? d.whatsapp : DEFAULT_SITE_SETTINGS.whatsapp,
          instagram: typeof d.instagram === 'string' ? d.instagram : DEFAULT_SITE_SETTINGS.instagram,
          email: typeof d.email === 'string' ? d.email : DEFAULT_SITE_SETTINGS.email,
          appDevComingSoon: typeof d.appDevComingSoon === 'boolean' ? d.appDevComingSoon : true,
        });
      }
      if (!lockSnap.empty) {
        const locks: SlotLockRecord[] = [];
        lockSnap.forEach((snap) => {
          const d = snap.data();
          const status = String(d.status || '');
          if (status === 'RELEASED') return;
          const parts = snap.id.split(/__?/);
          const dateVal =
            typeof d.date === 'string' && d.date
              ? d.date
              : String(parts[0] || '');
          const timeVal =
            typeof d.timeSlot === 'string' && d.timeSlot
              ? d.timeSlot
              : String(parts[1] || '');
          const normalizedId =
            dateVal && timeVal
              ? `${dateVal}__${timeVal.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()}`
              : snap.id;
          locks.push({
            id: normalizedId,
            date: dateVal,
            timeSlot: timeVal,
            status: status === 'blocked' ? 'blocked' : 'booked',
            bookingRef: typeof d.bookingRef === 'string' ? d.bookingRef : undefined,
          });
        });
        setSlotLocks(locks);
      } else {
        setSlotLocks([]);
      }
      if (!estSnap.empty) {
        const estMap: Record<string, EstimateRange> = {};
        estSnap.forEach((snap) => {
          const d = snap.data();
          const catId = String(d.categoryId || snap.id || '');
          if (catId) {
            estMap[catId] = {
              categoryId: catId,
              minDays: Number(d.minDays || 3),
              maxDays: Number(d.maxDays || 7),
              note: d.note ? String(d.note) : undefined,
            };
          }
        });
        setEstimateOverrides(estMap);
      }
      if (!tplSnap.empty) {
        const tpls: DemoTemplate[] = [];
        tplSnap.forEach((snap) => {
          const d = snap.data();
          const tid = String(d.templateId || snap.id);
          tpls.push({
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
          });
        });
        setCustomTemplates(tpls);
      }
      if (!revSnap.empty) {
        const dbReviews: ReviewRecord[] = [];
        revSnap.forEach((snap) => {
          const d = snap.data();
          dbReviews.push({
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
          });
        });
        setApprovedReviews([...dbReviews, ...INITIAL_VERIFIED_REVIEWS]);
      }
    } catch {
      // Fallback safely to defaults if Firestore is empty or rules restrict a collection
    }
  };

  useEffect(() => {
    void loadPublicConfig();
  }, []);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const applyTemplateToWizard = (tpl: DemoTemplate, goTo: AppView) => {
    setWizard((prev) => ({
      ...prev,
      categoryId: tpl.categoryId,
      templateId: tpl.id,
      selectedPages: tpl.recommendedPages,
      primaryColor: tpl.accentColor,
      secondaryColor: tpl.secondaryColor,
      themePref: tpl.bgMode,
    }));
    setActiveView(goTo);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const adminAccess = isUserAdmin(user?.email, isUserEmailVerified(user)) || Boolean(customAdminSession?.token);

  return (
    <AppErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AnimatePresence>{loading && <LoadingScreen />}</AnimatePresence>

        <div className="min-h-screen flex flex-col bg-white text-slate-900 dark:bg-[#050816] dark:text-slate-100 transition-colors duration-200">
          <ScrollProgressBar />
          <Navbar
            activeView={activeView}
            onNavigate={navigateView}
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            onOpenSearch={() => setSearchOpen(true)}
            userEmail={user?.email}
            isAdmin={adminAccess}
            announcement={siteSettings.announcement}
          />

          <main className="flex-1 pb-16">
            {activeView === 'home' && (
              <HomeView
                templates={allTemplates}
                reviews={approvedReviews}
                onNavigate={setActiveView}
                onSelectCategory={(catId) => {
                  setDemoCategoryFilter(catId);
                  setActiveView('demos');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onPreviewTemplate={handlePreviewTemplate}
                onBookTemplate={(tpl) => applyTemplateToWizard(tpl, 'booking')}
              />
            )}

            {activeView === 'demos' && (
              <DemoLibraryView
                key={`${demoCategoryFilter}-${demoSearchSeed}`}
                templates={allTemplates}
                recentTemplates={recentTemplates}
                initialCategoryId={demoCategoryFilter}
                initialSearchQuery={demoSearchSeed}
                selectedTemplateId={wizard.templateId}
                favorites={favorites}
                onToggleFavorite={toggleFavorite}
                onPreviewTemplate={handlePreviewTemplate}
                onSelectForWizard={(tpl) => applyTemplateToWizard(tpl, 'wizard')}
                onBookTemplate={(tpl) => applyTemplateToWizard(tpl, 'booking')}
              />
            )}

            {activeView === 'apps' && (
              <AppDevelopmentView
                comingSoon={siteSettings.appDevComingSoon ?? true}
                onExploreWebDemos={() => {
                  setActiveView('demos');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeView === 'wizard' && (
              <CustomizationWizard
                wizard={wizard}
                onChange={setWizard}
                templates={allTemplates}
                estimateOverrides={estimateOverrides}
                currentUserId={user?.uid}
                onProceedToBooking={() => {
                  navigateView('booking');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeView === 'booking' && (
              <BookingView
                wizard={wizard}
                templates={allTemplates}
                availability={availability}
                slotLocks={slotLocks}
                estimateOverrides={estimateOverrides}
                currentUserId={user?.uid || ''}
                currentUserEmail={user?.email}
                currentUserName={getUserDisplayName(user)}
                currentUser={user}
                onBookingConfirmed={(bk) => {
                  setLatestBookingRef(bk.bookingRef);
                  void loadPublicConfig();
                }}
                onEditWizard={() => navigateView('wizard')}
                onTrackBooking={(ref) => {
                  setLookupRef(ref);
                  navigateView('lookup');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenDashboard={() => {
                  navigateView('customer');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeView === 'lookup' && <BookingLookupView initialRef={lookupRef} />}

            {activeView === 'auth' && (
              <AuthView
                initialMode={authInitialMode}
                onSuccessRedirect={(target) => {
                  navigateView(target);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenAdminLogin={() => {
                  navigateView('adminLogin');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onBack={() => navigateView('home')}
              />
            )}

            {activeView === 'adminLogin' && (
              <AdminLoginView
                onCustomAdminLogin={(sess) => {
                  setCustomAdminSession(sess);
                  navigateView('admin');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onGoogleAdminLogin={() => {
                  navigateView('admin');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onBack={() => navigateView('home')}
              />
            )}

            {activeView === 'customer' && (
              <CustomerDashboard
                user={user}
                onStartBooking={() => {
                  navigateView('wizard');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenAuth={(mode) => {
                  setAuthInitialMode(mode);
                  navigateView('auth');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeView === 'admin' && (
              <AdminDashboard
                user={user}
                customAdminSession={customAdminSession}
                onUpdateCustomAdminSession={(patch) =>
                  setCustomAdminSession((prev) => (prev ? { ...prev, ...patch } : prev))
                }
                onClearCustomAdmin={() => setCustomAdminSession(null)}
                onOpenAdminLogin={() => navigateView('adminLogin')}
                availability={availability}
                slotLocks={slotLocks}
                estimateOverrides={estimateOverrides}
                siteSettings={siteSettings}
                onRefreshConfig={() => void loadPublicConfig()}
              />
            )}

            {activeView === 'about' && (
              <AboutView
                onBook={() => {
                  navigateView('booking');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeView === 'contact' && <ContactView />}
          </main>

          <Footer onNavigate={navigateView} />

          {/* Global Modals & Persistent Floating Widgets */}
          <GlobalSearchModal
            open={searchOpen}
            onClose={() => setSearchOpen(false)}
            allTemplates={allTemplates}
            onSelectTemplate={handlePreviewTemplate}
            onFilterCategory={(catId) => {
              setDemoCategoryFilter(catId);
              setActiveView('demos');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onNavigate={setActiveView}
          />

          <TemplatePreviewModal
            template={previewTemplate}
            onClose={handleClosePreviewTemplate}
            isFavorite={previewTemplate ? favorites.includes(previewTemplate.id) : false}
            onToggleFavorite={toggleFavorite}
            onSelectForWizard={(tpl) => applyTemplateToWizard(tpl, 'wizard')}
            onBookTemplate={(tpl) => applyTemplateToWizard(tpl, 'booking')}
          />

          <LiveChatWidget
            user={user}
            controlledOpen={humanChatOpen}
            onControlledOpenChange={setHumanChatOpen}
          />
          <FloatingWhatsApp bookingRef={latestBookingRef} />
          <NextraChatbot
            user={user}
            onNavigate={(view) => {
              navigateView(view);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenHumanChat={() => setHumanChatOpen(true)}
            onBookingConfirmed={(res) => {
              setLatestBookingRef(res.bookingRef);
              void loadPublicConfig();
            }}
            onExecuteAction={(action: ChatbotAction): string | null => {
              switch (action.type) {
                case 'navigate': {
                  const allowed: AppView[] = ['home', 'demos', 'apps', 'wizard', 'booking', 'lookup', 'auth', 'customer', 'about', 'contact'];
                  if (!allowed.includes(action.view)) return null;
                  navigateView(action.view);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  const labels: Record<string, string> = {
                    home: 'Homepage',
                    demos: 'Demo Library',
                    apps: 'App Development',
                    wizard: 'Customize Studio',
                    booking: 'Booking Slot Page',
                    lookup: 'Track Booking',
                    auth: 'Sign In / Sign Up',
                    customer: 'Customer Dashboard',
                    about: 'About Us',
                    contact: 'Contact Page',
                  };
                  return `Opened ${labels[action.view] || action.view}`;
                }
                case 'filter_category': {
                  const cat = CATEGORIES.find(
                    (c) =>
                      c.id.toLowerCase() === action.categoryId.toLowerCase() ||
                      c.name.toLowerCase().includes(action.categoryId.toLowerCase()) ||
                      c.shortName.toLowerCase().includes(action.categoryId.toLowerCase()),
                  );
                  if (cat) {
                    setDemoSearchSeed('');
                    setDemoCategoryFilter(cat.id);
                    navigateView('demos');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    return `Opened ${cat.name} demos`;
                  }
                  setDemoCategoryFilter('all');
                  setDemoSearchSeed(action.categoryId);
                  navigateView('demos');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  return `Searched "${action.categoryId}" demos`;
                }
                case 'search_demos': {
                  setDemoCategoryFilter('all');
                  setDemoSearchSeed(String(action.query || '').trim());
                  navigateView('demos');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  return `Searching demos for "${action.query}"`;
                }
                case 'open_customizer': {
                  const cat = action.categoryId
                    ? CATEGORIES.find(
                        (c) =>
                          c.id.toLowerCase() === action.categoryId?.toLowerCase() ||
                          c.name.toLowerCase().includes(String(action.categoryId).toLowerCase()),
                      )
                    : null;
                  const matchingTpl = cat
                    ? allTemplates.find((t) => t.categoryId === cat.id)
                    : null;
                  setWizard((prev) => ({
                    ...prev,
                    ...(cat ? { categoryId: cat.id } : {}),
                    ...(matchingTpl
                      ? {
                          templateId: matchingTpl.id,
                          selectedPages: matchingTpl.recommendedPages,
                        }
                      : {}),
                    ...(action.websiteName ? { websiteName: String(action.websiteName).slice(0, 80) } : {}),
                    ...(action.themePref === 'dark' || action.themePref === 'light'
                      ? { themePref: action.themePref }
                      : {}),
                    ...(action.primaryColor && /^#[0-9a-f]{6}$/i.test(action.primaryColor)
                      ? { primaryColor: action.primaryColor }
                      : {}),
                  }));
                  navigateView('wizard');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  return `Opened Customize Studio${cat ? ` for ${cat.name}` : ''}`;
                }
                case 'set_theme': {
                  const next = action.theme === 'light' ? 'light' : 'dark';
                  setTheme(next);
                  return `Switched to ${next === 'light' ? 'Light' : 'Dark'} mode`;
                }
                case 'scroll_to': {
                  if (action.target === 'gallery') {
                    if (activeView !== 'home') {
                      navigateView('home');
                      window.setTimeout(() => {
                        document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }, 150);
                    } else {
                      document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                    return 'Scrolled to 18-photo gallery';
                  }
                  if (action.target === 'bottom') {
                    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
                    return 'Scrolled to bottom';
                  }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  return 'Scrolled to top';
                }
                case 'open_search': {
                  setSearchOpen(true);
                  return 'Opened global search';
                }
                case 'open_human_chat': {
                  setHumanChatOpen(true);
                  return 'Opened live chat with Kishan Kumar';
                }
                default:
                  return null;
              }
            }}
          />
        </div>
      </MotionConfig>
    </AppErrorBoundary>
  );
}
