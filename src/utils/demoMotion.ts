import { WEBSITE_FEATURES } from '../data/features';
import type { BookingRecord, DemoTemplate, FeatureItem, WizardState } from '../types';

export type MotionPresetId =
  | 'ecommerce'
  | 'realestate'
  | 'restaurant'
  | 'portfolio'
  | 'corporate'
  | 'education'
  | 'healthcare'
  | 'luxury'
  | 'tech'
  | 'fitness'
  | 'events';

export interface CategoryMotionProfile {
  id: MotionPresetId;
  label: string;
  description: string;
  /** CSS easing curve tuple for Framer Motion */
  ease: [number, number, number, number];
  duration: number;
  stagger: number;
  heroZoom: number;
  cardHoverY: number;
  cardRotateX: number;
  cardRotateY: number;
  interactiveBadge: string;
  interactiveCtaLabel: string;
}

export interface DemoCustomizationConfig {
  websiteName?: string;
  businessName?: string;
  brandTagline?: string;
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
  customerName?: string;
  bookingRef?: string;
  logoPreviewDataUrl?: string;
}

export interface GroupedFeatureList {
  group: FeatureItem['group'] | 'CUSTOM / OTHER';
  items: { label: string; description?: string; daysImpact?: number; isCustom: boolean }[];
}

const MOTION_PROFILES: Record<MotionPresetId, CategoryMotionProfile> = {
  ecommerce: {
    id: 'ecommerce',
    label: 'Commerce Glide',
    description: 'Product image zoom, smooth cart pulse, and snappy grid reveals',
    ease: [0.22, 1, 0.36, 1],
    duration: 0.48,
    stagger: 0.055,
    heroZoom: 1.07,
    cardHoverY: -8,
    cardRotateX: 4,
    cardRotateY: -4,
    interactiveBadge: 'Shoppable Module',
    interactiveCtaLabel: 'Add to Demo Cart',
  },
  realestate: {
    id: 'realestate',
    label: 'Architectural Parallax',
    description: 'Slow cinematic property pan, depth-lift listing cards, and clean fades',
    ease: [0.16, 1, 0.3, 1],
    duration: 0.72,
    stagger: 0.08,
    heroZoom: 1.09,
    cardHoverY: -6,
    cardRotateX: 2,
    cardRotateY: 2,
    interactiveBadge: 'Property Tour',
    interactiveCtaLabel: 'Save Property',
  },
  restaurant: {
    id: 'restaurant',
    label: 'Culinary Showcase',
    description: 'Warm appetizing image zoom, smooth menu card reveal, and tactile CTA glow',
    ease: [0.25, 0.8, 0.25, 1],
    duration: 0.62,
    stagger: 0.07,
    heroZoom: 1.08,
    cardHoverY: -7,
    cardRotateX: 3,
    cardRotateY: -2,
    interactiveBadge: 'Menu Item',
    interactiveCtaLabel: 'Add to Order',
  },
  portfolio: {
    id: 'portfolio',
    label: 'Creative Kinetic',
    description: 'Expressive editorial reveals, 3D tilt showcase cards, and bold typography entrance',
    ease: [0.19, 1, 0.22, 1],
    duration: 0.65,
    stagger: 0.075,
    heroZoom: 1.06,
    cardHoverY: -9,
    cardRotateX: 5,
    cardRotateY: -5,
    interactiveBadge: 'Featured Case',
    interactiveCtaLabel: 'Like Concept',
  },
  corporate: {
    id: 'corporate',
    label: 'Executive Precision',
    description: 'Crisp staggered section reveals, subtle card lift, and authoritative stat transitions',
    ease: [0.22, 1, 0.36, 1],
    duration: 0.52,
    stagger: 0.06,
    heroZoom: 1.05,
    cardHoverY: -5,
    cardRotateX: 2,
    cardRotateY: -2,
    interactiveBadge: 'Enterprise Ready',
    interactiveCtaLabel: 'Shortlist Module',
  },
  education: {
    id: 'education',
    label: 'Learning Flow',
    description: 'Encouraging step reveals, course card lift, and interactive progress feedback',
    ease: [0.2, 0.9, 0.3, 1],
    duration: 0.5,
    stagger: 0.06,
    heroZoom: 1.05,
    cardHoverY: -6,
    cardRotateX: 2,
    cardRotateY: 2,
    interactiveBadge: 'Course Module',
    interactiveCtaLabel: 'Track Progress',
  },
  healthcare: {
    id: 'healthcare',
    label: 'Calm Assurance',
    description: 'Gentle fluid fades, balanced spacing transitions, and serene appointment feedback',
    ease: [0.25, 0.1, 0.25, 1],
    duration: 0.58,
    stagger: 0.065,
    heroZoom: 1.04,
    cardHoverY: -4,
    cardRotateX: 1,
    cardRotateY: 1,
    interactiveBadge: 'Care Service',
    interactiveCtaLabel: 'Select Service',
  },
  luxury: {
    id: 'luxury',
    label: 'Editorial Silk',
    description: 'Slow graceful Ken Burns motion, champagne border glow, and refined card depth',
    ease: [0.16, 1, 0.3, 1],
    duration: 0.85,
    stagger: 0.09,
    heroZoom: 1.1,
    cardHoverY: -6,
    cardRotateX: 3,
    cardRotateY: -3,
    interactiveBadge: 'Signature Collection',
    interactiveCtaLabel: 'Wishlist Piece',
  },
  tech: {
    id: 'tech',
    label: 'Cyber Velocity',
    description: 'Crisp high-tech slides, luminous ambient glow, and responsive 3D perspective tiles',
    ease: [0.22, 1, 0.36, 1],
    duration: 0.44,
    stagger: 0.05,
    heroZoom: 1.07,
    cardHoverY: -8,
    cardRotateX: 4,
    cardRotateY: 4,
    interactiveBadge: 'Live Capability',
    interactiveCtaLabel: 'Activate Preview',
  },
  fitness: {
    id: 'fitness',
    label: 'Dynamic Pulse',
    description: 'Energetic snap entrances, bold zoom hover, and dynamic program card lift',
    ease: [0.18, 0.95, 0.32, 1],
    duration: 0.42,
    stagger: 0.045,
    heroZoom: 1.08,
    cardHoverY: -9,
    cardRotateX: 4,
    cardRotateY: -3,
    interactiveBadge: 'Program Track',
    interactiveCtaLabel: 'Add to Plan',
  },
  events: {
    id: 'events',
    label: 'Celebration Bloom',
    description: 'Luminous reveals, joyful floating ambient glow, and smooth gallery transitions',
    ease: [0.22, 1, 0.36, 1],
    duration: 0.68,
    stagger: 0.075,
    heroZoom: 1.09,
    cardHoverY: -7,
    cardRotateX: 3,
    cardRotateY: 3,
    interactiveBadge: 'Event Package',
    interactiveCtaLabel: 'Save Package',
  },
};

