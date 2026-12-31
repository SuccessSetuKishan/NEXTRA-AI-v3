import { getDemoHeroPhoto, PHOTO_ASSETS } from './photography';
import { EXTRA_TEMPLATE_NAMES } from './templateExpansion';
import type { CategoryInfo, ComplexityLevel, DemoTemplate, LayoutType } from '../types';

export const CATEGORIES: CategoryInfo[] = [
  // Original 18 categories preserved (IDs untouched for zero regression)
  { id: 'business', name: 'Business & Corporate', shortName: 'Business', count: 20, description: 'Consultancies, corporate firms, agencies, and enterprise groups.', baseMinDays: 3, baseMaxDays: 5, accent: '#168BFF', layoutType: 'editorial', sampleImage: PHOTO_ASSETS.business },
  { id: 'ecommerce', name: 'E-commerce', shortName: 'E-commerce', count: 25, description: 'Multi-category online stores, boutiques, and checkout funnels.', baseMinDays: 7, baseMaxDays: 15, accent: '#D6B36A', layoutType: 'storefront', sampleImage: PHOTO_ASSETS.fashion },
  { id: 'portfolio', name: 'Portfolio', shortName: 'Portfolio', count: 15, description: 'Designers, developers, creatives, and visual showcases.', baseMinDays: 2, baseMaxDays: 3, accent: '#793CFF', layoutType: 'portfolio', sampleImage: PHOTO_ASSETS.portfolio },
  { id: 'education', name: 'Education', shortName: 'Education', count: 20, description: 'Coaching centers, tutors, academies, and online LMS portals.', baseMinDays: 5, baseMaxDays: 8, accent: '#2563EB', layoutType: 'directory', sampleImage: PHOTO_ASSETS.education },
  { id: 'restaurant', name: 'Restaurant & Food', shortName: 'Restaurants', count: 15, description: 'Fine dining, cafes, bakeries, cloud kitchens, and reservations.', baseMinDays: 3, baseMaxDays: 5, accent: '#C89B4B', layoutType: 'menu', sampleImage: PHOTO_ASSETS.restaurant },
  { id: 'healthcare', name: 'Hospital & Healthcare', shortName: 'Healthcare', count: 15, description: 'Hospitals, clinics, dental studios, and diagnostics labs.', baseMinDays: 5, baseMaxDays: 10, accent: '#0EA5E9', layoutType: 'booking', sampleImage: PHOTO_ASSETS.healthcare },
  { id: 'realestate', name: 'Real Estate', shortName: 'Real Estate', count: 15, description: 'Builders, brokerages, luxury homes, and rental portals.', baseMinDays: 5, baseMaxDays: 10, accent: '#B58B40', layoutType: 'split', sampleImage: PHOTO_ASSETS.realEstate },
  { id: 'travel', name: 'Travel & Tourism', shortName: 'Travel', count: 15, description: 'Tour agencies, retreats, flights, and itinerary builders.', baseMinDays: 6, baseMaxDays: 12, accent: '#38BDF8', layoutType: 'booking', sampleImage: PHOTO_ASSETS.travelResort },
  { id: 'blog', name: 'News & Magazine', shortName: 'News', count: 15, description: 'Digital magazines, editorial journals, and newsrooms.', baseMinDays: 2, baseMaxDays: 4, accent: '#8B5CF6', layoutType: 'magazine', sampleImage: PHOTO_ASSETS.financeLaw },
  { id: 'social', name: 'Social Media & Community', shortName: 'Community', count: 10, description: 'Member clubs, forums, creator hubs, and discussion networks.', baseMinDays: 10, baseMaxDays: 18, accent: '#6366F1', layoutType: 'community', sampleImage: PHOTO_ASSETS.heroStudio },
  { id: 'finance', name: 'Finance & Accounting', shortName: 'Finance', count: 10, description: 'Wealth advisors, fintech platforms, accounting, and tax.', baseMinDays: 7, baseMaxDays: 14, accent: '#1E40AF', layoutType: 'dashboard', sampleImage: PHOTO_ASSETS.financeLaw },
  { id: 'saas', name: 'Technology & SaaS', shortName: 'Tech & SaaS', count: 15, description: 'Software products, cloud platforms, developer tools, and APIs.', baseMinDays: 6, baseMaxDays: 12, accent: '#168BFF', layoutType: 'dashboard', sampleImage: PHOTO_ASSETS.techSaas },
  { id: 'jobs', name: 'Jobs & Recruitment', shortName: 'Jobs', count: 10, description: 'Job boards, staffing agencies, and talent matching portals.', baseMinDays: 7, baseMaxDays: 14, accent: '#0284C7', layoutType: 'directory', sampleImage: PHOTO_ASSETS.business },
  { id: 'events', name: 'Wedding', shortName: 'Wedding', count: 10, description: 'Wedding invitations, mandaps, bridal showcases, and RSVPs.', baseMinDays: 3, baseMaxDays: 6, accent: '#D6B36A', layoutType: 'editorial', sampleImage: PHOTO_ASSETS.wedding },
  { id: 'ngo', name: 'NGO & Non-profit', shortName: 'NGO', count: 10, description: 'Charities, foundations, community drives, and donations.', baseMinDays: 3, baseMaxDays: 6, accent: '#10B981', layoutType: 'split', sampleImage: PHOTO_ASSETS.agriculture },
  { id: 'fitness', name: 'Fitness & Gym', shortName: 'Fitness', count: 10, description: 'Gyms, yoga studios, coaches, and sports clubs.', baseMinDays: 3, baseMaxDays: 5, accent: '#3B82F6', layoutType: 'split', sampleImage: PHOTO_ASSETS.fitness },
  { id: 'entertainment', name: 'Entertainment', shortName: 'Entertainment', count: 10, description: 'Studios, podcasts, music labels, and streaming showcases.', baseMinDays: 4, baseMaxDays: 8, accent: '#793CFF', layoutType: 'magazine', sampleImage: PHOTO_ASSETS.photography },
  { id: 'webapps', name: 'Advanced Web Applications', shortName: 'Web Apps', count: 15, description: 'CRMs, ERP panels, multi-role portals, and custom SaaS systems.', baseMinDays: 15, baseMaxDays: 30, accent: '#4F46E5', layoutType: 'dashboard', sampleImage: PHOTO_ASSETS.techSaas },

  // Expanded Marketplace Categories (bringing catalog to 35+ requested industries)
  { id: 'personalBranding', name: 'Personal Branding', shortName: 'Personal Brand', count: 6, description: 'Founders, speakers, consultants, and executive profiles.', baseMinDays: 2, baseMaxDays: 4, accent: '#D6B36A', layoutType: 'editorial', sampleImage: PHOTO_ASSETS.portfolio },
  { id: 'schoolCollege', name: 'School & College', shortName: 'Schools', count: 6, description: 'Campuses, universities, admissions, and alumni portals.', baseMinDays: 5, baseMaxDays: 10, accent: '#1769D2', layoutType: 'directory', sampleImage: PHOTO_ASSETS.education },
  { id: 'hotelResort', name: 'Hotel & Resort', shortName: 'Hotels', count: 6, description: 'Boutique stays, suites, dining halls, and room booking.', baseMinDays: 5, baseMaxDays: 10, accent: '#D6B36A', layoutType: 'booking', sampleImage: PHOTO_ASSETS.travelResort },
  { id: 'beautySalon', name: 'Beauty & Salon', shortName: 'Beauty', count: 6, description: 'Spas, hair studios, skincare clinics, and bridal makeup.', baseMinDays: 3, baseMaxDays: 5, accent: '#EAB308', layoutType: 'menu', sampleImage: PHOTO_ASSETS.beauty },
  { id: 'photography', name: 'Photography', shortName: 'Photography', count: 6, description: 'Editorial photographers, studios, reels, and print shops.', baseMinDays: 2, baseMaxDays: 4, accent: '#94A3B8', layoutType: 'portfolio', sampleImage: PHOTO_ASSETS.photography },
  { id: 'eventManagement', name: 'Event Management', shortName: 'Events', count: 6, description: 'Corporate expos, galas, stage production, and ticketing.', baseMinDays: 4, baseMaxDays: 7, accent: '#793CFF', layoutType: 'editorial', sampleImage: PHOTO_ASSETS.wedding },
  { id: 'blogging', name: 'Blogging', shortName: 'Blogging', count: 6, description: 'Personal journals, travel diaries, food blogs, and newsletters.', baseMinDays: 2, baseMaxDays: 4, accent: '#8B5CF6', layoutType: 'magazine', sampleImage: PHOTO_ASSETS.portfolio },
  { id: 'construction', name: 'Construction', shortName: 'Construction', count: 6, description: 'Civil contractors, builders, cranes, and infrastructure firms.', baseMinDays: 4, baseMaxDays: 8, accent: '#F59E0B', layoutType: 'split', sampleImage: PHOTO_ASSETS.construction },
  { id: 'interiorDesign', name: 'Interior Design', shortName: 'Interiors', count: 6, description: 'Home styling, luxury living spaces, and modular studios.', baseMinDays: 3, baseMaxDays: 6, accent: '#B58B40', layoutType: 'portfolio', sampleImage: PHOTO_ASSETS.interior },
  { id: 'automobile', name: 'Automobile', shortName: 'Automobile', count: 6, description: 'Car showrooms, EV dealerships, detailing, and test drives.', baseMinDays: 4, baseMaxDays: 8, accent: '#168BFF', layoutType: 'storefront', sampleImage: PHOTO_ASSETS.auto },
  { id: 'digitalMarketing', name: 'Digital Marketing', shortName: 'Marketing', count: 6, description: 'SEO agencies, performance studios, and social growth teams.', baseMinDays: 3, baseMaxDays: 6, accent: '#793CFF', layoutType: 'split', sampleImage: PHOTO_ASSETS.heroStudio },
  { id: 'gaming', name: 'Gaming', shortName: 'Gaming', count: 6, description: 'Esports teams, tournament arenas, mods, and streaming hubs.', baseMinDays: 4, baseMaxDays: 8, accent: '#38BDF8', layoutType: 'community', sampleImage: PHOTO_ASSETS.gaming },
  { id: 'lawConsultancy', name: 'Law & Consultancy', shortName: 'Law', count: 6, description: 'Advocates, legal chambers, IP firms, and compliance desks.', baseMinDays: 4, baseMaxDays: 7, accent: '#D6B36A', layoutType: 'editorial', sampleImage: PHOTO_ASSETS.financeLaw },
  { id: 'architecture', name: 'Architecture', shortName: 'Architecture', count: 6, description: 'Architects, urban studios, structural blueprints, and exhibits.', baseMinDays: 3, baseMaxDays: 6, accent: '#B58B40', layoutType: 'portfolio', sampleImage: PHOTO_ASSETS.realEstate },
  { id: 'agriculture', name: 'Agriculture', shortName: 'Agriculture', count: 6, description: 'Organic farms, agritech platforms, greenhouse exports, and dairy.', baseMinDays: 3, baseMaxDays: 6, accent: '#10B981', layoutType: 'split', sampleImage: PHOTO_ASSETS.agriculture },
  { id: 'fashionLifestyle', name: 'Fashion & Lifestyle', shortName: 'Fashion', count: 6, description: 'Runway labels, lookbooks, streetwear, and luxury accessories.', baseMinDays: 4, baseMaxDays: 9, accent: '#D6B36A', layoutType: 'storefront', sampleImage: PHOTO_ASSETS.fashion },
  { id: 'jewellery', name: 'Jewellery', shortName: 'Jewellery', count: 6, description: 'Fine gold, diamond bridal collections, and bespoke boutiques.', baseMinDays: 5, baseMaxDays: 10, accent: '#EAB308', layoutType: 'storefront', sampleImage: PHOTO_ASSETS.jewellery },
  { id: 'freelancing', name: 'Freelancing', shortName: 'Freelance', count: 6, description: 'Independent developers, designers, writers, and retainers.', baseMinDays: 2, baseMaxDays: 3, accent: '#168BFF', layoutType: 'portfolio', sampleImage: PHOTO_ASSETS.portfolio },
  { id: 'mobileAppLanding', name: 'Mobile App Landing Pages', shortName: 'App Landing', count: 6, description: 'iOS & Android launch pages, waitlists, and feature showcases.', baseMinDays: 2, baseMaxDays: 4, accent: '#793CFF', layoutType: 'split', sampleImage: PHOTO_ASSETS.heroStudio },
  { id: 'startupLanding', name: 'Startup Landing Pages', shortName: 'Startups', count: 6, description: 'Seed-stage launches, investor decks, and beta sign-up funnels.', baseMinDays: 2, baseMaxDays: 5, accent: '#168BFF', layoutType: 'dashboard', sampleImage: PHOTO_ASSETS.techSaas },
];

