import crypto from 'node:crypto';
import express from 'express';
import {
  getAdminAuth,
  getAdminDb,
  FieldValue,
  isFirebaseAdminConfigured,
  isDatabaseIdConfigured,
} from '../firebaseAdmin.js';
import { hasVerifiedStyleCustomDomain } from '../utils/emailSender.js';

const ADMIN_ALLOWLIST = new Set([
  'nextraai.team@gmail.com',
  'codewrites.kpdev@gmail.com',
  'roohanidard@gmail.com',
  'codewrite.kpdev@gmail.com',
]);

const OTP_TTL_MS = 10 * 60 * 1000;
const RESET_SESSION_TTL_MS = 15 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 60 * 1000;

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
function getHmacSecret() {
  const configured = process.env.OTP_HMAC_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SECRET;
}

function hmacHex(value) {
  return crypto.createHmac('sha256', getHmacSecret()).update(String(value)).digest('hex');
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

function isValidEmail(email) {
  return typeof email === 'string' && email.length >= 5 && email.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isStrongPassword(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) return false;
  return /[A-Z]/.test(password) && /[a-z]/.test(password) && /\d/.test(password);
}

const rateBuckets = new Map();
function allowRateLimit(key, maxRequests, windowMs) {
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

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendSmsOtp({ phone, code, purpose }) {
  const webhookUrl = process.env.SMS_WEBHOOK_URL?.trim();
  if (!webhookUrl || !phone) {
    return { delivered: false, provider: 'sms_unconfigured' };
  }
  try {
    const parsed = new URL(webhookUrl);
    if (parsed.protocol !== 'https:') {
      return { delivered: false, provider: 'sms_invalid_url' };
    }
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: phone,
        message: `Your NEXTRA AI ${purpose} verification code is ${code}. Valid for 10 minutes. Do not share this code.`,
      }),
    });
    return { delivered: res.ok, provider: 'sms_webhook' };
  } catch (err) {
    return { delivered: false, provider: 'sms_webhook', error: err instanceof Error ? err.message : 'SMS send failed' };
  }
}

/**
 * Express router mounted at /auth/otp backed by Firebase Admin & Firestore server-only collections
 * (`otpChallenges`, `otpResetSessions`, `auditLogs`).
 */
