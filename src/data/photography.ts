import imgBusiness from '../assets/images/gallery_business_corporate_1798097965598.jpg';
import imgFashion from '../assets/images/gallery_ecommerce_fashion_1798097965946.jpg';
import imgRestaurant from '../assets/images/gallery_restaurant_dining_1798097967327.jpg';
import imgTechSaas from '../assets/images/gallery_tech_saas_1798097968084.jpg';
import imgHeroStudio from '../assets/images/hero_showcase_studio_1798097966302.jpg';
import imgRealEstate from '../assets/images/photo_realestate_luxury_1798132627413.jpg';
import imgHealthcare from '../assets/images/photo_healthcare_clinic_1798132626434.jpg';
import imgTravelResort from '../assets/images/photo_travel_resort_1798132627414.jpg';
import imgEducation from '../assets/images/photo_education_campus_1798132626369.jpg';
import imgFitness from '../assets/images/photo_fitness_gym_1798132628829.jpg';
import imgWedding from '../assets/images/photo_wedding_event_1798132628896.jpg';
import imgInterior from '../assets/images/photo_interior_arch_1798132628146.jpg';
import imgAuto from '../assets/images/photo_automobile_showroom_1798132628917.jpg';
import imgJewellery from '../assets/images/photo_jewellery_luxury_1798132651333.jpg';
import imgBeauty from '../assets/images/photo_beauty_salon_1798132647047.jpg';
import imgAgriculture from '../assets/images/photo_agriculture_farm_1798132651391.jpg';
import imgConstruction from '../assets/images/photo_construction_build_1798132649753.jpg';
import imgPhotography from '../assets/images/photo_photography_studio_1798132650456.jpg';
import imgGaming from '../assets/images/photo_gaming_esports_1798132650705.jpg';
import imgFinanceLaw from '../assets/images/photo_finance_law_1798132647781.jpg';
import imgPortfolio from '../assets/images/photo_creative_portfolio_1798132652664.jpg';

export interface CuratedPhoto {
  url: string;
  title: string;
  caption: string;
  tag: string;
  objectPosition?: string;
}

export const PHOTO_ASSETS = {
  business: imgBusiness,
  fashion: imgFashion,
  restaurant: imgRestaurant,
  techSaas: imgTechSaas,
  heroStudio: imgHeroStudio,
  realEstate: imgRealEstate,
  healthcare: imgHealthcare,
  travelResort: imgTravelResort,
  education: imgEducation,
  fitness: imgFitness,
  wedding: imgWedding,
  interior: imgInterior,
  auto: imgAuto,
  jewellery: imgJewellery,
  beauty: imgBeauty,
  agriculture: imgAgriculture,
  construction: imgConstruction,
  photography: imgPhotography,
  gaming: imgGaming,
  financeLaw: imgFinanceLaw,
  portfolio: imgPortfolio,
} as const;