interface SeedSpec {
  prefix: string;
  names: string[];
  palettes: [string, string, 'dark' | 'light'][];
  styles: string[];
  featurePool: string[];
  pages: string[];
}

const SPECS: Record<string, SeedSpec> = {
  business: {
    prefix: 'BUS',
    names: [
      'Meridian Corporate Group', 'Vanguard Advisory', 'Crownstone Legal Partners', 'Northbridge Capital',
      'Apex Industrial Systems', 'Silverline Logistics', 'Solstice Consulting', 'Clearpath Accounting',
      'Oakwood Architecture', 'Ironclad Security Co', 'Bluepeak Strategy', 'Kestrel Manufacturing',
      'Harborview Trade Corp', 'Summit Executive Search', 'Veritas Audit Firm', 'Pinnacle Engineering',
      'Sterling Maritime', 'Beacon Energy Partners', 'Helios Solar Solutions', 'Atlas Global Supply',
    ],
    palettes: [
      ['#168BFF', '#D6B36A', 'dark'], ['#1769D2', '#B58B40', 'light'], ['#2563EB', '#0EA5E9', 'dark'],
      ['#0F4C81', '#D6B36A', 'light'], ['#3B82F6', '#793CFF', 'dark'],
    ],
    styles: ['Executive Dark', 'Swiss Corporate', 'Minimal Authority', 'Editorial Firm', 'Split Showcase'],
    featurePool: ['Responsive Design', 'SEO Optimization', 'WhatsApp Integration', 'Email Notifications', 'Analytics', 'Admin Dashboard'],
    pages: ['Home', 'About Us', 'Services', 'Gallery', 'Contact Us', 'FAQ'],
  },
  ecommerce: {
    prefix: 'ECO',
    names: [
      'Aurelia Luxury Atelier', 'Kora Handloom Store', 'Velvet Thread Apparel', 'Obsidian Timepieces',
      'Noor Fine Jewelry', 'Loom & Clay Homeware', 'SoleCraft Sneakers', 'Botanica Skincare',
      'VoltEdge Electronics', 'Saffron Spice Pantry', 'Terra Leather Goods', 'Pulse Audio Shop',
      'Petal & Stem Florist', 'Kiddo Play Market', 'PureBrew Coffee Roasters', 'Aura Fragrance House',
      'Crest Eyewear Studio', 'Timber Modern Furniture', 'Zenith Watch Boutique', 'Gilded Gift Emporium',
      'Nova Activewear', 'Cacao Bean Chocolates', 'SilkRoute Ethnic Wear', 'Echo Vinyl & Gear', 'Minimal Desk Co',
    ],
    palettes: [
      ['#D6B36A', '#168BFF', 'dark'], ['#B58B40', '#1769D2', 'light'], ['#EC4899', '#793CFF', 'dark'],
      ['#D97706', '#0F172A', 'light'], ['#0EA5E9', '#D6B36A', 'dark'],
    ],
    styles: ['Flagship Luxury', 'Clean Lookbook', 'Bold Storefront', 'Minimal Retail', 'Editorial Drop'],
    featurePool: ['Product Management', 'Order Management', 'Payment Integration', 'Inventory Management', 'Reviews and Ratings', 'Search System', 'User Login'],
    pages: ['Home', 'Products', 'About Us', 'FAQ', 'Contact Us', 'Privacy Policy'],
  },
  portfolio: {
    prefix: 'PRT',
    names: [
      'Karan Dev Studio', 'Meera Visuals', 'Arjun Product Design', 'Riya Photography',
      'Kabir Motion Reel', 'Ananya Copycraft', 'Devraj Fullstack Lab', 'Tara Interiors',
      'Nikhil 3D Artist', 'Sana Editorial Desk', 'Vikram Architecture', 'Ishita UX Folio',
      'Aarav Filmmaker', 'Neha Brand Identity', 'Rohan Audio Engineer',
    ],
    palettes: [
      ['#793CFF', '#D6B36A', 'dark'], ['#7544D6', '#1769D2', 'light'], ['#168BFF', '#94A3B8', 'dark'],
      ['#B58B40', '#1E293B', 'light'], ['#38BDF8', '#793CFF', 'dark'],
    ],
    styles: ['Monolith Folio', 'Gallery Minimal', 'Editorial Case Grid', 'Studio Dark', 'Type-First'],
    featurePool: ['Responsive Design', 'Image Gallery', '3D Animation', 'Dark Mode', 'WhatsApp Integration', 'SEO Optimization'],
    pages: ['Home', 'About Us', 'Gallery', 'Services', 'Contact Us'],
  },
  education: {
    prefix: 'EDU',
    names: [
      'Apex Coaching Institute', 'Nalanda Digital Academy', 'ScholarBridge School', 'CodeCraft Bootcamp',
      'BrightFuture Public School', 'Veda Science Classes', 'Fluency Language Hub', 'Orbit JEE & NEET',
      'Luminos Design School', 'MentorPath Tutors', 'SkillForge Workshops', 'Horizon University',
      'LittleSteps Preschool', 'FinEdge Certification', 'Music Conservatory Lab', 'PrepTrack Exam Portal',
      'Global IELTS Center', 'Robotics Youth Club', 'Commerce Mastery Hub', 'Vidya Online Library',
    ],
    palettes: [
      ['#2563EB', '#D6B36A', 'light'], ['#168BFF', '#793CFF', 'dark'], ['#0EA5E9', '#B58B40', 'light'],
      ['#4F46E5', '#38BDF8', 'dark'], ['#1769D2', '#10B981', 'light'],
    ],
    styles: ['Academic Trust', 'Modern LMS', 'Clean Campus', 'Course Showcase', 'Coaching Funnel'],
    featurePool: ['User Login', 'Customer Dashboard', 'Booking System', 'Search System', 'Blog Management', 'Email Notifications'],
    pages: ['Home', 'Services', 'About Us', 'FAQ', 'Blog', 'Contact Us'],
  },
  restaurant: {
    prefix: 'RST',
    names: [
      'Saffron Table Dining', 'Noir Espresso Roastery', 'Darbar Royal Kitchen', 'Coastal Spice Bistro',
      'Crust & Flame Pizzeria', 'Ochre Bakery & Patisserie', 'Bamboo Leaf Asian Kitchen', 'Tamarind Street Grill',
      'Golden Lotus Sweets', 'Velvet Lounge & Bar', 'Hearth Woodfire Steakhouse', 'GreenBowl Fresh Cafe',
      'ChaiHouse Heritage', 'CloudChef Express', 'Amber Banquet Catering',
    ],
    palettes: [
      ['#D6B36A', '#1E293B', 'dark'], ['#B58B40', '#7C2D12', 'light'], ['#F59E0B', '#0F172A', 'dark'],
      ['#D97706', '#065F46', 'light'], ['#EAB308', '#3B82F6', 'dark'],
    ],
    styles: ['Moody Fine Dining', 'Warm Cafe Menu', 'Artisan Bakery', 'Reservation First', 'Bistro Grid'],
    featurePool: ['Booking System', 'Image Gallery', 'WhatsApp Integration', 'Reviews and Ratings', 'Responsive Design', 'SEO Optimization'],
    pages: ['Home', 'Products', 'Gallery', 'About Us', 'Contact Us'],
  },
  healthcare: {
    prefix: 'HLT',
    names: [
      'Lifecare Multi-Specialty', 'Pearl Dental Studio', 'Ayush Wellness Clinic', 'ClearVision Eye Center',
      'OrthoPlus Sports Care', 'Serene Mind Psychology', 'Nova Diagnostics Lab', 'Cradle Maternity Hospital',
      'Pulse Heart Institute', 'DermaGlow Skin Clinic', 'VitalPhysio Rehab', 'Kindred Pediatrics',
      'Harmony Home Healthcare', 'PureScan Radiology', 'Evergreen Pharmacy Direct',
    ],
    palettes: [
      ['#0EA5E9', '#10B981', 'light'], ['#168BFF', '#38BDF8', 'dark'], ['#0284C7', '#0F172A', 'light'],
      ['#06B6D4', '#793CFF', 'dark'], ['#1769D2', '#B58B40', 'light'],
    ],
    styles: ['Clinical Clarity', 'Calm Patient First', 'Hospital Portal', 'Care Directory', 'Modern Clinic'],
    featurePool: ['Booking System', 'User Login', 'WhatsApp Integration', 'Email Notifications', 'SEO Optimization', 'Multilingual Support'],
    pages: ['Home', 'Services', 'About Us', 'FAQ', 'Contact Us', 'Privacy Policy'],
  },
  realestate: {
    prefix: 'REL',
    names: [
      'Skyline Crest Residences', 'Crestwood Estates', 'Avenue Luxury Villas', 'MetroSquare Commercial',
      'Verdant Plot Developers', 'Harborfront Towers', 'Monarch Realty Advisory', 'UrbanNest Rentals',
      'Stonebridge Heritage Homes', 'CivicSpace Co-Working', 'Azure Penthouse Collection', 'Suncrest Townships',
      'Keystone Property Brokers', 'Horizon Industrial Parks', 'Solitaire Farm Retreats',
    ],
    palettes: [
      ['#D6B36A', '#168BFF', 'dark'], ['#B58B40', '#1E293B', 'light'], ['#0F4C81', '#D6B36A', 'dark'],
      ['#1769D2', '#B58B40', 'light'], ['#3B82F6', '#EAB308', 'dark'],
    ],
    styles: ['Architectural Luxury', 'Listing Grid', 'Project Showcase', 'Estate Split', 'Brokerage Classic'],
    featurePool: ['Search System', 'Image Gallery', 'Booking System', 'WhatsApp Integration', 'Analytics', 'SEO Optimization'],
    pages: ['Home', 'Products', 'Gallery', 'About Us', 'Contact Us'],
  },
  travel: {
    prefix: 'TRV',
    names: [
      'Azure Horizon Resorts', 'WanderPeak Expeditions', 'Lotus Lake Houseboats', 'Alpine Mist Lodges',
      'NomadPath Tours', 'Coral Bay Beach Villas', 'Royal Palace Heritage Hotel', 'Himalaya Trek Guild',
      'Sunward Cruise Lines', 'Oasis Desert Camps', 'Citadel Boutique Inn', 'SwiftTrip Holidays',
      'Skyline Airport Suites', 'Verdure Eco Retreat', 'Compass Corporate Travel',
    ],
    palettes: [
      ['#38BDF8', '#D6B36A', 'dark'], ['#0284C7', '#B58B40', 'light'], ['#0EA5E9', '#793CFF', 'dark'],
      ['#1769D2', '#F59E0B', 'light'], ['#168BFF', '#10B981', 'dark'],
    ],
    styles: ['Destination Editorial', 'Resort Luxury', 'Booking Concierge', 'Itinerary Focus', 'Coastal Airy'],
    featurePool: ['Booking System', 'Image Gallery', 'Payment Integration', 'WhatsApp Integration', 'Reviews and Ratings', 'Multilingual Support'],
    pages: ['Home', 'Services', 'Gallery', 'About Us', 'FAQ', 'Contact Us'],
  },
  blog: {
    prefix: 'BLG',
    names: [
      'The Meridian Dispatch', 'Craft & Code Journal', 'Daily Pulse Newsroom', 'Ledger Business Review',
      'Quiet Living Magazine', 'TechHorizon Weekly', 'Civic Voice Times', 'Flavor Notes Culinary',
      'Wanderer Field Reports', 'Design Folio Quarterly', 'GreenShift Sustainability', 'Startup Chronicle',
      'Culture & Frame Arts', 'SportLine Digest', 'Policy Lens Analysis',
    ],
    palettes: [
      ['#8B5CF6', '#D6B36A', 'dark'], ['#1E293B', '#B58B40', 'light'], ['#168BFF', '#94A3B8', 'dark'],
      ['#1769D2', '#7544D6', 'light'], ['#38BDF8', '#E2E8F0', 'dark'],
    ],
    styles: ['Broadsheet Classic', 'Modern Magazine', 'Longform Reader', 'Grid Newsroom', 'Minimal Journal'],
    featurePool: ['Blog Management', 'Search System', 'SEO Optimization', 'Social Media Integration', 'Email Notifications', 'Dark Mode'],
    pages: ['Home', 'Blog', 'About Us', 'Contact Us', 'Privacy Policy'],
  },
  social: {
    prefix: 'SOC',
    names: [
      'Circles Member Club', 'Founders Forum Network', 'CreatorDeck Hub', 'LocalVoice Community',
      'CampusLink Alumni', 'CraftGuild Exchange', 'Pulse Fan Collective', 'ReaderSquare Bookclub',
      'MakerSpace Commons', 'WellnessCircle Groups',
    ],
    palettes: [
      ['#6366F1', '#168BFF', 'dark'], ['#7544D6', '#1769D2', 'light'], ['#793CFF', '#38BDF8', 'dark'],
      ['#2563EB', '#D6B36A', 'light'], ['#8B5CF6', '#10B981', 'dark'],
    ],
    styles: ['Stream Workspace', 'Club Directory', 'Forum Modern', 'Creator Feed', 'Minimal Network'],
    featurePool: ['User Login', 'Signup', 'User Profile', 'Live Chat', 'Search System', 'Admin Dashboard'],
    pages: ['Home', 'About Us', 'FAQ', 'Privacy Policy', 'Terms and Conditions', 'Contact Us'],
  },
  finance: {
    prefix: 'FIN',
    names: [
      'Apex Wealth Advisors', 'ClearVault Digital Bank', 'LedgerSync Accounting', 'Northstar Tax Partners',
      'ShieldTrust Insurance', 'EquiFlow Brokerage', 'PaySwift Merchant Hub', 'CreditPath Lending',
      'TreasuryCore CFO Desk', 'GoldLeaf Mutual Funds',
    ],
    palettes: [
      ['#168BFF', '#D6B36A', 'dark'], ['#1E40AF', '#B58B40', 'light'], ['#0EA5E9', '#6366F1', 'dark'],
      ['#0F4C81', '#10B981', 'light'], ['#3B82F6', '#D6B36A', 'dark'],
    ],
    styles: ['Institutional Navy', 'Fintech Clean', 'Advisor Trust', 'Analytics First', 'Executive Light'],
    featurePool: ['User Login', 'Customer Dashboard', 'Analytics', 'SEO Optimization', 'Booking System', 'Email Notifications'],
    pages: ['Home', 'Services', 'About Us', 'FAQ', 'Contact Us', 'Privacy Policy'],
  },
  saas: {
    prefix: 'SAS',
    names: [
      'OrbitOps Cloud Console', 'MetricFlow Analytics', 'FlowBoard Projects', 'SyncMail Workspace',
      'ShieldKey Identity', 'DocuCraft Collaboration', 'PipelineCRM Pro', 'DeployGrid DevTools',
      'HelpDesk Pulse', 'InvoicePilot Billing', 'DataWeave ETL Studio', 'FormForge Builder',
      'ScheduleSync API', 'VoiceNote Transcriber', 'ScaleMonitor Uptime',
    ],
    palettes: [
      ['#168BFF', '#793CFF', 'dark'], ['#1769D2', '#7544D6', 'light'], ['#38BDF8', '#4F46E5', 'dark'],
      ['#2563EB', '#D6B36A', 'dark'], ['#0EA5E9', '#1E293B', 'light'],
    ],
    styles: ['Bento SaaS', 'Dark Product Deck', 'Minimal Docs + App', 'Split Dashboard', 'Developer First'],
    featurePool: ['User Login', 'Admin Dashboard', 'Analytics', 'API Integration', 'Payment Integration', 'Dark Mode'],
    pages: ['Home', 'Services', 'FAQ', 'Blog', 'Contact Us', 'Terms and Conditions'],
  },
  jobs: {
    prefix: 'JOB',
    names: [
      'TalentBridge Board', 'CareerLift Staffing', 'RemoteHive Jobs', 'ExecMatch Recruiters',
      'TechHire Engineers', 'MedRoster Healthcare', 'CampusStart Interns', 'SkillVerify Hiring',
      'TradeCraft Skilled Jobs', 'GlobalVisa Careers',
    ],
    palettes: [
      ['#0284C7', '#168BFF', 'light'], ['#168BFF', '#D6B36A', 'dark'], ['#2563EB', '#793CFF', 'light'],
      ['#0EA5E9', '#10B981', 'dark'], ['#1769D2', '#B58B40', 'light'],
    ],
    styles: ['Search Directory', 'Split Job Feed', 'Recruiter Agency', 'Minimal Listing', 'Portal Clean'],
    featurePool: ['Search System', 'User Login', 'Signup', 'Customer Dashboard', 'Email Notifications', 'Admin Dashboard'],
    pages: ['Home', 'Services', 'About Us', 'FAQ', 'Contact Us'],
  },
  events: {
    prefix: 'EVT',
    names: [
      'Royal Vows Wedding Co', 'SummitX Tech Conference', 'Aura Gala Planners', 'BeatFest Music Live',
      'LuxeMandap Celebrations', 'ExpoHall Trade Shows', 'SparkStage Corporate Events', 'VelvetInvite RSVP',
      'Artisan Fair Showcase', 'CharityRun Marathon',
    ],
    palettes: [
      ['#D6B36A', '#793CFF', 'dark'], ['#B58B40', '#1769D2', 'light'], ['#EAB308', '#168BFF', 'dark'],
      ['#C084FC', '#D6B36A', 'dark'], ['#D97706', '#1E293B', 'light'],
    ],
    styles: ['Luxury Invitation', 'Festival Bold', 'Conference Schedule', 'Editorial Gala', 'RSVP Split'],
    featurePool: ['Booking System', 'Image Gallery', 'Payment Integration', 'WhatsApp Integration', 'Social Media Integration'],
    pages: ['Home', 'Gallery', 'Services', 'About Us', 'Contact Us'],
  },
  ngo: {
    prefix: 'NGO',
    names: [
      'SevaHope Foundation', 'GreenEarth Reforest', 'BrightChild Education', 'CleanWater Initiative',
      'CareHands Elderly Aid', 'FoodShare Relief Drive', 'RuralSkill Empowerment', 'PawHaven Animal Rescue',
      'HealthReach Mobile Clinic', 'Harmony Peace Trust',
    ],
    palettes: [
      ['#10B981', '#1769D2', 'light'], ['#10B981', '#D6B36A', 'dark'], ['#0EA5E9', '#10B981', 'light'],
      ['#D6B36A', '#1E3A8A', 'dark'], ['#059669', '#B58B40', 'light'],
    ],
    styles: ['Impact Editorial', 'Warm Community', 'Donation Clear', 'Annual Report', 'Field Stories'],
    featurePool: ['Payment Integration', 'Image Gallery', 'Blog Management', 'Email Notifications', 'Multilingual Support', 'SEO Optimization'],
    pages: ['Home', 'About Us', 'Services', 'Gallery', 'Blog', 'Contact Us'],
  },
  fitness: {
    prefix: 'FIT',
    names: [
      'IronCore Performance Gym', 'Prana Yoga Sanctuary', 'PulseHIIT Studio', 'Titan CrossFit Box',
      'Velocity Running Club', 'FlexPilates Boutique', 'Apex Combat & Boxing', 'NutriCoach Personal Training',
      'ZenFlow Meditation Loft', 'SwimPeak Aquatics',
    ],
    palettes: [
      ['#3B82F6', '#D6B36A', 'dark'], ['#0EA5E9', '#1E293B', 'light'], ['#168BFF', '#10B981', 'dark'],
      ['#F59E0B', '#0F172A', 'dark'], ['#1769D2', '#7544D6', 'light'],
    ],
    styles: ['Athletic Dark', 'Studio Calm', 'Schedule Grid', 'Bold Trainer', 'Membership Split'],
    featurePool: ['Booking System', 'Payment Integration', 'Image Gallery', 'WhatsApp Integration', 'Reviews and Ratings'],
    pages: ['Home', 'Services', 'Gallery', 'About Us', 'Contact Us'],
  },
  entertainment: {
    prefix: 'ENT',
    names: [
      'CineFrame Film Studio', 'EchoWave Podcast Network', 'Astra Music Label', 'PixelArcade Esports',
      'Prism Theater Stage', 'Lumen Streaming Hub', 'Rhythm Radio Live', 'VelvetLens Production',
      'StoryForge Animation', 'Backstage Talent Agency',
    ],
    palettes: [
      ['#793CFF', '#168BFF', 'dark'], ['#8B5CF6', '#D6B36A', 'dark'], ['#2563EB', '#EC4899', 'dark'],
      ['#7544D6', '#1769D2', 'light'], ['#38BDF8', '#D6B36A', 'dark'],
    ],
    styles: ['Cinema Showcase', 'Media Dark Grid', 'Audio First', 'Editorial Studio', 'Streaming Hero'],
    featurePool: ['Image Gallery', '3D Animation', 'Social Media Integration', 'Search System', 'Blog Management'],
    pages: ['Home', 'Gallery', 'Services', 'About Us', 'Contact Us'],
  },
  webapps: {
    prefix: 'APP',
    names: [
      'NextraCRM Enterprise', 'FleetTrack Dispatch', 'ClinicFlow HMS', 'EduMatrix ERP',
      'StockPulse Warehouse', 'RentMaster Property OS', 'OrderLoop POS Cloud', 'ProjectPulse Kanban',
      'ShiftSync HR & Payroll', 'SupportDesk Omnichannel', 'LedgerBook GST Suite', 'BookSmart Multi-Vendor',
      'AssetGuard Maintenance', 'VendorHub Procurement', 'EventOS Ticketing Core',
    ],
    palettes: [
      ['#168BFF', '#793CFF', 'dark'], ['#4F46E5', '#D6B36A', 'dark'], ['#1769D2', '#0F172A', 'light'],
      ['#0EA5E9', '#793CFF', 'dark'], ['#2563EB', '#10B981', 'light'],
    ],
    styles: ['Admin Console', 'Multi-Role Portal', 'Workspace Grid', 'Data Dense UI', 'Enterprise Suite'],
    featurePool: ['Admin Dashboard', 'Customer Dashboard', 'User Login', 'Order Management', 'Inventory Management', 'Analytics', 'API Integration', 'Live Chat'],
    pages: ['Home', 'Services', 'About Us', 'FAQ', 'Contact Us', 'Privacy Policy', 'Terms and Conditions'],
  },
  personalBranding: {
    prefix: 'PBR',
    names: ['Aarav Executive Voice', 'Dr. Nisha Keynote', 'Raghav Founder Desk', 'Maya Leadership Hub', 'Kunal Advisory Bio', 'Simran Speaker Reel'],
    palettes: [['#D6B36A', '#168BFF', 'dark'], ['#1769D2', '#B58B40', 'light'], ['#793CFF', '#D6B36A', 'dark']],
    styles: ['Signature Mono', 'Editorial Keynote', 'Founder Split'],
    featurePool: ['Responsive Design', 'Booking System', 'Image Gallery', 'SEO Optimization', 'WhatsApp Integration'],
    pages: ['Home', 'About Us', 'Services', 'Gallery', 'Contact Us'],
  },
  schoolCollege: {
    prefix: 'SCH',
    names: ['St. Xavier Heritage School', 'Vanguard Engineering College', 'Oakridge Global Campus', 'Heritage Law College', 'Prism Arts University', 'Metro Polytechnic Institute'],
    palettes: [['#1769D2', '#D6B36A', 'light'], ['#168BFF', '#793CFF', 'dark'], ['#0F4C81', '#B58B40', 'light']],
    styles: ['Campus Classic', 'University Portal', 'Admissions First'],
    featurePool: ['User Login', 'Image Gallery', 'Blog Management', 'Email Notifications', 'Multilingual Support'],
    pages: ['Home', 'About Us', 'Services', 'Gallery', 'FAQ', 'Contact Us'],
  },
  hotelResort: {
    prefix: 'HTL',
    names: ['Marigold Grand Hotel', 'Aurelia Bay Resort', 'Cedar Valley Retreat', 'Serenity Cliff Suites', 'Imperial Heritage Palace', 'CloudNine Boutique Stay'],
    palettes: [['#D6B36A', '#0F172A', 'dark'], ['#B58B40', '#1769D2', 'light'], ['#38BDF8', '#D6B36A', 'dark']],
    styles: ['Hospitality Grand', 'Suite Showcase', 'Booking Concierge'],
    featurePool: ['Booking System', 'Image Gallery', 'Payment Integration', 'Reviews and Ratings', 'WhatsApp Integration'],
    pages: ['Home', 'Services', 'Gallery', 'About Us', 'Contact Us'],
  },
  beautySalon: {
    prefix: 'BTY',
    names: ['Lumiere Hair & Spa', 'Velvet Rose Beauty Lounge', 'Aura Skin Atelier', 'Gilded Crown Bridal Studio', 'Serene Nail & Brow Bar', 'Solace Wellness Spa'],
    palettes: [['#D6B36A', '#1E293B', 'dark'], ['#B58B40', '#7C2D12', 'light'], ['#EC4899', '#D6B36A', 'light']],
    styles: ['Spa Serenity', 'Editorial Salon', 'Booking Menu'],
    featurePool: ['Booking System', 'Image Gallery', 'WhatsApp Integration', 'Reviews and Ratings', 'Responsive Design'],
    pages: ['Home', 'Services', 'Gallery', 'About Us', 'Contact Us'],
  },
  photography: {
    prefix: 'PHO',
    names: ['ShutterCraft Fine Art', 'Noir Weddings Photo', 'Aperture Commercial Lab', 'Horizon Aerial Films', 'Canvas Portrait Studio', 'LensStory Editorial'],
    palettes: [['#94A3B8', '#D6B36A', 'dark'], ['#1E293B', '#B58B40', 'light'], ['#168BFF', '#D6B36A', 'dark']],
    styles: ['Dark Gallery', 'Contact Sheet', 'Full-Bleed Reel'],
    featurePool: ['Image Gallery', '3D Animation', 'Booking System', 'WhatsApp Integration', 'SEO Optimization'],
    pages: ['Home', 'Gallery', 'Services', 'About Us', 'Contact Us'],
  },
  eventManagement: {
    prefix: 'EVM',
    names: ['Grandeur Events Studio', 'Pulse Live Concerts', 'Horizon Expo Group', 'Crest Corporate Summits', 'Lumina Stagecraft', 'Velvet Nights Planners'],
    palettes: [['#793CFF', '#D6B36A', 'dark'], ['#1769D2', '#B58B40', 'light'], ['#D6B36A', '#168BFF', 'dark']],
    styles: ['Stage Spotlight', 'Conference Grid', 'Event Split'],
    featurePool: ['Booking System', 'Image Gallery', 'Payment Integration', 'Social Media Integration', 'WhatsApp Integration'],
    pages: ['Home', 'Gallery', 'Services', 'About Us', 'Contact Us'],
  },
  blogging: {
    prefix: 'BLR',
    names: ['Wandering Note Blog', 'Minimalist Living Journal', 'Spice & Spoon Notes', 'Mindful Morning Reads', 'Pixel & Pen Blog', 'Everyday Founder Stories'],
    palettes: [['#8B5CF6', '#D6B36A', 'dark'], ['#1769D2', '#7544D6', 'light'], ['#B58B40', '#1E293B', 'light']],
    styles: ['Clean Reader', 'Editorial Cards', 'Newsletter First'],
    featurePool: ['Blog Management', 'Search System', 'SEO Optimization', 'Social Media Integration', 'Dark Mode'],
    pages: ['Home', 'Blog', 'About Us', 'Contact Us'],
  },
  construction: {
    prefix: 'CON',
    names: ['SteelSpan Builders', 'Apex Civil Infrastructure', 'Titan Concrete Works', 'Foundation Prime Infra', 'Summit Cranes & EPC', 'UrbanGrid Developers'],
    palettes: [['#F59E0B', '#0F172A', 'dark'], ['#1769D2', '#D97706', 'light'], ['#D6B36A', '#1E293B', 'dark']],
    styles: ['Industrial Bold', 'Project Showcase', 'Engineering Split'],
    featurePool: ['Image Gallery', 'Responsive Design', 'SEO Optimization', 'WhatsApp Integration', 'Analytics'],
    pages: ['Home', 'Services', 'Gallery', 'About Us', 'Contact Us'],
  },
  interiorDesign: {
    prefix: 'INT',
    names: ['Atelier Travertine', 'Warm Oak Interiors', 'Studio Kasa Modular', 'Verve Living Spaces', 'Bespoke Loft Design', 'Sora Minimal Homes'],
    palettes: [['#B58B40', '#1E293B', 'light'], ['#D6B36A', '#168BFF', 'dark'], ['#7C2D12', '#D6B36A', 'light']],
    styles: ['Lookbook Minimal', 'Portfolio Split', 'Material Editorial'],
    featurePool: ['Image Gallery', 'Booking System', 'WhatsApp Integration', '3D Animation', 'SEO Optimization'],
    pages: ['Home', 'Gallery', 'Services', 'About Us', 'Contact Us'],
  },
  automobile: {
    prefix: 'AUT',
    names: ['VoltDrive EV Motors', 'Apex Luxury Cars', 'CarbonCraft Detailing', 'Torque Auto Dealership', 'Horizon Bike Showroom', 'GrandTour Rentals'],
    palettes: [['#168BFF', '#D6B36A', 'dark'], ['#0F172A', '#38BDF8', 'dark'], ['#1769D2', '#B58B40', 'light']],
    styles: ['Showroom Dark', 'Spec Showcase', 'Test Drive Funnel'],
    featurePool: ['Image Gallery', 'Booking System', 'Search System', 'WhatsApp Integration', 'Reviews and Ratings'],
    pages: ['Home', 'Products', 'Gallery', 'About Us', 'Contact Us'],
  },
  digitalMarketing: {
    prefix: 'MKT',
    names: ['RankWave SEO Studio', 'ScaleForge Ads', 'BrandPulse Creative', 'FunnelCraft Growth', 'SocialOrbit Media', 'MetricPeak Performance'],
    palettes: [['#793CFF', '#168BFF', 'dark'], ['#1769D2', '#7544D6', 'light'], ['#D6B36A', '#793CFF', 'dark']],
    styles: ['Growth Agency', 'Case Study Split', 'Dark Performance'],
    featurePool: ['Analytics', 'SEO Optimization', 'Booking System', 'WhatsApp Integration', 'Email Notifications'],
    pages: ['Home', 'Services', 'About Us', 'FAQ', 'Contact Us'],
  },
  gaming: {
    prefix: 'GAM',
    names: ['Nexus Esports Arena', 'Vortex Clan HQ', 'PixelForge Game Studio', 'TurboPlay Tournaments', 'NeonRig Gear Store', 'ShadowQueue Streaming'],
    palettes: [['#38BDF8', '#793CFF', 'dark'], ['#168BFF', '#EC4899', 'dark'], ['#793CFF', '#D6B36A', 'dark']],
    styles: ['Cyber Arena', 'Leaderboard Grid', 'Stream Showcase'],
    featurePool: ['3D Animation', 'Image Gallery', 'Live Chat', 'User Login', 'Dark Mode'],
    pages: ['Home', 'Gallery', 'Services', 'About Us', 'Contact Us'],
  },
  lawConsultancy: {
    prefix: 'LAW',
    names: ['LexPrime Advocates', 'JusticeCore Chambers', 'Veritas Corporate Law', 'CounselEdge Advisory', 'MeritTax & Legal', 'Sovereign IP Partners'],
    palettes: [['#D6B36A', '#0F172A', 'dark'], ['#1E3A8A', '#B58B40', 'light'], ['#1769D2', '#D6B36A', 'dark']],
    styles: ['Chambers Classic', 'Executive Legal', 'Case Advisory'],
    featurePool: ['Booking System', 'SEO Optimization', 'Email Notifications', 'Multilingual Support', 'WhatsApp Integration'],
    pages: ['Home', 'Services', 'About Us', 'FAQ', 'Contact Us'],
  },
  architecture: {
    prefix: 'ARC',
    names: ['Monolith Architects', 'Forma Urban Studio', 'Axis Glass & Concrete', 'Cantilever Designs', 'TerraPlan Blueprints', 'NordicLine Architecture'],
    palettes: [['#B58B40', '#1E293B', 'light'], ['#D6B36A', '#168BFF', 'dark'], ['#334155', '#D6B36A', 'light']],
    styles: ['Blueprint Minimal', 'Editorial Monograph', 'Project Grid'],
    featurePool: ['Image Gallery', '3D Animation', 'Booking System', 'SEO Optimization', 'Responsive Design'],
    pages: ['Home', 'Gallery', 'Services', 'About Us', 'Contact Us'],
  },
  agriculture: {
    prefix: 'AGR',
    names: ['GreenHarvest Organics', 'AgroPeak Smart Farms', 'GoldenGrain Exports', 'PureMeadow Dairy', 'SunLeaf Greenhouse', 'CropSync Agritech'],
    palettes: [['#10B981', '#D6B36A', 'light'], ['#059669', '#1769D2', 'dark'], ['#10B981', '#B58B40', 'light']],
    styles: ['Eco Modern', 'Export Showcase', 'Farm-to-Table'],
    featurePool: ['Product Management', 'Image Gallery', 'WhatsApp Integration', 'Multilingual Support', 'SEO Optimization'],
    pages: ['Home', 'Products', 'Gallery', 'About Us', 'Contact Us'],
  },
  fashionLifestyle: {
    prefix: 'FSH',
    names: ['Maison Noir Couture', 'UrbanDrape Streetwear', 'Silk & Ivory Label', 'Solstice Resort Wear', 'Velour Accessories', 'Atelier Drift'],
    palettes: [['#D6B36A', '#0F172A', 'dark'], ['#B58B40', '#1769D2', 'light'], ['#EC4899', '#D6B36A', 'dark']],
    styles: ['Runway Lookbook', 'Flagship Drop', 'Minimal Editorial'],
    featurePool: ['Product Management', 'Payment Integration', 'Image Gallery', 'Reviews and Ratings', 'Search System'],
    pages: ['Home', 'Products', 'Gallery', 'About Us', 'Contact Us'],
  },
  jewellery: {
    prefix: 'JWL',
    names: ['Maharani Gold House', 'Celeste Diamond Atelier', 'Emerald Heritage Jewels', 'Lustre Fine Bridal', 'Aurum Bespoke Rings', 'Zaveri Royal Craft'],
    palettes: [['#EAB308', '#0F172A', 'dark'], ['#D6B36A', '#1E293B', 'dark'], ['#B58B40', '#1769D2', 'light']],
    styles: ['Velvet Macro', 'Bridal Luxury', 'Boutique Catalog'],
    featurePool: ['Product Management', 'Image Gallery', 'Booking System', 'WhatsApp Integration', 'Payment Integration'],
    pages: ['Home', 'Products', 'Gallery', 'About Us', 'Contact Us'],
  },
  freelancing: {
    prefix: 'FRL',
    names: ['DevPulse Freelance', 'DesignCraft Solo', 'WriteRight Copy Desk', 'CodePilot Retainers', 'PixelFix UI Specialist', 'GrowthSolo Consultant'],
    palettes: [['#168BFF', '#793CFF', 'dark'], ['#1769D2', '#B58B40', 'light'], ['#38BDF8', '#D6B36A', 'dark']],
    styles: ['Creator One-Pager', 'Case Grid Solo', 'Booking First'],
    featurePool: ['Responsive Design', 'Booking System', 'WhatsApp Integration', 'SEO Optimization', 'Dark Mode'],
    pages: ['Home', 'About Us', 'Services', 'Gallery', 'Contact Us'],
  },
  mobileAppLanding: {
    prefix: 'MLA',
    names: ['PulseFit App Launch', 'FinTrack Mobile Showcase', 'QuickCart App Page', 'MindCalm Audio App', 'RouteMate Ride App', 'SnapNote Productivity'],
    palettes: [['#793CFF', '#168BFF', 'dark'], ['#1769D2', '#7544D6', 'light'], ['#38BDF8', '#793CFF', 'dark']],
    styles: ['Phone Mockup Hero', 'App Waitlist', 'Feature Split'],
    featurePool: ['3D Animation', 'Responsive Design', 'Email Notifications', 'Analytics', 'SEO Optimization'],
    pages: ['Home', 'Services', 'FAQ', 'Privacy Policy', 'Contact Us'],
  },
  startupLanding: {
    prefix: 'STP',
    names: ['NovaStack Seed Launch', 'Aether AI Studio', 'QuantFlow Beta', 'OrbitPay Waitlist', 'CoreMesh Cloud', 'Launchpad SaaS'],
    palettes: [['#168BFF', '#D6B36A', 'dark'], ['#793CFF', '#38BDF8', 'dark'], ['#1769D2', '#7544D6', 'light']],
    styles: ['Futuristic Launch', 'Investor Deck', 'Waitlist Funnel'],
    featurePool: ['Analytics', 'Email Notifications', 'User Login', 'API Integration', 'Dark Mode'],
    pages: ['Home', 'Services', 'About Us', 'FAQ', 'Contact Us'],
  },
};

