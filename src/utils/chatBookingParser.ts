export interface ExtractedChatBooking {
  isBookingRequest: boolean;
  preferredDate?: string;
  preferredTime?: string;
  phone?: string;
  websiteName?: string;
  city?: string;
  state?: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function normalizeSlotTime(rawHour: number, rawMin: number, meridiem?: string): string {
  let hour = rawHour;
  const min = Math.max(0, Math.min(59, rawMin));
  let suffix = (meridiem || '').toUpperCase();

  if (hour >= 13 && hour <= 23) {
    suffix = 'PM';
    hour -= 12;
  } else if (hour === 0) {
    suffix = 'AM';
    hour = 12;
  } else if (!suffix) {
    // Business hours heuristic: 1–7 -> PM, 8–11 -> AM, 12 -> PM
    suffix = hour >= 1 && hour <= 7 ? 'PM' : hour === 12 ? 'PM' : 'AM';
  }
  return `${pad2(hour)}:${pad2(min)} ${suffix}`;
}

export function parseChatBookingIntent(raw: string, now: Date = new Date()): ExtractedChatBooking {
  const q = raw.trim().toLowerCase();

  const hasBookingWords =
    /\b(book\s*(a|my|the|our|me|us)?\s*(slot|appointment|call|meeting|website)?|slot\s*book|reserve\s*(a\s*)?slot|hamare\s*liye\s*slot|mere\s*liye\s*slot|mera\s*slot)\b/i.test(q) ||
    /(स्लॉट\s*बुक|बुक\s*कर\s*दो|बुक\s*करना|अपॉइंटमेंट\s*बुक)/.test(raw);

  if (!hasBookingWords) {
    return { isBookingRequest: false };
  }

  let preferredDate: string | undefined;
  const isoMatch = /\b(20\d{2}-\d{2}-\d{2})\b/.exec(raw);
  if (isoMatch) {
    preferredDate = isoMatch[1];
  } else if (/\b(day\s*after\s*tomorrow|parso|parson)\b/i.test(q) || /परसों/.test(raw)) {
    const d = new Date(now);
    d.setDate(d.getDate() + 2);
    preferredDate = toIsoDate(d);
  } else if (/\b(tomorrow|kal)\b/i.test(q) || /कल/.test(raw)) {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    preferredDate = toIsoDate(d);
  } else if (/\b(today|aaj)\b/i.test(q) || /आज/.test(raw)) {
    preferredDate = toIsoDate(now);
  }

  let preferredTime: string | undefined;
  const timeMatch =
    /(\d{1,2})(?::(\d{2}))?\s*(am|pm|baje|बजे)(?=$|[\s,.!?])/i.exec(raw) ||
    /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(raw);
  if (timeMatch) {
    const hour = Number(timeMatch[1]);
    const min = timeMatch[2] ? Number(timeMatch[2]) : 0;
    const mer = timeMatch[3];
    const normalizedMer =
      mer && /^(am|pm)$/i.test(mer)
        ? mer.toUpperCase()
        : /\b(subah|morning)\b/i.test(q)
          ? 'AM'
          : /\b(shaam|sham|dopahar|evening|afternoon|night|raat)\b/i.test(q)
            ? 'PM'
            : undefined;
    if (hour >= 0 && hour <= 23) {
      preferredTime = normalizeSlotTime(hour, min, normalizedMer);
    }
  }

  const phoneMatch = /(?:\+91[\s-]?)?([6-9]\d{9})\b/.exec(raw);
  const phone = phoneMatch ? phoneMatch[1] : undefined;

  return {
    isBookingRequest: true,
    preferredDate,
    preferredTime,
    phone,
  };
}