export const ALL_CURATED_PHOTOS: CuratedPhoto[] = [
  { url: imgBusiness, title: 'Executive Corporate Suite', caption: 'Boardrooms, advisory portals, and global enterprise hubs.', tag: 'Business' },
  { url: imgFashion, title: 'Luxury Apparel Flagship', caption: 'Editorial storefront collections, lookbooks, and retail drops.', tag: 'Fashion' },
  { url: imgRestaurant, title: 'Contemporary Fine Dining', caption: 'Moody culinary menus, table bookings, and chef storytelling.', tag: 'Dining' },
  { url: imgTechSaas, title: 'Cloud & SaaS Engineering', caption: 'Sharp dark-mode product consoles and developer documentation.', tag: 'SaaS' },
  { url: imgRealEstate, title: 'Architectural Luxury Villas', caption: 'Twilight glass residences, floor plans, and brokerage showcases.', tag: 'Real Estate' },
  { url: imgHealthcare, title: 'Modern Medical Center', caption: 'Calm patient-first clinic lobbies and appointment workflows.', tag: 'Healthcare' },
  { url: imgTravelResort, title: 'Boutique Coastal Resort', caption: 'Golden-hour infinity pools, suites, and expedition itineraries.', tag: 'Travel' },
  { url: imgEducation, title: 'University & Learning Hall', caption: 'Academic libraries, course catalogs, and student portals.', tag: 'Education' },
  { url: imgFitness, title: 'Performance Gym Studio', caption: 'Strength arenas, class schedules, and membership funnels.', tag: 'Fitness' },
  { url: imgWedding, title: 'Royal Banquet Reception', caption: 'Golden candlelit celebrations, RSVPs, and event showcases.', tag: 'Wedding' },
  { url: imgInterior, title: 'Sculptural Living Interiors', caption: 'Warm minimalist homes, material palettes, and studio portfolios.', tag: 'Interior' },
  { url: imgAuto, title: 'Electric Showroom Gallery', caption: 'Studio-lit automotive displays and test-drive booking flows.', tag: 'Automobile' },
  { url: imgJewellery, title: 'Fine Gold & Emerald Craft', caption: 'Macro luxury jewelry catalogs with high-contrast velvet framing.', tag: 'Jewellery' },
  { url: imgBeauty, title: 'Serene Beauty & Spa Sanctuary', caption: 'Travertine treatment suites, service menus, and instant bookings.', tag: 'Beauty' },
  { url: imgAgriculture, title: 'Precision Terraced Farmland', caption: 'Modern agritech, greenhouse exports, and sustainable farming.', tag: 'Agriculture' },
  { url: imgConstruction, title: 'Skyscraper Engineering Build', caption: 'Structural towers, EPC project portfolios, and industrial bids.', tag: 'Construction' },
  { url: imgPhotography, title: 'Cinema & Editorial Studio', caption: 'Camera craft, softbox lighting, and high-impact creator reels.', tag: 'Photography' },
  { url: imgGaming, title: 'Esports Arena & Rig Setup', caption: 'Pro tournament stages, creator communities, and gear drops.', tag: 'Gaming' },
  { url: imgFinanceLaw, title: 'Private Law & Wealth Desk', caption: 'High-trust advisory suites overlooking evening city skylines.', tag: 'Finance' },
  { url: imgPortfolio, title: 'Creative Director Workspace', caption: 'Minimal sunlit studio desks crafted for personal brand storytelling.', tag: 'Portfolio' },
  { url: imgHeroStudio, title: 'NEXTRA Digital Craft Studio', caption: 'Multi-device web engineering and futuristic interface systems.', tag: 'Studio' },
];

const CATEGORY_PHOTO_POOLS: Record<string, string[]> = {
  business: [imgBusiness, imgFinanceLaw, imgConstruction, imgPortfolio],
  ecommerce: [imgFashion, imgJewellery, imgBeauty, imgInterior],
  restaurant: [imgRestaurant, imgWedding, imgInterior, imgTravelResort],
  portfolio: [imgPortfolio, imgPhotography, imgInterior, imgHeroStudio],
  personalBranding: [imgPortfolio, imgBusiness, imgFinanceLaw, imgPhotography],
  education: [imgEducation, imgPortfolio, imgBusiness, imgHeroStudio],
  schoolCollege: [imgEducation, imgConstruction, imgBusiness, imgAgriculture],
  healthcare: [imgHealthcare, imgBeauty, imgInterior, imgEducation],
  realestate: [imgRealEstate, imgInterior, imgConstruction, imgTravelResort],
  travel: [imgTravelResort, imgRealEstate, imgAgriculture, imgRestaurant],
  hotelResort: [imgTravelResort, imgRealEstate, imgRestaurant, imgInterior],
  saas: [imgTechSaas, imgHeroStudio, imgGaming, imgPortfolio],
  ngo: [imgAgriculture, imgEducation, imgHealthcare, imgTravelResort],
  fitness: [imgFitness, imgHealthcare, imgBeauty, imgInterior],
  beautySalon: [imgBeauty, imgJewellery, imgFashion, imgHealthcare],
  photography: [imgPhotography, imgWedding, imgPortfolio, imgTravelResort],
  events: [imgWedding, imgRestaurant, imgTravelResort, imgPhotography],
  eventManagement: [imgWedding, imgBusiness, imgPhotography, imgRestaurant],
  blog: [imgPortfolio, imgEducation, imgFinanceLaw, imgPhotography],
  blogging: [imgPortfolio, imgTravelResort, imgRestaurant, imgFashion],
  finance: [imgFinanceLaw, imgBusiness, imgTechSaas, imgConstruction],
  construction: [imgConstruction, imgRealEstate, imgInterior, imgBusiness],
  interiorDesign: [imgInterior, imgRealEstate, imgBeauty, imgPortfolio],
  automobile: [imgAuto, imgConstruction, imgTechSaas, imgGaming],
  digitalMarketing: [imgHeroStudio, imgTechSaas, imgBusiness, imgPortfolio],
  entertainment: [imgPhotography, imgGaming, imgWedding, imgHeroStudio],
  gaming: [imgGaming, imgTechSaas, imgHeroStudio, imgAuto],
  lawConsultancy: [imgFinanceLaw, imgBusiness, imgEducation, imgConstruction],
  architecture: [imgRealEstate, imgInterior, imgConstruction, imgPortfolio],
  agriculture: [imgAgriculture, imgConstruction, imgRealEstate, imgTravelResort],
  fashionLifestyle: [imgFashion, imgBeauty, imgJewellery, imgInterior],
  jewellery: [imgJewellery, imgFashion, imgBeauty, imgWedding],
  freelancing: [imgPortfolio, imgHeroStudio, imgPhotography, imgTechSaas],
  mobileAppLanding: [imgHeroStudio, imgTechSaas, imgGaming, imgBusiness],
  startupLanding: [imgTechSaas, imgHeroStudio, imgBusiness, imgPortfolio],
  social: [imgHeroStudio, imgPortfolio, imgGaming, imgEducation],
  jobs: [imgBusiness, imgEducation, imgFinanceLaw, imgTechSaas],
  webapps: [imgTechSaas, imgHeroStudio, imgFinanceLaw, imgBusiness],
};

