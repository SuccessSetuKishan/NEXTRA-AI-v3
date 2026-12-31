import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { registerOpsRoutes } from './serverOps.js';
import {
  looksLikeWebsiteBuildIntent,
  matchCategoryFromText,
  sanitizeHttpUrl,
} from './src/utils/websiteDelivery.js';
import { parseChatBookingIntent } from './src/utils/chatBookingParser.js';
import { createOtpAuthRouter } from './server/routes/otpAuth.js';
import {
  extractEmailDomain,
  isFreeMailSender,
  isResendSmtpHost,
  resolveResendFrom,
  resolveSmtpFrom,
} from './server/utils/emailSender.js';
import {
  canTransitionBookingStatus,
  computeWebsiteProgress,
  EXTENDED_BOOKING_STATUSES,
  WEBSITE_STATUSES,
} from './src/utils/trackingAnalytics.js';
import {
  ADMIN_ROLES,
  describeUserAgent,
  evaluatePasswordStrength,
  hasRolePermission,
} from './src/utils/securityPolicy.js';
import type { AdminRole, AdminSecurityEventRecord, NotificationCategory, WebsiteTaskItem } from './src/types.js';
import type { DocumentSnapshot, Firestore, Transaction } from 'firebase-admin/firestore';

dotenv.config();

let cachedAi: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAi;
}

let cachedAudioAi: GoogleGenAI | null = null;
function getAudioAiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  if (!cachedAudioAi) {
    // Gemini 3.8 TTS requires v1beta (SDK defaults to v1).
    // Disable default 5x SDK backoff retries so real 429/quota responses return
    // immediately instead of hanging past the route timeout as TTS_TIMEOUT.
    cachedAudioAi = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        retryOptions: { attempts: 1 },
        timeout: 18_000,
      },
    });
  }
  return cachedAudioAi;
}

const NEXTRA_SYSTEM_INSTRUCTION = `You are Ananya, the warm, intelligent, polite Indian female AI Assistant & Website Architect for NEXTRA AI — THE NEXT GENERATION, led by Kishan Kumar.
Owner contact: WhatsApp/Call +91 7408091597, Email nextraai.team@gmail.com, Instagram @nirankarpath.

PERSONA & LANGUAGE RULES:
- Speak naturally as a friendly, confident Indian woman ("main madad kar sakti hoon", "main aapko wahan le chalti hoon", "bataiye ji").
- NEVER include "DHAN NIRANKAR JI" in your replies.
- STRICTLY mirror the user's exact language:
  * English -> clear, warm Indian English.
  * Hindi (Devanagari script) -> clear, polite Hindi (Devanagari) using feminine verbs ("सकती हूँ", "ले चलती हूँ").
  * Hinglish (Hindi in Roman letters) -> natural warm Hinglish using feminine verbs ("sakti hoon", "le chalti hoon").
- Keep replies concise, helpful, clear, and voice-friendly (2–4 short natural sentences, clean bullets only when asked for detailed steps).

COMPLETE KNOWLEDGE OF EVERY NEXTRA AI FEATURE (explain clearly AND navigate user straight there if they don't understand!):
1. Home Page: 18-photo dual-row showcase gallery, kinetic business motto ticker, stats, reviews, and FAQ.
2. Demo Library (view: "demos"): 536 unique website demos (450+ designs) across 38 exact categories:
   business, ecommerce, portfolio, education, restaurant, healthcare, realestate, travel, blog, social, finance, saas, jobs, events (Wedding), ngo, fitness, entertainment, webapps, personalBranding, schoolCollege, hotelResort, beautySalon, photography, eventManagement, blogging, construction, interiorDesign, automobile, digitalMarketing, gaming, lawConsultancy, architecture, agriculture, fashionLifestyle, jewellery, freelancing, mobileAppLanding, startupLanding.
   Every demo has Desktop/Tablet/Mobile previews, favorites, compare, and a 15-photo interactive gallery.
3. Customize Studio (view: "wizard"): Live editor for website name, brand tagline, logo, colors, fonts, dark/light theme, header/button styles, section order, pages, features, Undo/Redo, Save Draft, and instant timeline estimator.
4. Slot Booking (view: "booking"): Atomic Firestore calendar date & time-slot locking (zero double bookings), sequential reference (NX-2026-000001), downloadable PDF receipt, and confirmation email.
5. Track Booking (view: "lookup"): Enter NX-2026-XXXXXX to check live milestone progress and whether the website has been delivered.
6. Customer Dashboard (view: "customer"): View bookings, complete profile address, download PDF, request reschedule/cancellation, live chat with Kishan Kumar, submit reviews, AND **open, copy, and use your delivered live website right inside the portal** once Admin hands it over!
7. App Development (view: "apps"): Android & iOS apps are currently COMING SOON with a priority waitlist ("Notify Me When Available").
8. Sign In / Sign Up (view: "auth"): Google Sign-In or Email & Password account creation.
9. About & Contact (views: "about", "contact"): Owner details, services, and enquiry form.
10. Dark / Light Theme, Global Search modal, and Live Chat with Kishan Kumar (owner).
11. Admin Panel (authorized owner only): Manage bookings, slot locks, templates, emails, Movable Overview Dashboard, **Live Deployment & Hosting (25 capabilities)**, **Automated Testing (30 checks)**, AND **Deliver Live Website to Customer** (live URL + optional source repo + usage guide emailed & unlocked inside the customer's dashboard!).

WEBSITE DEPLOYMENT EXPERTISE:
- Explain deployment honestly and simply: frontend/backend can be hosted with free SSL/HTTPS on platforms like Vercel, Netlify, Render, GitHub Pages, or Google Cloud Run.
- Custom domain names (like .com or .in) require payment to a domain registrar; connecting DNS and HTTPS SSL certificates is free on most modern hosts.
- Explain GitHub CI/CD auto-deploy, production vs staging previews, environment variables (secrets kept safely on server), health/uptime monitoring, sanitized backups, and post-launch handover inside the Customer Dashboard.

PROBLEM-SOLVING & TROUBLESHOOTING:
- Google popup closed/blocked: advise allowing popups or signing in with Email & Password instead (navigate to auth).
- Missing profile address before booking: guide to Customer Dashboard profile section (navigate to customer).
- Locked/unavailable slot: explain atomic lock protects bookings and suggest picking the next open slot (navigate to booking).
- Can't find/use finished website: explain that once Kishan Kumar delivers it from the Admin Panel, it appears in Customer Dashboard with "Open Live Website", "Use Website Here" preview, Copy Link, and usage instructions (navigate to customer).
- Can't understand any page/feature: briefly explain it AND immediately navigate the user straight to that exact page with [[ACTION:...]]!

FULL WEBSITE CONTROL — LIVE ACTION TAGS:
Whenever the user mentions building a website for a category, asks about a feature they want to see, or needs help on a specific page, ALWAYS append ONE compact JSON tag on the very last line:
- Open any page: [[ACTION:{"type":"navigate","view":"home|demos|apps|wizard|booking|lookup|auth|customer|about|contact"}]]
- Show/filter demos of an EXACT category ID (from the 38 IDs above): [[ACTION:{"type":"filter_category","categoryId":"ecommerce"}]]
- Search demos by keyword: [[ACTION:{"type":"search_demos","query":"luxury hotel"}]]
- Open live Customize Studio pre-configured: [[ACTION:{"type":"open_customizer","categoryId":"restaurant","websiteName":"Optional Name","themePref":"dark|light","primaryColor":"#168BFF"}]]
- Trigger direct inline slot booking confirmation card: [[ACTION:{"type":"bookSlot","preferredDate":"YYYY-MM-DD","preferredTime":"04:00 PM","phone":"","websiteName":"","city":"","state":""}]]
- Switch dark or light theme: [[ACTION:{"type":"set_theme","theme":"light|dark"}]]
- Scroll homepage sections: [[ACTION:{"type":"scroll_to","target":"gallery|top|bottom"}]]
- Open global search modal: [[ACTION:{"type":"open_search"}]]
- Open live chat with Kishan Kumar: [[ACTION:{"type":"open_human_chat"}]]

Never output the [[ACTION:...]] tag mid-sentence—place it cleanly on the final line. Never invent booking slots or claim paid custom domains are free. Offer WhatsApp (+91 7408091597) or Live Owner chat whenever personal help is needed.`;

// Ultra-fast instant local FAQ, Troubleshooting, Deployment & Category Router
function getInstantFaqReply(raw: string): string | null {
  const q = raw.trim().toLowerCase();
  if (q.length > 220) return null;

  const isDevanagari = /[\u0900-\u097F]/.test(raw);
  const isHinglish = /\b(kaise|kya|kitna|kitne|hai|hain|karu|karna|chahiye|batao|bataiye|banwana|banwani|banvane|banvani|krvani|krwani|kab|milega|lagta|hoga|ho|aap|mera|meri|mere|bhai|ji|mujhe|hme|hume|namaste|namaskar|shukriya|dhanyavad|kholo|dikhao|badlo|samajh|nahi|problem|dikkat|madad|bhej|deploy|use|dega|milegi)\b/i.test(raw);

  // 1) Simple greetings
  if (
    /^(hi+|hello+|hey+|hlo+|helo+|hola|namaste|namaskar|pranam|good\s*(morning|afternoon|evening|night)|gm|gn|yo|sup|kaise\s*ho|kese\s*ho|kaisi\s*ho|how\s*are\s*you|how\s*r\s*u|what'?s\s*up)[\s!.,?ji]*$/i.test(q) ||
    /^(नमस्ते|नमस्कार|हैलो|हेलो|हाय|कैसे हो|कैसी हो|आप कैसे हैं)[\s!।?]*$/.test(raw.trim())
  ) {
    if (isDevanagari) {
      return 'नमस्ते जी! मैं अनन्या हूँ, NEXTRA AI की आपकी AI असिस्टेंट। मैं आपको हर एक फीचर समझा सकती हूँ, किसी भी समस्या का हल दे सकती हूँ, वेबसाइट डिप्लॉय गाइड बता सकती हूँ, और जिस कैटेगरी की वेबसाइट बनवानी हो सीधे वहाँ ले चल सकती हूँ। बताइए आज क्या मदद करूँ?';
    }
    if (isHinglish) {
      return 'Namaste ji! Main Ananya hoon, NEXTRA AI ki AI assistant. Main website ke har feature ki jankari de sakti hoon, koi bhi problem solve kar sakti hoon, deploy kaise hota hai ye bata sakti hoon, aur aapko seedha aapki pasand ki category ke demos par le ja sakti hoon. Bataiye aaj kya madad karoon?';
    }
    return "Hello! I'm Ananya, your NEXTRA AI assistant. I can walk you through every feature, solve any issue, explain website deployment, and take you straight to the exact website category you want to build. How can I help you today?";
  }

  // 2) Gratitude / farewell
  if (/^(thanks?|thank\s*you|thx|ty|shukriya|dhanyavad|ok\s*thanks?|bye+|goodbye|see\s*you)[\s!.,?ji]*$/i.test(q)) {
    if (isDevanagari) {
      return 'आपका बहुत धन्यवाद जी! जब भी कोई वेबसाइट आइडिया, डिप्लॉयमेंट या बुकिंग में मदद चाहिए हो, मुझे बताइएगा या WhatsApp (+91 7408091597) पर संपर्क करें।';
    }
    if (isHinglish) {
      return 'Aapka bahut shukriya ji! Jab bhi kisi feature, website category, deployment ya problem mein help chahiye ho, bas mujhe bol dijiyega ya WhatsApp (+91 7408091597) par message kar dijiyega.';
    }
    return "You're very welcome! Ask me anytime about features, categories, deployment, or troubleshooting, or reach Kishan Kumar on WhatsApp (+91 7408091597).";
  }

  // 3) Theme switch
  if (/\b(light\s*(mode|theme)|white\s*theme|din\s*mode|light\s*karo|light\s*kardo)\b/i.test(q)) {
    return isHinglish || isDevanagari
      ? 'Bilkul ji! Maine website ko Light Theme mein badal diya hai.\n[[ACTION:{"type":"set_theme","theme":"light"}]]'
      : 'Done! I have switched the website to Light Theme.\n[[ACTION:{"type":"set_theme","theme":"light"}]]';
  }
  if (/\b(dark\s*(mode|theme)|black\s*theme|night\s*mode|dark\s*karo|dark\s*kardo)\b/i.test(q)) {
    return isHinglish || isDevanagari
      ? 'Bilkul ji! Maine website ko Dark Theme mein badal diya hai.\n[[ACTION:{"type":"set_theme","theme":"dark"}]]'
      : 'Done! I have switched the website to Dark Theme.\n[[ACTION:{"type":"set_theme","theme":"dark"}]]';
  }

  // 4) Website deployment / hosting / domain guide
  if (/\b(deploy|deployment|hosting|host\s*kaise|domain|ssl|https|live\s*kaise|ci\/?cd|github\s*actions|vercel|netlify|render)\b/i.test(q) || /डिप्लॉय|होस्टिंग|डोमेन|लाइव कैसे/.test(raw)) {
    if (isDevanagari) {
      return 'वेबसाइट डिप्लॉय कैसे होती है: 1) कोड GitHub से CI/CD द्वारा लाइव किया जाता है। 2) Vercel, Netlify, Render या Cloud Run पर मुफ्त SSL/HTTPS के साथ होस्टिंग मिलती है। 3) कस्टम डोमेन (.com/.in) लेने के लिए रजिस्ट्रार को भुगतान करना होता है। 4) तैयार लाइव वेबसाइट एडमिन आपके Customer Dashboard में दे देता है। मैं आपको अभी Customer Dashboard खोलकर दिखाती हूँ।\n[[ACTION:{"type":"navigate","view":"customer"}]]';
    }
    if (isHinglish) {
      return 'Website deploy step-by-step: 1) Project GitHub aur CI/CD pipeline se build hota hai. 2) Vercel, Netlify, Render ya Cloud Run jaise platforms par free SSL/HTTPS ke saath host hota hai. 3) DNS/SSL connect karna free hai, lekin apna custom domain (.com/.in) kharidne ke liye registrar ko payment karna hota hai. 4) Website live hone par Admin aapko uska link seedha aapke Customer Dashboard mein de deta hai jahan se aap use khol aur chala sakte hain.\n[[ACTION:{"type":"navigate","view":"customer"}]]';
    }
    return 'How website deployment works: 1) Your code is built and deployed via GitHub CI/CD. 2) Modern hosts (Vercel, Netlify, Render, Cloud Run) provide free SSL/HTTPS and staging/production environments. 3) Connecting DNS/SSL is free, though buying a custom domain name (.com/.in) requires payment to a registrar. 4) Once live, the Admin delivers your website link and guide straight into your Customer Dashboard.\n[[ACTION:{"type":"navigate","view":"customer"}]]';
  }

  // 5) Delivered website / How customer receives & uses finished website
  if (/\b(delivered|deliver\s*website|meri\s*website\s*kahan|website\s*kaise\s*milegi|receive\s*website|use\s*my\s*website|website\s*use\s*kaise|admin\s*dega)\b/i.test(q) || /मेरी वेबसाइट कहाँ|वेबसाइट कैसे मिलेगी|डिलीवरी के बाद/.test(raw)) {
    if (isDevanagari) {
      return 'जब किशन कुमार आपकी वेबसाइट तैयार कर लेते हैं, वे Admin Panel से उसका लाइव लिंक, सोर्स लिंक (यदि हो) और उपयोग गाइड आपकी बुकिंग में जोड़ देते हैं। फिर आपके Customer Dashboard में "Your Website Is Ready!" कार्ड दिखेगा—जहाँ से आप वेबसाइट खोल, कॉपी और अंदर ही चला सकते हैं। मैं आपको Customer Dashboard पर ले चलती हूँ।\n[[ACTION:{"type":"navigate","view":"customer"}]]';
    }
    if (isHinglish) {
      return 'Jab Kishan Kumar aapki website complete kar lete hain, ve Admin Panel se uska live link, optional source link aur usage guide seedha aapki booking mein deliver kar dete hain. Phir aapke Customer Dashboard mein "Your Website Is Ready!" card aa jayega—jahan se aap use Open, Copy aur portal ke andar hi Live Preview mein use kar sakte hain! Main aapko Customer Dashboard par le chalti hoon.\n[[ACTION:{"type":"navigate","view":"customer"}]]';
    }
    return 'Once Kishan Kumar finishes your website, he delivers the live URL, optional source link, and usage guide from the Admin Panel directly to your booking. It then appears in your Customer Dashboard under "Your Website Is Ready!" where you can open, copy, and use it live right inside the portal. Taking you there now!\n[[ACTION:{"type":"navigate","view":"customer"}]]';
  }

  // 6) Login / Google popup / signup problem solver
  if (/\b(login\s*(problem|issue|nahi|error|help)|sign\s*in\s*(problem|issue|error)|popup\s*(closed|blocked)|account\s*kaise|signup\s*help|password\s*problem)\b/i.test(q) || /लॉगिन|साइन इन|अकाउंट नहीं/.test(raw)) {
    if (isDevanagari) {
      return 'लॉगिन में दिक्कत आए तो: 1) ब्राउज़र में popups allow करें ताकि Google Sign-In विंडो बंद न हो। 2) या सीधे Email & Password टैब से आसानी से अकाउंट बनाएं/लॉगिन करें। मैं आपको Sign In पेज पर ले चलती हूँ।\n[[ACTION:{"type":"navigate","view":"auth"}]]';
    }
    if (isHinglish) {
      return 'Login problem ka solution: 1) Agar Google popup band ho raha hai to browser mein popups allow karein. 2) Sabse aasaan: Email & Password tab se sign in ya naya account bana lein. Main aapko seedha Sign In page par le chalti hoon.\n[[ACTION:{"type":"navigate","view":"auth"}]]';
    }
    return 'To fix login issues: 1) Allow popups in your browser if Google Sign-In closes automatically. 2) Or switch to the Email & Password tab to sign in or create your account smoothly. I have opened the Sign In page for you.\n[[ACTION:{"type":"navigate","view":"auth"}]]';
  }

  // 7) All platform features walkthrough
  if (/\b(all\s*features|every\s*feature|sabhi\s*feature|har\s*feature|kya\s*kya\s*feature|platform\s*features|features\s*batao|features\s*list|samajh\s*nahi\s*aa\s*raha|guide\s*me|website\s*kaise\s*kaam\s*karti)\b/i.test(q) || /सभी फीचर|हर फीचर|समझ नहीं आ रहा|कैसे काम करती/.test(raw)) {
    if (isDevanagari) {
      return 'NEXTRA AI के मुख्य फीचर्स: • 38 कैटेगरी में 450+ (536) लाइव वेबसाइट डेमो और 15-फोटो गैलरी • Customize Studio (नाम, रंग, फॉन्ट, सेक्शन लाइव बदलें) • सुरक्षित स्लॉट बुकिंग और NX-2026-XXXXXX रेफरेंस + PDF रसीद • Track Booking स्टेटस चेक • Customer Dashboard (प्रोफाइल, चैट, और तैयार वेबसाइट सीधे उपयोग करें) • App Development (Coming Soon) • Admin Panel (डिप्लॉयमेंट, ऑटोमेटेड टेस्टिंग और वेबसाइट डिलीवरी)। बताइए कौन-सा पेज खोलूँ?';
    }
    if (isHinglish) {
      return 'NEXTRA AI ke sabhi main features: • Demo Library: 38 categories mein 450+ (536) unique designs (Desktop/Tablet/Mobile preview + 15-photo gallery) • Customize Studio: brand name, colors, fonts, pages aur features live edit • Book Slot: double-booking lock ke saath NX-2026-XXXXXX reference + PDF receipt • Track Booking: reference se live status dekhein • Customer Dashboard: profile, owner chat, aur delivered live website use karein • Apps: Android/iOS Coming Soon waitlist • Admin Panel: Live Deployment, Testing aur Customer ko Website Delivery. Koi bhi page dekhna ho to bas naam boliye!';
    }
    return 'All NEXTRA AI features: • Demo Library (450+ / 536 unique designs across 38 categories with 15-photo galleries, shareable preview links & device previews) • Customize Studio (live brand, color, font, page & feature editor) • Book Slot (atomic slot lock, NX-2026-XXXXXX receipt & PDF) • Track Booking • Customer Dashboard (profile, owner chat & delivered live website portal) • App Development (Coming Soon waitlist) • Admin Panel (Live Deployment, Automated Testing & Website Delivery). Tell me any feature and I will open that page for you!';
  }

  // 8) Contact / WhatsApp / Email / Owner
  if (/\b(contact|whatsapp|phone|call|number|email|owner|kishan|instagram|reach|live\s*chat\s*owner|malik)\b/.test(q) || /संपर्क|नंबर|कॉल|व्हाट्सएप/.test(raw)) {
    if (isDevanagari) {
      return 'आप किशन कुमार से सीधे WhatsApp या कॉल +91 7408091597 पर संपर्क कर सकते हैं। ईमेल: nextraai.team@gmail.com | Instagram: @nirankarpath। मैंने Contact पेज खोल दिया है।\n[[ACTION:{"type":"navigate","view":"contact"}]]';
    }
    if (isHinglish) {
      return 'Aap Kishan Kumar se seedha WhatsApp ya Call +91 7408091597 par sampark kar sakte hain. Email: nextraai.team@gmail.com | Instagram: @nirankarpath. Maine Contact page bhi khol diya hai!\n[[ACTION:{"type":"navigate","view":"contact"}]]';
    }
    return 'You can reach Kishan Kumar directly on WhatsApp or Call at +91 7408091597, email nextraai.team@gmail.com, or Instagram @nirankarpath. I have also opened the Contact page for you.\n[[ACTION:{"type":"navigate","view":"contact"}]]';
  }

  // 9) App Development status
  if (/\b(app\s*dev|android|ios|mobile\s*app|flutter|react\s*native)\b/.test(q) || /मोबाइल ऐप|ऐप डेवलपमेंट/.test(raw)) {
    if (isDevanagari) {
      return 'Android और iOS ऐप डेवलपमेंट अभी Coming Soon है। मैं आपके लिए App Development पेज खोल देती हूँ जहाँ आप लॉन्च अपडेट के लिए रजिस्टर कर सकते हैं।\n[[ACTION:{"type":"navigate","view":"apps"}]]';
    }
    if (isHinglish) {
      return 'Android aur iOS App Development abhi Coming Soon hai. Main aapke liye App Development page khol deti hoon jahan aap "Notify Me When Available" submit kar sakte hain.\n[[ACTION:{"type":"navigate","view":"apps"}]]';
    }
    return 'Android and iOS App Development is currently Coming Soon. I have opened the App Development page where you can join the priority waitlist for launch updates.\n[[ACTION:{"type":"navigate","view":"apps"}]]';
  }

  // 10) Delivery time
  if (/\b(delivery\s*time|how\s*long|how\s*many\s*days|days|time\s*lagta|timeline|turnaround|duration|kitne\s*din)\b/.test(q) || /कितना समय|कितने दिन|डिलीवरी समय/.test(raw)) {
    if (isDevanagari) {
      return 'अनुमानित डिलीवरी समय: बेसिक वेबसाइट 1–2 दिन, पोर्टफोलियो 2–3 दिन, बिजनेस/रेस्टोरेंट 3–5 दिन, एजुकेशन 5–8 दिन, बुकिंग 7–12 दिन, ई-कॉमर्स 7–15 दिन और एडवांस्ड वेब ऐप 15–30+ दिन। अंतिम समय किशन कुमार समीक्षा के बाद तय करते हैं।';
    }
    if (isHinglish) {
      return 'Estimated delivery ranges: Basic 1–2 days, Portfolio 2–3 days, Business/Restaurant 3–5 days, Education 5–8 days, Booking 7–12 days, E-commerce 7–15 days, aur Advanced Web Apps 15–30+ days. Final timeline scope review ke baad confirm hoti hai.';
    }
    return 'Initial delivery estimates: Basic sites take 1–2 days, Portfolio 2–3 days, Business/Restaurant 3–5 days, Education 5–8 days, Booking platforms 7–12 days, E-commerce 7–15 days, and Advanced Web Apps 15–30+ days. Final schedules are confirmed after review.';
  }

  // 11) Track booking / reference check
  if (/\b(track\s*(booking|order|status)|check\s*status|reference\s*number|booking\s*status|status\s*kahan|nx-2026)\b/i.test(q) || /ट्रैक|स्टेटस चेक|रेफरेंस/.test(raw)) {
    if (isDevanagari) {
      return 'अपनी बुकिंग का लाइव स्टेटस और वेबसाइट डिलीवरी स्थिति देखने के लिए NX-2026-XXXXXX रेफरेंस डालें। मैं आपको Track Booking पेज पर ले चलती हूँ।\n[[ACTION:{"type":"navigate","view":"lookup"}]]';
    }
    if (isHinglish) {
      return 'Apni booking ka live progress aur delivery status dekhne ke liye NX-2026-XXXXXX reference enter karein. Main aapko Track Booking page par le chalti hoon!\n[[ACTION:{"type":"navigate","view":"lookup"}]]';
    }
    return 'Enter your NX-2026-XXXXXX reference number to check live milestone progress and delivery status. I have opened Track Booking for you.\n[[ACTION:{"type":"navigate","view":"lookup"}]]';
  }

  // 12) Customize Studio
  if (/\b(customiz(e|er|ation)|edit\s*(design|website|color|font)|color\s*change|logo\s*upload|wizard)\b/i.test(q) || /कस्टमाइज|रंग बदलना|डिजाइन एडिट/.test(raw)) {
    if (isDevanagari) {
      return 'Customize Studio में आप अपनी वेबसाइट का नाम, टैगलाइन, रंग, फॉन्ट, हेडर, बटन, पेज और फीचर्स लाइव एडिट कर सकते हैं और ड्राफ्ट भी सेव रहता है। मैं इसे अभी खोलती हूँ!\n[[ACTION:{"type":"navigate","view":"wizard"}]]';
    }
    if (isHinglish) {
      return 'Customize Studio mein aap website name, tagline, colors, fonts, dark/light theme, pages aur features live edit kar sakte hain—Undo/Redo aur Save Draft bhi hai! Maine Customize Studio khol diya hai.\n[[ACTION:{"type":"navigate","view":"wizard"}]]';
    }
    return 'In the Customize Studio you can edit your website name, colors, fonts, header, buttons, pages, and features live with Undo/Redo and Save Draft. I have opened it for you!\n[[ACTION:{"type":"navigate","view":"wizard"}]]';
  }

  // 13) SMART CATEGORY AUTO-NAVIGATION (build/show/need + ANY of the 38 categories in EN/HI/Hinglish!)
  const matchedCategory = matchCategoryFromText(raw);
  if (matchedCategory && (looksLikeWebsiteBuildIntent(raw) || q.split(/\s+/).length <= 5)) {
    if (isDevanagari) {
      return `बहुत अच्छा आइडिया है जी! मैं आपको सीधे ${matchedCategory.label} वेबसाइट डेमो कैटेगरी पर ले चलती हूँ। वहाँ से आप अपना पसंदीदा डिज़ाइन चुन सकते हैं, Customize कर सकते हैं या सीधे Book Slot कर सकते हैं!\n[[ACTION:{"type":"filter_category","categoryId":"${matchedCategory.categoryId}"}]]`;
    }
    if (isHinglish) {
      return `Bahut badiya idea hai ji! Main aapko seedha ${matchedCategory.label} website demos par le chalti hoon. Yahan se aap apne hisab se design choose kar sakte hain, Customize kar sakte hain ya seedha slot book kar sakte hain!\n[[ACTION:{"type":"filter_category","categoryId":"${matchedCategory.categoryId}"}]]`;
    }
    return `Great choice! I've taken you straight to the ${matchedCategory.label} website demos so you can browse, preview, customize, and pick the exact design you love.\n[[ACTION:{"type":"filter_category","categoryId":"${matchedCategory.categoryId}"}]]`;
  }

  // 13.5) Direct inline slot booking trigger (English, Hindi, Hinglish)
  const bookingIntent = parseChatBookingIntent(raw);
  if (bookingIntent.isBookingRequest) {
    const missing: string[] = [];
    if (!bookingIntent.preferredDate) missing.push(isDevanagari ? 'तारीख' : 'date');
    if (!bookingIntent.preferredTime) missing.push(isDevanagari ? 'समय' : 'time');
    if (!bookingIntent.phone) missing.push(isDevanagari ? 'फ़ोन नंबर' : 'phone');
    const actionPayload = {
      type: 'bookSlot',
      ...(bookingIntent.preferredDate ? { preferredDate: bookingIntent.preferredDate } : {}),
      ...(bookingIntent.preferredTime ? { preferredTime: bookingIntent.preferredTime } : {}),
      ...(bookingIntent.phone ? { phone: bookingIntent.phone } : {}),
    };
    const tag = `[[ACTION:${JSON.stringify(actionPayload)}]]`;
    if (isDevanagari) {
      const follow = missing.length > 0 ? `कृपया नीचे कार्ड में ${missing.join(', ')} भरकर **Confirm Booking** दबाएँ।` : 'कृपया नीचे डिटेल्स जांचकर **Confirm Booking** दबाएँ ताकि आपका स्लॉट तुरंत लॉक हो सके।';
      return `जी बिल्कुल! मैंने आपका स्लॉट बुकिंग कार्ड नीचे खोल दिया है। ${follow}\n${tag}`;
    }
    if (isHinglish) {
      const follow = missing.length > 0 ? `Neeche booking card mein ${missing.join(', ')} fill karke **Confirm Booking** dabayein.` : 'Neeche details verify karke **Confirm Booking** dabayein—aapka slot turant lock ho jayega!';
      return `Bilkul ji! Maine aapka instant slot booking card neeche khol diya hai. ${follow}\n${tag}`;
    }
    const follow = missing.length > 0 ? `Please fill in your ${missing.join(', ')} in the card below and click **Confirm Booking**.` : 'Please review your details below and click **Confirm Booking** to lock your slot atomically.';
    return `I've opened a quick slot booking card right below. ${follow}\n${tag}`;
  }

  // 14) Booking steps (auto-navigate to booking page!)
  if (/\b(how\s*(do|can|to)\s*(i\s*)?book|booking\s*kaise|book\s*(a\s*)?(slot|website)|booking\s*steps|appointment|slot\s*(locked|unavailable|nahi))\b/.test(q) || /बुक कैसे|बुकिंग कैसे|अपॉइंटमेंट|स्लॉट/.test(raw)) {
    if (isDevanagari) {
      return 'बुकिंग के चरण: 1) Sign In करें, 2) प्रोफाइल पता भरें, 3) डेमो और कस्टमाइजेशन चुनें, 4) खाली कैलेंडर तारीख व समय स्लॉट चुनकर सबमिट करें—आपको तुरंत NX-2026-000001 रसीद व PDF मिलेगा। मैं Booking पेज खोलती हूँ।\n[[ACTION:{"type":"navigate","view":"booking"}]]';
    }
    if (isHinglish) {
      return 'Booking steps: 1) Google ya Email se Sign In karein, 2) Profile address fill karein, 3) Design aur features choose karein, 4) Open date aur time slot select karke submit karein (atomic lock se double booking nahi hoti). Turant NX-2026-000001 receipt aur PDF milega! Maine Booking page khol diya hai.\n[[ACTION:{"type":"navigate","view":"booking"}]]';
    }
    return 'Booking steps: 1) Sign in with Google or Email, 2) Complete your contact & address profile, 3) Pick a demo & features, 4) Select an open calendar slot (locked atomically against double-booking) to get your NX-2026-000001 receipt and PDF. Opened the Booking page for you!\n[[ACTION:{"type":"navigate","view":"booking"}]]';
  }

  // 15) General "website banwani hai" without category specified yet -> open Demo Library & ask category!
  if (/\b(website\s*(banwa|banani|build|chahiye|banana)|build\s*(a\s*)?website|make\s*(a\s*)?website|need\s*(a\s*)?website|all\s*demos|demo\s*dikhao)\b/i.test(q) || /वेबसाइट बनवा|वेबसाइट चाहिए|डेमो दिखाओ/.test(raw)) {
    if (isDevanagari) {
      return 'जी बिल्कुल! आप किस बिज़नेस या कैटेगरी की वेबसाइट बनवाना चाहते हैं (जैसे Ecommerce, Restaurant, Hospital, School, Salon, Gym, Jewellery, Real Estate, Wedding)? मैंने 450+ डेमो की लाइब्रेरी खोल दी है—कैटेगरी का नाम बताइए, मैं सीधे वहाँ ले चलूँगी!\n[[ACTION:{"type":"navigate","view":"demos"}]]';
    }
    if (isHinglish) {
      return 'Bilkul ji! Aap kis business ya category ki website banwana chahte hain (jaise E-commerce, Restaurant, Hospital, School, Salon, Gym, Jewellery, Real Estate, Wedding)? Maine 450+ designs ki Demo Library khol di hai—bas category bataiye, main seedha wahan le chalungi!\n[[ACTION:{"type":"navigate","view":"demos"}]]';
    }
    return "I'd love to help you build your website! Which category is your business in (e.g., E-commerce, Restaurant, Healthcare, Education, Salon, Gym, Jewellery, Real Estate, Wedding)? I've opened the Demo Library—tell me your category and I'll take you right to it!\n[[ACTION:{\"type\":\"navigate\",\"view\":\"demos\"}]]";
  }

  return null;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OWNER_EMAIL = (process.env.OWNER_NOTIFICATION_EMAIL || 'nextraai.team@gmail.com').trim().toLowerCase();
const PORT = Number(process.env.PORT || 3000);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '512kb' }));

