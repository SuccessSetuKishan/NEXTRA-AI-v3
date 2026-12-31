export function sanitizeHttpUrl(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed || trimmed.length > 300) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export interface CategoryKeywordMatch {
  categoryId: string;
  label: string;
}

const CATEGORY_PATTERNS: Array<{ categoryId: string; label: string; pattern: RegExp }> = [
  { categoryId: 'ecommerce', label: 'E-commerce', pattern: /\b(e-?commerce|online\s*store|online\s*shop|shopping|dukan|dukaan|store\s*website|sell\s*online|cart|product\s*sell)\b|ई-?कॉमर्स|ऑनलाइन\s*दुकान|शॉपिंग/i },
  { categoryId: 'restaurant', label: 'Restaurant & Food', pattern: /\b(restaurant|resturant|food|dining|dhaba|cafe|bakery|cake|cloud\s*kitchen|tiffin|catering|pizza|hotel\s*khana)\b|रेस्टोरेंट|रेस्तरां|ढाबा|बेकरी|कैफे|खाना/i },
  { categoryId: 'healthcare', label: 'Hospital & Healthcare', pattern: /\b(hospital|healthcare|clinic|doctor|dental|dentist|medical|pharmacy|dawai|medicine|lab|diagnostic|health)\b|अस्पताल|क्लीनिक|डॉक्टर|मेडिकल|दवाई/i },
  { categoryId: 'hotelResort', label: 'Hotel & Resort', pattern: /\b(hotel|resort|lodge|villa|homestay|room\s*booking|guest\s*house)\b|होटल|रिसॉर्ट|गेस्ट\s*हाउस/i },
  { categoryId: 'beautySalon', label: 'Beauty & Salon', pattern: /\b(salon|saloon|parlour|parlor|spa|beauty|makeup|hair|skincare|bridal\s*makeup|barber)\b|सैलून|पार्लर|ब्यूटी|स्पा|मेकअप/i },
  { categoryId: 'fitness', label: 'Fitness & Gym', pattern: /\b(gym|fitness|yoga|workout|trainer|sports|zumba|crossfit|health\s*club)\b|जिम|फिटनेस|योग|व्यायाम/i },
  { categoryId: 'schoolCollege', label: 'School & College', pattern: /\b(school|college|university|campus|vidyalaya|madarsa|academy|admission)\b|स्कूल|कॉलेज|विद्यालय|यूनिवर्सिटी/i },
  { categoryId: 'education', label: 'Education', pattern: /\b(education|coaching|tuition|course|lms|institute|study|classes|teacher|online\s*class)\b|कोचिंग|एजुकेशन|शिक्षा|क्लास/i },
  { categoryId: 'jewellery', label: 'Jewellery', pattern: /\b(jewell?ery|jewelry|gold|diamond|silver|sona|chandi|bridal\s*jewel|ornament)\b|ज्वेलरी|सोना|हीरा|गहने/i },
  { categoryId: 'fashionLifestyle', label: 'Fashion & Lifestyle', pattern: /\b(fashion|clothing|apparel|boutique|garment|kapde|kapda|saree|streetwear|lifestyle|dress|textile)\b|फैशन|कपड़े|कपडे|बुटीक|साड़ी/i },
  { categoryId: 'realestate', label: 'Real Estate', pattern: /\b(real\s*estate|property|builder|flat|plot|house\s*sell|makan|broker|apartment|rental|zameen)\b|प्रॉपर्टी|रियल\s*एस्टेट|मकान|फ्लैट|प्लॉट/i },
  { categoryId: 'automobile', label: 'Automobile', pattern: /\b(auto(mobile)?|car|bike|showroom|dealer|ev|garage|mechanic|service\s*center|vehicle|gaadi)\b|कार|बाइक|ऑटोमोबाइल|गाड़ी|शोरूम/i },
  { categoryId: 'construction', label: 'Construction', pattern: /\b(construction|contractor|thekedar|civil|building|cement|steel|infra|builder\s*firm)\b|कंस्ट्रक्शन|ठेकेदार|बिल्डिंग/i },
  { categoryId: 'interiorDesign', label: 'Interior Design', pattern: /\b(interior|home\s*decor|modular\s*kitchen|furniture|sofa|decor|carpenter)\b|इंटीरियर|फर्नीचर|डेकोर/i },
  { categoryId: 'architecture', label: 'Architecture', pattern: /\b(architect|architecture|blueprint|urban\s*design|naksha)\b|आर्किटेक्ट|नक्शा/i },
  { categoryId: 'events', label: 'Wedding', pattern: /\b(wedding|shaadi|shadi|marriage|mandap|invitation|vivah|nikah)\b|शादी|विवाह|वेडिंग/i },
  { categoryId: 'eventManagement', label: 'Event Management', pattern: /\b(event\s*management|event\s*planner|expo|gala|concert|party\s*planner|stage)\b|इवेंट/i },
  { categoryId: 'photography', label: 'Photography', pattern: /\b(photo(graphy|grapher)?|videography|camera|studio|pre-?wedding|drone|reel)\b|फोटोग्राफी|कैमरा|स्टूडियो/i },
  { categoryId: 'travel', label: 'Travel & Tourism', pattern: /\b(travel|tour|tourism|trip|flight|holiday|yatra|package|agency\s*tour)\b|ट्रैवल|टूर|यात्रा/i },
  { categoryId: 'ngo', label: 'NGO & Non-profit', pattern: /\b(ngo|charity|foundation|trust|non-?profit|donation|welfare|samiti)\b|एनजीओ|चैरिटी|ट्रस्ट|दान/i },
  { categoryId: 'finance', label: 'Finance & Accounting', pattern: /\b(finance|accounting|accountant|ca\s|tax|gst|loan|insurance|wealth|fintech|investment|bank)\b|फाइनेंस|टैक्स|लोन|बीमा/i },
  { categoryId: 'lawConsultancy', label: 'Law & Consultancy', pattern: /\b(law|lawyer|advocate|vakeel|legal|court|consultancy|firm\s*legal)\b|वकील|कानून|लीगल/i },
  { categoryId: 'agriculture', label: 'Agriculture', pattern: /\b(agriculture|farm(ing)?|kheti|kisan|organic|dairy|poultry|agritech|seeds|fertilizer)\b|खेती|किसान|एग्रीकल्चर|डेयरी/i },
  { categoryId: 'gaming', label: 'Gaming', pattern: /\b(gaming|esports|game|tournament|streamer|youtube\s*gaming)\b|गेमिंग|गेम/i },
  { categoryId: 'digitalMarketing', label: 'Digital Marketing', pattern: /\b(digital\s*marketing|marketing|seo|social\s*media\s*agency|ads|branding\s*agency|agency)\b|मार्केटिंग|एसईओ|एजेंसी/i },
  { categoryId: 'saas', label: 'Technology & SaaS', pattern: /\b(saas|software|cloud|tech\s*startup|api|ai\s*tool|it\s*company)\b|सॉफ्टवेयर|टेक्नोलॉजी/i },
  { categoryId: 'webapps', label: 'Advanced Web Applications', pattern: /\b(web\s*app|crm|erp|inventory\s*system|management\s*system|portal|custom\s*software|dashboard\s*app)\b|वेब\s*ऐप|मैनेजमेंट\s*सिस्टम/i },
  { categoryId: 'jobs', label: 'Jobs & Recruitment', pattern: /\b(job|naukri|recruitment|staffing|hiring|career\s*portal|placement)\b|नौकरी|जॉब|रिक्रूटमेंट/i },
  { categoryId: 'blog', label: 'News & Magazine', pattern: /\b(news|newspaper|akhbar|magazine|media|press|portal\s*news)\b|न्यूज़|अखबार|मैगज़ीन/i },
  { categoryId: 'blogging', label: 'Blogging', pattern: /\b(blog(ging|ger)?|journal|newsletter|article\s*site)\b|ब्लॉग/i },
  { categoryId: 'social', label: 'Social Media & Community', pattern: /\b(social\s*media|community|forum|club|network|chat\s*platform)\b|कम्युनिटी|सोशल/i },
  { categoryId: 'entertainment', label: 'Entertainment', pattern: /\b(entertainment|music|podcast|movie|video|creator|dj|artist|channel)\b|म्यूजिक|एंटरटेनमेंट|पॉडकास्ट/i },
  { categoryId: 'personalBranding', label: 'Personal Branding', pattern: /\b(personal\s*brand|influencer|speaker|mentor|ceo\s*site|profile\s*website)\b|पर्सनल\s*ब्रांड/i },
  { categoryId: 'freelancing', label: 'Freelancing', pattern: /\b(freelanc(e|er|ing)|upwork|fiverr|consultant\s*site)\b|फ्रीलांस/i },
  { categoryId: 'mobileAppLanding', label: 'Mobile App Landing Pages', pattern: /\b(app\s*landing|app\s*website|play\s*store\s*page|download\s*app\s*page)\b/i },
  { categoryId: 'startupLanding', label: 'Startup Landing Pages', pattern: /\b(startup|landing\s*page|mvp|launch\s*page|pitch)\b|स्टार्टअप/i },
  { categoryId: 'portfolio', label: 'Portfolio', pattern: /\b(portfolio|resume|cv|showcase|designer\s*site|developer\s*site)\b|पोर्टफोलियो|रिज्यूमे/i },
  { categoryId: 'business', label: 'Business & Corporate', pattern: /\b(business|corporate|company|enterprise|factory|export|import|wholesale|b2b|service\s*business|office)\b|बिज़नेस|बिजनेस|कंपनी|व्यापार/i },
];

export function matchCategoryFromText(raw: string): CategoryKeywordMatch | null {
  for (const item of CATEGORY_PATTERNS) {
    if (item.pattern.test(raw)) {
      return { categoryId: item.categoryId, label: item.label };
    }
  }
  return null;
}

export function looksLikeWebsiteBuildIntent(raw: string): boolean {
  return /\b(build|create|make|need|want|banwa(na|ni|ne|o|iye)|banao|banani|banwana|chahiye|dikhao|show|open|explore|design|website|site|web\s*page)\b|बनवा|बनानी|चाहिए|दिखाओ|खोलो|वेबसाइट/i.test(raw);
}
