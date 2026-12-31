# NEXTRA AI — Version 2.0 Architecture, Setup & Mobile Companion Guide

**Owner:** Kishan Kumar  
**Official Email:** `nextraai.team@gmail.com`  
**WhatsApp / Direct Call:** `+91 7408091597`  
**Instagram:** `@nirankarpath`  
**Top Greeting:** `DHAN NIRANKAR JI`

---

## 1. Live Web Platform Stack (Running Here)

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4 + Framer Motion
- **Installable Mobile/Desktop Experience:** Progressive Web App (`public/manifest.webmanifest` + app icon metadata in `index.html`) — installable directly from Chrome on Android, Safari on iOS ("Add to Home Screen"), and desktop browsers.
- **Backend API (`server.ts`):** Express + Vite middleware serving:
  - `GET /api/health` — Checks email & AI provider availability (no secrets exposed).
  - `POST /api/chat` — **NEXTRA AI ASSISTANT** multilingual chatbot (Hindi, Hinglish, English) using the `@google/genai` Interactions API (`gemini-helium`) with `store: false` and rate limiting.
  - `POST /api/notify/booking` — Sends booking confirmations to `nextraai.team@gmail.com` and customer.
  - `POST /api/notify/contact` — Sends contact enquiry notifications to the owner.
  - `POST /api/notify/status` — Sends booking status updates (Approved / In Progress / Completed / Rescheduled / Cancelled).
- **Database & Authentication:** Firebase Firestore + Google Sign-In (`firebase-applet-config.json`), enforcing hardened security rules in `firestore.rules`:
  - `users/{uid}` — Private customer profiles including mandatory address and optional explicit location consent (`granted`, `denied`, `withdrawn`).
  - `bookings/{bookingId}` — Authenticated-only slot reservations tied to `slotLocks/{slotKey}` atomic transactions (zero double bookings).
  - `bookingLookup/{bookingRef}` — Non-PII public status lookup records (`NX-YYYY-XXXXXX`).
  - `appDevEnquiries/{id}` — App Development "Coming Soon" priority waitlist.
  - `messages`, `reviews`, `contactEnquiries`, `emailLogs`, `customTemplates`, `availabilitySettings`, `estimateConfig`, `siteSettings`.

---

## 2. Environment Variables (Settings → Secrets)

Configure these on the server (never expose in frontend code):

```env
GEMINI_API_KEY="your-gemini-api-key"       # Enables live AI Assistant responses
RESEND_API_KEY="your-resend-api-key"       # Option A: Email delivery via Resend
# OR Option B: SMTP
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_SECURE="false"
SMTP_USER="nextraai.team@gmail.com"
SMTP_PASS="your-gmail-app-password"
EMAIL_FROM="NEXTRA AI <nextraai.team@gmail.com>"
OWNER_NOTIFICATION_EMAIL="nextraai.team@gmail.com"
```

---

## 3. Companion React Native / Expo App (Android & iOS)

To ship native Android (`.aab`/`.apk`) and iOS (`.ipa`) builds sharing the **same Firebase project & backend APIs**:

1. Initialize an Expo TypeScript project in a separate repo or `mobile/` directory:
   ```bash
   npx create-expo-app nextra-ai-mobile --template blank-typescript
   cd nextra-ai-mobile
   npx expo install firebase expo-location expo-linking @react-navigation/native
   ```
2. Reuse the exact same `firebaseConfig` (from `firebase-applet-config.json`), `src/data/brand.ts`, `src/data/templates.ts`, and `src/utils/estimator.ts`.
3. Configure `app.json` with:
   - `name`: `NEXTRA AI`
   - `icon` & `splash.image`: cropped copy of the original golden lotus emblem
   - Android package & iOS bundle identifier
   - `NSLocationWhenInUseUsageDescription` explaining optional location consent (never background tracking)
4. Connect the mobile AI chat screen directly to `POST https://<your-deployed-url>/api/chat` and WhatsApp/Call links via `expo-linking` (`tel:+917408091597`, `https://wa.me/917408091597`).
5. Build binaries with EAS:
   ```bash
   npm install -g eas-cli
   eas build --platform android
   eas build --platform ios
   ```

---

## 4. Security & Privacy Review Reminder

Before broad public launch:
- Review `firestore.rules` carefully for your exact retention and privacy requirements.
- Verify authorized Google Sign-In domains in Firebase Console → Authentication → Settings.
- Replace the generated golden lotus emblem file with your original high-resolution logo asset if desired.