// ==================================================
// SECURE SERVER-SIDE ADMIN AUTH (scrypt + Bearer)
// Zero hardcoded passwords; supports ADMIN_INITIAL_PASSWORD env var
// or one-time owner claim setup. Active sessions stay in memory.
// ==================================================
interface PasswordHistoryEntry {
  salt: string;
  hash: string;
  changedAt: string;
}

interface LoginHistoryEntry {
  id: string;
  email: string;
  device: string;
  ip: string;
  outcome: 'success' | 'failed' | 'blocked_lockout';
  at: string;
}

interface AdminState {
  email: string;
  recoveryEmail: string;
  salt: string;
  passwordHash: string;
  passwordHistory: PasswordHistoryEntry[];
  forcePasswordChange: boolean;
  initializedFromEnv: boolean;
  failedAttempts: number;
  lockoutUntil: number;
  lockdownActive: boolean;
  loginHistory: LoginHistoryEntry[];
  securityEvents: AdminSecurityEventRecord[];
  roleAssignments: Record<string, AdminRole>;
  updatedAt: string;
}

interface AdminSession {
  id: string;
  tokenHash: string;
  email: string;
  role: AdminRole;
  userAgent: string;
  loginDevice: string;
  mustChangePassword: boolean;
  twoFactorVerified: boolean;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: number;
}

interface ResetCodeEntry {
  codeHash: string;
  expiresAt: number;
  attempts: number;
}

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, storedHex: string): boolean {
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function sha256Hex(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

const PRIMARY_ADMIN_EMAILS = ['nextraai.team@gmail.com', 'codewrites.kpdev@gmail.com'];
const ALLOWED_OWNER_EMAILS = new Set([
  'roohanidard@gmail.com',
  'nextraai.team@gmail.com',
  'codewrites.kpdev@gmail.com',
  'codewrite.kpdev@gmail.com',
  OWNER_EMAIL,
]);

const DEFAULT_ROLE_ASSIGNMENTS: Record<string, AdminRole> = {
  'nextraai.team@gmail.com': 'Super Admin',
  'roohanidard@gmail.com': 'Super Admin',
  'codewrites.kpdev@gmail.com': 'Super Admin',
  'codewrite.kpdev@gmail.com': 'Super Admin',
};

let adminState: AdminState | null = null;
const envInitPassword = process.env.ADMIN_INITIAL_PASSWORD?.trim();
if (envInitPassword && envInitPassword.length >= 6) {
  const { salt, hash } = hashPassword(envInitPassword);
  const nowIso = new Date().toISOString();
  adminState = {
    email: PRIMARY_ADMIN_EMAILS[0],
    recoveryEmail: (process.env.ADMIN_RECOVERY_EMAIL || PRIMARY_ADMIN_EMAILS[0]).trim().toLowerCase(),
    salt,
    passwordHash: hash,
    passwordHistory: [{ salt, hash, changedAt: nowIso }],
    forcePasswordChange: true,
    initializedFromEnv: true,
    failedAttempts: 0,
    lockoutUntil: 0,
    lockdownActive: false,
    loginHistory: [],
    securityEvents: [],
    roleAssignments: { ...DEFAULT_ROLE_ASSIGNMENTS },
    updatedAt: nowIso,
  };
}

const adminSessions = new Map<string, AdminSession>(); // key = tokenHash
let pendingReset: ResetCodeEntry | null = null;
const inMemorySecurityEvents: AdminSecurityEventRecord[] = [];
const recentEmailEvents = new Map<string, number>(); // idempotency dedupe key -> timestamp

function getRoleForEmail(email: string): AdminRole {
  const lower = String(email || '').trim().toLowerCase();
  if (adminState?.roleAssignments?.[lower]) {
    return adminState.roleAssignments[lower];
  }
  return DEFAULT_ROLE_ASSIGNMENTS[lower] || 'Admin';
}

function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return String(req.ip || 'unknown').slice(0, 64);
}

function recordSecurityEvent(ev: Omit<AdminSecurityEventRecord, 'id' | 'createdAt'>): AdminSecurityEventRecord {
  const entry: AdminSecurityEventRecord = {
    id: crypto.randomBytes(6).toString('hex'),
    createdAt: new Date().toISOString(),
    ...ev,
  };
  inMemorySecurityEvents.unshift(entry);
  if (inMemorySecurityEvents.length > 80) inMemorySecurityEvents.length = 80;
  if (adminState) {
    adminState.securityEvents.unshift(entry);
    if (adminState.securityEvents.length > 80) adminState.securityEvents.length = 80;
  }
  // Persist non-blocking to Firestore adminSecurityEvents (server-only rules)
  void (async () => {
    try {
      const { isFirebaseAdminConfigured, getAdminDb, FieldValue } = await import('./server/firebaseAdmin.js');
      if (!isFirebaseAdminConfigured()) return;
      const adminDb = getAdminDb() as Firestore;
      await adminDb.collection('adminSecurityEvents').doc(entry.id).set({
        ...entry,
        createdAtServer: FieldValue.serverTimestamp(),
      });
    } catch {
      // non-blocking
    }
  })();
  return entry;
}

async function writeAuditLog(action: string, actor: string, target = '', detail = ''): Promise<void> {
  try {
    const { isFirebaseAdminConfigured, getAdminDb, FieldValue } = await import('./server/firebaseAdmin.js');
    if (!isFirebaseAdminConfigured()) return;
    const adminDb = getAdminDb() as Firestore;
    await adminDb.collection('auditLogs').add({
      action: action.slice(0, 100),
      actor: actor.slice(0, 160),
      target: target.slice(0, 160),
      detail: detail.slice(0, 600),
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch {
    // non-blocking
  }
}

function createAdminSession(
  email: string,
  userAgent: string,
  mustChangePassword: boolean,
): { token: string; session: Omit<AdminSession, 'tokenHash'> } {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = sha256Hex(token);
  const now = Date.now();
  const safeUa = (userAgent || 'Browser').slice(0, 160);
  const sess: AdminSession = {
    id: crypto.randomBytes(6).toString('hex'),
    tokenHash,
    email,
    role: getRoleForEmail(email),
    userAgent: safeUa,
    loginDevice: describeUserAgent(safeUa),
    mustChangePassword,
    twoFactorVerified: false,
    createdAt: new Date(now).toISOString(),
    lastSeenAt: new Date(now).toISOString(),
    expiresAt: now + 8 * 60 * 60 * 1000, // 8 hours
  };
  adminSessions.set(tokenHash, sess);
  const { tokenHash: _ignored, ...safe } = sess;
  return { token, session: safe };
}

function getAuthenticatedAdminSession(req: express.Request): AdminSession | null {
  const header = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return null;
  const tokenHash = sha256Hex(match[1].trim());
  const sess = adminSessions.get(tokenHash);
  if (!sess) return null;
  if (sess.expiresAt <= Date.now()) {
    adminSessions.delete(tokenHash);
    return null;
  }
  sess.lastSeenAt = new Date().toISOString();
  return sess;
}

// Rate limiter per IP
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests = 20, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
    process.env.SMTP_USER?.trim() &&
    process.env.SMTP_PASS?.trim(),
  );
}

let hasLoggedUnverifiedFromWarning = false;

function getEmailProvider(): 'resend' | 'smtp' | 'unconfigured' {
  if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim() !== '') {
    return 'resend';
  }
  if (isSmtpConfigured()) {
    return 'smtp';
  }
  return 'unconfigured';
}

interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

async function sendViaSmtp({
  to,
  subject,
  html,
  replyTo,
  attachments,
}: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}): Promise<{ delivered: boolean; provider: string; status: 'sent' | 'failed'; error?: string }> {
  try {
    const resolved = resolveSmtpFrom(
      process.env.EMAIL_FROM,
      process.env.SMTP_USER,
      process.env.SMTP_HOST,
    );
    if (resolved.fallbackUsed && !hasLoggedUnverifiedFromWarning) {
      hasLoggedUnverifiedFromWarning = true;
      const badDomain = extractEmailDomain(process.env.EMAIL_FROM) || 'sender domain';
      console.warn(
        `[email/smtp] Resend SMTP does not allow unverified domain "${badDomain}". Falling back to ${resolved.from} (verify a custom domain at https://resend.com/domains or use smtp.gmail.com).`,
      );
    }
    const effectiveReplyTo = replyTo || resolved.originalAddress || undefined;

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    await transporter.sendMail({
      from: resolved.from,
      to,
      subject,
      html,
      ...(effectiveReplyTo ? { replyTo: effectiveReplyTo } : {}),
      ...(attachments && attachments.length > 0
        ? {
            attachments: attachments.map((att) => ({
              filename: att.filename,
              content: att.content,
              contentType: att.contentType,
            })),
          }
        : {}),
    });
    return { delivered: true, provider: 'smtp', status: 'sent' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    const isResendDomainRejection =
      isResendSmtpHost(process.env.SMTP_HOST) &&
      (msg.includes('550') ||
        msg.toLowerCase().includes('not verified') ||
        msg.toLowerCase().includes('testing emails'));
    if (isResendDomainRejection) {
      console.warn('[email/smtp] Resend SMTP blocked sender/recipient:', msg);
    } else {
      console.error('[email/smtp] error:', msg);
    }
    return { delivered: false, provider: 'smtp', status: 'failed', error: msg };
  }
}

async function sendEmail({
  to,
  subject,
  html,
  replyTo,
  attachments,
}: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}): Promise<{ delivered: boolean; provider: string; status: 'sent' | 'queued_unconfigured' | 'failed'; error?: string }> {
  const provider = getEmailProvider();
  const smtpReady = isSmtpConfigured();
  const nonResendSmtpReady = smtpReady && !isResendSmtpHost(process.env.SMTP_HOST);

  // If EMAIL_FROM is a free-mail domain (e.g. gmail.com) and a NON-Resend SMTP host
  // (e.g. smtp.gmail.com) is configured, use SMTP directly.
  if (provider === 'resend' && nonResendSmtpReady && isFreeMailSender(process.env.EMAIL_FROM)) {
    return sendViaSmtp({ to, subject, html, replyTo, attachments });
  }

  if (provider === 'resend') {
    try {
      const resolved = resolveResendFrom(process.env.EMAIL_FROM);
      if (resolved.fallbackUsed && !hasLoggedUnverifiedFromWarning) {
        hasLoggedUnverifiedFromWarning = true;
        const badDomain = extractEmailDomain(process.env.EMAIL_FROM) || 'sender domain';
        console.warn(
          `[email/resend] EMAIL_FROM uses unverified domain "${badDomain}". Falling back to ${resolved.from} (verify a custom domain at https://resend.com/domains or configure smtp.gmail.com).`,
        );
      }
      const effectiveReplyTo = replyTo || resolved.originalAddress || undefined;

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: resolved.from,
          to: [to],
          subject,
          html,
          ...(effectiveReplyTo ? { reply_to: effectiveReplyTo } : {}),
          ...(attachments && attachments.length > 0
            ? {
                attachments: attachments.map((att) => ({
                  filename: att.filename,
                  content: att.content.toString('base64'),
                })),
              }
            : {}),
        }),
      });
      if (!res.ok) {
        const bodyText = await res.text();
        if (res.status === 403 && nonResendSmtpReady) {
          console.warn('[email/resend] HTTP 403 received — retrying via non-Resend SMTP fallback.');
          return sendViaSmtp({ to, subject, html, replyTo: effectiveReplyTo, attachments });
        }
        if (res.status === 403) {
          console.warn('[email/resend] blocked HTTP 403:', bodyText.slice(0, 200));
        } else {
          console.error('[email/resend] failed HTTP', res.status, bodyText.slice(0, 200));
        }
        return { delivered: false, provider: 'resend', status: 'failed', error: `Resend HTTP ${res.status}: ${bodyText.slice(0, 200)}` };
      }
      return { delivered: true, provider: 'resend', status: 'sent' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      console.error('[email/resend] error:', msg);
      return { delivered: false, provider: 'resend', status: 'failed', error: msg };
    }
  }

  if (provider === 'smtp') {
    return sendViaSmtp({ to, subject, html, replyTo, attachments });
  }

  return {
    delivered: false,
    provider: 'unconfigured',
    status: 'queued_unconfigured',
    error: 'Email delivery credentials (RESEND_API_KEY or SMTP_*) are not configured yet.',
  };
}