/**
 * Resolves a tailored animation profile for any existing website template category.
 */
export function getCategoryMotionProfile(categoryId: string, layoutType?: string): CategoryMotionProfile {
  const id = String(categoryId || '').toLowerCase();
  const layout = String(layoutType || '').toLowerCase();

  if (/(ecom|shop|store|retail|fashion|clothing|electronics|grocery|marketplace|furniture|watch|shoe|toy|pet)/.test(id) || layout === 'storefront') {
    return MOTION_PROFILES.ecommerce;
  }
  if (/(estate|property|architect|interior|construct|home|solar|hotel|resort|travel|tour|villa)/.test(id)) {
    return MOTION_PROFILES.realestate;
  }
  if (/(restaur|food|cafe|bakery|cater|cloud|sweet|pizza|coffee|bar)/.test(id) || layout === 'menu') {
    return MOTION_PROFILES.restaurant;
  }
  if (/(saas|tech|\bai\b|app|soft|crypto|fintech|cloud|cyber|startup|data|analytics)/.test(id) || layout === 'dashboard') {
    return MOTION_PROFILES.tech;
  }
  if (/(portfolio|photo|design|creative|\bart\b|artist|artwork|studio|music|video|film|agency|brand|blog|news|magazine)/.test(id) || layout === 'portfolio' || layout === 'magazine') {
    return MOTION_PROFILES.portfolio;
  }
  if (/(edu|school|college|course|learn|coach|tutor|academ|lms|university|train|exam)/.test(id)) {
    return MOTION_PROFILES.education;
  }
  if (/(jewel|lux|bridal|beauty|salon|cosmet|perfum|boutique|diamond|heritage)/.test(id)) {
    return MOTION_PROFILES.luxury;
  }
  if (/(health|clinic|medic|hospital|dental|doctor|pharma|wellness|yoga|spa|ayur|therapy|vet)/.test(id)) {
    return MOTION_PROFILES.healthcare;
  }
  if (/(gym|fit|sport|cricket|football|dance|martial|auto|car|bike|motor)/.test(id)) {
    return MOTION_PROFILES.fitness;
  }
  if (/(event|wed|party|concert|ticket|ngo|charit|communit|temple|spiritual|church)/.test(id) || layout === 'community') {
    return MOTION_PROFILES.events;
  }
  return MOTION_PROFILES.corporate;
}

