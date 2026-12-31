import nextraLogoImg from '../assets/images/nextra_lotus_logo_1798097966307.jpg';
import heroShowcaseImg from '../assets/images/hero_showcase_studio_1798097966302.jpg';

export const BRAND = {
  greeting: 'DHAN NIRANKAR JI',
  name: 'NEXTRA AI',
  tagline: 'THE NEXT GENERATION',
  fullTitle: 'NEXTRA AI — THE NEXT GENERATION',
  owner: 'Kishan Kumar',
  whatsappNumber: '7408091597',
  whatsappIntl: '917408091597',
  instagramHandle: '@nirankarpath',
  instagramUrl: 'https://instagram.com/nirankarpath',
  email: 'nextraai.team@gmail.com',
  logoPath: nextraLogoImg,
  heroImagePath: heroShowcaseImg,
  assistantName: 'Ananya',
  defaultAnnouncement: 'Explore 450+ website designs across 38 categories and reserve your development slot directly with Kishan Kumar.',
};

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${BRAND.whatsappIntl}?text=${encodeURIComponent(message)}`;
}

export const DEFAULT_TIME_SLOTS = [
  '09:30 AM',
  '11:00 AM',
  '12:30 PM',
  '02:30 PM',
  '04:00 PM',
  '05:30 PM',
  '07:00 PM',
];

export const TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Asia/Dubai',
  'Asia/Singapore',
];

export const FAQS = [
  {
    q: 'Are all 450+ website templates distinct designs?',
    a: 'Yes. Every template in the catalog has its own unique ID, layout architecture, color palette, typography pairing, hero composition, category-matched photography, 15-photo interactive gallery, and feature set across 38 industries.',
  },
  {
    q: 'How is the delivery timeline calculated?',
    a: 'The estimator combines your chosen category baseline, template complexity, page count, and selected functional features. Initial ranges (such as 1–2 days for basic sites or 7–15 days for e-commerce) are estimates that Kishan Kumar confirms after reviewing your scope.',
  },
  {
    q: 'Can two people accidentally book the same slot?',
    a: 'No. Every reservation executes an atomic transaction against a unique date-and-time lock record in Firestore. Once a slot is reserved or blocked by the admin, no other visitor can book that slot.',
  },
  {
    q: 'What happens after I submit my booking?',
    a: 'You immediately receive a sequential unique reference number (format NX-2026-000001), a confirmation page with Copy Ref, Download Confirmation PDF, View My Booking, Dashboard, and WhatsApp quick-links, and booking notification emails with the PDF attached are dispatched to nextraai.team@gmail.com and your email address.',
  },
  {
    q: 'Can I sign in with Google or Email & Password?',
    a: 'Yes. Visitors can create an account or sign in via Google OAuth or Email & Password, complete their profile address details once, manage optional GPS consent, and track bookings directly in the Customer Dashboard.',
  },
  {
    q: 'Can I customize my layout before booking?',
    a: 'Yes. The interactive Customize Studio lets you edit your website name, logo, favicon, colors, fonts, dark/light theme, header & button styles, section order, pages, features, and animation level with a live preview, Undo/Redo, and Save Draft.',
  },
  {
    q: 'Can I reschedule or cancel my appointment later?',
    a: 'Yes. Sign in to the Customer Dashboard with the account used to book (or reach out via WhatsApp with your reference number) to submit a reschedule or cancellation request directly to Kishan Kumar.',
  },
];

export const SERVICES_LIST = [
  {
    number: '01',
    title: 'Custom Business & Brand Websites',
    summary: 'Responsive corporate sites, agency showcases, and service portals built with crisp typography, clear calls to action, and SEO foundations.',
  },
  {
    number: '02',
    title: 'E-Commerce & Online Stores',
    summary: 'Product catalogs, carts, payment gateway integrations, inventory tracking, customer reviews, and order management consoles.',
  },
  {
    number: '03',
    title: 'Booking & Scheduling Platforms',
    summary: 'Interactive calendars, time-zone aware slot locks, duplicate-booking prevention, sequential reference receipts, and email notifications.',
  },
  {
    number: '04',
    title: 'Full-Stack Web Applications',
    summary: 'Authenticated dashboards, role-based admin controls, live messaging, analytics views, and custom API integrations tailored to your operations.',
  },
];

export const INITIAL_VERIFIED_REVIEWS = [
  {
    id: 'seed-1',
    userId: 'seed',
    authorName: 'Aman Verma',
    role: 'Founder (Sample Scenario)',
    company: 'Verma Agro Exports',
    rating: 5,
    comment: 'Example project feedback: selecting a corporate layout, adjusting pages in the live customizer, and booking a morning slot streamlined our launch scope.',
    verified: false,
    isDemoSeed: true,
    approved: true,
  },
  {
    id: 'seed-2',
    userId: 'seed',
    authorName: 'Priya Nair',
    role: 'Owner (Sample Scenario)',
    company: 'Saffron Table Kitchen',
    rating: 5,
    comment: 'Example project feedback: the dining layout preview translated cleanly to desktop and mobile, and direct WhatsApp coordination made menu updates easy.',
    verified: false,
    isDemoSeed: true,
    approved: true,
  },
  {
    id: 'seed-3',
    userId: 'seed',
    authorName: 'Rohit Sharma',
    role: 'Director (Sample Scenario)',
    company: 'Apex Coaching Institute',
    rating: 5,
    comment: 'Example project feedback: structured course listings, enquiry forms, and light/dark readability kept every booking revision clear and organized.',
    verified: false,
    isDemoSeed: true,
    approved: true,
  },
];