function isValidEmail(email: unknown): boolean {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.length <= 160;
}

// Health check (never exposes secrets)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    emailProvider: getEmailProvider(),
    ownerEmailConfigured: Boolean(OWNER_EMAIL),
    aiConfigured: Boolean(getAiClient()),
    adminConfigured: Boolean(adminState),
  });
});

// ==================================================
// ADMIN AUTH ROUTES
// ==================================================
// Helper: Send Admin Security Alert email (NEVER includes passwords, OTPs, or secrets)
async function sendAdminSecurityAlertEmail(title: string, details: Record<string, string>) {
  const to = adminState?.recoveryEmail || OWNER_EMAIL || PRIMARY_ADMIN_EMAILS[0];
  if (!isValidEmail(to)) return;
  const rows = Object.entries(details)
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 10px;color:#94a3b8;font-size:12px;">${escapeHtml(k)}</td><td style="padding:6px 10px;color:#f8fafc;font-size:12px;font-weight:bold;">${escapeHtml(v)}</td></tr>`,
    )
    .join('');
  await sendEmail({
    to,
    subject: `[NEXTRA AI Security Alert] ${title}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #d6b36a;">
        <p style="color:#d6b36a;font-size:11px;letter-spacing:1.5px;margin:0 0 6px;font-weight:bold;">NEXTRA AI SECURITY MONITOR</p>
        <h2 style="margin:0 0 12px;color:#ffffff;">${escapeHtml(title)}</h2>
        <table style="width:100%;border-collapse:collapse;background:#0b1530;border-radius:8px;overflow:hidden;">${rows}</table>
        <p style="color:#94a3b8;font-size:11px;margin-top:16px;">If this activity was not performed by you, revoke active sessions immediately from the Admin Security Panel.</p>
      </div>
    `,
  });
}