/**
 * Scales motion intensity cleanly based on the customer's chosen animationLevel.
 */
export function scaleMotionProfile(
  base: CategoryMotionProfile,
  level: 'subtle' | 'balanced' | 'showcase' = 'showcase',
): CategoryMotionProfile {
  if (level === 'subtle') {
    return {
      ...base,
      duration: Math.max(0.28, base.duration * 0.72),
      heroZoom: 1 + (base.heroZoom - 1) * 0.35,
      cardHoverY: Math.round(base.cardHoverY * 0.4),
      cardRotateX: 0,
      cardRotateY: 0,
    };
  }
  if (level === 'showcase') {
    return {
      ...base,
      duration: Math.min(1.05, base.duration * 1.1),
      heroZoom: Math.min(1.13, base.heroZoom + 0.02),
      cardHoverY: Math.min(-4, base.cardHoverY - 2),
      cardRotateX: Math.min(7, base.cardRotateX + 2),
      cardRotateY: base.cardRotateY >= 0 ? Math.min(7, base.cardRotateY + 2) : Math.max(-7, base.cardRotateY - 2),
    };
  }
  return base;
}

export type HomeSectionId = 'hero' | 'stats' | 'features' | 'gallery' | 'contact';

export const DEFAULT_HOME_SECTIONS: HomeSectionId[] = [
  'hero',
  'stats',
  'features',
  'gallery',
  'contact',
];

/**
 * Maps a customer-selected typography label from the Customization Wizard
 * to a clean CSS font-family stack inside the live Website Demo preview.
 */
export function resolveTypographyFontFamily(typography?: string): string {
  const key = String(typography || '').trim().toLowerCase();
  if (!key) return '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  if (key.includes('cinzel')) return '"Cinzel", Georgia, serif';
  if (key.includes('cormorant') || key.includes('garamond')) return '"Cormorant Garamond", Georgia, serif';
  if (key.includes('playfair')) return '"Playfair Display", Georgia, "Times New Roman", serif';
  if (key.includes('jetbrains') || key.includes('mono') || key.includes('code')) {
    return '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
  }
  if (key.includes('archivo')) return '"Archivo", "Plus Jakarta Sans", system-ui, sans-serif';
  if (key.includes('outfit') || key.includes('grotesk')) return '"Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  if (key.includes('poppins')) return '"Poppins", "Plus Jakarta Sans", system-ui, sans-serif';
  if (key.includes('royal') || key.includes('heritage')) return '"Cinzel", Georgia, serif';
  if (key.includes('elegant')) return '"Cormorant Garamond", Georgia, serif';
  if (key.includes('serif') || key.includes('classic') || key.includes('editorial') || key.includes('luxury')) {
    return '"Playfair Display", Georgia, "Times New Roman", serif';
  }
  if (key.includes('tech')) return '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
  if (key.includes('bold') || key.includes('geometric') || key.includes('display')) {
    return '"Archivo", "Plus Jakarta Sans", system-ui, sans-serif';
  }
  if (key.includes('futurist')) return '"Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  if (key.includes('friendly') || key.includes('rounded')) return '"Poppins", "Plus Jakarta Sans", system-ui, sans-serif';
  return '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
}

