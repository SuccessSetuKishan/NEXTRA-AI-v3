import type { FeatureItem } from '../types';

export const PAGE_OPTIONS = [
  'Home',
  'About Us',
  'Contact Us',
  'Services',
  'Products',
  'Gallery',
  'Blog',
  'FAQ',
  'Privacy Policy',
  'Terms and Conditions',
];

export const TYPOGRAPHY_OPTIONS = [
  'Plus Jakarta Sans + DM Sans',
  'Outfit + Manrope',
  'Playfair Display + DM Sans',
  'Cinzel + Plus Jakarta Sans',
  'Archivo + Public Sans',
  'Cormorant Garamond + Lora',
];

export const LAYOUT_OPTIONS = [
  'Modern Full-Width',
  'Asymmetric Split Hero',
  'Editorial Magazine Grid',
  'Bento Showcase Layout',
  'Minimal Centered Flow',
  'Dashboard Workspace',
];

export const WEBSITE_FEATURES: FeatureItem[] = [
  // DESIGN
  { id: 'responsive', label: 'Responsive Design', group: 'DESIGN', description: 'Mobile, tablet, and desktop optimization', daysImpact: 0 },
  { id: 'modern-ui', label: 'Modern UI', group: 'DESIGN', description: 'Clean bespoke design system and typography', daysImpact: 0.5 },
  { id: '3d-animation', label: '3D Animation', group: 'DESIGN', description: 'Interactive perspective cards and smooth motion', daysImpact: 1 },
  { id: 'dark-mode', label: 'Dark Mode', group: 'DESIGN', description: 'Midnight navy and charcoal dark palette', daysImpact: 0.5 },
  { id: 'light-mode', label: 'Light Mode', group: 'DESIGN', description: 'Clean high-contrast daylight theme', daysImpact: 0.5 },
  { id: 'custom-theme', label: 'Custom Theme', group: 'DESIGN', description: 'Custom brand palette tokens', daysImpact: 0.5 },
  { id: 'image-gallery', label: 'Image Gallery', group: 'DESIGN', description: 'Carousel, filters, and lightbox viewer', daysImpact: 0.5 },

  // USER FEATURES
  { id: 'user-login', label: 'User Login', group: 'USER FEATURES', description: 'Secure authentication and session management', daysImpact: 1.5 },
  { id: 'signup', label: 'Signup', group: 'USER FEATURES', description: 'New user onboarding and verification', daysImpact: 1 },
  { id: 'customer-dashboard', label: 'Customer Dashboard', group: 'USER FEATURES', description: 'Personal orders, history, and updates view', daysImpact: 2 },
  { id: 'user-profile', label: 'User Profile', group: 'USER FEATURES', description: 'Editable account preferences and contacts', daysImpact: 0.5 },
  { id: 'password-reset', label: 'Password Reset', group: 'USER FEATURES', description: 'Automated account recovery workflow', daysImpact: 0.5 },

  // BUSINESS FEATURES
  { id: 'product-management', label: 'Product Management', group: 'BUSINESS FEATURES', description: 'Add, edit, categorize, and price items', daysImpact: 2 },
  { id: 'order-management', label: 'Order Management', group: 'BUSINESS FEATURES', description: 'Track statuses, receipts, and fulfillment', daysImpact: 2 },
  { id: 'customer-management', label: 'Customer Management', group: 'BUSINESS FEATURES', description: 'CRM directory with history and notes', daysImpact: 1.5 },
  { id: 'payment-integration', label: 'Payment Integration', group: 'BUSINESS FEATURES', description: 'UPI, cards, Razorpay, or Stripe checkout', daysImpact: 2.5 },
  { id: 'inventory-management', label: 'Inventory Management', group: 'BUSINESS FEATURES', description: 'Stock counts and low-stock alerts', daysImpact: 2 },
  { id: 'reviews-ratings', label: 'Reviews and Ratings', group: 'BUSINESS FEATURES', description: 'Moderated verified customer feedback', daysImpact: 1 },

  // ADVANCED FEATURES
  { id: 'admin-dashboard', label: 'Admin Dashboard', group: 'ADVANCED FEATURES', description: 'Role-protected control console and metrics', daysImpact: 3 },
  { id: 'search-system', label: 'Search System', group: 'ADVANCED FEATURES', description: 'Instant multi-filter search across content', daysImpact: 1 },
  { id: 'live-chat', label: 'Live Chat', group: 'ADVANCED FEATURES', description: 'Real-time customer-to-owner messaging', daysImpact: 2 },
  { id: 'whatsapp-integration', label: 'WhatsApp Integration', group: 'ADVANCED FEATURES', description: 'Floating click-to-chat and enquiry templates', daysImpact: 0.5 },
  { id: 'email-notifications', label: 'Email Notifications', group: 'ADVANCED FEATURES', description: 'Automated owner and customer receipts', daysImpact: 1 },
  { id: 'booking-system', label: 'Booking System', group: 'ADVANCED FEATURES', description: 'Calendar slots with double-booking prevention', daysImpact: 2.5 },
  { id: 'analytics', label: 'Analytics', group: 'ADVANCED FEATURES', description: 'Traffic, conversions, and booking insights', daysImpact: 1.5 },
  { id: 'seo-optimization', label: 'SEO Optimization', group: 'ADVANCED FEATURES', description: 'Metadata, OpenGraph, sitemap, schema markup', daysImpact: 1 },
  { id: 'blog-management', label: 'Blog Management', group: 'ADVANCED FEATURES', description: 'Publish articles with categories and previews', daysImpact: 1.5 },
  { id: 'api-integration', label: 'API Integration', group: 'ADVANCED FEATURES', description: 'Connect third-party services and webhooks', daysImpact: 2.5 },
  { id: 'multilingual', label: 'Multilingual Support', group: 'ADVANCED FEATURES', description: 'English, Hindi, and regional language switching', daysImpact: 2 },
  { id: 'social-media', label: 'Social Media Integration', group: 'ADVANCED FEATURES', description: 'Instagram, YouTube, and share cards', daysImpact: 0.5 },
];

export const FEATURE_GROUPS: FeatureItem['group'][] = [
  'DESIGN',
  'USER FEATURES',
  'BUSINESS FEATURES',
  'ADVANCED FEATURES',
];
