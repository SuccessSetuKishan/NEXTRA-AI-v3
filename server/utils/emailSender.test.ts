import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RESEND_SANDBOX_FROM,
  extractEmailAddress,
  extractEmailDomain,
  hasVerifiedStyleCustomDomain,
  isFreeMailSender,
  isResendSmtpHost,
  resolveResendFrom,
  resolveSmtpFrom,
} from './emailSender.js';

test('extractEmailAddress and extractEmailDomain handle bare, quoted, and display-name formats', () => {
  assert.equal(extractEmailAddress('NEXTRA AI <NextraAI.Team@Gmail.com>'), 'nextraai.team@gmail.com');
  assert.equal(extractEmailAddress('"nextraai.team@gmail.com"'), 'nextraai.team@gmail.com');
  assert.equal(extractEmailAddress('hello@nextra-ai.in'), 'hello@nextra-ai.in');
  assert.equal(extractEmailDomain('NEXTRA AI <hello@nextra-ai.in>'), 'nextra-ai.in');
  assert.equal(extractEmailDomain('invalid'), '');
});

test('isFreeMailSender detects gmail and other consumer domains', () => {
  assert.equal(isFreeMailSender('nextraai.team@gmail.com'), true);
  assert.equal(isFreeMailSender('"nextraai.team@gmail.com"'), true);
  assert.equal(isFreeMailSender('NEXTRA AI <owner@yahoo.co.in>'), true);
  assert.equal(isFreeMailSender('owner@outlook.com'), true);
  assert.equal(isFreeMailSender('noreply@nextra-ai.in'), false);
  assert.equal(isFreeMailSender('onboarding@resend.dev'), false);
});

test('hasVerifiedStyleCustomDomain rejects empty, sandbox, and gmail senders', () => {
  assert.equal(hasVerifiedStyleCustomDomain(''), false);
  assert.equal(hasVerifiedStyleCustomDomain('NEXTRA AI <onboarding@resend.dev>'), false);
  assert.equal(hasVerifiedStyleCustomDomain('nextraai.team@gmail.com'), false);
  assert.equal(hasVerifiedStyleCustomDomain('"nextraai.team@gmail.com"'), false);
  assert.equal(hasVerifiedStyleCustomDomain('NEXTRA AI <noreply@nextra-ai.in>'), true);
});

test('resolveResendFrom falls back cleanly for gmail.com and preserves reply-to address', () => {
  const res = resolveResendFrom('NEXTRA AI <nextraai.team@gmail.com>');
  assert.equal(res.from, RESEND_SANDBOX_FROM);
  assert.equal(res.fallbackUsed, true);
  assert.equal(res.originalAddress, 'nextraai.team@gmail.com');
  assert.equal(res.reason, 'unverified-freemail-domain');

  const quoted = resolveResendFrom('"nextraai.team@gmail.com"');
  assert.equal(quoted.from, RESEND_SANDBOX_FROM);
  assert.equal(quoted.fallbackUsed, true);
  assert.equal(quoted.originalAddress, 'nextraai.team@gmail.com');

  const custom = resolveResendFrom('NEXTRA AI <hello@nextra-ai.in>');
  assert.equal(custom.from, 'NEXTRA AI <hello@nextra-ai.in>');
  assert.equal(custom.fallbackUsed, false);

  const empty = resolveResendFrom('');
  assert.equal(empty.from, RESEND_SANDBOX_FROM);
  assert.equal(empty.fallbackUsed, false);
});

test('isResendSmtpHost and resolveSmtpFrom guard smtp.resend.com while preserving smtp.gmail.com', () => {
  assert.equal(isResendSmtpHost('smtp.resend.com'), true);
  assert.equal(isResendSmtpHost('SMTP.RESEND.COM'), true);
  assert.equal(isResendSmtpHost('smtp.gmail.com'), false);

  const resendSmtp = resolveSmtpFrom('nextraai.team@gmail.com', 'resend', 'smtp.resend.com');
  assert.equal(resendSmtp.from, RESEND_SANDBOX_FROM);
  assert.equal(resendSmtp.fallbackUsed, true);
  assert.equal(resendSmtp.originalAddress, 'nextraai.team@gmail.com');

  const gmailSmtp = resolveSmtpFrom('nextraai.team@gmail.com', 'nextraai.team@gmail.com', 'smtp.gmail.com');
  assert.equal(gmailSmtp.from, 'nextraai.team@gmail.com');
  assert.equal(gmailSmtp.fallbackUsed, false);
});