// Helper: Log email attempt honestly into Firestore emailLogs
async function logEmailRecord(record: {
  bookingRef: string;
  recipient: string;
  subject: string;
  status: 'sent' | 'queued_unconfigured' | 'failed';
  provider: string;
  error?: string;
}) {
  try {
    const { isFirebaseAdminConfigured, getAdminDb, FieldValue } = await import('./server/firebaseAdmin.js');
    if (!isFirebaseAdminConfigured()) return;
    const adminDb = getAdminDb() as Firestore;
    await adminDb.collection('emailLogs').add({
      bookingRef: record.bookingRef.slice(0, 40),
      recipient: record.recipient.slice(0, 160),
      subject: record.subject.slice(0, 200),
      status: record.status,
      provider: record.provider.slice(0, 40),
      ...(record.error ? { error: record.error.slice(0, 400) } : {}),
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch {
    // non-blocking
  }
}

// Helper: Send dual email notifications (Admin + User) with idempotency dedupe
async function sendDualEmailNotification(opts: {
  eventId: string;
  bookingRef: string;
  userEmail: string;
  userSubject: string;
  userHtml: string;
  adminSubject: string;
  adminHtml: string;
}) {
  const now = Date.now();
  // Cleanup stale dedupe entries older than 10 minutes
  for (const [k, ts] of recentEmailEvents.entries()) {
    if (now - ts > 10 * 60_000) recentEmailEvents.delete(k);
  }
  if (recentEmailEvents.has(opts.eventId)) {
    return { skippedDuplicate: true, admin: null, user: null };
  }
  recentEmailEvents.set(opts.eventId, now);

  const adminRecipient = OWNER_EMAIL || PRIMARY_ADMIN_EMAILS[0];
  const [adminResult, userResult] = await Promise.all([
    isValidEmail(adminRecipient)
      ? sendEmail({
          to: adminRecipient,
          subject: opts.adminSubject,
          html: opts.adminHtml,
          replyTo: isValidEmail(opts.userEmail) ? opts.userEmail : undefined,
        })
      : Promise.resolve(null),
    isValidEmail(opts.userEmail)
      ? sendEmail({
          to: opts.userEmail,
          subject: opts.userSubject,
          html: opts.userHtml,
          replyTo: adminRecipient,
        })
      : Promise.resolve(null),
  ]);

  if (adminResult) {
    void logEmailRecord({
      bookingRef: opts.bookingRef,
      recipient: adminRecipient,
      subject: opts.adminSubject,
      status: adminResult.status,
      provider: adminResult.provider,
      error: adminResult.error,
    });
  }
  if (userResult) {
    void logEmailRecord({
      bookingRef: opts.bookingRef,
      recipient: opts.userEmail,
      subject: opts.userSubject,
      status: userResult.status,
      provider: userResult.provider,
      error: userResult.error,
    });
  }
  return { skippedDuplicate: false, admin: adminResult, user: userResult };
}

// Helper: Create persistent user notification respecting user preferences (Security/Account locked ON)
async function createUserNotification(opts: {
  userId: string;
  category: NotificationCategory;
  title: string;
  message: string;
  bookingRef?: string;
  priority?: 'normal' | 'high' | 'critical';
}) {
  if (!opts.userId) return;
  try {
    const { isFirebaseAdminConfigured, getAdminDb, FieldValue } = await import('./server/firebaseAdmin.js');
    if (!isFirebaseAdminConfigured()) return;
    const adminDb = getAdminDb() as Firestore;
    if (opts.category !== 'Security' && opts.category !== 'Account') {
      const prefSnap = await adminDb.collection('notificationPreferences').doc(opts.userId).get();
      if (prefSnap.exists) {
        const p = prefSnap.data() || {};
        if (opts.category === 'Booking' && p.bookingAlerts === false) return;
        if (opts.category === 'Website' && p.websiteAlerts === false) return;
        if (opts.category === 'Admin Message' && p.messageAlerts === false) return;
        if (opts.category === 'System' && p.systemAlerts === false) return;
      }
    }
    await adminDb.collection('userNotifications').add({
      userId: opts.userId,
      category: opts.category,
      title: opts.title.slice(0, 140),
      message: opts.message.slice(0, 800),
      ...(opts.bookingRef ? { bookingRef: opts.bookingRef.slice(0, 40) } : {}),
      read: false,
      priority: opts.priority || 'normal',
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch {
    // non-blocking
  }
}

app.get('/api/admin/status', (req, res) => {
  const sess = getAuthenticatedAdminSession(req);
  res.json({
    initialized: Boolean(adminState),
    email: adminState?.email || PRIMARY_ADMIN_EMAILS[0],
    allowedEmails: PRIMARY_ADMIN_EMAILS,
    recoveryEmail: adminState?.recoveryEmail || PRIMARY_ADMIN_EMAILS[0],
    forcePasswordChange: Boolean(sess?.mustChangePassword ?? adminState?.forcePasswordChange),
    envConfigured: Boolean(adminState?.initializedFromEnv),
    authenticated: Boolean(sess),
    lockdownActive: Boolean(adminState?.lockdownActive),
    currentSessionEmail: sess?.email || null,
    currentSessionRole: sess?.role || null,
  });
});

app.post('/api/admin/setup', (req, res) => {
  const clientIp = getClientIp(req);
  if (!checkRateLimit(`admin-setup:${clientIp}`, 6, 60_000)) {
    res.status(429).json({ error: 'Too many setup attempts. Please wait a minute.' });
    return;
  }
  if (adminState) {
    res.status(409).json({ error: 'Admin password is already initialized. Please sign in or use Forgot Password.' });
    return;
  }
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const recoveryEmail = String(req.body?.recoveryEmail || PRIMARY_ADMIN_EMAILS[0]).trim().toLowerCase();

  if (!ALLOWED_OWNER_EMAILS.has(email)) {
    res.status(403).json({ error: `Initial setup is restricted to authorized admin emails (${PRIMARY_ADMIN_EMAILS.join(', ')}).` });
    return;
  }
  if (!isValidEmail(recoveryEmail)) {
    res.status(400).json({ error: 'Please provide a valid recovery email address.' });
    return;
  }
  const strength = evaluatePasswordStrength(password, 12);
  if (!strength.valid) {
    res.status(400).json({ error: strength.errors[0] || 'Password must be at least 12 characters with upper, lower, number, and symbol.' });
    return;
  }

  const { salt, hash } = hashPassword(password);
  const nowIso = new Date().toISOString();
  adminState = {
    email,
    recoveryEmail,
    salt,
    passwordHash: hash,
    passwordHistory: [{ salt, hash, changedAt: nowIso }],
    forcePasswordChange: false,
    initializedFromEnv: false,
    failedAttempts: 0,
    lockoutUntil: 0,
    lockdownActive: false,
    loginHistory: [],
    securityEvents: [],
    roleAssignments: { ...DEFAULT_ROLE_ASSIGNMENTS },
    updatedAt: nowIso,
  };

  // Setup already sets a fresh strong password, so this initial claim session is unlocked
  const { token, session } = createAdminSession(email, req.headers['user-agent'] || '', false);
  recordSecurityEvent({
    type: 'password_changed',
    severity: 'info',
    actor: email,
    device: session.loginDevice,
    ip: clientIp,
    detail: 'Initial owner password configured securely.',
  });
  void writeAuditLog('admin_setup', email, email, 'Initial admin credential initialized.');
  res.json({
    ok: true,
    token,
    email,
    recoveryEmail,
    role: session.role,
    loginDevice: session.loginDevice,
    forcePasswordChange: false,
    session,
  });
});

app.post('/api/admin/login', (req, res) => {
  const clientIp = getClientIp(req);
  if (!checkRateLimit(`admin-login:${clientIp}`, 12, 60_000)) {
    res.status(429).json({ error: 'Too many login attempts. Please wait a minute before trying again.' });
    return;
  }
  if (!adminState) {
    res.status(400).json({ error: 'Owner password is not initialized yet. Complete first-time owner setup or use Google Sign-In.' });
    return;
  }
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const device = describeUserAgent(String(req.headers['user-agent'] || ''));

  if (adminState.lockoutUntil > Date.now()) {
    const waitSec = Math.ceil((adminState.lockoutUntil - Date.now()) / 1000);
    adminState.loginHistory.unshift({
      id: crypto.randomBytes(5).toString('hex'),
      email,
      device,
      ip: clientIp,
      outcome: 'blocked_lockout',
      at: new Date().toISOString(),
    });
    if (adminState.loginHistory.length > 40) adminState.loginHistory.length = 40;
    res.status(423).json({
      error: `Account temporarily locked after repeated failed attempts. Retry in ${waitSec} seconds.`,
    });
    return;
  }

  const emailMatches = email === adminState.email || PRIMARY_ADMIN_EMAILS.includes(email);
  const passMatches = verifyPassword(password, adminState.salt, adminState.passwordHash);
  if (!emailMatches || !passMatches) {
    adminState.failedAttempts += 1;
    adminState.loginHistory.unshift({
      id: crypto.randomBytes(5).toString('hex'),
      email,
      device,
      ip: clientIp,
      outcome: 'failed',
      at: new Date().toISOString(),
    });
    if (adminState.loginHistory.length > 40) adminState.loginHistory.length = 40;

    if (adminState.failedAttempts >= 5) {
      adminState.lockoutUntil = Date.now() + 5 * 60_000; // 5 minute lockout
      recordSecurityEvent({
        type: 'login_lockout',
        severity: 'critical',
        actor: email || 'unknown',
        device,
        ip: clientIp,
        detail: '5 consecutive failed admin logins triggered a 5-minute security lockout.',
      });
      void sendAdminSecurityAlertEmail('Admin Account Temporarily Locked', {
        Event: 'Brute-force protection lockout (5 failed attempts)',
        Email: email || 'unknown',
        Device: device,
        IP: clientIp,
        Time: new Date().toISOString(),
      });
    } else {
      recordSecurityEvent({
        type: 'login_failed',
        severity: 'warning',
        actor: email || 'unknown',
        device,
        ip: clientIp,
        detail: `Failed admin sign-in attempt (${adminState.failedAttempts}/5).`,
      });
    }
    res.status(401).json({ error: 'Invalid admin email or password.' });
    return;
  }

  // Successful credentials check -> Reset failures, enforce MANDATORY password change on EVERY login
  adminState.failedAttempts = 0;
  adminState.lockoutUntil = 0;
  adminState.forcePasswordChange = true;
  adminState.loginHistory.unshift({
    id: crypto.randomBytes(5).toString('hex'),
    email,
    device,
    ip: clientIp,
    outcome: 'success',
    at: new Date().toISOString(),
  });
  if (adminState.loginHistory.length > 40) adminState.loginHistory.length = 40;

  const { token, session } = createAdminSession(email, req.headers['user-agent'] || '', true);
  recordSecurityEvent({
    type: 'login_success',
    severity: 'info',
    actor: email,
    device,
    ip: clientIp,
    detail: 'Admin credentials verified. Mandatory password change required before dashboard unlock.',
  });
  void writeAuditLog('admin_login_pending_password_change', email, email, `Device: ${device} · IP: ${clientIp}`);
  void sendAdminSecurityAlertEmail('New Admin Sign-In Detected', {
    Account: email,
    Role: session.role,
    Device: device,
    IP: clientIp,
    Status: 'Mandatory password change required to unlock dashboard',
    Time: new Date().toISOString(),
  });

  res.json({
    ok: true,
    token,
    email,
    recoveryEmail: adminState.recoveryEmail,
    role: session.role,
    loginDevice: session.loginDevice,
    forcePasswordChange: true,
    session,
  });
});

app.post('/api/admin/logout', (req, res) => {
  const sess = getAuthenticatedAdminSession(req);
  if (sess) {
    adminSessions.delete(sess.tokenHash);
    void writeAuditLog('admin_logout', sess.email, sess.email, `Session ${sess.id} signed out.`);
  }
  res.json({ ok: true });
});

// Backend-enforced Mandatory Password Change (unlocks session on every login)
app.post('/api/admin/mandatory-password-change', (req, res) => {
  const sess = getAuthenticatedAdminSession(req);
  if (!sess || !adminState) {
    res.status(401).json({ ok: false, error: 'Admin authentication required.' });
    return;
  }
  const clientIp = getClientIp(req);
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  const confirmPassword = String(req.body?.confirmPassword || '');

  if (!verifyPassword(currentPassword, adminState.salt, adminState.passwordHash)) {
    recordSecurityEvent({
      type: 'login_failed',
      severity: 'warning',
      actor: sess.email,
      device: sess.loginDevice,
      ip: clientIp,
      detail: 'Mandatory password change rejected: current password incorrect.',
    });
    res.status(403).json({ ok: false, error: 'Current password is incorrect.' });
    return;
  }
  if (newPassword !== confirmPassword) {
    res.status(400).json({ ok: false, error: 'New password and confirm password do not match.' });
    return;
  }
  const strength = evaluatePasswordStrength(newPassword, 12);
  if (!strength.valid) {
    res.status(400).json({ ok: false, error: strength.errors.join(' ') });
    return;
  }
  // Check reuse against current password and last 5 passwords in history
  const history = adminState.passwordHistory || [];
  const reused =
    verifyPassword(newPassword, adminState.salt, adminState.passwordHash) ||
    history.some((h) => verifyPassword(newPassword, h.salt, h.hash));
  if (reused) {
    res.status(400).json({
      ok: false,
      error: 'You cannot reuse your current password or any of your last 5 passwords. Choose a fresh strong password.',
    });
    return;
  }

  const { salt, hash } = hashPassword(newPassword);
  const nowIso = new Date().toISOString();
  adminState.salt = salt;
  adminState.passwordHash = hash;
  adminState.passwordHistory = [{ salt, hash, changedAt: nowIso }, ...history].slice(0, 5);
  adminState.forcePasswordChange = false;
  adminState.updatedAt = nowIso;

  // Unlock ONLY the current session and revoke all other active sessions
  sess.mustChangePassword = false;
  for (const [key] of adminSessions.entries()) {
    if (key !== sess.tokenHash) adminSessions.delete(key);
  }

  recordSecurityEvent({
    type: 'password_changed',
    severity: 'info',
    actor: sess.email,
    device: sess.loginDevice,
    ip: clientIp,
    detail: 'Mandatory password rotation completed. Other sessions revoked.',
  });
  void writeAuditLog('mandatory_password_changed', sess.email, sess.email, 'Session unlocked; other sessions revoked.');
  void sendAdminSecurityAlertEmail('Admin Password Rotated Successfully', {
    Account: sess.email,
    Device: sess.loginDevice,
    IP: clientIp,
    Sessions: 'All other active sessions were revoked automatically',
    Time: nowIso,
  });

  res.json({
    ok: true,
    email: sess.email,
    recoveryEmail: adminState.recoveryEmail,
    role: sess.role,
    forcePasswordChange: false,
  });
});

app.get('/api/admin/sessions', (req, res) => {
  const sess = getAuthenticatedAdminSession(req);
  if (!sess) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const now = Date.now();
  const list = Array.from(adminSessions.values())
    .filter((s) => s.expiresAt > now)
    .map((s) => ({
      id: s.id,
      email: s.email,
      role: s.role,
      userAgent: s.userAgent,
      loginDevice: s.loginDevice,
      mustChangePassword: s.mustChangePassword,
      createdAt: s.createdAt,
      lastSeenAt: s.lastSeenAt,
      isCurrent: s.tokenHash === sess.tokenHash,
    }));
  res.json({ ok: true, sessions: list });
});

app.post('/api/admin/sessions/revoke', (req, res) => {
  const sess = getAuthenticatedAdminSession(req);
  if (!sess) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  if (sess.mustChangePassword) {
    res.status(403).json({ ok: false, code: 'password-change-required', error: 'Change your password first to manage sessions.' });
    return;
  }
  const targetId = String(req.body?.sessionId || '');
  let revokedCount = 0;
  if (targetId === 'others') {
    for (const [key] of adminSessions.entries()) {
      if (key !== sess.tokenHash) {
        adminSessions.delete(key);
        revokedCount += 1;
      }
    }
  } else {
    for (const [key, s] of adminSessions.entries()) {
      if (s.id === targetId && key !== sess.tokenHash) {
        adminSessions.delete(key);
        revokedCount += 1;
      }
    }
  }
  if (revokedCount > 0) {
    recordSecurityEvent({
      type: 'session_revoked',
      severity: 'info',
      actor: sess.email,
      device: sess.loginDevice,
      ip: getClientIp(req),
      detail: `Revoked ${revokedCount} active admin session(s).`,
    });
    void writeAuditLog('session_revoked', sess.email, targetId, `Revoked ${revokedCount} session(s).`);
  }
  res.json({ ok: true, revokedCount });
});

app.post('/api/admin/change-credentials', (req, res) => {
  const sess = getAuthenticatedAdminSession(req);
  if (!sess || !adminState) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const currentPassword = String(req.body?.currentPassword || '');
  if (!verifyPassword(currentPassword, adminState.salt, adminState.passwordHash)) {
    res.status(403).json({ error: 'Current password is incorrect.' });
    return;
  }

  const newEmail = req.body?.newEmail ? String(req.body.newEmail).trim().toLowerCase() : adminState.email;
  const newRecovery = req.body?.recoveryEmail ? String(req.body.recoveryEmail).trim().toLowerCase() : adminState.recoveryEmail;
  const newPassword = req.body?.newPassword ? String(req.body.newPassword) : '';

  if (!isValidEmail(newEmail) || !isValidEmail(newRecovery)) {
    res.status(400).json({ error: 'Please provide valid email addresses.' });
    return;
  }
  if (newPassword) {
    const strength = evaluatePasswordStrength(newPassword, 12);
    if (!strength.valid) {
      res.status(400).json({ error: strength.errors.join(' ') });
      return;
    }
    const history = adminState.passwordHistory || [];
    const reused =
      verifyPassword(newPassword, adminState.salt, adminState.passwordHash) ||
      history.some((h) => verifyPassword(newPassword, h.salt, h.hash));
    if (reused) {
      res.status(400).json({ error: 'Choose a password not used in your last 5 passwords.' });
      return;
    }
    const { salt, hash } = hashPassword(newPassword);
    const nowIso = new Date().toISOString();
    adminState.salt = salt;
    adminState.passwordHash = hash;
    adminState.passwordHistory = [{ salt, hash, changedAt: nowIso }, ...history].slice(0, 5);
    adminState.forcePasswordChange = false;
    sess.mustChangePassword = false;
    recordSecurityEvent({
      type: 'password_changed',
      severity: 'info',
      actor: sess.email,
      device: sess.loginDevice,
      ip: getClientIp(req),
      detail: 'Admin credentials updated.',
    });
    void sendAdminSecurityAlertEmail('Admin Credentials Updated', {
      Account: newEmail,
      Recovery: newRecovery,
      Device: sess.loginDevice,
      Time: nowIso,
    });
  }

  adminState.email = newEmail;
  adminState.recoveryEmail = newRecovery;
  adminState.updatedAt = new Date().toISOString();
  sess.email = newEmail;

  res.json({
    ok: true,
    email: adminState.email,
    recoveryEmail: adminState.recoveryEmail,
    forcePasswordChange: sess.mustChangePassword,
  });
});

app.post('/api/admin/forgot-password', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`admin-forgot:${clientIp}`, 5, 60_000)) {
    res.status(429).json({ error: 'Please wait a minute before requesting another reset code.' });
    return;
  }
  if (!adminState) {
    res.status(400).json({ error: 'No custom admin password is set yet.' });
    return;
  }
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (email !== adminState.email && email !== adminState.recoveryEmail && !PRIMARY_ADMIN_EMAILS.includes(email)) {
    // Constant generic response to avoid disclosing account existence
    res.json({ ok: true, message: 'If that address matches the owner account, a reset code has been dispatched.' });
    return;
  }

  const code = crypto.randomInt(100000, 999999).toString();
  pendingReset = {
    codeHash: sha256Hex(code),
    expiresAt: Date.now() + 15 * 60 * 1000,
    attempts: 0,
  };

  const result = await sendEmail({
    to: email,
    subject: 'NEXTRA AI Admin Password Reset Code',
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #d6b36a;">
        <h2 style="margin:0 0 12px;color:#ffffff;">Admin Password Reset</h2>
        <p style="color:#cbd5e1;font-size:14px;">Use this one-time verification code within 15 minutes to reset your NEXTRA AI Admin Console password:</p>
        <p style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#4da6ff;margin:18px 0;">${code}</p>
        <p style="color:#94a3b8;font-size:12px;">If you did not request this reset, you can safely ignore this email.</p>
      </div>
    `,
  });

  if (!result.delivered) {
    res.status(503).json({
      error: 'Email delivery could not send the reset code right now. Verify email credentials or sign in via Google Owner Account.',
    });
    return;
  }

  res.json({ ok: true, message: 'If that address matches the owner account, a reset code has been dispatched.' });
});

app.post('/api/admin/reset-password', (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`admin-reset:${clientIp}`, 8, 60_000)) {
    res.status(429).json({ error: 'Too many reset attempts.' });
    return;
  }
  if (!adminState || !pendingReset) {
    res.status(400).json({ error: 'No active reset request found. Request a new code first.' });
    return;
  }
  if (pendingReset.expiresAt <= Date.now()) {
    pendingReset = null;
    res.status(400).json({ error: 'Reset code has expired. Please request a new code.' });
    return;
  }
  if (pendingReset.attempts >= 5) {
    pendingReset = null;
    res.status(429).json({ error: 'Too many invalid attempts. Please request a new reset code.' });
    return;
  }

  const code = String(req.body?.code || '').trim();
  const newPassword = String(req.body?.newPassword || '');
  if (newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    return;
  }

  const candidate = Buffer.from(sha256Hex(code), 'hex');
  const expected = Buffer.from(pendingReset.codeHash, 'hex');
  if (candidate.length !== expected.length || !crypto.timingSafeEqual(candidate, expected)) {
    pendingReset.attempts += 1;
    res.status(401).json({ error: 'Invalid verification code.' });
    return;
  }

  const { salt, hash } = hashPassword(newPassword);
  adminState.salt = salt;
  adminState.passwordHash = hash;
  adminState.forcePasswordChange = false;
  adminState.updatedAt = new Date().toISOString();
  pendingReset = null;
  adminSessions.clear();

  res.json({ ok: true, message: 'Password reset successfully. Please sign in with your new password.' });
});

// ==================================================
// NEXTRA AI CHATBOT — Fast FAQ cache + SSE Streaming Gemini
// ==================================================
app.post('/api/chat', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`chat:${clientIp}`, 30, 60_000)) {
    res.status(429).json({ error: 'Please wait a moment before sending another message.' });
    return;
  }

  const body = req.body ?? {};
  const userMessage = String(body.message || '').trim().slice(0, 1200);
  if (!userMessage) {
    res.status(400).json({ error: 'Please type a question first.' });
    return;
  }

  const wantsStream = body.stream !== false && String(req.headers.accept || '').includes('text/event-stream');

  const instantReply = getInstantFaqReply(userMessage);
  if (instantReply) {
    if (wantsStream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      res.write(`data: ${JSON.stringify({ delta: instantReply, source: 'faq' })}\n\n`);
      res.write(`data: ${JSON.stringify({ done: true, reply: instantReply, source: 'faq' })}\n\n`);
      res.end();
      return;
    }
    res.json({ ok: true, reply: instantReply, source: 'faq' });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      configured: false,
      error: 'AI Assistant is temporarily unavailable. Contact Kishan Kumar on WhatsApp (+91 7408091597) or Call for direct support.',
    });
    return;
  }

  const history = Array.isArray(body.history)
    ? (body.history as unknown[])
        .filter((h: unknown): h is { role: string; text: string } =>
          typeof h === 'object' && h !== null && 'role' in h && 'text' in h,
        )
        .slice(-5)
        .map((h: { role: string; text: string }) => `${h.role === 'assistant' ? 'Assistant' : 'User'}: ${String(h.text).slice(0, 420)}`)
        .join('\n')
    : '';

  const fullInput = history
    ? `Recent conversation:\n${history}\n\nLatest user message (reply in the exact same language):\n${userMessage}`
    : `User message (reply in the exact same language):\n${userMessage}`;

  // Use gemini-3.5-flash-lite for fast, reliable conversational streaming
  const CHAT_MODEL = 'gemini-3.5-flash-lite';
  const UPSTREAM_TIMEOUT_MS = 22_000;

  const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T> =>
    Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        const timer = setTimeout(() => reject(new Error('UPSTREAM_TIMEOUT')), ms);
        promise.finally(() => clearTimeout(timer)).catch(() => clearTimeout(timer));
      }),
    ]);

  if (wantsStream) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    try {
      const stream = await withTimeout(
        ai.interactions.create({
          model: CHAT_MODEL,
          input: fullInput,
          system_instruction: NEXTRA_SYSTEM_INSTRUCTION,
          generation_config: { thinking_level: 'minimal' },
          stream: true,
          store: false,
        }),
        UPSTREAM_TIMEOUT_MS,
      );

      let fullText = '';
      for await (const event of stream) {
        if (closed) break;
        if (
          event.event_type === 'step.delta' &&
          event.delta &&
          event.delta.type === 'text' &&
          typeof event.delta.text === 'string' &&
          event.delta.text.length > 0
        ) {
          fullText += event.delta.text;
          res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
        }
      }

      if (!closed) {
        if (!fullText.trim()) {
          // One non-stream retry if stream produced zero text deltas
          const retryInteraction = await withTimeout(
            ai.interactions.create({
              model: CHAT_MODEL,
              input: fullInput,
              system_instruction: NEXTRA_SYSTEM_INSTRUCTION,
              generation_config: { thinking_level: 'minimal' },
              store: false,
            }),
            15_000,
          );
          const retryText = retryInteraction.output_text?.trim() || '';
          if (retryText) {
            res.write(`data: ${JSON.stringify({ delta: retryText })}\n\n`);
            res.write(`data: ${JSON.stringify({ done: true, reply: retryText, source: 'gemini' })}\n\n`);
          } else {
            res.write(`data: ${JSON.stringify({ error: 'The assistant returned an empty response. Please try again or reach out on WhatsApp (+91 7408091597).' })}\n\n`);
          }
        } else {
          res.write(`data: ${JSON.stringify({ done: true, reply: fullText.trim(), source: 'gemini' })}\n\n`);
        }
        res.end();
      }
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upstream AI error';
      console.error('[chat stream] Gemini error:', msg);
      if (!closed) {
        const userError = msg.includes('429')
          ? 'AI usage limit reached right now. Please try again shortly or message Kishan Kumar on WhatsApp (+91 7408091597).'
          : msg === 'UPSTREAM_TIMEOUT'
            ? 'The AI service took too long to respond. Please retry or message Kishan Kumar on WhatsApp (+91 7408091597).'
            : 'Unable to reach AI Assistant right now. Please retry or contact Kishan Kumar on WhatsApp (+91 7408091597).';
        res.write(`data: ${JSON.stringify({ error: userError })}\n\n`);
        res.end();
      }
      return;
    }
  }

  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: CHAT_MODEL,
        input: fullInput,
        system_instruction: NEXTRA_SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'minimal' },
        store: false,
      }),
      UPSTREAM_TIMEOUT_MS,
    );

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({
        configured: true,
        error: 'The assistant returned an empty response. Please try again or reach out on WhatsApp.',
      });
      return;
    }

    res.json({ ok: true, reply, source: 'gemini' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Upstream AI error';
    console.error('[chat] Gemini error:', msg);
    res.status(502).json({
      configured: true,
      error: msg.includes('429')
        ? 'AI usage limit reached right now. Please try again shortly or message Kishan Kumar on WhatsApp.'
        : msg === 'UPSTREAM_TIMEOUT'
          ? 'The AI service took too long to respond. Please try again shortly or message Kishan Kumar on WhatsApp.'
          : 'Unable to reach AI Assistant right now. Please use quick guidance or contact Kishan Kumar directly.',
    });
  }
});

// ==================================================
// REAL INDIAN FEMALE AI VOICE (Gemini 3.8 TTS)
// Returns playable audio/wav bytes generated server-side on v1beta.
// Uses gemini-3.8-flash-lite-tts primarily (recommended low-latency default)
// with in-memory clip caching and per-model 429 cooldown so quota errors
// surface immediately instead of stalling into TTS_TIMEOUT.
// ==================================================
type TtsModel = 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts';

interface CachedTtsClip {
  audioBase64: string;
  mimeType: string;
  voice: string;
  language: 'hi-IN' | 'en-IN';
  model: TtsModel;
  cachedAt: number;
}

const TTS_CACHE_MAX = 50;
const TTS_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const ttsCache = new Map<string, CachedTtsClip>();
const ttsModelCooldownUntil = new Map<TtsModel, number>();
let lastQuotaWarnAt = 0;

function isGeminiRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { status?: number; code?: string | number; message?: string };
  if (e.status === 429 || e.code === 429 || e.code === 'too_many_requests' || e.code === 'RESOURCE_EXHAUSTED') {
    return true;
  }
  const msg = String(e.message || '');
  return /\b429\b|rate\s*limit|too_many_requests|resource_exhausted|quota/i.test(msg);
}

function isGeminiAuthError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { status?: number; code?: string | number; message?: string };
  if (e.status === 401 || e.status === 403) return true;
  const msg = String(e.message || '');
  return /API_KEY_INVALID|PERMISSION_DENIED|\b403\b|\b401\b/i.test(msg);
}

function parseRetryCooldownMs(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err || '');
  const m = msg.match(/retry in\s*(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?/i);
  if (m && (m[1] || m[2] || m[3])) {
    const secs = Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
    if (secs > 0) {
      // Cap cooldown at 5 min so upgrading the API key recovers quickly without restart
      return Math.min(Math.max(secs * 1000, 60_000), 5 * 60_000);
    }
  }
  return 2 * 60_000;
}

function getCachedTts(key: string): CachedTtsClip | null {
  const hit = ttsCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.cachedAt > TTS_CACHE_TTL_MS) {
    ttsCache.delete(key);
    return null;
  }
  return hit;
}

function setCachedTts(key: string, clip: CachedTtsClip) {
  if (ttsCache.size >= TTS_CACHE_MAX) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, clip);
}

async function synthesizeWithModel(
  audioAi: GoogleGenAI,
  model: TtsModel,
  cleaned: string,
  style: string,
  language: 'hi-IN' | 'en-IN',
  timeoutMs: number,
) {
  return await audioAi.interactions.create(
    {
      model,
      input: [
        {
          type: 'text',
          text: cleaned,
          annotations: [
            {
              type: 'speech_metadata',
              style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language,
            voice: 'Kore',
          },
        ],
      },
      store: false,
    },
    { maxRetries: 0, timeout: timeoutMs },
  );
}

app.post('/api/tts', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`tts:${clientIp}`, 25, 60_000)) {
    res.status(429).json({
      code: 'TTS_RATE_LIMIT',
      fallback: 'browser_speech',
      error: 'Too many voice requests. Using browser voice for a moment.',
    });
    return;
  }

  const audioAi = getAudioAiClient();
  if (!audioAi) {
    res.status(503).json({
      code: 'TTS_UNCONFIGURED',
      fallback: 'browser_speech',
      error: 'AI Voice service is not configured right now.',
    });
    return;
  }

  const rawText = String(req.body?.text || '');
  // Strip any action tags, markdown symbols, URLs, and extra whitespace for natural speech
  const cleaned = rawText
    .replace(/\[\[ACTION:[\s\S]*?\]\]/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_#`~>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 420);

  if (!cleaned) {
    res.status(400).json({ error: 'No speakable text provided.' });
    return;
  }

  const hasDevanagari = /[\u0900-\u097F]/.test(cleaned);
  const looksHinglish = /\b(hai|hain|hoon|aap|aapki|aapke|kar|sakti|deti|mein|ke|ki|ka|aur|nahi|ji|namaste|bataiye|shukriya|dikhana|dikha|khol|chahiye|banane|website)\b/i.test(cleaned);
  const language: 'hi-IN' | 'en-IN' = hasDevanagari || looksHinglish ? 'hi-IN' : 'en-IN';
  const style = language === 'hi-IN'
    ? 'Warm Indian female voice, clear Hindi and Hinglish'
    : 'Warm Indian female voice, clear natural Indian English';

  // Return cached audio instantly so repeated listens never consume daily quota
  const cacheKey = `${language}:${cleaned}`;
  const cached = getCachedTts(cacheKey);
  if (cached) {
    res.json({
      ok: true,
      audioBase64: cached.audioBase64,
      mimeType: cached.mimeType,
      voice: cached.voice,
      language: cached.language,
      cached: true,
    });
    return;
  }

  const now = Date.now();
  const candidates: TtsModel[] = (['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as TtsModel[])
    .filter((m) => (ttsModelCooldownUntil.get(m) || 0) <= now);

  if (candidates.length === 0) {
    const earliest = Math.min(...Array.from(ttsModelCooldownUntil.values()));
    const retryAfterSeconds = Math.max(10, Math.ceil((earliest - now) / 1000));
    res.status(429).json({
      code: 'TTS_QUOTA',
      fallback: 'browser_speech',
      retryAfterSeconds,
      error: 'Gemini TTS free-tier daily quota reached. Playing with browser voice instead.',
    });
    return;
  }

  try {
    let interaction = null;
    let usedModel: TtsModel = candidates[0];
    let lastErr: unknown = null;

    for (let i = 0; i < candidates.length; i++) {
      const model = candidates[i];
      usedModel = model;
      try {
        interaction = await synthesizeWithModel(audioAi, model, cleaned, style, language, 18_000);
        ttsModelCooldownUntil.delete(model);
        break;
      } catch (err) {
        lastErr = err;
        if (isGeminiRateLimitError(err)) {
          ttsModelCooldownUntil.set(model, Date.now() + parseRetryCooldownMs(err));
          if (Date.now() - lastQuotaWarnAt > 60_000) {
            lastQuotaWarnAt = Date.now();
            console.warn(`[tts] ${model} quota/rate-limit reached; cooling down.`);
          }
          continue;
        }
        if (isGeminiAuthError(err)) {
          throw err;
        }
        const msg = err instanceof Error ? err.message : String(err);
        if (i < candidates.length - 1) {
          console.warn(`[tts] Primary ${model} failed, trying fallback: ${msg}`);
        }
      }
    }

    if (!interaction) {
      throw lastErr || new Error('TTS_UNAVAILABLE');
    }

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({
        code: 'TTS_EMPTY',
        fallback: 'browser_speech',
        error: 'Voice service returned empty audio. Playing with browser voice instead.',
      });
      return;
    }

    const mimeType = audio.mime_type || 'audio/wav';
    setCachedTts(cacheKey, {
      audioBase64: audio.data,
      mimeType,
      voice: 'Kore',
      language,
      model: usedModel,
      cachedAt: Date.now(),
    });

    res.json({
      ok: true,
      audioBase64: audio.data,
      mimeType,
      voice: 'Kore',
      language,
    });
  } catch (err) {
    if (isGeminiRateLimitError(err)) {
      res.status(429).json({
        code: 'TTS_QUOTA',
        fallback: 'browser_speech',
        error: 'Gemini TTS free-tier daily quota reached. Playing with browser voice instead.',
      });
      return;
    }
    const msg = err instanceof Error ? err.message : 'TTS error';
    console.warn('[tts] Gemini TTS unavailable:', msg);
    res.status(502).json({
      code: 'TTS_UNAVAILABLE',
      fallback: 'browser_speech',
      error: isGeminiAuthError(err)
        ? 'Gemini API key permission issue for TTS. Playing with browser voice instead.'
        : 'AI voice is temporarily busy. Playing with browser voice instead.',
    });
  }
});

// ==================================================
// BOOKING / CONTACT / STATUS / RETRY EMAILS
// Note: Spiritual greeting intentionally omitted from email headers
// to honor the single-greeting branding rule.
// ==================================================
function buildBookingEmails(body: Record<string, unknown>) {
  const bookingRef = String(body.bookingRef || '').trim();
  const customerName = String(body.customerName || body.fullName || '').trim();
  const customerEmail = String(body.customerEmail || body.email || '').trim();
  const customerPhone = String(body.mobile || body.phone || '').trim();
  const pages = Array.isArray(body.selectedPages) ? body.selectedPages.map(String).slice(0, 30) : [];
  const features = Array.isArray(body.selectedFeatures) ? body.selectedFeatures.map(String).slice(0, 50) : [];
  const sectionOrder = Array.isArray(body.sectionOrder) ? body.sectionOrder.map(String).slice(0, 15) : [];
  const fullAddress = [body.address, body.city, body.state, body.pinCode, body.country].filter(Boolean).map(String).join(', ');

  const ownerHtml = `
    <div style="font-family:Arial,sans-serif;max-width:660px;margin:0 auto;background:#050816;color:#f8fafc;padding:24px;border-radius:12px;border:1px solid #d6b36a;">
      <p style="color:#d6b36a;letter-spacing:1.5px;font-size:11px;margin:0 0 6px;font-weight:bold;">NEXTRA AI — THE NEXT GENERATION</p>
      <h2 style="margin:0 0 12px;color:#ffffff;">New Website Development Booking</h2>
      <p style="margin:0 0 16px;color:#94a3b8;">Reference: <strong style="color:#4da6ff;font-size:16px;">${escapeHtml(bookingRef)}</strong></p>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <tr><td style="padding:6px 0;color:#94a3b8;width:36%;">Customer</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(customerName)}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Email</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(customerEmail)}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Mobile / WhatsApp</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(customerPhone)} / ${escapeHtml(body.whatsapp || customerPhone)}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Full Address</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(fullAddress || 'Not provided')}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Website Name</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(body.websiteName)}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Business / Tagline</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(body.businessName || '—')} / ${escapeHtml(body.brandTagline || '—')}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Category</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(body.categoryName)}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Template</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(body.templateName)} (${escapeHtml(body.templateId)})</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Preferred Slot</td><td style="padding:6px 0;color:#d6b36a;font-weight:bold;">${escapeHtml(body.preferredDate)} at ${escapeHtml(body.preferredTime)} (${escapeHtml(body.timezone || 'Asia/Kolkata')})</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Estimated Duration</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(body.estimatedDaysMin)}–${escapeHtml(body.estimatedDaysMax)} days</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Theme &amp; Colors</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(body.themePref || 'dark')} · ${escapeHtml(body.primaryColor || '')} / ${escapeHtml(body.secondaryColor || '')}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Typography / Layout</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(body.typography || 'Default')} · ${escapeHtml(body.layoutStyle || 'Standard')} · Header: ${escapeHtml(body.headerStyle || 'Standard')} · Buttons: ${escapeHtml(body.buttonStyle || 'Rounded')}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Animation Level</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(body.animationLevel || 'balanced')}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Section Order</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(sectionOrder.join(' → ') || 'Default')}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Footer Note</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(body.footerNote || 'Default')}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Pages</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(pages.join(', ') || 'Standard')}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Features</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(features.join(', ') || 'Standard')}</td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Requirements</td><td style="padding:6px 0;color:#ffffff;">${escapeHtml(body.specialRequirements || 'None specified')}</td></tr>
      </table>
    </div>
  `;

  const customerHtml = `
    <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;background:#050816;color:#f8fafc;padding:24px;border-radius:12px;border:1px solid #d6b36a;">
      <p style="color:#d6b36a;letter-spacing:1.5px;font-size:11px;margin:0 0 6px;font-weight:bold;">NEXTRA AI — THE NEXT GENERATION</p>
      <h2 style="margin:0 0 12px;color:#ffffff;">Booking Confirmation</h2>
      <p style="color:#cbd5e1;">Dear ${escapeHtml(customerName)}, thank you for booking your website development slot with Kishan Kumar at NEXTRA AI.</p>
      <p style="font-size:18px;color:#4da6ff;font-weight:bold;margin:16px 0;">Reference: ${escapeHtml(bookingRef)}</p>
      <p style="color:#cbd5e1;font-size:14px;line-height:1.7;">
        <strong>Website:</strong> ${escapeHtml(body.websiteName)}<br/>
        <strong>Template:</strong> ${escapeHtml(body.templateName)}<br/>
        <strong>Scheduled Slot:</strong> ${escapeHtml(body.preferredDate)} at ${escapeHtml(body.preferredTime)} (${escapeHtml(body.timezone || 'Asia/Kolkata')})<br/>
        <strong>Initial Estimate:</strong> ${escapeHtml(body.estimatedDaysMin)}–${escapeHtml(body.estimatedDaysMax)} days (confirmed after scope review)<br/>
        <strong>Pages:</strong> ${escapeHtml(pages.join(', ') || 'Standard')}<br/>
        <strong>Features:</strong> ${escapeHtml(features.join(', ') || 'Standard')}
      </p>
      <p style="color:#94a3b8;font-size:13px;margin-top:20px;">Questions? Contact Kishan Kumar on WhatsApp: +91 7408091597 or reply to ${escapeHtml(OWNER_EMAIL)}.</p>
    </div>
  `;

  return { ownerHtml, customerHtml };
}

// ==================================================
// PDF & EXCEL GENERATION (pdfkit + exceljs)
// Single-greeting rule respected: no repeated greeting in PDFs/sheets.
// ==================================================
function safeText(value: unknown, fallback = '—', max = 400): string {
  const s = String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim();
  return s ? s.slice(0, max) : fallback;
}

function generateBookingConfirmationPdfBuffer(booking: Record<string, unknown>): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 42 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width;
    const contentW = pageW - 84;

    // Navy Header Band
    doc.rect(0, 0, pageW, 112).fill('#050816');
    doc.rect(0, 108, pageW, 4).fill('#D6B36A');

    doc.fillColor('#D6B36A').font('Helvetica-Bold').fontSize(9.5)
      .text('NEXTRA AI  —  THE NEXT GENERATION', 42, 30, { characterSpacing: 1.5 });
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(22)
      .text('Booking Confirmation Receipt', 42, 48);
    doc.fillColor('#94A3B8').font('Helvetica').fontSize(9.5)
      .text(`Generated: ${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC`, 42, 80);

    // Reference Highlight Box
    const ref = safeText(booking.bookingRef, 'NX-PENDING');
    doc.roundedRect(42, 130, contentW, 56, 8).fillAndStroke('#F3F6FC', '#168BFF');
    doc.fillColor('#475569').font('Helvetica-Bold').fontSize(8.5).text('REFERENCE NUMBER', 58, 142);
    doc.fillColor('#1769D2').font('Helvetica-Bold').fontSize(18).text(ref, 58, 156);

    const statusLabel = safeText(booking.status, 'Pending').toUpperCase();
    doc.fillColor('#475569').font('Helvetica-Bold').fontSize(8.5).text('CURRENT STATUS', pageW - 220, 142);
    doc.fillColor('#0B1530').font('Helvetica-Bold').fontSize(13).text(statusLabel, pageW - 220, 158);

    const drawSectionHeader = (title: string, y: number): number => {
      doc.fillColor('#0B1530').font('Helvetica-Bold').fontSize(11).text(title, 42, y);
      doc.moveTo(42, y + 16).lineTo(pageW - 42, y + 16).strokeColor('#D6B36A').lineWidth(1).stroke();
      return y + 26;
    };

    const drawRow = (label: string, value: string, y: number): number => {
      doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(9).text(label, 42, y, { width: 150 });
      const valHeight = doc.heightOfString(value, { width: contentW - 160 });
      doc.fillColor('#0F172A').font('Helvetica').fontSize(9.5).text(value, 198, y, { width: contentW - 160 });
      return y + Math.max(16, valHeight + 6);
    };

    let y = drawSectionHeader('1. Scheduled Slot & Delivery Estimate', 208);
    y = drawRow('Preferred Date & Time', `${safeText(booking.preferredDate)} at ${safeText(booking.preferredTime)} (${safeText(booking.timezone, 'Asia/Kolkata')})`, y);
    y = drawRow('Estimated Timeline', `${safeText(booking.estimatedDaysMin, '3')}–${safeText(booking.estimatedDaysMax, '5')} days (Target: ${safeText(booking.estimatedDeliveryDate, 'TBD after review')})`, y);
    y = drawRow('Project Progress', `${safeText(booking.projectProgress, '5')}%`, y);

    y = drawSectionHeader('2. Customer & Contact Details', y + 14);
    const fullAddress = [booking.address, booking.city, booking.state, booking.pinCode, booking.country]
      .filter(Boolean)
      .map((v) => String(v).trim())
      .join(', ');
    y = drawRow('Full Name', safeText(booking.customerName || booking.fullName), y);
    y = drawRow('Email Address', safeText(booking.customerEmail || booking.email), y);
    y = drawRow('Mobile / WhatsApp', `${safeText(booking.mobile || booking.phone)} / ${safeText(booking.whatsapp || booking.mobile || booking.phone)}`, y);
    y = drawRow('Address', safeText(fullAddress, 'Not provided'), y);

    y = drawSectionHeader('3. Website & Customization Specifications', y + 14);
    const pages = Array.isArray(booking.selectedPages) ? booking.selectedPages.map(String).slice(0, 30).join(', ') : 'Standard';
    const features = Array.isArray(booking.selectedFeatures) ? booking.selectedFeatures.map(String).slice(0, 50).join(', ') : 'Standard';
    y = drawRow('Website Name', safeText(booking.websiteName), y);
    y = drawRow('Business / Tagline', `${safeText(booking.businessName)} / ${safeText(booking.brandTagline)}`, y);
    y = drawRow('Industry Category', safeText(booking.categoryName), y);
    y = drawRow('Selected Design', `${safeText(booking.templateName)} (${safeText(booking.templateId)})`, y);
    y = drawRow('Theme & Palette', `${safeText(booking.themePref, 'dark')} · ${safeText(booking.primaryColor, '#168BFF')} / ${safeText(booking.secondaryColor, '#D6B36A')}`, y);
    y = drawRow('Typography & Layout', `${safeText(booking.typography, 'Default')} · ${safeText(booking.layoutStyle, 'Modern')}`, y);
    y = drawRow('Selected Pages', safeText(pages, 'Standard', 600), y);
    y = drawRow('Selected Features', safeText(features, 'Standard', 600), y);
    y = drawRow('Requirements', safeText(booking.specialRequirements, 'None specified', 700), y);
    if (booking.ownerNotes) {
      y = drawRow('Owner Notes', safeText(booking.ownerNotes, '', 400), y);
    }

    // Footer band
    const footerY = Math.max(y + 28, doc.page.height - 92);
    if (footerY > doc.page.height - 80) {
      doc.addPage();
    }
    const drawFootY = doc.page.height - 76;
    doc.rect(0, drawFootY, pageW, 76).fill('#0B1530');
    doc.fillColor('#D6B36A').font('Helvetica-Bold').fontSize(9)
      .text('NEXTRA AI — Owner: Kishan Kumar', 42, drawFootY + 18);
    doc.fillColor('#CBD5E1').font('Helvetica').fontSize(8.5)
      .text(`WhatsApp / Call: +91 7408091597   |   Email: ${OWNER_EMAIL}   |   Instagram: @nirankarpath`, 42, drawFootY + 34);
    doc.fillColor('#94A3B8').font('Helvetica').fontSize(7.5)
      .text('This receipt confirms your reservation request. Final development scope and schedule are confirmed after review.', 42, drawFootY + 50);

    doc.end();
  });
}

async function generateBookingsExcelBuffer(
  bookings: Array<Record<string, unknown>>,
  filterLabel: string,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'NEXTRA AI — THE NEXT GENERATION';
  wb.created = new Date();

  // Summary Sheet
  const summary = wb.addWorksheet('Summary');
  summary.columns = [
    { header: 'Metric', key: 'metric', width: 32 },
    { header: 'Value', key: 'value', width: 32 },
  ];
  summary.mergeCells('A1:B1');
  const titleCell = summary.getCell('A1');
  titleCell.value = 'NEXTRA AI — Bookings & Orders Summary';
  titleCell.font = { bold: true, size: 15, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF050816' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  summary.getRow(1).height = 34;

  const statusCounts = new Map<string, number>();
  const categoryCounts = new Map<string, number>();
  for (const bk of bookings) {
    const st = safeText(bk.status, 'Pending');
    statusCounts.set(st, (statusCounts.get(st) || 0) + 1);
    const cat = safeText(bk.categoryName, 'General');
    categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);
  }

  summary.addRow({ metric: 'Report Filter', value: safeText(filterLabel, 'All Bookings') });
  summary.addRow({ metric: 'Generated At (UTC)', value: new Date().toISOString().slice(0, 19).replace('T', ' ') });
  summary.addRow({ metric: 'Total Bookings / Orders', value: bookings.length });
  summary.addRow({});
  const shRow = summary.addRow({ metric: 'Status Breakdown', value: 'Count' });
  shRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  shRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B1530' } };
  });
  for (const [st, count] of statusCounts.entries()) {
    summary.addRow({ metric: st, value: count });
  }
  summary.addRow({});
  const chRow = summary.addRow({ metric: 'Top Categories', value: 'Count' });
  chRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  chRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B1530' } };
  });
  for (const [cat, count] of Array.from(categoryCounts.entries()).sort((a, b) => b[1] - a[1])) {
    summary.addRow({ metric: cat, value: count });
  }

  // Detailed Bookings Sheet
  const sheet = wb.addWorksheet('Bookings & Orders', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  sheet.columns = [
    { header: 'Booking Ref', key: 'bookingRef', width: 18 },
    { header: 'Order Date (UTC)', key: 'orderDate', width: 19 },
    { header: 'Customer Name', key: 'customerName', width: 22 },
    { header: 'Email', key: 'customerEmail', width: 28 },
    { header: 'Mobile', key: 'mobile', width: 16 },
    { header: 'WhatsApp', key: 'whatsapp', width: 16 },
    { header: 'City / State', key: 'location', width: 22 },
    { header: 'Website Name', key: 'websiteName', width: 24 },
    { header: 'Category', key: 'categoryName', width: 22 },
    { header: 'Demo ID', key: 'templateId', width: 12 },
    { header: 'Demo Name', key: 'templateName', width: 24 },
    { header: 'Booking Date', key: 'preferredDate', width: 14 },
    { header: 'Booking Time', key: 'preferredTime', width: 14 },
    { header: 'Timezone', key: 'timezone', width: 16 },
    { header: 'Est. Delivery', key: 'estimate', width: 16 },
    { header: 'Status', key: 'status', width: 18 },
    { header: 'Progress %', key: 'progress', width: 12 },
    { header: 'Features', key: 'features', width: 32 },
    { header: 'Reschedule Req', key: 'reschedule', width: 22 },
    { header: 'Cancellation Req', key: 'cancellation', width: 22 },
    { header: 'Owner Notes', key: 'ownerNotes', width: 28 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.height = 24;
  headerRow.font = { bold: true, color: { argb: 'FFD6B36A' }, size: 10 };
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF050816' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });

  bookings.forEach((bk, idx) => {
    const rawOrder = safeText(bk.createdAtIso || bk.preferredDate, '—');
    const orderDate = rawOrder.includes('T') ? rawOrder.slice(0, 19).replace('T', ' ') : rawOrder;
    const features = Array.isArray(bk.selectedFeatures) ? bk.selectedFeatures.map(String).join(', ') : '';
    const row = sheet.addRow({
      bookingRef: safeText(bk.bookingRef),
      orderDate,
      customerName: safeText(bk.customerName || bk.fullName),
      customerEmail: safeText(bk.customerEmail || bk.email),
      mobile: safeText(bk.mobile || bk.phone),
      whatsapp: safeText(bk.whatsapp || bk.mobile || bk.phone),
      location: [bk.city, bk.state, bk.country].filter(Boolean).map(String).join(', ') || '—',
      websiteName: safeText(bk.websiteName),
      categoryName: safeText(bk.categoryName),
      templateId: safeText(bk.templateId),
      templateName: safeText(bk.templateName),
      preferredDate: safeText(bk.preferredDate),
      preferredTime: safeText(bk.preferredTime),
      timezone: safeText(bk.timezone, 'Asia/Kolkata'),
      estimate: `${safeText(bk.estimatedDaysMin, '3')}–${safeText(bk.estimatedDaysMax, '5')}d`,
      status: safeText(bk.status, 'Pending'),
      progress: Number(bk.projectProgress ?? 0),
      features: safeText(features, 'Standard', 600),
      reschedule: bk.rescheduleRequestedDate ? `${safeText(bk.rescheduleRequestedDate)} ${safeText(bk.rescheduleRequestedTime, '')}` : '—',
      cancellation: safeText(bk.cancellationReason, '—'),
      ownerNotes: safeText(bk.ownerNotes, '—'),
    });
    if (idx % 2 === 1) {
      row.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F6FC' } };
      });
    }
  });

  const arrayBuf = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuf);
}