/**
 * Maps customer-supplied sectionOrder strings (e.g. "Hero", "Features", "Gallery", "Contact")
 * to canonical Home tab section IDs while preserving every section without duplicates.
 */
export function resolveSectionOrder(sectionOrder?: string[]): HomeSectionId[] {
  if (!Array.isArray(sectionOrder) || sectionOrder.length === 0) {
    return [...DEFAULT_HOME_SECTIONS];
  }
  const ordered: HomeSectionId[] = [];
  const pushUnique = (id: HomeSectionId) => {
    if (!ordered.includes(id)) ordered.push(id);
  };

  for (const raw of sectionOrder) {
    const label = String(raw || '').toLowerCase();
    if (/hero|banner|intro/.test(label)) {
      pushUnique('hero');
      pushUnique('stats');
    } else if (/stat|metric|number|kpi/.test(label)) {
      pushUnique('stats');
    } else if (/feature|service|module|product|menu|pricing|plan|catalog|about/.test(label)) {
      pushUnique('features');
    } else if (/gallery|photo|portfolio|showcase|work|visual|media/.test(label)) {
      pushUnique('gallery');
    } else if (/contact|faq|cta|testimon|review|enquiry|inquir|footer|connect/.test(label)) {
      pushUnique('contact');
    }
  }

  for (const fallback of DEFAULT_HOME_SECTIONS) {
    pushUnique(fallback);
  }
  return ordered;
}

export type MotionSpeed = 'slow' | 'normal' | 'fast';

/**
 * Returns duration multiplier for the live Website Demo animation speed selector.
 */
export function getMotionSpeedMultiplier(speed: MotionSpeed = 'normal'): number {
  if (speed === 'slow') return 1.55;
  if (speed === 'fast') return 0.65;
  return 1;
}

const FEATURE_LOOKUP = new Map<string, FeatureItem>();
for (const item of WEBSITE_FEATURES) {
  FEATURE_LOOKUP.set(item.label.trim().toLowerCase(), item);
  FEATURE_LOOKUP.set(item.id.trim().toLowerCase(), item);
}

/**
 * Groups ALL selected features cleanly into canonical categories without ever dropping custom/unmapped items.
 */
