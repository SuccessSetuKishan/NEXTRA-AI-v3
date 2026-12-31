import { ALL_CURATED_PHOTOS } from './photography';
import type { GalleryItem } from '../types';

const PALETTES: [string, string][] = [
  ['#0B1530', '#168BFF'],
  ['#1C1917', '#D6B36A'],
  ['#0F172A', '#B58B40'],
  ['#050816', '#793CFF'],
  ['#0C2340', '#0EA5E9'],
  ['#111827', '#38BDF8'],
];

export const GALLERY_ITEMS: GalleryItem[] = ALL_CURATED_PHOTOS.slice(0, 18).map((photo, idx) => ({
  id: `gal-${photo.tag.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${idx}`,
  title: photo.title,
  category: photo.tag,
  caption: photo.caption,
  image: photo.url,
  accentFrom: PALETTES[idx % PALETTES.length][0],
  accentTo: PALETTES[idx % PALETTES.length][1],
  motif: 'grid',
}));
