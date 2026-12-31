import test from 'node:test';
import assert from 'node:assert/strict';
import { parseChatBookingIntent, normalizeSlotTime } from './chatBookingParser';

test('normalizeSlotTime converts 24h and natural Indian hours accurately', () => {
  assert.equal(normalizeSlotTime(4, 0, undefined), '04:00 PM');
  assert.equal(normalizeSlotTime(10, 30, 'AM'), '10:30 AM');
  assert.equal(normalizeSlotTime(16, 0, undefined), '04:00 PM');
  assert.equal(normalizeSlotTime(12, 0, undefined), '12:00 PM');
});

test('parseChatBookingIntent parses Hinglish, Hindi, and English slot requests', () => {
  const fixedNow = new Date('2026-12-28T09:00:00Z');

  const hinglish = parseChatBookingIntent('meri website ke liye kal 4 baje slot book kar do', fixedNow);
  assert.equal(hinglish.isBookingRequest, true);
  assert.equal(hinglish.preferredDate, '2026-12-29');
  assert.equal(hinglish.preferredTime, '04:00 PM');

  const simple = parseChatBookingIntent('aap hamare liye slot book kar do', fixedNow);
  assert.equal(simple.isBookingRequest, true);
  assert.equal(simple.preferredDate, undefined);

  const engWithPhone = parseChatBookingIntent('book a slot 2026-12-30 at 10:30 AM phone 9876543210', fixedNow);
  assert.equal(engWithPhone.isBookingRequest, true);
  assert.equal(engWithPhone.preferredDate, '2026-12-30');
  assert.equal(engWithPhone.preferredTime, '10:30 AM');
  assert.equal(engWithPhone.phone, '9876543210');

  const hindi = parseChatBookingIntent('कल सुबह 10 बजे स्लॉट बुक कर दो', fixedNow);
  assert.equal(hindi.isBookingRequest, true);
  assert.equal(hindi.preferredDate, '2026-12-29');

  const nonBooking = parseChatBookingIntent('show me jewellery website demos', fixedNow);
  assert.equal(nonBooking.isBookingRequest, false);
});
