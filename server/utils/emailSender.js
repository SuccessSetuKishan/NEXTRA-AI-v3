export const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';
export const DEFAULT_BREVO_SMTP_HOST = 'smtp-relay.brevo.com';
export const DEFAULT_BREVO_SMTP_PORT = 587;
export const DEFAULT_MAIL_FROM_NAME = 'NEXTRA AI';

const FREE_MAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.in',
  'yahoo.in',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'aol.com',
  'protonmail.com',
  'proton.me',
  'rediffmail.com',
]);

/**
 * Extracts the bare email address from either "user@example.com"
 * or "Display Name <user@example.com>", stripping wrapping quotes.
 */
export function extractEmailAddress(raw) {
  const value = String(raw || '').trim().replace(/^["']+|["']+$/g, '').trim();
  if (!value) return '';
  const angled = /<([^<>]+)>/.exec(value);
  return (angled ? angled[1] : value).trim().replace(/^["']+|["']+$/g, '').trim().toLowerCase();
}

/**
 * Extracts display name if present in "Display Name <user@example.com>".
 */
export function extractDisplayName(raw, fallback = DEFAULT_MAIL_FROM_NAME) {
  const value = String(raw || '').trim();
  const angled = /^(.*?)<([^<>]+)>$/.exec(value);
  if (angled) {
    const name = angled[1].trim().replace(/^["']+|["']+$/g, '').trim();
    if (name) return name;
  }
  return String(fallback || DEFAULT_MAIL_FROM_NAME).trim() || DEFAULT_MAIL_FROM_NAME;
}

/**
 * Extracts the lowercase domain part from an email address or sender header.
 */
export function extractEmailDomain(raw) {
  const address = extractEmailAddress(raw);
  const atIdx = address.lastIndexOf('@');
  if (atIdx < 0 || atIdx === address.length - 1) return '';
  return address.slice(atIdx + 1).trim().toLowerCase();
}

/**
 * Returns true if the sender uses a public consumer free-mail domain.
 */
export function isFreeMailSender(raw) {
  const domain = extractEmailDomain(raw);
  return Boolean(domain && FREE_MAIL_DOMAINS.has(domain));
}

/**
 * Returns true if MAIL_FROM looks like a custom domain (not free-mail).
 */
export function hasVerifiedStyleCustomDomain(rawFrom) {
  const address = extractEmailAddress(rawFrom);
  if (!address || !address.includes('@')) return false;
  return !isFreeMailSender(address);
}

/**
 * Resolves sender details for Brevo API / SMTP.
 * Uses verified MAIL_FROM (e.g. codewrites.kpdev@gmail.com) and MAIL_FROM_NAME.
 */
export function resolveBrevoSender(rawFrom, rawName) {
  const trimmed = String(rawFrom || '').trim().replace(/^["']+|["']+$/g, '').trim();
  const address = extractEmailAddress(trimmed);
  const name = String(rawName || '').trim() || extractDisplayName(trimmed, DEFAULT_MAIL_FROM_NAME);

  if (!address || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    return {
      email: '',
      name,
      fromHeader: '',
      valid: false,
      reason: !trimmed ? 'empty' : 'invalid-format',
      isFreeMail: false,
    };
  }

  return {
    email: address,
    name,
    fromHeader: `${name} <${address}>`,
    valid: true,
    reason: isFreeMailSender(address) ? 'verified-freemail-sender' : 'custom-domain',
    isFreeMail: isFreeMailSender(address),
  };
}

/**
 * Returns true if SMTP host points to Brevo's relay.
 */
export function isBrevoSmtpHost(smtpHost) {
  return String(smtpHost || '').trim().toLowerCase().includes('brevo.com');
}

/**
 * Resolves a safe SMTP `from` header for Brevo or fallback SMTP providers.
 */
export function resolveSmtpFrom(rawFrom, smtpUser, smtpHost, rawName) {
  const sender = resolveBrevoSender(rawFrom || smtpUser, rawName);
  if (sender.valid) {
    return {
      from: sender.fromHeader,
      email: sender.email,
      name: sender.name,
      fallbackUsed: false,
      originalAddress: sender.email,
      reason: isBrevoSmtpHost(smtpHost) ? 'brevo-smtp' : 'smtp-host',
    };
  }

  const chosen = String(smtpUser || rawFrom || '').trim().replace(/^["']+|["']+$/g, '').trim();
  return {
    from: chosen,
    email: extractEmailAddress(chosen),
    name: extractDisplayName(rawFrom, rawName),
    fallbackUsed: true,
    originalAddress: '',
    reason: 'missing-or-invalid-from',
  };
}

/**
 * Sends transactional email via Brevo HTTPS API (preferred on Render free tier).
 */
export async function sendViaBrevoApi({ to, cc, bcc, replyTo, subject, html, text, env = process.env }) {
  const apiKey = String(env.BREVO_API_KEY || '').trim();
  const sender = resolveBrevoSender(env.MAIL_FROM, env.MAIL_FROM_NAME);

  if (!apiKey) {
    throw new Error('BREVO_API_KEY is missing');
  }
  if (!sender.valid) {
    throw new Error(`Invalid MAIL_FROM (${sender.reason})`);
  }

  const toList = (Array.isArray(to) ? to : [to])
    .map((addr) => extractEmailAddress(addr))
    .filter(Boolean)
    .map((email) => ({ email }));

  if (!toList.length) {
    throw new Error('Recipient email is missing');
  }

  const payload = {
    sender: { name: sender.name, email: sender.email },
    to: toList,
    subject: String(subject || ''),
    htmlContent: html || `<p>${String(text || '')}</p>`,
  };

  if (text) payload.textContent = String(text);

  const ccList = (Array.isArray(cc) ? cc : cc ? [cc] : [])
    .map((addr) => extractEmailAddress(addr))
    .filter(Boolean)
    .map((email) => ({ email }));
  if (ccList.length) payload.cc = ccList;

  const bccList = (Array.isArray(bcc) ? bcc : bcc ? [bcc] : [])
    .map((addr) => extractEmailAddress(addr))
    .filter(Boolean)
    .map((email) => ({ email }));
  if (bccList.length) payload.bcc = bccList;

  const replyAddr = extractEmailAddress(replyTo);
  if (replyAddr) payload.replyTo = { email: replyAddr };

  const res = await fetch(BREVO_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': apiKey,
      accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Brevo API ${res.status}: ${body}`);
  }

  return res.json();
}

/**
 * Main entry point: uses Brevo API when BREVO_API_KEY is present,
 * otherwise falls back to an injected/provided SMTP sender function.
 */
export async function sendBookingEmail(options, smtpFallbackFn) {
  const env = options?.env || process.env;
  if (String(env.BREVO_API_KEY || '').trim()) {
    return sendViaBrevoApi({ ...options, env });
  }
  if (typeof smtpFallbackFn === 'function') {
    return smtpFallbackFn(options);
  }
  throw new Error('BREVO_API_KEY not set and no SMTP fallback provided');
}