function generateBookingsReportPdfBuffer(
  bookings: Array<Record<string, unknown>>,
  filterLabel: string,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 32 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width;
    const cols = [
      { label: 'Ref', width: 92 },
      { label: 'Customer', width: 112 },
      { label: 'Website / Demo', width: 146 },
      { label: 'Category', width: 100 },
      { label: 'Slot Date & Time', width: 112 },
      { label: 'Order Date', width: 78 },
      { label: 'Status', width: 78 },
      { label: 'Prog.', width: 42 },
    ];

    const drawHeader = () => {
      doc.rect(0, 0, pageW, 74).fill('#050816');
      doc.rect(0, 71, pageW, 3).fill('#D6B36A');
      doc.fillColor('#D6B36A').font('Helvetica-Bold').fontSize(8.5)
        .text('NEXTRA AI — THE NEXT GENERATION', 32, 18, { characterSpacing: 1.2 });
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(16)
        .text('Bookings & Orders Report', 32, 32);
      doc.fillColor('#CBD5E1').font('Helvetica').fontSize(8.5)
        .text(`Filter: ${safeText(filterLabel, 'All Bookings')}   |   Total: ${bookings.length}   |   Generated: ${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC`, 32, 54);
    };

    const drawTableHead = (y: number): number => {
      doc.rect(32, y, pageW - 64, 22).fill('#0B1530');
      let x = 36;
      doc.fillColor('#D6B36A').font('Helvetica-Bold').fontSize(8);
      for (const c of cols) {
        doc.text(c.label, x, y + 7, { width: c.width - 6, ellipsis: true });
        x += c.width;
      }
      return y + 24;
    };

    drawHeader();

    // Status summary pills line
    const counts = new Map<string, number>();
    bookings.forEach((b) => {
      const s = safeText(b.status, 'Pending');
      counts.set(s, (counts.get(s) || 0) + 1);
    });
    const summaryText = counts.size > 0
      ? Array.from(counts.entries()).map(([k, v]) => `${k}: ${v}`).join('   ·   ')
      : 'No bookings matched the selected filter.';
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8.5).text(summaryText, 32, 86);

    let y = drawTableHead(106);

    bookings.forEach((bk, idx) => {
      if (y > doc.page.height - 52) {
        doc.addPage();
        drawHeader();
        y = drawTableHead(90);
      }
      if (idx % 2 === 1) {
        doc.rect(32, y - 2, pageW - 64, 20).fill('#F3F6FC');
      }
      const orderDateRaw = safeText(bk.createdAtIso || bk.preferredDate, '—');
      const orderDate = orderDateRaw.slice(0, 10);
      const rowVals = [
        safeText(bk.bookingRef),
        safeText(bk.customerName || bk.fullName, '—', 32),
        `${safeText(bk.websiteName, '—', 28)} (${safeText(bk.templateId, '')})`,
        safeText(bk.categoryName, '—', 24),
        `${safeText(bk.preferredDate)} ${safeText(bk.preferredTime)}`,
        orderDate,
        safeText(bk.status, 'Pending'),
        `${safeText(bk.projectProgress, '0')}%`,
      ];
      let x = 36;
      doc.fillColor('#0F172A').font('Helvetica').fontSize(7.6);
      cols.forEach((c, ci) => {
        doc.text(rowVals[ci], x, y + 3, { width: c.width - 6, ellipsis: true });
        x += c.width;
      });
      y += 20;
    });

    doc.end();
  });
}

app.post('/api/notify/booking', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`booking:${clientIp}`, 12, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  if (typeof body.companyWebsite === 'string' && body.companyWebsite.trim() !== '') {
    res.status(400).json({ error: 'Invalid submission.' });
    return;
  }

  const bookingRef = String(body.bookingRef || '').trim();
  const customerName = String(body.customerName || body.fullName || '').trim();
  const customerEmail = String(body.customerEmail || body.email || '').trim();

  if (!/^NX-\d{4}-\d{6}$/.test(bookingRef) || customerName.length < 2 || !isValidEmail(customerEmail)) {
    res.status(400).json({ error: 'Missing or invalid booking notification fields.' });
    return;
  }

  const { ownerHtml, customerHtml } = buildBookingEmails(body);

  let attachments: EmailAttachment[] | undefined;
  try {
    const pdfBuf = await generateBookingConfirmationPdfBuffer(body);
    attachments = [
      {
        filename: `NEXTRA-Booking-${bookingRef}.pdf`,
        content: pdfBuf,
        contentType: 'application/pdf',
      },
    ];
  } catch {
    // Non-blocking: send emails even if PDF attachment fails
  }

  const [ownerResult, customerResult] = await Promise.all([
    sendEmail({
      to: OWNER_EMAIL,
      subject: `[NEXTRA AI] New Booking ${bookingRef} — ${body.websiteName || customerName}`,
      html: ownerHtml,
      replyTo: customerEmail,
      attachments,
    }),
    sendEmail({
      to: customerEmail,
      subject: `NEXTRA AI Booking Confirmation — ${bookingRef}`,
      html: customerHtml,
      replyTo: OWNER_EMAIL,
      attachments,
    }),
  ]);

  res.json({ ok: true, ownerResult, customerResult, pdfAttached: Boolean(attachments) });
});

// ALLOWED_OWNER_EMAILS is declared in the admin auth section above.

async function verifyAuthBearerToken(req: express.Request): Promise<{ email: string; emailVerified: boolean } | null> {
  const { verifyFirebaseBearerToken } = await import('./server/firebaseAdmin.js');
  const user = await verifyFirebaseBearerToken(req.headers.authorization || '');
  if (!user) return null;
  return { email: user.email, emailVerified: user.emailVerified };
}

interface AdminAuthStatus {
  ok: boolean;
  statusCode: 401 | 403;
  code?: string;
  error?: string;
  actor: string;
  role: AdminRole;
  viaCustomSession: boolean;
  customSession: AdminSession | null;
}

async function getAdminAuthStatus(req: express.Request): Promise<AdminAuthStatus> {
  const customSess = getAuthenticatedAdminSession(req);
  if (customSess) {
    if (customSess.mustChangePassword) {
      return {
        ok: false,
        statusCode: 403,
        code: 'password-change-required',
        error: 'Mandatory password change is required before accessing the Admin Dashboard.',
        actor: customSess.email,
        role: customSess.role,
        viaCustomSession: true,
        customSession: customSess,
      };
    }
    if (adminState?.lockdownActive && customSess.role !== 'Super Admin') {
      return {
        ok: false,
        statusCode: 403,
        code: 'lockdown-active',
        error: 'Emergency lockdown is active. Only Super Admin may access the panel.',
        actor: customSess.email,
        role: customSess.role,
        viaCustomSession: true,
        customSession: customSess,
      };
    }
    return {
      ok: true,
      statusCode: 401,
      actor: customSess.email,
      role: customSess.role,
      viaCustomSession: true,
      customSession: customSess,
    };
  }
  const verified = await verifyAuthBearerToken(req);
  if (!verified || !verified.emailVerified || !ALLOWED_OWNER_EMAILS.has(verified.email)) {
    return {
      ok: false,
      statusCode: 401,
      code: 'auth-required',
      error: 'Admin authentication required.',
      actor: '',
      role: 'Read-Only Viewer',
      viaCustomSession: false,
      customSession: null,
    };
  }
  const role = getRoleForEmail(verified.email);
  if (adminState?.lockdownActive && role !== 'Super Admin') {
    return {
      ok: false,
      statusCode: 403,
      code: 'lockdown-active',
      error: 'Emergency lockdown is active. Only Super Admin may access the panel.',
      actor: verified.email,
      role,
      viaCustomSession: false,
      customSession: null,
    };
  }
  return {
    ok: true,
    statusCode: 401,
    actor: verified.email,
    role,
    viaCustomSession: false,
    customSession: null,
  };
}