export function groupSelectedFeatures(selectedFeatures: string[] = []): GroupedFeatureList[] {
  const buckets = new Map<GroupedFeatureList['group'], GroupedFeatureList['items']>();
  const seen = new Set<string>();

  for (const raw of selectedFeatures) {
    const clean = String(raw || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const matched = FEATURE_LOOKUP.get(key);
    if (matched) {
      const list = buckets.get(matched.group) ?? [];
      list.push({
        label: matched.label,
        description: matched.description,
        daysImpact: matched.daysImpact,
        isCustom: false,
      });
      buckets.set(matched.group, list);
    } else {
      const list = buckets.get('CUSTOM / OTHER') ?? [];
      list.push({ label: clean, isCustom: true });
      buckets.set('CUSTOM / OTHER', list);
    }
  }

  const orderedGroups: GroupedFeatureList['group'][] = [
    'DESIGN',
    'USER FEATURES',
    'BUSINESS FEATURES',
    'ADVANCED FEATURES',
    'CUSTOM / OTHER',
  ];

  return orderedGroups
    .filter((g) => (buckets.get(g)?.length ?? 0) > 0)
    .map((g) => ({ group: g, items: buckets.get(g)! }));
}

/**
 * Converts a WizardState into a DemoCustomizationConfig so Customer Live Preview
 * renders the exact customized website.
 */
export function buildCustomizationFromWizard(wizard: WizardState): DemoCustomizationConfig {
  return {
    websiteName: wizard.websiteName || undefined,
    businessName: wizard.businessName || undefined,
    brandTagline: wizard.brandTagline || undefined,
    themePref: wizard.themePref,
    primaryColor: wizard.primaryColor,
    secondaryColor: wizard.secondaryColor,
    typography: wizard.typography,
    layoutStyle: wizard.layoutStyle,
    headerStyle: wizard.headerStyle,
    buttonStyle: wizard.buttonStyle,
    footerNote: wizard.footerNote,
    sectionOrder: wizard.sectionOrder,
    animationLevel: wizard.animationLevel,
    designTone: wizard.designTone,
    selectedPages: wizard.selectedPages,
    selectedFeatures: wizard.selectedFeatures,
    specialRequirements: wizard.specialRequirements,
    logoPreviewDataUrl: wizard.logoPreviewDataUrl || undefined,
  };
}

/**
 * Reconstructs the exact template + customer customization from a saved BookingRecord
 * so Admin Live Preview matches what the customer configured and saw.
 */
export function buildDemoFromBooking(
  booking: BookingRecord,
  allTemplates: DemoTemplate[],
): { template: DemoTemplate; customization: DemoCustomizationConfig } {
  const matched =
    allTemplates.find((t) => t.id === booking.templateId) ||
    allTemplates.find((t) => t.categoryId === booking.categoryId) ||
    allTemplates[0];

  const baseTemplate: DemoTemplate = matched || {
    id: booking.templateId || 'CUSTOM-001',
    name: booking.templateName || booking.websiteName || 'Custom Website',
    categoryId: booking.categoryId || 'business',
    categoryName: booking.categoryName || 'Business & Corporate',
    style: booking.layoutStyle || 'Modern',
    complexity: 'Standard',
    layoutType: 'editorial',
    accentColor: booking.primaryColor || '#168BFF',
    secondaryColor: booking.secondaryColor || '#D6B36A',
    bgMode: booking.themePref === 'light' ? 'light' : 'dark',
    heroHeading: booking.websiteName || 'Custom Website Concept',
    heroSub: booking.brandTagline || 'Tailored website experience configured for your brand.',
    description: booking.specialRequirements || 'Custom website concept booked through NEXTRA AI.',
    features: booking.selectedFeatures && booking.selectedFeatures.length > 0 ? booking.selectedFeatures : ['Responsive Design', 'Modern UI'],
    recommendedPages: booking.selectedPages && booking.selectedPages.length > 0 ? booking.selectedPages : ['Home', 'About Us', 'Services', 'Contact Us'],
    popularity: 50,
    isNew: false,
    releaseIndex: 0,
  };

  const resolvedBgMode: 'dark' | 'light' =
    booking.themePref === 'light'
      ? 'light'
      : booking.themePref === 'dark'
        ? 'dark'
        : baseTemplate.bgMode;

  const template: DemoTemplate = {
    ...baseTemplate,
    name: booking.websiteName || baseTemplate.name,
    heroHeading: booking.businessName || booking.websiteName || baseTemplate.heroHeading,
    heroSub: booking.brandTagline || baseTemplate.heroSub,
    accentColor: booking.primaryColor || baseTemplate.accentColor,
    secondaryColor: booking.secondaryColor || baseTemplate.secondaryColor,
    bgMode: resolvedBgMode,
    typography: booking.typography || baseTemplate.typography,
    features:
      booking.selectedFeatures && booking.selectedFeatures.length > 0
        ? booking.selectedFeatures
        : baseTemplate.features,
    recommendedPages:
      booking.selectedPages && booking.selectedPages.length > 0
        ? booking.selectedPages
        : baseTemplate.recommendedPages,
  };

  const customization: DemoCustomizationConfig = {
    websiteName: booking.websiteName,
    businessName: booking.businessName,
    brandTagline: booking.brandTagline,
    themePref: booking.themePref,
    primaryColor: booking.primaryColor || baseTemplate.accentColor,
    secondaryColor: booking.secondaryColor || baseTemplate.secondaryColor,
    typography: booking.typography,
    layoutStyle: booking.layoutStyle,
    headerStyle: booking.headerStyle,
    buttonStyle: booking.buttonStyle,
    footerNote: booking.footerNote,
    sectionOrder: booking.sectionOrder,
    animationLevel: booking.animationLevel || 'showcase',
    designTone: booking.designTone,
    selectedPages: booking.selectedPages,
    selectedFeatures: booking.selectedFeatures,
    specialRequirements: booking.specialRequirements,
    customerName: booking.customerName || booking.fullName,
    bookingRef: booking.bookingRef,
  };

  return { template, customization };
}
