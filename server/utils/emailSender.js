export const RESEND_SANDBOX_FROM = 'NEXTRA AI <onboarding@resend.dev>';

const UNVERIFIED_FREE_MAIL_DOMAINS = new Set([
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
 * Extracts the lowercase domain part from an email address or sender header.
 */
export function extractEmailDomain(raw) {
  const address = extractEmailAddress(raw);
  const atIdx = address.lastIndexOf('@');
  if (atIdx < 0 || atIdx === address.length - 1) return '';
  return address.slice(atIdx + 1).trim().toLowerCase();
}

/**
 * Returns true if the sender uses a public free-mail domain (e.g. gmail.com)
 * that cannot be domain-verified in Resend.
 */
export function isFreeMailSender(raw) {
  const domain = extractEmailDomain(raw);
  return Boolean(domain && UNVERIFIED_FREE_MAIL_DOMAINS.has(domain));
}

/**
 * Returns true if EMAIL_FROM looks like a real custom domain (not empty,
 * not onboarding@resend.dev, and not a free-mail domain like gmail.com).
 */
export function hasVerifiedStyleCustomDomain(rawFrom) {
  const address = extractEmailAddress(rawFrom);
  if (!address || !address.includes('@')) return false;
  if (address === 'onboarding@resend.dev') return false;
  if (isFreeMailSender(address)) return false;
  return true;
}

/**
 * Resolves a safe Resend `from` header.
 * Resend rejects unverified consumer domains like `@gmail.com` with HTTP 403.
 * When `EMAIL_FROM` uses one, fall back to `NEXTRA AI <onboarding@resend.dev>`
 * and preserve the original address so callers can attach it as `reply_to`.
 */
export function resolveResendFrom(rawFrom) {
  const trimmed = String(rawFrom || '').trim().replace(/^["']+|["']+$/g, '').trim();
  if (!trimmed) {
    return {
      from: RESEND_SANDBOX_FROM,
      fallbackUsed: false,
      originalAddress: '',
      reason: 'empty',
    };
  }

  const address = extractEmailAddress(trimmed);
  if (!address || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    return {
      from: RESEND_SANDBOX_FROM,
      fallbackUsed: true,
      originalAddress: '',
      reason: 'invalid-format',
    };
  }

  if (isFreeMailSender(address)) {
    return {
      from: RESEND_SANDBOX_FROM,
      fallbackUsed: true,
      originalAddress: address,
      reason: 'unverified-freemail-domain',
    };
  }

  return {
    from: trimmed,
    fallbackUsed: false,
    originalAddress: address,
    reason: 'custom-or-sandbox',
  };
}

/**
 * Returns true if the configured SMTP host points to Resend's SMTP relay
 * (e.g. smtp.resend.com), which enforces the exact same domain verification rules
 * as Resend's HTTP API.
 */
export function isResendSmtpHost(smtpHost) {
  return String(smtpHost || '').trim().toLowerCase().includes('resend.com');
}

/**
 * Resolves a safe SMTP `from` header.
 * For non-Resend hosts (e.g. smtp.gmail.com), keeps EMAIL_FROM or SMTP_USER as-is.
 * For Resend SMTP (smtp.resend.com), applies the same free-mail fallback as Resend HTTP.
 */
export function resolveSmtpFrom(rawFrom, smtpUser, smtpHost) {
  if (isResendSmtpHost(smtpHost)) {
    return resolveResendFrom(rawFrom);
  }
  const chosen = String(rawFrom || smtpUser || '').trim().replace(/^["']+|["']+$/g, '').trim();
  return {
    from: chosen,
    fallbackUsed: false,
    originalAddress: '',
    reason: 'smtp-host',
  };
}