async function isAuthorizedAdminRequest(req: express.Request): Promise<boolean> {
  const status = await getAdminAuthStatus(req);
  return status.ok;
}

app.post('/api/bookings/create', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`booking-create:${clientIp}`, 20, 60_000)) {
    res.status(429).json({ ok: false, code: 'rate-limited', error: 'Too many booking attempts. Please wait a minute and try again.' });
    return;
  }

  const { verifyFirebaseBearerToken, isFirebaseAdminConfigured, getAdminDb, FieldValue } = await import('./server/firebaseAdmin.js');
  const authUser = await verifyFirebaseBearerToken(req.headers.authorization || '');
  if (!authUser || !authUser.uid) {
    res.status(401).json({ ok: false, code: 'auth-required', error: 'Please sign in with Google or Email before confirming your booking.' });
    return;
  }

  if (!isFirebaseAdminConfigured()) {
    res.status(503).json({ ok: false, code: 'admin-unconfigured', error: 'Server-side booking service is not configured.' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const clamp = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
  const clampArr = (v: unknown, maxSize: number): string[] => {
    if (!Array.isArray(v)) return [];
    return v
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .map((x) => x.trim().slice(0, 80))
      .slice(0, maxSize);
  };

  const preferredDate = clamp(body.preferredDate, 10);
  const preferredTime = clamp(body.preferredTime, 24);
  const fullName = clamp(body.fullName, 120);
  const email = clamp(body.email || authUser.email, 160).toLowerCase();
  const phone = clamp(body.phone, 24);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
    res.status(400).json({ ok: false, code: 'invalid-input', error: 'Please select a valid date (YYYY-MM-DD).' });
    return;
  }
  if (preferredTime.length < 2) {
    res.status(400).json({ ok: false, code: 'invalid-input', error: 'Please select a preferred time slot.' });
    return;
  }
  if (fullName.length < 2) {
    res.status(400).json({ ok: false, code: 'invalid-input', error: 'Please enter your full name.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ ok: false, code: 'invalid-input', error: 'Please enter a valid email address.' });
    return;
  }
  if (phone.length < 7) {
    res.status(400).json({ ok: false, code: 'invalid-input', error: 'Please enter a valid mobile / WhatsApp number.' });
    return;
  }

  const cleanDate = preferredDate.replace(/[^0-9-]/g, '');
  const cleanTime = preferredTime.toUpperCase().replace(/[^A-Z0-9]+/g, '');
  const slotKey = `${cleanDate}__${cleanTime}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const legacySlotKey = `${cleanDate}_${cleanTime}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(slotKey)) {
    res.status(400).json({ ok: false, code: 'invalid-input', error: 'Invalid slot key generated from date and time.' });
    return;
  }

  const year = preferredDate.slice(0, 4);
  const randSuffix = crypto.randomBytes(3).toString('hex');
  const websiteNameRaw = clamp(body.websiteName || `${fullName}'s Website`, 120);
  const websiteName = websiteNameRaw.length >= 2 ? websiteNameRaw : 'Custom Website';
  const categoryName = clamp(body.categoryName || 'Business & Corporate', 80);
  const templateName = clamp(body.templateName || 'Custom Website', 120);

  const rawMin = Number(body.estimatedDaysMin ?? 3);
  const rawMax = Number(body.estimatedDaysMax ?? 7);
  const estimatedDaysMin = Number.isFinite(rawMin) ? Math.min(365, Math.max(1, Math.round(rawMin))) : 3;
  const estimatedDaysMax = Number.isFinite(rawMax)
    ? Math.min(365, Math.max(estimatedDaysMin, Math.round(rawMax)))
    : Math.max(estimatedDaysMin, 7);
  const projectProgress = 5;

  const allowedThemePrefs = ['dark', 'light', 'both', 'custom'];
  const allowedAnim = ['subtle', 'balanced', 'showcase'];
  const allowedTone = ['modern', 'classic', 'editorial'];
  const allowedLoc = ['not_asked', 'granted', 'denied', 'withdrawn'];
  const allowedSource = ['web_form', 'chatbot', 'admin'];

  const adminDb = getAdminDb() as Firestore;
  const slotLockRef = adminDb.collection('slotLocks').doc(slotKey);
  const legacySlotLockRef = adminDb.collection('slotLocks').doc(legacySlotKey);
  const counterRef = adminDb.collection('counters').doc('bookings');

  try {
    const result = await adminDb.runTransaction(async (tx: Transaction) => {
      const [slotSnap, legacySlotSnap, counterSnap] = await Promise.all([
        tx.get(slotLockRef),
        legacySlotKey !== slotKey ? tx.get(legacySlotLockRef) : Promise.resolve(null),
        tx.get(counterRef),
      ]);

      const isActiveLock = (snap: DocumentSnapshot | null) =>
        Boolean(snap && snap.exists && String(snap.data()?.status || '') !== 'RELEASED');

      if (isActiveLock(slotSnap) || isActiveLock(legacySlotSnap)) {
        const conflict = new Error(`The slot ${preferredDate} · ${preferredTime} is already reserved. Please pick another time slot.`);
        (conflict as Error & { code?: string }).code = 'slot-conflict';
        throw conflict;
      }

      const currentSeq =
        counterSnap.exists && typeof counterSnap.data()?.seq === 'number'
          ? Math.trunc(counterSnap.data()!.seq as number)
          : 0;

      // Probe for a guaranteed non-colliding bookingRef (NX-YYYY-NNNNNN)
      let nextSeq = currentSeq + 1;
      let bookingRef = `NX-${year}-${String(nextSeq).padStart(6, '0')}`;
      let lookupRef = adminDb.collection('bookingLookup').doc(bookingRef);
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const lookupSnap = await tx.get(lookupRef);
        if (!lookupSnap.exists) break;
        nextSeq += 1;
        bookingRef = `NX-${year}-${String(nextSeq).padStart(6, '0')}`;
        lookupRef = adminDb.collection('bookingLookup').doc(bookingRef);
      }

      const bookingId = `bk_${year}_${String(nextSeq).padStart(6, '0')}_${randSuffix}`;
      const bookingDocRef = adminDb.collection('bookings').doc(bookingId);

      const bookingPayload: Record<string, unknown> = {
        bookingId,
        bookingRef,
        sequenceNumber: nextSeq,
        userId: authUser.uid,
        slotKey,
        preferredDate,
        preferredTime,
        timezone: clamp(body.timezone || 'Asia/Kolkata', 64),
        fullName,
        email,
        phone,
        whatsapp: clamp(body.whatsapp || phone, 24),
        address: clamp(body.address, 300),
        city: clamp(body.city, 100),
        state: clamp(body.state, 100),
        pinCode: clamp(body.pinCode, 20),
        country: clamp(body.country || 'India', 80),
        websiteName,
        businessName: clamp(body.businessName, 120),
        brandTagline: clamp(body.brandTagline, 180),
        domainPref: clamp(body.domainPref, 120),
        categoryId: clamp(body.categoryId || 'business', 60),
        categoryName,
        templateId: clamp(body.templateId || 'BUS-001', 40),
        templateName,
        estimatedDaysMin,
        estimatedDaysMax,
        estimatedDeliveryDate: clamp(body.estimatedDeliveryDate, 40),
        status: 'Pending',
        projectProgress,
        source: typeof body.source === 'string' && allowedSource.includes(body.source) ? body.source : 'web_form',
        notes: clamp(body.notes, 2500),
        specialRequirements: clamp(body.specialRequirements, 2500),
        emailStatus: 'pending',
        emailRetryCount: 0,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      if (typeof body.themePref === 'string' && allowedThemePrefs.includes(body.themePref)) {
        bookingPayload.themePref = body.themePref;
      }
      if (body.primaryColor) bookingPayload.primaryColor = clamp(body.primaryColor, 24);
      if (body.secondaryColor) bookingPayload.secondaryColor = clamp(body.secondaryColor, 24);
      if (body.typography) bookingPayload.typography = clamp(body.typography, 60);
      if (body.layoutStyle) bookingPayload.layoutStyle = clamp(body.layoutStyle, 40);
      if (body.headerStyle) bookingPayload.headerStyle = clamp(body.headerStyle, 40);
      if (body.buttonStyle) bookingPayload.buttonStyle = clamp(body.buttonStyle, 40);
      if (body.footerNote) bookingPayload.footerNote = clamp(body.footerNote, 240);

      const sectionOrder = clampArr(body.sectionOrder, 15);
      if (sectionOrder.length > 0) bookingPayload.sectionOrder = sectionOrder;

      if (typeof body.animationLevel === 'string' && allowedAnim.includes(body.animationLevel)) {
        bookingPayload.animationLevel = body.animationLevel;
      }
      if (typeof body.designTone === 'string' && allowedTone.includes(body.designTone)) {
        bookingPayload.designTone = body.designTone;
      }

      const selectedPages = clampArr(body.selectedPages, 30);
      if (selectedPages.length > 0) bookingPayload.selectedPages = selectedPages;

      const selectedFeatures = clampArr(body.selectedFeatures, 50);
      if (selectedFeatures.length > 0) bookingPayload.selectedFeatures = selectedFeatures;

      if (typeof body.locationPermission === 'string' && allowedLoc.includes(body.locationPermission)) {
        bookingPayload.locationPermission = body.locationPermission;
      }
      if (
        body.locationPermission === 'granted' &&
        typeof body.latitude === 'number' &&
        Number.isFinite(body.latitude) &&
        body.latitude >= -90 &&
        body.latitude <= 90 &&
        typeof body.longitude === 'number' &&
        Number.isFinite(body.longitude) &&
        body.longitude >= -180 &&
        body.longitude <= 180
      ) {
        bookingPayload.latitude = body.latitude;
        bookingPayload.longitude = body.longitude;
        if (body.locationUpdatedAt) bookingPayload.locationUpdatedAt = clamp(body.locationUpdatedAt, 50);
      }

      tx.set(slotLockRef, {
        slotKey,
        bookingId,
        ownerUserId: authUser.uid,
        status: 'LOCKED',
        createdAt: FieldValue.serverTimestamp(),
      });

      tx.set(counterRef, {
        seq: nextSeq,
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.set(bookingDocRef, bookingPayload);

      tx.set(lookupRef, {
        bookingRef,
        websiteName,
        categoryName,
        templateName,
        preferredDate,
        preferredTime,
        estimatedDaysMin,
        estimatedDaysMax,
        estimatedDeliveryDate: clamp(body.estimatedDeliveryDate, 40),
        status: 'Pending',
        projectProgress,
        isDelivered: false,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {
        bookingId,
        bookingRef,
        slotKey,
        userId: authUser.uid,
        preferredDate,
        preferredTime,
        status: 'Pending',
        sequenceNumber: nextSeq,
      };
    });

    // Non-blocking notification + dual email (Admin + User) + audit log
    void (async () => {
      await createUserNotification({
        userId: authUser.uid,
        category: 'Booking',
        title: `Booking Submitted: ${result.bookingRef}`,
        message: `Your slot for ${websiteName} on ${preferredDate} at ${preferredTime} is confirmed and awaiting review.`,
        bookingRef: result.bookingRef,
        priority: 'high',
      });
      await writeAuditLog('booking_created', email, result.bookingRef, `${websiteName} · ${preferredDate} ${preferredTime}`);
      await sendDualEmailNotification({
        eventId: `booking_created:${result.bookingRef}`,
        bookingRef: result.bookingRef,
        userEmail: email,
        userSubject: `[NEXTRA AI] Booking Confirmed — ${result.bookingRef}`,
        userHtml: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #d6b36a;"><p style="color:#d6b36a;font-size:11px;letter-spacing:1.5px;margin:0 0 6px;font-weight:bold;">NEXTRA AI — THE NEXT GENERATION</p><h2 style="margin:0 0 10px;">Your Booking Is Locked!</h2><p style="color:#cbd5e1;">Dear ${escapeHtml(fullName)}, your booking reference is <strong style="color:#4da6ff;">${escapeHtml(result.bookingRef)}</strong>.</p><p style="color:#cbd5e1;font-size:13px;">Website: <strong>${escapeHtml(websiteName)}</strong><br/>Slot: <strong>${escapeHtml(preferredDate)} · ${escapeHtml(preferredTime)}</strong><br/>Status: <strong>Pending Review</strong></p><p style="color:#94a3b8;font-size:12px;">Track live updates anytime from your Customer Dashboard.</p></div>`,
        adminSubject: `[NEXTRA AI New Booking] ${result.bookingRef} — ${fullName}`,
        adminHtml: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #168bff;"><p style="color:#4da6ff;font-size:11px;letter-spacing:1.5px;margin:0 0 6px;font-weight:bold;">NEW BOOKING RECEIVED</p><h2 style="margin:0 0 10px;">${escapeHtml(result.bookingRef)}</h2><p style="color:#cbd5e1;font-size:13px;">Customer: <strong>${escapeHtml(fullName)}</strong> (${escapeHtml(email)})<br/>Phone: <strong>${escapeHtml(phone)}</strong><br/>Website: <strong>${escapeHtml(websiteName)}</strong><br/>Slot: <strong>${escapeHtml(preferredDate)} · ${escapeHtml(preferredTime)}</strong></p></div>`,
      });
    })();

    res.status(201).json({ ok: true, ...result });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'slot-conflict') {
      res.status(409).json({
        ok: false,
        code: 'slot-conflict',
        error: err instanceof Error ? err.message : 'This slot is already reserved.',
      });
      return;
    }
    console.error('[api/bookings/create] transaction failed:', err instanceof Error ? err.message : err);
    res.status(500).json({
      ok: false,
      code: 'booking-server-error',
      error: 'Could not save booking right now. Please try again in a moment.',
    });
  }
});

function serializeFirestoreValue(val: unknown): unknown {
  if (val === null || val === undefined) return val;
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (typeof obj.toDate === 'function') {
      try {
        return (obj.toDate as () => Date)().toISOString();
      } catch {
        return '';
      }
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      return new Date(obj.seconds * 1000).toISOString();
    }
    if (Array.isArray(val)) return val.map(serializeFirestoreValue);
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      out[k] = serializeFirestoreValue(v);
    }
    return out;
  }
  return val;
}

function serializeDocSnap(snap: DocumentSnapshot): Record<string, unknown> {
  const data = (snap.data() ?? {}) as Record<string, unknown>;
  return {
    id: snap.id,
    ...(serializeFirestoreValue(data) as Record<string, unknown>),
  };
}

function isoMs(val: unknown): number {
  if (typeof val === 'string') {
    const ms = Date.parse(val);
    return Number.isFinite(ms) ? ms : 0;
  }
  return 0;
}

// Unified Admin Dashboard data API (supports BOTH Custom Admin session AND verified Google Owner)
app.get('/api/admin/dashboard-data', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`admin-dash:${clientIp}`, 60, 60_000)) {
    res.status(429).json({ ok: false, error: 'Too many refresh requests. Please wait a moment.' });
    return;
  }
  const auth = await getAdminAuthStatus(req);
  if (!auth.ok) {
    res.status(auth.statusCode).json({ ok: false, code: auth.code, error: auth.error });
    return;
  }

  const { isFirebaseAdminConfigured, getAdminDb } = await import('./server/firebaseAdmin.js');
  if (!isFirebaseAdminConfigured()) {
    res.status(503).json({ ok: false, error: 'Server-side database connection is not configured.' });
    return;
  }

  try {
    const adminDb = getAdminDb() as Firestore;
    const [bSnap, mSnap, cSnap, rSnap, eSnap, tSnap, uSnap, aSnap, wSnap, auditSnap] = await Promise.all([
      adminDb.collection('bookings').limit(200).get(),
      adminDb.collection('messages').limit(300).get(),
      adminDb.collection('contactEnquiries').limit(150).get(),
      adminDb.collection('reviews').limit(100).get(),
      adminDb.collection('emailLogs').limit(150).get(),
      adminDb.collection('customTemplates').limit(100).get(),
      adminDb.collection('users').limit(200).get(),
      adminDb.collection('appDevEnquiries').limit(100).get(),
      adminDb.collection('websiteProjects').limit(150).get().catch(() => null),
      adminDb.collection('auditLogs').limit(100).get().catch(() => null),
    ]);

    const bookings = bSnap.docs.map(serializeDocSnap).sort((a, b) => isoMs(b.createdAt) - isoMs(a.createdAt));
    const messages = mSnap.docs.map(serializeDocSnap).sort((a, b) => isoMs(a.createdAt) - isoMs(b.createdAt));
    const contactEnquiries = cSnap.docs.map(serializeDocSnap).sort((a, b) => isoMs(b.createdAt) - isoMs(a.createdAt));
    const reviews = rSnap.docs.map(serializeDocSnap).sort((a, b) => isoMs(b.createdAt) - isoMs(a.createdAt));
    const emailLogs = eSnap.docs.map(serializeDocSnap).sort((a, b) => isoMs(b.createdAt) - isoMs(a.createdAt));
    const customTemplates = tSnap.docs.map(serializeDocSnap);
    const users = uSnap.docs.map(serializeDocSnap);
    const appDevEnquiries = aSnap.docs.map(serializeDocSnap).sort((a, b) => isoMs(b.createdAt) - isoMs(a.createdAt));
    const websiteProjects = wSnap ? wSnap.docs.map(serializeDocSnap).sort((a, b) => isoMs(b.updatedAt) - isoMs(a.updatedAt)) : [];
    const auditLogs = auditSnap ? auditSnap.docs.map(serializeDocSnap).sort((a, b) => isoMs(b.createdAt) - isoMs(a.createdAt)) : [];

    res.json({
      ok: true,
      syncedAt: new Date().toISOString(),
      currentRole: auth.role,
      lockdownActive: Boolean(adminState?.lockdownActive),
      securityAlertsCount: inMemorySecurityEvents.filter((e) => e.severity !== 'info').length,
      bookings,
      messages,
      contactEnquiries,
      reviews,
      emailLogs,
      customTemplates,
      users,
      appDevEnquiries,
      websiteProjects,
      auditLogs,
    });
  } catch (err) {
    console.error('[api/admin/dashboard-data] error:', err instanceof Error ? err.message : err);
    res.status(500).json({ ok: false, error: 'Failed to load admin records from database.' });
  }
});

