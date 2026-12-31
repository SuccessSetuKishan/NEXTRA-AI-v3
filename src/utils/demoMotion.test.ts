import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDemoFromBooking,
  getCategoryMotionProfile,
  getMotionSpeedMultiplier,
  groupSelectedFeatures,
  resolveSectionOrder,
  resolveTypographyFontFamily,
  scaleMotionProfile,
} from './demoMotion.ts';
import type { BookingRecord, DemoTemplate } from '../types.ts';

test('getCategoryMotionProfile maps categories to distinct tailored animation presets', () => {
  assert.equal(getCategoryMotionProfile('ecommerce-retail').id, 'ecommerce');
  assert.equal(getCategoryMotionProfile('real-estate').id, 'realestate');
  assert.equal(getCategoryMotionProfile('restaurant-cafe').id, 'restaurant');
  assert.equal(getCategoryMotionProfile('creative-portfolio').id, 'portfolio');
  assert.equal(getCategoryMotionProfile('education-coaching').id, 'education');
  assert.equal(getCategoryMotionProfile('healthcare-clinic').id, 'healthcare');
  assert.equal(getCategoryMotionProfile('luxury-jewellery').id, 'luxury');
  assert.equal(getCategoryMotionProfile('saas-startup').id, 'tech');
  assert.equal(getCategoryMotionProfile('fitness-gym').id, 'fitness');
  assert.equal(getCategoryMotionProfile('wedding-events').id, 'events');
  assert.equal(getCategoryMotionProfile('business-corporate').id, 'corporate');
});

test('scaleMotionProfile softens subtle mode and enhances showcase mode', () => {
  const base = getCategoryMotionProfile('ecommerce');
  const subtle = scaleMotionProfile(base, 'subtle');
  const showcase = scaleMotionProfile(base, 'showcase');
  assert.equal(subtle.cardRotateX, 0);
  assert.equal(subtle.cardRotateY, 0);
  assert.ok(showcase.heroZoom > base.heroZoom);
  assert.ok(showcase.cardHoverY <= base.cardHoverY);
});

test('groupSelectedFeatures keeps every single selected feature including custom items and deduplicates', () => {
  const grouped = groupSelectedFeatures([
    'Responsive Design',
    'Dark Mode',
    'responsive design',
    'User Login',
    'Payment Integration',
    'WhatsApp Integration',
    'Custom AI Loyalty Wheel',
  ]);
  const allLabels = grouped.flatMap((g) => g.items.map((i) => i.label));
  assert.equal(allLabels.length, 6);
  assert.ok(allLabels.includes('Responsive Design'));
  assert.ok(allLabels.includes('Payment Integration'));
  assert.ok(allLabels.includes('Custom AI Loyalty Wheel'));
  assert.equal(grouped.find((g) => g.group === 'CUSTOM / OTHER')?.items[0].isCustom, true);
});

test('buildDemoFromBooking reconstructs exact customer colors, brand name, pages, and features', () => {
  const baseTemplate: DemoTemplate = {
    id: 'ECO-001',
    name: 'Nova Market',
    categoryId: 'ecommerce',
    categoryName: 'E-commerce',
    style: 'Modern',
    complexity: 'Standard',
    layoutType: 'storefront',
    accentColor: '#168BFF',
    secondaryColor: '#D6B36A',
    bgMode: 'dark',
    heroHeading: 'Default Heading',
    heroSub: 'Default Sub',
    description: 'Default Desc',
    features: ['Cart'],
    recommendedPages: ['Home'],
    popularity: 80,
    isNew: true,
    releaseIndex: 1,
  };
  const booking: BookingRecord = {
    bookingRef: 'NX-2026-000099',
    userId: 'u1',
    customerName: 'Aarav',
    customerEmail: 'aarav@example.com',
    mobile: '9999999999',
    whatsapp: '9999999999',
    websiteName: 'Aarav Luxe Store',
    brandTagline: 'Crafted in Jaipur',
    categoryId: 'ecommerce',
    templateId: 'ECO-001',
    themePref: 'light',
    primaryColor: '#793CFF',
    secondaryColor: '#F59E0B',
    typography: 'Playfair Display + DM Sans',
    animationLevel: 'showcase',
    selectedPages: ['Home', 'Shop', 'Cart', 'Contact Us'],
    selectedFeatures: ['Dark Mode', 'Payment Integration', 'Live Chat'],
    specialRequirements: 'Add COD verification',
    preferredDate: '2026-12-30',
    preferredTime: '11:00 AM',
    slotKey: '2026-12-30__1100AM',
    status: 'Pending',
  };

  const result = buildDemoFromBooking(booking, [baseTemplate]);
  assert.equal(result.template.name, 'Aarav Luxe Store');
  assert.equal(result.template.bgMode, 'light');
  assert.equal(result.template.accentColor, '#793CFF');
  assert.equal(result.template.secondaryColor, '#F59E0B');
  assert.deepEqual(result.template.recommendedPages, ['Home', 'Shop', 'Cart', 'Contact Us']);
  assert.deepEqual(result.template.features, ['Dark Mode', 'Payment Integration', 'Live Chat']);
  assert.equal(result.customization.bookingRef, 'NX-2026-000099');
  assert.equal(result.customization.animationLevel, 'showcase');
  assert.equal(result.customization.specialRequirements, 'Add COD verification');
});

test('resolveTypographyFontFamily maps wizard choices to distinct font stacks', () => {
  assert.match(resolveTypographyFontFamily('Playfair Display + DM Sans'), /Playfair Display/);
  assert.match(resolveTypographyFontFamily('Cinzel Luxury Serif'), /Cinzel/);
  assert.match(resolveTypographyFontFamily('Outfit + Space Grotesk'), /Outfit/);
  assert.match(resolveTypographyFontFamily('JetBrains Mono Tech'), /JetBrains Mono/);
  assert.match(resolveTypographyFontFamily(''), /Plus Jakarta Sans/);
});

test('resolveSectionOrder reorders home sections without duplicates or dropped sections', () => {
  const custom = resolveSectionOrder(['Gallery Showcase', 'Contact & FAQ', 'Hero Banner', 'Services']);
  assert.equal(custom[0], 'gallery');
  assert.equal(custom[1], 'contact');
  assert.equal(custom[2], 'hero');
  assert.equal(custom[3], 'stats');
  assert.equal(custom[4], 'features');
  assert.equal(custom.length, 5);
  assert.deepEqual(resolveSectionOrder([]), ['hero', 'stats', 'features', 'gallery', 'contact']);
});

test('getMotionSpeedMultiplier scales duration accurately', () => {
  assert.ok(getMotionSpeedMultiplier('slow') > 1);
  assert.equal(getMotionSpeedMultiplier('normal'), 1);
  assert.ok(getMotionSpeedMultiplier('fast') < 1);
});