/**
 * Picks a guaranteed-valid, industry-relevant hero photograph for a given category and demo index.
 */
export function getDemoHeroPhoto(categoryId: string, index = 0): string {
  const pool = CATEGORY_PHOTO_POOLS[categoryId] || [imgHeroStudio, imgBusiness, imgTechSaas];
  return pool[Math.abs(index) % pool.length];
}

/**
 * Builds a rich 15-item visual gallery tailored to the demo's category, using distinct
 * focal crops and descriptive industry captions while guaranteeing every image resolves locally.
 */
export function getDemoGallery(categoryId: string, categoryName: string, templateName: string): CuratedPhoto[] {
  const primaryPool = CATEGORY_PHOTO_POOLS[categoryId] || [imgHeroStudio, imgBusiness, imgTechSaas];
  const primaryUrls = [...primaryPool];
  const secondaryPhotos = ALL_CURATED_PHOTOS.filter((p) => !primaryUrls.includes(p.url));

  const focalPositions = ['center center', 'left center', 'right center', 'center top', 'center bottom'];
  const galleryLabels = [
    'Hero Experience',
    'Signature Showcase',
    'Editorial Feature Banner',
    'Client Environment',
    'Design System Detail',
    'Service Architecture',
    'Mobile Framing Concept',
    'Visual Storytelling',
    'Brand Atmosphere',
    'Interactive Spotlight',
    'Conversion Section',
    'Studio Direction',
    'Gallery Composition',
    'Campaign Visual',
    'Closing Feature Strip',
  ];

  const items: CuratedPhoto[] = [];
  for (let i = 0; i < 15; i += 1) {
    // Prioritize the demo's own industry pool in the first slots, then complementary curated visuals
    let url: string;
    if (i < primaryUrls.length) {
      url = primaryUrls[i];
    } else if (i - primaryUrls.length < secondaryPhotos.length) {
      url = secondaryPhotos[i - primaryUrls.length].url;
    } else {
      url = primaryUrls[i % primaryUrls.length];
    }
    const baseMeta = ALL_CURATED_PHOTOS.find((p) => p.url === url);
    items.push({
      url,
      title: `${galleryLabels[i]} — ${templateName}`,
      caption: baseMeta?.caption || `Curated ${categoryName} visual direction tailored for ${templateName}.`,
      tag: i < primaryUrls.length ? categoryName : (baseMeta?.tag || categoryName),
      objectPosition: focalPositions[i % focalPositions.length],
    });
  }
  return items;
}