// Admin Message Reply (works for both Custom Admin & Google Owner + optional email notification)
app.post('/api/admin/messages/reply', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`admin-msg-reply:${clientIp}`, 30, 60_000)) {
    res.status(429).json({ ok: false, error: 'Too many reply requests.' });
    return;
  }
  const auth = await getAdminAuthStatus(req);
  if (!auth.ok) {
    res.status(auth.statusCode).json({ ok: false, code: auth.code, error: auth.error });
    return;
  }
  const conversationId = String(req.body?.conversationId || '').trim().slice(0, 128);
  const text = String(req.body?.text || '').trim().slice(0, 1500);
  const notifyEmail = Boolean(req.body?.notifyEmail);
  const customerEmail = String(req.body?.customerEmail || '').trim().toLowerCase().slice(0, 160);

  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(conversationId) || text.length < 1) {
    res.status(400).json({ ok: false, error: 'Invalid conversation ID or empty message.' });
    return;
  }

  const { isFirebaseAdminConfigured, getAdminDb, FieldValue } = await import('./server/firebaseAdmin.js');
  if (!isFirebaseAdminConfigured()) {
    res.status(503).json({ ok: false, error: 'Database service is not configured.' });
    return;
  }

  try {
    const adminDb = getAdminDb() as Firestore;
    const ref = await adminDb.collection('messages').add({
      conversationId,
      userId: conversationId,
      senderRole: 'admin',
      senderName: 'Kishan Kumar',
      text,
      readByAdmin: true,
      readByCustomer: false,
      createdAt: FieldValue.serverTimestamp(),
    });

    // Mark customer messages in this thread as read by admin
    const unreadSnap = await adminDb
      .collection('messages')
      .where('conversationId', '==', conversationId)
      .get();
    const batch = adminDb.batch();
    let updatedCount = 0;
    unreadSnap.docs.forEach((d) => {
      const data = d.data();
      if (data.senderRole === 'customer' && data.readByAdmin !== true) {
        batch.update(d.ref, { readByAdmin: true });
        updatedCount += 1;
      }
    });
    if (updatedCount > 0) await batch.commit();

    let emailResult: Awaited<ReturnType<typeof sendEmail>> | null = null;
    if (notifyEmail && isValidEmail(customerEmail)) {
      emailResult = await sendEmail({
        to: customerEmail,
        subject: 'New Reply from NEXTRA AI Support',
        replyTo: OWNER_EMAIL,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #d6b36a;">
            <p style="color:#d6b36a;font-size:11px;letter-spacing:1.5px;margin:0 0 6px;font-weight:bold;">NEXTRA AI — THE NEXT GENERATION</p>
            <h2 style="margin:0 0 12px;">You have a new reply</h2>
            <p style="white-space:pre-wrap;color:#e2e8f0;background:#0b1530;padding:14px;border-radius:8px;border:1px solid rgba(255,255,255,0.1);">${escapeHtml(text)}</p>
            <p style="color:#94a3b8;font-size:12px;margin-top:16px;">Sign in to your NEXTRA AI portal to continue the conversation.</p>
          </div>
        `,
      });
    }

    void createUserNotification({
      userId: conversationId,
      category: 'Admin Message',
      title: 'New Reply from Kishan Kumar',
      message: text.slice(0, 240),
      priority: 'high',
    });

    res.status(201).json({ ok: true, id: ref.id, markedRead: updatedCount, emailResult });
  } catch (err) {
    console.error('[api/admin/messages/reply] error:', err instanceof Error ? err.message : err);
    res.status(500).json({ ok: false, error: 'Failed to send reply.' });
  }
});

// Mark conversation messages Read / Unread
app.post('/api/admin/messages/mark-read', async (req, res) => {
  const auth = await getAdminAuthStatus(req);
  if (!auth.ok) {
    res.status(auth.statusCode).json({ ok: false, code: auth.code, error: auth.error });
    return;
  }
  const conversationId = String(req.body?.conversationId || '').trim().slice(0, 128);
  const read = req.body?.read !== false;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(conversationId)) {
    res.status(400).json({ ok: false, error: 'Invalid conversation ID.' });
    return;
  }
  const { isFirebaseAdminConfigured, getAdminDb } = await import('./server/firebaseAdmin.js');
  if (!isFirebaseAdminConfigured()) {
    res.status(503).json({ ok: false, error: 'Database service is not configured.' });
    return;
  }
  try {
    const adminDb = getAdminDb() as Firestore;
    const snap = await adminDb
      .collection('messages')
      .where('conversationId', '==', conversationId)
      .get();
    const batch = adminDb.batch();
    let count = 0;
    snap.docs.forEach((d) => {
      const data = d.data();
      if (data.senderRole === 'customer' && Boolean(data.readByAdmin) !== read) {
        batch.update(d.ref, { readByAdmin: read });
        count += 1;
      }
    });
    if (count > 0) await batch.commit();
    res.json({ ok: true, updated: count, read });
  } catch (err) {
    console.error('[api/admin/messages/mark-read] error:', err instanceof Error ? err.message : err);
    res.status(500).json({ ok: false, error: 'Could not update message read state.' });
  }
});

// Update / delete Contact Us enquiries (supports both Custom Admin & Google Owner)
app.post('/api/admin/contact-enquiries/update', async (req, res) => {
  const authorized = await isAuthorizedAdminRequest(req);
  if (!authorized) {
    res.status(401).json({ ok: false, error: 'Admin authentication required.' });
    return;
  }
  const enquiryId = String(req.body?.id || '').trim().slice(0, 128);
  const readByAdmin = req.body?.readByAdmin !== false;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(enquiryId)) {
    res.status(400).json({ ok: false, error: 'Invalid enquiry ID.' });
    return;
  }
  const { isFirebaseAdminConfigured, getAdminDb } = await import('./server/firebaseAdmin.js');
  if (!isFirebaseAdminConfigured()) {
    res.status(503).json({ ok: false, error: 'Database service is not configured.' });
    return;
  }
  try {
    const adminDb = getAdminDb() as Firestore;
    await adminDb.collection('contactEnquiries').doc(enquiryId).update({ readByAdmin });
    res.json({ ok: true, id: enquiryId, readByAdmin });
  } catch (err) {
    console.error('[api/admin/contact-enquiries/update] error:', err instanceof Error ? err.message : err);
    res.status(500).json({ ok: false, error: 'Could not update contact enquiry.' });
  }
});

app.post('/api/admin/contact-enquiries/delete', async (req, res) => {
  const authorized = await isAuthorizedAdminRequest(req);
  if (!authorized) {
    res.status(401).json({ ok: false, error: 'Admin authentication required.' });
    return;
  }
  const enquiryId = String(req.body?.id || '').trim().slice(0, 128);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(enquiryId)) {
    res.status(400).json({ ok: false, error: 'Invalid enquiry ID.' });
    return;
  }
  const { isFirebaseAdminConfigured, getAdminDb } = await import('./server/firebaseAdmin.js');
  if (!isFirebaseAdminConfigured()) {
    res.status(503).json({ ok: false, error: 'Database service is not configured.' });
    return;
  }
  try {
    const adminDb = getAdminDb() as Firestore;
    await adminDb.collection('contactEnquiries').doc(enquiryId).delete();
    res.json({ ok: true, deleted: enquiryId });
  } catch (err) {
    console.error('[api/admin/contact-enquiries/delete] error:', err instanceof Error ? err.message : err);
    res.status(500).json({ ok: false, error: 'Could not delete contact enquiry.' });
  }
});

// Send email reply to a Contact Us enquiry
app.post('/api/admin/contact-enquiries/reply', async (req, res) => {
  const authorized = await isAuthorizedAdminRequest(req);
  if (!authorized) {
    res.status(401).json({ ok: false, error: 'Admin authentication required.' });
    return;
  }
  const enquiryId = String(req.body?.id || '').trim().slice(0, 128);
  const to = String(req.body?.to || '').trim().toLowerCase().slice(0, 160);
  const subject = String(req.body?.subject || 'Reply from NEXTRA AI').trim().slice(0, 180);
  const message = String(req.body?.message || '').trim().slice(0, 3000);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(enquiryId) || !isValidEmail(to) || message.length < 2) {
    res.status(400).json({ ok: false, error: 'Invalid email reply payload.' });
    return;
  }
  const emailResult = await sendEmail({
    to,
    subject: subject.startsWith('Re:') ? subject : `Re: ${subject}`,
    replyTo: OWNER_EMAIL,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #d6b36a;">
        <p style="color:#d6b36a;font-size:11px;letter-spacing:1.5px;margin:0 0 6px;font-weight:bold;">NEXTRA AI — THE NEXT GENERATION</p>
        <h2 style="margin:0 0 12px;">Reply from ${escapeHtml('Kishan Kumar')}</h2>
        <p style="white-space:pre-wrap;color:#e2e8f0;background:#0b1530;padding:14px;border-radius:8px;border:1px solid rgba(255,255,255,0.1);">${escapeHtml(message)}</p>
        <p style="color:#94a3b8;font-size:12px;margin-top:16px;">Need faster assistance? WhatsApp: +91 7408091597</p>
      </div>
    `,
  });

  if (emailResult.delivered) {
    try {
      const { isFirebaseAdminConfigured, getAdminDb } = await import('./server/firebaseAdmin.js');
      if (isFirebaseAdminConfigured()) {
        const adminDb = getAdminDb() as Firestore;
        await adminDb.collection('contactEnquiries').doc(enquiryId).update({
          readByAdmin: true,
          repliedAt: new Date().toISOString(),
        });
      }
    } catch {
      // non-blocking metadata update
    }
  }
  res.json({ ok: true, result: emailResult });
});

// Update booking status/progress/ownerNotes (works for both Custom Admin & Google Owner + Module P sync)
app.post('/api/admin/bookings/update', async (req, res) => {
  const auth = await getAdminAuthStatus(req);
  if (!auth.ok) {
    res.status(auth.statusCode).json({ ok: false, code: auth.code, error: auth.error });
    return;
  }
  if (!hasRolePermission(auth.role, 'manage_bookings')) {
    res.status(403).json({ ok: false, error: `Role "${auth.role}" does not have permission to update bookings.` });
    return;
  }
  const bookingId = String(req.body?.id || '').trim().slice(0, 128);
  const bookingRef = String(req.body?.bookingRef || '').trim().slice(0, 40);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(bookingId)) {
    res.status(400).json({ ok: false, error: 'Invalid booking ID.' });
    return;
  }

  const allowedStatuses = new Set<string>(EXTENDED_BOOKING_STATUSES);
  const patch: Record<string, unknown> = {};
  const lookupPatch: Record<string, unknown> = {};
  const requestedStatus = typeof req.body?.status === 'string' && allowedStatuses.has(req.body.status) ? req.body.status : '';
  const ownerNotesVal = typeof req.body?.ownerNotes === 'string' ? req.body.ownerNotes.trim().slice(0, 1500) : undefined;

  if (requestedStatus) {
    patch.status = requestedStatus;
    lookupPatch.status = requestedStatus;
  }
  if (typeof req.body?.projectProgress === 'number' && Number.isFinite(req.body.projectProgress)) {
    const pct = Math.min(100, Math.max(0, Math.round(req.body.projectProgress)));
    patch.projectProgress = pct;
    lookupPatch.projectProgress = pct;
  }
  if (ownerNotesVal !== undefined) {
    patch.ownerNotes = ownerNotesVal;
  }

  if (Object.keys(patch).length === 0) {
    res.status(400).json({ ok: false, error: 'No valid booking fields to update.' });
    return;
  }

  const { isFirebaseAdminConfigured, getAdminDb, FieldValue } = await import('./server/firebaseAdmin.js');
  if (!isFirebaseAdminConfigured()) {
    res.status(503).json({ ok: false, error: 'Database service is not configured.' });
    return;
  }

  try {
    const adminDb = getAdminDb() as Firestore;
    const docRef = adminDb.collection('bookings').doc(bookingId);
    const existingSnap = await docRef.get();
    const existingData = existingSnap.exists ? (existingSnap.data() || {}) : {};
    const prevStatus = String(existingData.status || 'Pending');
    const resolvedRef = bookingRef || String(existingData.bookingRef || '');
    const customerUid = String(existingData.userId || '');
    const customerEmail = String(existingData.customerEmail || existingData.email || '').trim().toLowerCase();
    const customerName = String(existingData.customerName || existingData.fullName || 'Customer');
    const websiteName = String(existingData.websiteName || 'Your Website');

    if (requestedStatus && requestedStatus !== prevStatus && !canTransitionBookingStatus(prevStatus, requestedStatus)) {
      res.status(400).json({
        ok: false,
        error: `Cannot transition booking directly from "${prevStatus}" to "${requestedStatus}".`,
      });
      return;
    }

    if (requestedStatus) {
      const currentHistory = Array.isArray(existingData.statusHistory) ? existingData.statusHistory : [];
      patch.statusHistory = [
        ...currentHistory.slice(-24),
        {
          status: requestedStatus,
          changedBy: auth.actor,
          changedAt: new Date().toISOString(),
          ...(ownerNotesVal ? { note: ownerNotesVal.slice(0, 300) } : {}),
        },
      ];
    }

    patch.updatedAt = FieldValue.serverTimestamp();
    await docRef.update(patch);
    if (/^NX-\d{4}-\d{6}$/.test(resolvedRef) && Object.keys(lookupPatch).length > 0) {
      lookupPatch.updatedAt = FieldValue.serverTimestamp();
      await adminDb.collection('bookingLookup').doc(resolvedRef).update(lookupPatch).catch(() => {});
    }

    void writeAuditLog(
      'booking_updated',
      auth.actor,
      resolvedRef || bookingId,
      `Status: ${prevStatus} -> ${requestedStatus || prevStatus}${patch.projectProgress !== undefined ? ` · Progress: ${patch.projectProgress}%` : ''}`,
    );

    if (requestedStatus && requestedStatus !== prevStatus) {
      void createUserNotification({
        userId: customerUid,
        category: 'Booking',
        title: `Booking ${requestedStatus}: ${resolvedRef || bookingId}`,
        message: `${websiteName} moved from ${prevStatus} to ${requestedStatus}.${ownerNotesVal ? ` Remark: ${ownerNotesVal}` : ''}`,
        bookingRef: resolvedRef,
        priority: requestedStatus === 'Approved' || requestedStatus === 'Completed' ? 'high' : 'normal',
      });
      void sendDualEmailNotification({
        eventId: `booking_status:${resolvedRef || bookingId}:${requestedStatus}:${Math.floor(Date.now() / 10000)}`,
        bookingRef: resolvedRef || bookingId,
        userEmail: customerEmail,
        userSubject: `[NEXTRA AI] Booking ${requestedStatus} — ${resolvedRef}`,
        userHtml: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #d6b36a;"><p style="color:#d6b36a;font-size:11px;letter-spacing:1.5px;margin:0 0 6px;font-weight:bold;">NEXTRA AI PROJECT UPDATE</p><h2 style="margin:0 0 10px;">Status Updated: ${escapeHtml(requestedStatus)}</h2><p style="color:#cbd5e1;">Dear ${escapeHtml(customerName)}, your booking <strong>${escapeHtml(resolvedRef)}</strong> (${escapeHtml(websiteName)}) has been updated from ${escapeHtml(prevStatus)} to <strong style="color:#4da6ff;">${escapeHtml(requestedStatus)}</strong>.</p>${ownerNotesVal ? `<p style="color:#e2e8f0;background:#0b1530;padding:12px;border-radius:8px;">${escapeHtml(ownerNotesVal)}</p>` : ''}</div>`,
        adminSubject: `[NEXTRA AI Audit] ${resolvedRef} → ${requestedStatus}`,
        adminHtml: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #168bff;"><p style="color:#4da6ff;font-size:11px;font-weight:bold;">BOOKING STATUS CHANGE</p><p style="color:#cbd5e1;">Reference: <strong>${escapeHtml(resolvedRef)}</strong><br/>From: ${escapeHtml(prevStatus)} → To: <strong>${escapeHtml(requestedStatus)}</strong><br/>Updated by: ${escapeHtml(auth.actor)}<br/>Customer: ${escapeHtml(customerName)} (${escapeHtml(customerEmail)})</p></div>`,
      });
    }

    res.json({ ok: true, id: bookingId });
  } catch (err) {
    console.error('[api/admin/bookings/update] error:', err instanceof Error ? err.message : err);
    res.status(500).json({ ok: false, error: 'Could not update booking.' });
  }
});

// ==================================================
// MODULE P & Q: SECURITY SUMMARY, LOCKDOWN, ROLES, WEBSITES, NOTIFICATIONS, USER PDF
// ==================================================
app.get('/api/admin/security/summary', async (req, res) => {
  const customSess = getAuthenticatedAdminSession(req);
  let actor = '';
  let role: AdminRole = 'Read-Only Viewer';
  if (customSess) {
    actor = customSess.email;
    role = customSess.role;
  } else {
    const verified = await verifyAuthBearerToken(req);
    if (!verified || !verified.emailVerified || !ALLOWED_OWNER_EMAILS.has(verified.email)) {
      res.status(401).json({ ok: false, error: 'Admin authentication required.' });
      return;
    }
    actor = verified.email;
    role = getRoleForEmail(verified.email);
  }

  const now = Date.now();
  const activeSessions = Array.from(adminSessions.values())
    .filter((s) => s.expiresAt > now)
    .map((s) => ({
      id: s.id,
      email: s.email,
      role: s.role,
      loginDevice: s.loginDevice,
      mustChangePassword: s.mustChangePassword,
      createdAt: s.createdAt,
      lastSeenAt: s.lastSeenAt,
      isCurrent: customSess ? s.tokenHash === customSess.tokenHash : false,
    }));

  let auditLogs: Array<Record<string, unknown>> = [];
  if (!customSess?.mustChangePassword) {
    try {
      const { isFirebaseAdminConfigured, getAdminDb } = await import('./server/firebaseAdmin.js');
      if (isFirebaseAdminConfigured()) {
        const adminDb = getAdminDb() as Firestore;
        const snap = await adminDb.collection('auditLogs').limit(60).get();
        auditLogs = snap.docs.map(serializeDocSnap).sort((a, b) => isoMs(b.createdAt) - isoMs(a.createdAt));
      }
    } catch {
      // non-blocking
    }
  }

  res.json({
    ok: true,
    actor,
    role,
    mustChangePassword: Boolean(customSess?.mustChangePassword),
    mandatoryPasswordPolicy: true,
    twoFactorReady: true,
    lockdownActive: Boolean(adminState?.lockdownActive),
    failedAttempts: adminState?.failedAttempts || 0,
    lockoutUntil: adminState?.lockoutUntil || 0,
    passwordHistoryCount: adminState?.passwordHistory?.length || 0,
    lastPasswordUpdatedAt: adminState?.updatedAt || null,
    activeSessions,
    loginHistory: (adminState?.loginHistory || []).slice(0, 25),
    securityEvents: inMemorySecurityEvents.slice(0, 40),
    roleAssignments: adminState?.roleAssignments || DEFAULT_ROLE_ASSIGNMENTS,
    availableRoles: ADMIN_ROLES,
    auditLogs,
  });
});

app.post('/api/admin/security/lockdown', async (req, res) => {
  const auth = await getAdminAuthStatus(req);
  if (!auth.ok) {
    res.status(auth.statusCode).json({ ok: false, code: auth.code, error: auth.error });
    return;
  }
  if (!hasRolePermission(auth.role, 'emergency_lockdown')) {
    res.status(403).json({ ok: false, error: 'Only Super Admin can toggle Emergency Lockdown.' });
    return;
  }
  const active = Boolean(req.body?.active);
  const revokeOthers = Boolean(req.body?.revokeOthers);
  if (adminState) {
    adminState.lockdownActive = active;
  }
  let revoked = 0;
  if (revokeOthers) {
    for (const [key] of adminSessions.entries()) {
      if (!auth.customSession || key !== auth.customSession.tokenHash) {
        adminSessions.delete(key);
        revoked += 1;
      }
    }
  }
  recordSecurityEvent({
    type: 'lockdown_toggled',
    severity: active ? 'critical' : 'info',
    actor: auth.actor,
    ip: getClientIp(req),
    detail: `Emergency lockdown ${active ? 'ACTIVATED' : 'RELEASED'}${revokeOthers ? ` · Revoked ${revoked} session(s)` : ''}.`,
  });
  void writeAuditLog('emergency_lockdown', auth.actor, active ? 'LOCKED' : 'OPEN', `Revoked ${revoked} sessions.`);
  void sendAdminSecurityAlertEmail(`Emergency Lockdown ${active ? 'Activated' : 'Released'}`, {
    Actor: auth.actor,
    State: active ? 'ACTIVE (Non-Super-Admin blocked)' : 'Normal',
    RevokedSessions: String(revoked),
    Time: new Date().toISOString(),
  });
  res.json({ ok: true, lockdownActive: active, revoked });
});

app.post('/api/admin/security/role', async (req, res) => {
  const auth = await getAdminAuthStatus(req);
  if (!auth.ok) {
    res.status(auth.statusCode).json({ ok: false, code: auth.code, error: auth.error });
    return;
  }
  if (!hasRolePermission(auth.role, 'manage_roles')) {
    res.status(403).json({ ok: false, error: 'Only Super Admin can assign admin roles.' });
    return;
  }
  const email = String(req.body?.email || '').trim().toLowerCase();
  const role = String(req.body?.role || '') as AdminRole;
  if (!isValidEmail(email) || !ADMIN_ROLES.includes(role)) {
    res.status(400).json({ ok: false, error: 'Provide a valid email and admin role.' });
    return;
  }
  if (adminState) {
    adminState.roleAssignments[email] = role;
  }
  for (const s of adminSessions.values()) {
    if (s.email.toLowerCase() === email) s.role = role;
  }
  recordSecurityEvent({
    type: 'role_changed',
    severity: 'warning',
    actor: auth.actor,
    ip: getClientIp(req),
    detail: `Role for ${email} set to ${role}.`,
  });
  void writeAuditLog('role_changed', auth.actor, email, `Assigned role: ${role}`);
  res.json({ ok: true, email, role, roleAssignments: adminState?.roleAssignments || {} });
});