const LAYOUT_ROTATION: LayoutType[] = [
  'editorial', 'split', 'storefront', 'dashboard', 'magazine', 'booking', 'portfolio', 'menu', 'directory', 'community',
];

const TYPOGRAPHY_PAIRINGS: string[] = [
  'Plus Jakarta Sans + DM Sans',
  'Cinzel + DM Sans',
  'Plus Jakarta Sans + JetBrains Mono',
  'DM Sans + Plus Jakarta Sans',
  'Cinzel + Plus Jakarta Sans',
];

const FOCAL_POSITIONS: string[] = [
  'center center',
  'center top',
  'left center',
  'right center',
  'center bottom',
];

function buildTemplates(): DemoTemplate[] {
  const result: DemoTemplate[] = [];
  let releaseCounter = 1;

  for (const cat of CATEGORIES) {
    const spec = SPECS[cat.id];
    if (!spec) continue;
    const extraNames = EXTRA_TEMPLATE_NAMES[cat.id] || [];
    const allNames = [...spec.names, ...extraNames];
    cat.count = allNames.length;

    allNames.forEach((name, idx) => {
      const id = `${spec.prefix}-${String(idx + 1).padStart(3, '0')}`;
      const palette = spec.palettes[(idx + releaseCounter) % spec.palettes.length];
      const style = spec.styles[idx % spec.styles.length];
      const typography = TYPOGRAPHY_PAIRINGS[(idx + releaseCounter) % TYPOGRAPHY_PAIRINGS.length];
      const objectPosition = FOCAL_POSITIONS[(idx + releaseCounter) % FOCAL_POSITIONS.length];
      const complexity: ComplexityLevel =
        cat.id === 'webapps'
          ? 'Advanced'
          : cat.id === 'ecommerce' || cat.id === 'social' || cat.id === 'finance' || cat.id === 'jobs'
            ? idx % 3 === 0 ? 'Advanced' : 'Standard'
            : idx % 4 === 0
              ? 'Advanced'
              : idx % 2 === 0
                ? 'Standard'
                : 'Basic';

      const layoutType =
        idx % 3 === 0
          ? cat.layoutType
          : LAYOUT_ROTATION[(idx + releaseCounter) % LAYOUT_ROTATION.length];

      const popularity = 58 + ((releaseCounter * 19 + idx * 7) % 43);
      const isNew = idx >= spec.names.length || idx >= spec.names.length - 2;
      const isFeatured = idx === 0 || (idx === 3 && allNames.length >= 10) || popularity >= 95;
      const isTrending = popularity >= 88 || (idx === 1 && allNames.length >= 8);

      const rotatedFeatures = spec.featurePool.slice(0, Math.min(spec.featurePool.length, 4 + (idx % 3)));
      if (complexity === 'Advanced' && !rotatedFeatures.includes('Admin Dashboard')) {
        rotatedFeatures.push('Admin Dashboard');
      }

      result.push({
        id,
        name,
        categoryId: cat.id,
        categoryName: cat.name,
        style,
        complexity,
        layoutType,
        accentColor: palette[0],
        secondaryColor: palette[1],
        bgMode: palette[2],
        heroHeading: name,
        heroSub: `${style} ${cat.shortName.toLowerCase()} preview crafted with ${typography} for fast mobile conversion.`,
        description: `${style} concept tailored for ${cat.name.toLowerCase()} brands. Features ${typography} typography, structured sections, responsive navigation, category-matched photography, and customizable color tokens.`,
        features: rotatedFeatures,
        recommendedPages: spec.pages,
        popularity,
        isNew,
        isFeatured,
        isTrending,
        typography,
        objectPosition,
        releaseIndex: releaseCounter,
        // Every single demo receives a guaranteed-valid, category-matched Vite-bundled photograph
        previewImage: getDemoHeroPhoto(cat.id, idx),
      });

      releaseCounter += 1;
    });
  }

  return result;
}

export const DEMO_TEMPLATES: DemoTemplate[] = buildTemplates();
export const TOTAL_DEMO_COUNT = DEMO_TEMPLATES.length;