export function createOtpAuthRouter({ sendEmail, notifyAdminAudit } = {}) {
  const router = express.Router();

  router.get('/status', (_req, res) => {
    const hasSecret = Boolean(process.env.OTP_HMAC_SECRET?.trim() && process.env.OTP_HMAC_SECRET.trim().length >= 16);
    const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
    const hasSmtp = Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim() && process.env.SMTP_PASS);
    const emailFrom = process.env.EMAIL_FROM?.trim() || '';
    res.json({
      ok: true,
      hmacSecretConfigured: hasSecret,
      firebaseAdminConfigured: isFirebaseAdminConfigured(),
      databaseIdConfigured: isDatabaseIdConfigured(),
      emailProvider: hasResend ? 'resend' : hasSmtp ? 'smtp' : 'unconfigured',
      emailFromCustomDomain: hasVerifiedStyleCustomDomain(emailFrom),
      smsConfigured: Boolean(process.env.SMS_WEBHOOK_URL?.trim()),
    });
  });

  // 1) POST /auth/otp/request
  router.post('/request', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!allowRateLimit(`otp-req-ip:${ip}`, 12, 10 * 60_000)) {
      res.status(429).json({ error: 'Too many OTP requests. Please wait a few minutes and try again.' });
      return;
    }

    const email = normalizeEmail(req.body?.email);
    const phone = String(req.body?.phone || '').trim().slice(0, 24);
    const scope = req.body?.scope === 'admin' ? 'admin' : 'user';
    const channel = req.body?.channel === 'sms' && phone ? 'sms' : 'email';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    if (!allowRateLimit(`otp-req-email:${email}`, 5, 10 * 60_000)) {
      res.status(429).json({ error: 'Please wait before requesting another verification code for this email.' });
      return;
    }

    const genericOk = {
      ok: true,
      cooldownSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000),
      message:
        channel === 'sms'
          ? 'If the account is eligible, a 6-digit verification code has been sent to your phone.'
          : 'If the account is eligible, a 6-digit verification code has been sent to your email.',
    };

    if (scope === 'admin' && !ADMIN_ALLOWLIST.has(email)) {
      res.json(genericOk);
      return;
    }

    let adminAuth;
    let adminDb;
    try {
      adminAuth = getAdminAuth();
      adminDb = getAdminDb();
    } catch (initErr) {
      console.error('[otp/request] Firebase Admin not configured:', initErr instanceof Error ? initErr.message : initErr);
      res.status(503).json({
        error: 'OTP reset requires FIREBASE_SERVICE_ACCOUNT_JSON on the server. You can still use the standard Firebase Password Reset Email link.',
      });
      return;
    }

    try {
      let userRecord = null;
      try {
        userRecord = await adminAuth.getUserByEmail(email);
      } catch (lookupErr) {
        if (lookupErr?.code === 'auth/user-not-found') {
          res.json(genericOk);
          return;
        }
        throw lookupErr;
      }

      if (!userRecord) {
        res.json(genericOk);
        return;
      }

      const challengeId = hmacHex(`challenge:${scope}:${email}`).slice(0, 32);
      const challengeRef = adminDb.collection('otpChallenges').doc(challengeId);
      const existingSnap = await challengeRef.get();
      const nowMs = Date.now();

      if (existingSnap.exists) {
        const existingData = existingSnap.data();
        if (existingData?.lastSentAtMs && nowMs - Number(existingData.lastSentAtMs) < RESEND_COOLDOWN_MS) {
          const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (nowMs - Number(existingData.lastSentAtMs))) / 1000);
          res.status(429).json({
            error: `Please wait ${waitSec}s before requesting another code.`,
            retryAfterSeconds: waitSec,
          });
          return;
        }
      }

      const otpCode = crypto.randomInt(100000, 1000000).toString();
      const otpHash = hmacHex(`otp:${scope}:${email}:${otpCode}`);

      await challengeRef.set({
        email,
        scope,
        channel,
        otpHash,
        attempts: 0,
        maxAttempts: MAX_OTP_ATTEMPTS,
        used: false,
        expiresAtMs: nowMs + OTP_TTL_MS,
        lastSentAtMs: nowMs,
        updatedAt: FieldValue.serverTimestamp(),
      });

      let delivery = { delivered: false, provider: 'none' };
      const label = scope === 'admin' ? 'Admin Password Reset' : 'Password Reset';

      if (channel === 'sms' && phone) {
        delivery = await sendSmsOtp({ phone, code: otpCode, purpose: label });
      } else if (typeof sendEmail === 'function') {
        delivery = await sendEmail({
          to: email,
          subject: `NEXTRA AI ${label} Code`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #d6b36a;">
              <h2 style="margin:0 0 8px;color:#ffffff;">NEXTRA AI — ${escapeHtml(label)}</h2>
              <p style="color:#cbd5e1;font-size:14px;line-height:1.5;">
                Enter the 6-digit verification code below within <strong>10 minutes</strong> to continue resetting your password:
              </p>
              <div style="margin:20px 0;padding:16px;text-align:center;border-radius:10px;background:#0b1530;border:1px solid #168bff;">
                <span style="font-size:30px;font-weight:bold;letter-spacing:8px;color:#4da6ff;">${escapeHtml(otpCode)}</span>
              </div>
              <p style="color:#94a3b8;font-size:12px;">
                If you did not request this code, ignore this message—your password remains unchanged. Never share this OTP with anyone.
              </p>
            </div>
          `,
        });
      }

      if (!delivery.delivered) {
        await challengeRef.update({ used: true, updatedAt: FieldValue.serverTimestamp() });
        const resendSandboxHint =
          delivery.provider === 'resend' &&
          typeof delivery.error === 'string' &&
          (delivery.error.includes('403') || delivery.error.toLowerCase().includes('testing emails') || delivery.error.toLowerCase().includes('domain'));
        res.status(503).json({
          error:
            channel === 'sms'
              ? 'SMS delivery is not configured yet. Please switch to Email OTP or contact support.'
              : resendSandboxHint
                ? 'Resend requires a verified custom domain (gmail.com and onboarding@resend.dev cannot send to arbitrary recipients). Verify a domain in Resend or configure SMTP_* credentials.'
                : 'Email delivery failed. Check RESEND_API_KEY / EMAIL_FROM or SMTP_* settings on the server.',
        });
        return;
      }

      res.json(genericOk);
    } catch (err) {
      console.error('[otp/request] error:', err instanceof Error ? err.message : err);
      res.status(500).json({ error: 'Unable to send OTP right now. Please try again later.' });
    }
  });

  // 2) POST /auth/otp/verify
  router.post('/verify', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!allowRateLimit(`otp-verify-ip:${ip}`, 20, 10 * 60_000)) {
      res.status(429).json({ error: 'Too many verification attempts. Please wait a few minutes.' });
      return;
    }

    const email = normalizeEmail(req.body?.email);
    const scope = req.body?.scope === 'admin' ? 'admin' : 'user';
    const otpCode = String(req.body?.otp || '').trim();

    if (!isValidEmail(email) || !/^\d{6}$/.test(otpCode)) {
      res.status(400).json({ error: 'Enter your valid email address and 6-digit OTP code.' });
      return;
    }

    let adminDb;
    try {
      adminDb = getAdminDb();
    } catch {
      res.status(503).json({ error: 'Verification service is unavailable right now (missing FIREBASE_SERVICE_ACCOUNT_JSON).' });
      return;
    }

    const challengeId = hmacHex(`challenge:${scope}:${email}`).slice(0, 32);
    const challengeRef = adminDb.collection('otpChallenges').doc(challengeId);

    try {
      const snap = await challengeRef.get();
      if (!snap.exists) {
        res.status(400).json({ error: 'No active OTP challenge found. Please request a new code.' });
        return;
      }
      const challenge = snap.data() || {};
      if (challenge.used === true) {
        res.status(400).json({ error: 'This OTP code has already been used. Please request a new code.' });
        return;
      }
      if (Date.now() > Number(challenge.expiresAtMs || 0)) {
        await challengeRef.update({ used: true, updatedAt: FieldValue.serverTimestamp() });
        res.status(400).json({ error: 'This OTP code has expired. Please request a new code.' });
        return;
      }

      const attempts = Number(challenge.attempts || 0);
      const maxAttempts = Number(challenge.maxAttempts || MAX_OTP_ATTEMPTS);
      if (attempts >= maxAttempts) {
        await challengeRef.update({ used: true, updatedAt: FieldValue.serverTimestamp() });
        res.status(429).json({ error: 'Too many invalid attempts. Please request a fresh OTP code.' });
        return;
      }

      const expectedHash = String(challenge.otpHash || '');
      const candidateHash = hmacHex(`otp:${scope}:${email}:${otpCode}`);
      if (!timingSafeHexEqual(candidateHash, expectedHash)) {
        const nextAttempts = attempts + 1;
        await challengeRef.update({
          attempts: nextAttempts,
          ...(nextAttempts >= maxAttempts ? { used: true } : {}),
          updatedAt: FieldValue.serverTimestamp(),
        });
        const remaining = Math.max(0, maxAttempts - nextAttempts);
        res.status(401).json({
          error: remaining > 0 ? `Invalid OTP code. ${remaining} attempt(s) remaining.` : 'Too many invalid attempts. Request a new code.',
        });
        return;
      }

      const sessionId = crypto.randomBytes(16).toString('hex');
      const resetToken = crypto.randomBytes(32).toString('base64url');
      const resetTokenHash = hmacHex(`reset:${sessionId}:${resetToken}`);

      await challengeRef.update({
        used: true,
        verifiedAtMs: Date.now(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      await adminDb.collection('otpResetSessions').doc(sessionId).set({
        email,
        scope,
        tokenHash: resetTokenHash,
        used: false,
        expiresAtMs: Date.now() + RESET_SESSION_TTL_MS,
        createdAt: FieldValue.serverTimestamp(),
      });

      res.json({
        ok: true,
        sessionId,
        resetToken,
        expiresInSeconds: Math.floor(RESET_SESSION_TTL_MS / 1000),
      });
    } catch (err) {
      console.error('[otp/verify] error:', err instanceof Error ? err.message : err);
      res.status(500).json({ error: 'Unable to verify OTP right now. Please try again.' });
    }
  });

  // 3) POST /auth/otp/reset
  router.post('/reset', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!allowRateLimit(`otp-reset-ip:${ip}`, 10, 10 * 60_000)) {
      res.status(429).json({ error: 'Too many password reset attempts. Please wait a few minutes.' });
      return;
    }

    const sessionId = String(req.body?.sessionId || '').trim();
    const resetToken = String(req.body?.resetToken || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!/^[a-f0-9]{32}$/.test(sessionId) || resetToken.length < 20) {
      res.status(400).json({ error: 'Invalid or missing password reset session. Please verify OTP again.' });
      return;
    }
    if (!isStrongPassword(newPassword)) {
      res.status(400).json({
        error: 'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
      });
      return;
    }

    let adminAuth;
    let adminDb;
    try {
      adminAuth = getAdminAuth();
      adminDb = getAdminDb();
    } catch {
      res.status(503).json({ error: 'Password reset service is unavailable right now (missing FIREBASE_SERVICE_ACCOUNT_JSON).' });
      return;
    }

    const sessionRef = adminDb.collection('otpResetSessions').doc(sessionId);

    try {
      const snap = await sessionRef.get();
      if (!snap.exists) {
        res.status(400).json({ error: 'Reset session not found. Please restart Forgot Password.' });
        return;
      }
      const session = snap.data() || {};
      if (session.used === true) {
        res.status(400).json({ error: 'This reset session was already used.' });
        return;
      }
      if (Date.now() > Number(session.expiresAtMs || 0)) {
        await sessionRef.update({ used: true, updatedAt: FieldValue.serverTimestamp() });
        res.status(400).json({ error: 'Reset session has expired. Please request a new OTP.' });
        return;
      }

      const expectedHash = String(session.tokenHash || '');
      const candidateHash = hmacHex(`reset:${sessionId}:${resetToken}`);
      if (!timingSafeHexEqual(candidateHash, expectedHash)) {
        res.status(401).json({ error: 'Invalid password reset token.' });
        return;
      }

      await sessionRef.update({ used: true, completedAtMs: Date.now(), updatedAt: FieldValue.serverTimestamp() });

      const targetEmail = String(session.email || '');
      const isAdminAccount = ADMIN_ALLOWLIST.has(targetEmail) || session.scope === 'admin';
      const userRecord = await adminAuth.getUserByEmail(targetEmail);
      await adminAuth.updateUser(userRecord.uid, { password: newPassword });
      await adminAuth.revokeRefreshTokens(userRecord.uid).catch(() => {});

      if (isAdminAccount) {
        await adminDb.collection('auditLogs').add({
          action: 'admin_password_reset_via_otp',
          actor: targetEmail,
          targetId: userRecord.uid,
          ip: String(ip).slice(0, 64),
          userAgent: String(req.headers['user-agent'] || '').slice(0, 160),
          createdAt: FieldValue.serverTimestamp(),
        });
        if (typeof notifyAdminAudit === 'function') {
          await notifyAdminAudit({
            email: targetEmail,
            ip,
            timestamp: new Date().toISOString(),
          });
        }
      }

      res.json({
        ok: true,
        revokedSessions: true,
        isAdminReset: isAdminAccount,
        message: 'Password updated successfully. Please sign in with your new password.',
      });
    } catch (err) {
      console.error('[otp/reset] error:', err instanceof Error ? err.message : err);
      res.status(500).json({ error: 'Could not update password right now. Please try again.' });
    }
  });

  // 4) POST /auth/otp/recover-userid (no account enumeration, sends UID via email)
  router.post('/recover-userid', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!allowRateLimit(`recover-uid-ip:${ip}`, 10, 10 * 60_000)) {
      res.status(429).json({ error: 'Too many recovery requests. Please wait a few minutes and try again.' });
      return;
    }

    const email = normalizeEmail(req.body?.email);
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid registered email address.' });
      return;
    }

    if (!allowRateLimit(`recover-uid-email:${email}`, 3, 10 * 60_000)) {
      res.status(429).json({ error: 'Please wait a few minutes before requesting another User ID reminder.' });
      return;
    }

    const genericResponse = {
      ok: true,
      message: 'If an account is registered with that email, your NEXTRA AI User ID has been sent to your inbox.',
    };

    let adminAuth;
    try {
      adminAuth = getAdminAuth();
    } catch {
      res.status(503).json({
        error: 'User ID recovery requires server Firebase configuration. Please contact support if you need assistance.',
      });
      return;
    }

    try {
      let userRecord = null;
      try {
        userRecord = await adminAuth.getUserByEmail(email);
      } catch (lookupErr) {
        if (lookupErr?.code === 'auth/user-not-found') {
          res.json(genericResponse);
          return;
        }
        throw lookupErr;
      }

      if (!userRecord || typeof sendEmail !== 'function') {
        res.json(genericResponse);
        return;
      }

      const providers = Array.isArray(userRecord.providerData) && userRecord.providerData.length > 0
        ? userRecord.providerData.map((p) => p.providerId).join(', ')
        : 'email / password';

      const delivery = await sendEmail({
        to: email,
        replyTo: 'nextraai.team@gmail.com',
        subject: 'Your NEXTRA AI Account User ID',
        html: `
          <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#050816;color:#f8fafc;border-radius:12px;border:1px solid #d6b36a;">
            <p style="color:#d6b36a;font-size:11px;letter-spacing:1.5px;margin:0 0 6px;font-weight:bold;">NEXTRA AI — ACCOUNT RECOVERY</p>
            <h2 style="margin:0 0 10px;color:#ffffff;">Your Registered User ID</h2>
            <p style="color:#cbd5e1;font-size:14px;line-height:1.5;">
              Hello ${escapeHtml(userRecord.displayName || 'Valued Customer')}, here are the account details registered for <strong>${escapeHtml(email)}</strong>:
            </p>
            <div style="margin:18px 0;padding:16px;border-radius:10px;background:#0b1530;border:1px solid #168bff;">
              <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;">NEXTRA AI User ID</div>
              <div style="font-size:18px;font-weight:bold;color:#4da6ff;font-family:monospace;margin-top:4px;word-break:break-all;">${escapeHtml(userRecord.uid)}</div>
              <div style="font-size:12px;color:#cbd5e1;margin-top:10px;">Sign-in method(s): <strong>${escapeHtml(providers)}</strong></div>
            </div>
            <p style="color:#94a3b8;font-size:12px;">
              You can sign in directly using your registered email address (<strong>${escapeHtml(email)}</strong>). If you did not request this reminder, you can safely ignore this email.
            </p>
          </div>
        `,
      });

      if (!delivery?.delivered) {
        console.warn('[otp/recover-userid] email not delivered:', delivery?.error || delivery?.provider);
      }

      res.json(genericResponse);
    } catch (err) {
      console.error('[otp/recover-userid] error:', err instanceof Error ? err.message : err);
      res.status(500).json({ error: 'Could not process your request right now. Please try again shortly.' });
    }
  });

  return router;
}