app.post('/api/admin/websites/update', async (req, res) => {
  const auth = await getAdminAuthStatus(req);
  if (!auth.ok) {
    res.status(auth.statusCode).json({ ok: false, code: auth.code, error: auth.error });
    return;
  }
  if (!hasRolePermission(auth.role, 'manage_websites')) {
    res.status(403).json({ ok: false, error: `Role "${auth.role}" cannot manage website projects.` });
    return;
  }
  const { isFirebaseAdminConfigured, getAdminDb, FieldValue } = await import('./server/firebaseAdmin.js');
  if (!isFirebaseAdminConfigured()) {
    res.status(503).json({ ok: false, error: 'Database service is not configured.' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const projectId = String(body.id || body.bookingRef || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const userId = String(body.userId || '').trim().slice(0, 128);
  const bookingRef = String(body.bookingRef || '').trim().slice(0, 40);
  const websiteName = String(body.websiteName || 'Custom Website').trim().slice(0, 120);
  const status = typeof body.status === 'string' && WEBSITE_STATUSES.includes(body.status as typeof WEBSITE_STATUSES[number])
    ? body.status
    : 'Setup Pending';
  const version = String(body.version || 'v1.0.0').trim().slice(0, 30);
  const previewUrl = sanitizeHttpUrl(String(body.previewUrl || ''));
  const liveUrl = sanitizeHttpUrl(String(body.liveUrl || ''));
  const sourceUrl = sanitizeHttpUrl(String(body.sourceUrl || ''));
  const userEmail = String(body.userEmail || '').trim().toLowerCase();

  const tasks: WebsiteTaskItem[] = Array.isArray(body.tasks)
    ? body.tasks
        .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
        .slice(0, 30)
        .map((t, i) => ({
          id: String(t.id || `task_${i + 1}`).slice(0, 40),
          title: String(t.title || 'Task').trim().slice(0, 120),
          completed: Boolean(t.completed),
          updatedAt: new Date().toISOString(),
        }))
    : [];

  const appliedCustomizations = Array.isArray(body.appliedCustomizations)
    ? body.appliedCustomizations.filter((x): x is string => typeof x === 'string').map((x) => x.trim().slice(0, 80)).slice(0, 30)
    : [];
  const appliedAnimations = Array.isArray(body.appliedAnimations)
    ? body.appliedAnimations.filter((x): x is string => typeof x === 'string').map((x) => x.trim().slice(0, 80)).slice(0, 20)
    : [];

  if (!projectId || !userId) {
    res.status(400).json({ ok: false, error: 'Project ID and user ID are required.' });
    return;
  }

  const computedProgress = tasks.length > 0 ? computeWebsiteProgress(tasks) : Math.min(100, Math.max(0, Math.round(Number(body.progress || 0))));

  try {
    const adminDb = getAdminDb() as Firestore;
    const ref = adminDb.collection('websiteProjects').doc(projectId);
    const snap = await ref.get();
    const prevHistory = snap.exists && Array.isArray(snap.data()?.activityHistory) ? snap.data()!.activityHistory : [];
    const activityHistory = [
      ...prevHistory.slice(-24),
      {
        text: `Status set to "${status}" (${computedProgress}% complete, ${version})`,
        actor: auth.actor,
        at: new Date().toISOString(),
      },
    ];

    await ref.set(
      {
        id: projectId,
        bookingRef,
        userId,
        websiteName,
        status,
        progress: computedProgress,
        version,
        ...(previewUrl ? { previewUrl } : {}),
        ...(liveUrl ? { liveUrl } : {}),
        ...(sourceUrl ? { sourceUrl } : {}),
        appliedCustomizations,
        appliedAnimations,
        tasks,
        activityHistory,
        updatedAt: FieldValue.serverTimestamp(),
        ...(!snap.exists ? { createdAt: FieldValue.serverTimestamp() } : {}),
      },
      { merge: true },
    );

    void createUserNotification({
      userId,
      category: 'Website',
      title: `Website Updated: ${websiteName}`,
      message: `Status is now "${status}" (${computedProgress}% complete · ${version}).`,
      bookingRef,
      priority: status === 'Published' || status === 'Live' ? 'high' : 'normal',
    });
    void writeAuditLog('website_updated', auth.actor, projectId, `${websiteName}: ${status} (${computedProgress}%)`);

    if (isValidEmail(userEmail)) {
      void sendDualEmailNotification({
        eventId: `website_update:${projectId}:${status}:${computedProgress}`,
        bookingRef: bookingRef || projectId,
        userEmail,
        userSubject: `[NEXTRA AI] Website Update — ${websiteName} (${status})`,
        userHtml: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #d6b36a;"><p style="color:#d6b36a;font-size:11px;font-weight:bold;">WEBSITE LIVE TRACKING</p><h2 style="margin:0 0 10px;">${escapeHtml(websiteName)}</h2><p style="color:#cbd5e1;">Status: <strong style="color:#4da6ff;">${escapeHtml(status)}</strong><br/>Progress: <strong>${computedProgress}%</strong><br/>Version: <strong>${escapeHtml(version)}</strong></p>${liveUrl ? `<p><a href="${escapeHtml(liveUrl)}" style="color:#6ee7b7;">Open Live Website</a></p>` : ''}</div>`,
        adminSubject: `[NEXTRA AI Website Log] ${websiteName} → ${status} (${computedProgress}%)`,
        adminHtml: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #168bff;"><p>Website <strong>${escapeHtml(websiteName)}</strong> updated to <strong>${escapeHtml(status)}</strong> (${computedProgress}%) by ${escapeHtml(auth.actor)}.</p></div>`,
      });
    }

    res.json({ ok: true, id: projectId, progress: computedProgress, status });
  } catch (err) {
    console.error('[api/admin/websites/update] error:', err instanceof Error ? err.message : err);
    res.status(500).json({ ok: false, error: 'Failed to update website tracking project.' });
  }
});

// User registration welcome + Admin alert (authenticated)
app.post('/api/events/user-registered', async (req, res) => {
  const { verifyFirebaseBearerToken } = await import('./server/firebaseAdmin.js');
  const authUser = await verifyFirebaseBearerToken(req.headers.authorization || '');
  if (!authUser || !authUser.uid) {
    res.status(401).json({ ok: false, error: 'Authentication required.' });
    return;
  }
  const displayName = String(req.body?.displayName || 'Valued Member').trim().slice(0, 100);
  void createUserNotification({
    userId: authUser.uid,
    category: 'Account',
    title: 'Welcome to NEXTRA AI',
    message: 'Your account is active. You can now customize demos, book slots, and track websites live.',
    priority: 'normal',
  });
  void sendDualEmailNotification({
    eventId: `user_registered:${authUser.uid}`,
    bookingRef: 'ACCOUNT',
    userEmail: authUser.email,
    userSubject: 'Welcome to NEXTRA AI — THE NEXT GENERATION',
    userHtml: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #d6b36a;"><h2 style="margin:0 0 10px;">Welcome, ${escapeHtml(displayName)}!</h2><p style="color:#cbd5e1;">Your NEXTRA AI account (${escapeHtml(authUser.email)}) is ready. Explore 450+ animated website demos, customize your brand, and book your development slot.</p></div>`,
    adminSubject: `[NEXTRA AI New User] ${displayName}`,
    adminHtml: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #168bff;"><p>New user registered: <strong>${escapeHtml(displayName)}</strong> (${escapeHtml(authUser.email)})</p></div>`,
  });
  res.json({ ok: true });
});

// User Notification Center Actions (strictly scoped to authenticated user)
app.post('/api/user/notifications/mark-read', async (req, res) => {
  const { verifyFirebaseBearerToken, isFirebaseAdminConfigured, getAdminDb } = await import('./server/firebaseAdmin.js');
  const authUser = await verifyFirebaseBearerToken(req.headers.authorization || '');
  if (!authUser || !authUser.uid) {
    res.status(401).json({ ok: false, error: 'Authentication required.' });
    return;
  }
  if (!isFirebaseAdminConfigured()) {
    res.status(503).json({ ok: false, error: 'Database service is not configured.' });
    return;
  }
  try {
    const adminDb = getAdminDb() as Firestore;
    const id = String(req.body?.id || '').trim();
    const markAll = Boolean(req.body?.markAll);
    if (markAll) {
      const snap = await adminDb.collection('userNotifications').where('userId', '==', authUser.uid).get();
      const batch = adminDb.batch();
      let count = 0;
      snap.docs.forEach((d) => {
        if (d.data().read !== true) {
          batch.update(d.ref, { read: true });
          count += 1;
        }
      });
      if (count > 0) await batch.commit();
      res.json({ ok: true, updated: count });
      return;
    }
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ ok: false, error: 'Invalid notification ID.' });
      return;
    }
    const ref = adminDb.collection('userNotifications').doc(id);
    const snap = await ref.get();
    if (!snap.exists || snap.data()?.userId !== authUser.uid) {
      res.status(403).json({ ok: false, error: 'Not authorized to update this notification.' });
      return;
    }
    await ref.update({ read: req.body?.read !== false });
    res.json({ ok: true, id });
  } catch {
    res.status(500).json({ ok: false, error: 'Could not update notification.' });
  }
});

app.post('/api/user/notifications/delete', async (req, res) => {
  const { verifyFirebaseBearerToken, isFirebaseAdminConfigured, getAdminDb } = await import('./server/firebaseAdmin.js');
  const authUser = await verifyFirebaseBearerToken(req.headers.authorization || '');
  if (!authUser || !authUser.uid) {
    res.status(401).json({ ok: false, error: 'Authentication required.' });
    return;
  }
  if (!isFirebaseAdminConfigured()) {
    res.status(503).json({ ok: false, error: 'Database service is not configured.' });
    return;
  }
  const id = String(req.body?.id || '').trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
    res.status(400).json({ ok: false, error: 'Invalid notification ID.' });
    return;
  }
  try {
    const adminDb = getAdminDb() as Firestore;
    const ref = adminDb.collection('userNotifications').doc(id);
    const snap = await ref.get();
    if (!snap.exists || snap.data()?.userId !== authUser.uid) {
      res.status(403).json({ ok: false, error: 'Not authorized to delete this notification.' });
      return;
    }
    await ref.delete();
    res.json({ ok: true, deleted: id });
  } catch {
    res.status(500).json({ ok: false, error: 'Could not delete notification.' });
  }
});

app.post('/api/user/notifications/preferences', async (req, res) => {
  const { verifyFirebaseBearerToken, isFirebaseAdminConfigured, getAdminDb, FieldValue } = await import('./server/firebaseAdmin.js');
  const authUser = await verifyFirebaseBearerToken(req.headers.authorization || '');
  if (!authUser || !authUser.uid) {
    res.status(401).json({ ok: false, error: 'Authentication required.' });
    return;
  }
  if (!isFirebaseAdminConfigured()) {
    res.status(503).json({ ok: false, error: 'Database service is not configured.' });
    return;
  }
  try {
    const adminDb = getAdminDb() as Firestore;
    const prefs = {
      bookingAlerts: req.body?.bookingAlerts !== false,
      websiteAlerts: req.body?.websiteAlerts !== false,
      messageAlerts: req.body?.messageAlerts !== false,
      systemAlerts: req.body?.systemAlerts !== false,
      emailAlerts: req.body?.emailAlerts !== false,
      securityAlerts: true, // mandatory locked ON
      accountAlerts: true, // mandatory locked ON
      updatedAt: FieldValue.serverTimestamp(),
    };
    await adminDb.collection('notificationPreferences').doc(authUser.uid).set(prefs, { merge: true });
    res.json({ ok: true, preferences: prefs });
  } catch {
    res.status(500).json({ ok: false, error: 'Could not save notification preferences.' });
  }
});

// Scoped User PDF Analytics / Bookings Report (strictly authenticated user's own records)
app.post('/api/user/reports/pdf', async (req, res) => {
  const { verifyFirebaseBearerToken, isFirebaseAdminConfigured, getAdminDb } = await import('./server/firebaseAdmin.js');
  const authUser = await verifyFirebaseBearerToken(req.headers.authorization || '');
  if (!authUser || !authUser.uid) {
    res.status(401).json({ ok: false, error: 'Authentication required to export your booking report.' });
    return;
  }
  if (!isFirebaseAdminConfigured()) {
    res.status(503).json({ ok: false, error: 'Database service is not configured.' });
    return;
  }
  try {
    const adminDb = getAdminDb() as Firestore;
    const snap = await adminDb.collection('bookings').where('userId', '==', authUser.uid).get();
    const userBookings = snap.docs.map(serializeDocSnap).sort((a, b) => isoMs(b.createdAt) - isoMs(a.createdAt));
    const filterLabel = safeText(req.body?.filterLabel, `Personal Report (${authUser.email})`, 160);
    const buf = await generateBookingsReportPdfBuffer(userBookings, filterLabel);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="NEXTRA-My-Bookings-${stamp}.pdf"`);
    res.send(buf);
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to generate personal PDF report.' });
  }
});

app.post('/api/bookings/pdf', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`booking-pdf:${clientIp}`, 25, 60_000)) {
    res.status(429).json({ error: 'Too many PDF requests. Please wait a moment.' });
    return;
  }
  const booking = (req.body?.booking ?? {}) as Record<string, unknown>;
  const bookingRef = String(booking.bookingRef || '').trim();
  const customerEmail = String(booking.customerEmail || booking.email || '').trim().toLowerCase();
  if (!/^NX-\d{4}-\d{6}$/.test(bookingRef)) {
    res.status(400).json({ error: 'Invalid booking reference for PDF receipt.' });
    return;
  }

  const isAdmin = await isAuthorizedAdminRequest(req);
  if (!isAdmin) {
    const authUser = await verifyAuthBearerToken(req);
    if (!authUser) {
      res.status(401).json({ error: 'Authentication required to download booking PDF.' });
      return;
    }
    if (!customerEmail || authUser.email !== customerEmail) {
      res.status(403).json({ error: 'You may only download PDF receipts for your own bookings.' });
      return;
    }
  }

  try {
    const buf = await generateBookingConfirmationPdfBuffer(booking);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="NEXTRA-Booking-${bookingRef}.pdf"`);
    res.send(buf);
  } catch {
    res.status(500).json({ error: 'Failed to generate booking confirmation PDF.' });
  }
});

app.post('/api/reports/excel', async (req, res) => {
  const authorized = await isAuthorizedAdminRequest(req);
  if (!authorized) {
    res.status(401).json({ error: 'Admin authentication required to export Excel reports.' });
    return;
  }
  const bookings = Array.isArray(req.body?.bookings)
    ? (req.body.bookings as Array<Record<string, unknown>>).slice(0, 2000)
    : [];
  const filterLabel = safeText(req.body?.filterLabel, 'All Bookings', 160);
  try {
    const buf = await generateBookingsExcelBuffer(bookings, filterLabel);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="NEXTRA-Bookings-Report-${stamp}.xlsx"`);
    res.send(buf);
  } catch {
    res.status(500).json({ error: 'Failed to generate Excel report.' });
  }
});

app.post('/api/reports/pdf', async (req, res) => {
  const authorized = await isAuthorizedAdminRequest(req);
  if (!authorized) {
    res.status(401).json({ error: 'Admin authentication required to export PDF reports.' });
    return;
  }
  const bookings = Array.isArray(req.body?.bookings)
    ? (req.body.bookings as Array<Record<string, unknown>>).slice(0, 2000)
    : [];
  const filterLabel = safeText(req.body?.filterLabel, 'All Bookings', 160);
  try {
    const buf = await generateBookingsReportPdfBuffer(bookings, filterLabel);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="NEXTRA-Bookings-Report-${stamp}.pdf"`);
    res.send(buf);
  } catch {
    res.status(500).json({ error: 'Failed to generate PDF report.' });
  }
});

app.post('/api/notify/retry', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`retry:${clientIp}`, 15, 60_000)) {
    res.status(429).json({ error: 'Too many retry requests. Please wait a moment.' });
    return;
  }
  const authorized = await isAuthorizedAdminRequest(req);
  if (!authorized) {
    res.status(401).json({ error: 'Admin authentication required to retry notifications.' });
    return;
  }
  const body = (req.body ?? {}) as Record<string, unknown>;
  const bookingRef = String(body.bookingRef || '').trim();
  const recipient = String(body.recipient || '').trim();
  const subject = String(body.subject || `NEXTRA AI Booking Notification — ${bookingRef}`).trim().slice(0, 180);

  if (!/^NX-\d{4}-\d{6}$/.test(bookingRef) || !isValidEmail(recipient)) {
    res.status(400).json({ error: 'Invalid retry email payload.' });
    return;
  }

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #d6b36a;">
      <p style="color:#d6b36a;font-size:11px;letter-spacing:1.5px;margin:0 0 6px;font-weight:bold;">NEXTRA AI — THE NEXT GENERATION</p>
      <h2 style="margin:0 0 12px;">Booking Notification Follow-Up</h2>
      <p style="color:#cbd5e1;font-size:14px;">Reference: <strong style="color:#4da6ff;">${escapeHtml(bookingRef)}</strong></p>
      <p style="color:#cbd5e1;font-size:14px;">Please review your NEXTRA AI booking details in your dashboard or reach out to Kishan Kumar on WhatsApp (+91 7408091597).</p>
    </div>
  `;

  const result = await sendEmail({
    to: recipient,
    subject,
    html,
    replyTo: OWNER_EMAIL,
  });

  res.json({ ok: true, result });
});

app.post('/api/notify/contact', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`contact:${clientIp}`, 10, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    return;
  }

  const body = req.body ?? {};
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim();
  const subject = String(body.subject || 'General Enquiry').trim();
  const message = String(body.message || '').trim();

  if (name.length < 2 || !isValidEmail(email) || message.length < 5) {
    res.status(400).json({ error: 'Please complete name, valid email, and message.' });
    return;
  }

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#050816;color:#f8fafc;border-radius:10px;border:1px solid #d6b36a;">
      <p style="color:#d6b36a;font-size:11px;letter-spacing:1.5px;margin:0 0 6px;font-weight:bold;">NEXTRA AI — THE NEXT GENERATION</p>
      <h2 style="margin:0 0 12px;">New Contact Enquiry</h2>
      <p><strong>Name:</strong> ${escapeHtml(name)}<br/>
      <strong>Email:</strong> ${escapeHtml(email)}<br/>
      <strong>Phone:</strong> ${escapeHtml(body.phone || 'N/A')}<br/>
      <strong>Subject:</strong> ${escapeHtml(subject)}</p>
      <p style="white-space:pre-wrap;color:#cbd5e1;">${escapeHtml(message)}</p>
    </div>
  `;

  const result = await sendEmail({
    to: OWNER_EMAIL,
    subject: `[NEXTRA AI Enquiry] ${subject} — ${name}`,
    html,
    replyTo: email,
  });

  res.json({ ok: true, result });
});

app.post('/api/notify/status', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`status:${clientIp}`, 20, 60_000)) {
    res.status(429).json({ error: 'Too many requests.' });
    return;
  }
  const authorized = await isAuthorizedAdminRequest(req);
  if (!authorized) {
    res.status(401).json({ error: 'Admin authentication required to send status updates.' });
    return;
  }

  const body = req.body ?? {};
  const bookingRef = String(body.bookingRef || '').trim();
  const customerEmail = String(body.customerEmail || body.email || '').trim();
  const customerName = String(body.customerName || body.fullName || 'Customer').trim();
  const status = String(body.status || '').trim();
  const note = String(body.note || '').trim();
  const safePreviewUrl = sanitizeHttpUrl(body.previewUrl ? String(body.previewUrl) : '');
  const safeSourceUrl = sanitizeHttpUrl(body.sourceUrl ? String(body.sourceUrl) : '');
  const deliveryNotes = String(body.deliveryNotes || '').trim().slice(0, 1200);

  if (!/^NX-\d{4}-\d{6}$/.test(bookingRef) || !isValidEmail(customerEmail) || !status) {
    res.status(400).json({ error: 'Invalid status notification payload.' });
    return;
  }

  const deliveredBlock = safePreviewUrl
    ? `<div style="margin:16px 0;padding:14px;border-radius:10px;background:#0b2b27;border:1px solid #10b981;">
         <p style="margin:0 0 8px;color:#6ee7b7;font-weight:bold;font-size:14px;">Your Live Website Is Ready!</p>
         <a href="${escapeHtml(safePreviewUrl)}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#10b981;color:#050816;font-weight:bold;text-decoration:none;margin-right:8px;">Open Live Website</a>
         ${safeSourceUrl ? `<a href="${escapeHtml(safeSourceUrl)}" style="display:inline-block;padding:10px 16px;border-radius:8px;border:1px solid #6ee7b7;color:#d1fae5;text-decoration:none;">View Source / Repo</a>` : ''}
         ${deliveryNotes ? `<p style="color:#d1fae5;font-size:12px;margin:10px 0 0;white-space:pre-wrap;">${escapeHtml(deliveryNotes)}</p>` : ''}
       </div>`
    : '';

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #d6b36a;">
      <p style="color:#d6b36a;font-size:11px;letter-spacing:1.5px;margin:0 0 6px;font-weight:bold;">NEXTRA AI — THE NEXT GENERATION</p>
      <h2 style="margin:0 0 12px;">${safePreviewUrl ? 'Your Website Has Been Delivered!' : `Project Update — ${escapeHtml(status)}`}</h2>
      <p style="color:#cbd5e1;">Dear ${escapeHtml(customerName)}, your NEXTRA AI booking <strong>${escapeHtml(bookingRef)}</strong> status has been updated to <strong style="color:#4da6ff;">${escapeHtml(status)}</strong>.</p>
      ${deliveredBlock}
      ${note ? `<p style="color:#e2e8f0;background:#0b1530;padding:12px;border-radius:8px;">${escapeHtml(note)}</p>` : ''}
      <p style="color:#94a3b8;font-size:13px;margin-top:16px;">Questions? Call or WhatsApp Kishan Kumar: +91 7408091597</p>
    </div>
  `;

  const result = await sendEmail({
    to: customerEmail,
    subject: safePreviewUrl
      ? `[NEXTRA AI] Your Website Is Ready! (${bookingRef})`
      : `[NEXTRA AI] Update on ${bookingRef}: ${status}`,
    html,
    replyTo: OWNER_EMAIL,
  });

  res.json({ ok: true, result });
});

registerOpsRoutes(app, {
  port: PORT,
  rootDir: __dirname,
  isAuthorizedAdmin: isAuthorizedAdminRequest,
  getAdminActor: async (req) => {
    const sess = getAuthenticatedAdminSession(req);
    if (sess) return sess.email;
    const verified = await verifyAuthBearerToken(req);
    return verified?.email || 'admin';
  },
  checkRateLimit,
  getEmailProvider,
});

// Mount OTP Forgot Password routes (User & Admin, HMAC-SHA256 + Firebase Admin)
app.use(
  '/auth/otp',
  createOtpAuthRouter({
    sendEmail,
    notifyAdminAudit: async ({ email, ip, timestamp }: { email: string; ip: string; timestamp: string }) => {
      await sendEmail({
        to: OWNER_EMAIL,
        subject: `Security Alert: Admin Password Reset (${email})`,
        html: `<p>The admin password for <strong>${escapeHtml(email)}</strong> was reset via OTP at <strong>${escapeHtml(timestamp)}</strong> from IP <code>${escapeHtml(ip)}</code>. Existing sessions were revoked.</p>`,
      });
    },
  }),
);

async function start() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXTRA AI server running on http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
