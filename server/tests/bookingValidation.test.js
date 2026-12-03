const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const {
  validateCustomerName,
  normalizeIndianPhone,
  validateAddress,
  validateGoogleMapsUrl,
  validateNotes,
  validateEventType,
  validateEventDates,
  validateWholeRupeeAmount,
  validateUpiRef,
  validateBookingItemsList,
  parseStrictItemQuantity,
  getIstTodayDayNumber,
} = require('../utils/bookingValidation');

function ymdFromDayNumber(dayNum) {
  return new Date(dayNum * 86400000).toISOString().slice(0, 10);
}

test('normalizeIndianPhone accepts valid 10-digit Indian mobiles and +91/0 prefixes', () => {
  assert.deepEqual(normalizeIndianPhone('9876543210'), { valid: true, clean: '9876543210', error: '' });
  assert.deepEqual(normalizeIndianPhone('+91 98765-43210'), { valid: true, clean: '9876543210', error: '' });
  assert.deepEqual(normalizeIndianPhone('09876543210'), { valid: true, clean: '9876543210', error: '' });
  assert.deepEqual(normalizeIndianPhone('6123456789'), { valid: true, clean: '6123456789', error: '' });
});

test('normalizeIndianPhone rejects invalid prefixes, letters, wrong length, and foreign country codes', () => {
  assert.equal(normalizeIndianPhone('').valid, false);
  assert.equal(normalizeIndianPhone('5123456789').valid, false);
  assert.equal(normalizeIndianPhone('1234567890').valid, false);
  assert.equal(normalizeIndianPhone('987654321').valid, false);
  assert.equal(normalizeIndianPhone('9876543210123').valid, false);
  assert.equal(normalizeIndianPhone('98765abc10').valid, false);
  assert.equal(normalizeIndianPhone('+1 9876543210').valid, false);
});

test('validateCustomerName supports English and Tamil names and rejects invalid names', () => {
  assert.equal(validateCustomerName('Meenakshi Sundaram').valid, true);
  assert.equal(validateCustomerName('மீனாட்சி சுந்தரம்').valid, true);
  assert.equal(validateCustomerName("S. K. Catering & Co.").valid, true);

  assert.equal(validateCustomerName('').valid, false);
  assert.equal(validateCustomerName('A').valid, false);
  assert.equal(validateCustomerName('12345').valid, false);
  assert.equal(validateCustomerName('A'.repeat(101)).valid, false);
  assert.equal(validateCustomerName('<script>alert(1)</script>').valid, false);
});

test('validateAddress enforces 10-300 chars and meaningful text', () => {
  assert.equal(validateAddress('12 Manthoppu Street, Devakottai').valid, true);
  assert.equal(validateAddress('123, அம்மன் கோவில் தெரு, தேவகோட்டை').valid, true);

  assert.equal(validateAddress('').valid, false);
  assert.equal(validateAddress('Short').valid, false);
  assert.equal(validateAddress('..........').valid, false);
  assert.equal(validateAddress('A'.repeat(301)).valid, false);
});

test('validateGoogleMapsUrl allows empty or official Google Maps links only', () => {
  assert.equal(validateGoogleMapsUrl('').valid, true);
  assert.equal(validateGoogleMapsUrl('https://maps.app.goo.gl/abc123').valid, true);
  assert.equal(validateGoogleMapsUrl('https://www.google.com/maps/place/Devakottai').valid, true);
  assert.equal(validateGoogleMapsUrl('https://maps.google.co.in/?q=10.0,78.0').valid, true);
  assert.equal(validateGoogleMapsUrl('https://goo.gl/maps/xyz123').valid, true);

  assert.equal(validateGoogleMapsUrl('http://abcd').valid, false);
  assert.equal(validateGoogleMapsUrl('https://evil.example.com/maps').valid, false);
  assert.equal(validateGoogleMapsUrl('javascript:alert(1)').valid, false);
  assert.equal(validateGoogleMapsUrl('https://maps.app.goo.gl/').valid, false);
});

test('validateNotes and validateEventType enforce bounds and allowlist', () => {
  assert.equal(validateNotes('').valid, true);
  assert.equal(validateNotes('Deliver before 7 AM').valid, true);
  assert.equal(validateNotes('N'.repeat(501)).valid, false);

  assert.equal(validateEventType('Wedding').valid, true);
  assert.equal(validateEventType('Housewarming / Pooja').valid, true);
  assert.equal(validateEventType('Corporate').valid, false);
  assert.equal(validateEventType('Corporate', { allowLegacy: true }).valid, true);
});

test('validateEventDates enforces IST today, max 730 days ahead, return >= event, max 90 days', () => {
  const todayDay = getIstTodayDayNumber();
  const today = ymdFromDayNumber(todayDay);
  const tomorrow = ymdFromDayNumber(todayDay + 1);
  const yesterday = ymdFromDayNumber(todayDay - 1);
  const overTwoYears = ymdFromDayNumber(todayDay + 731);
  const plus91Days = ymdFromDayNumber(todayDay + 91);

  assert.equal(validateEventDates(today, tomorrow, { todayDay }).valid, true);
  assert.equal(validateEventDates(today, today, { todayDay }).valid, true);

  assert.equal(validateEventDates(yesterday, today, { todayDay }).valid, false);
  assert.equal(validateEventDates(overTwoYears, overTwoYears, { todayDay }).valid, false);
  assert.equal(validateEventDates(tomorrow, today, { todayDay }).valid, false);
  assert.equal(validateEventDates(today, plus91Days, { todayDay }).valid, false);
  assert.equal(validateEventDates('2026-02-30', '2026-03-01', { todayDay }).valid, false);
});

test('validateWholeRupeeAmount rejects decimals, negatives, and out-of-range amounts', () => {
  assert.deepEqual(validateWholeRupeeAmount('500', { min: 1, max: 1000 }), { valid: true, value: 500, error: '' });
  assert.equal(validateWholeRupeeAmount('0', { min: 1, max: 1000 }).valid, false);
  assert.equal(validateWholeRupeeAmount('1001', { min: 1, max: 1000 }).valid, false);
  assert.equal(validateWholeRupeeAmount('100.5', { min: 1, max: 1000 }).valid, false);
  assert.equal(validateWholeRupeeAmount('-50', { min: 0, max: 1000 }).valid, false);
  assert.equal(validateWholeRupeeAmount('', { min: 1, max: 1000, required: true }).valid, false);
  assert.deepEqual(validateWholeRupeeAmount('', { min: 0, max: 1000, required: false }), { valid: true, value: 0, error: '' });
});

test('validateUpiRef enforces 6-40 alphanumeric characters', () => {
  assert.equal(validateUpiRef('412389123456').valid, true);
  assert.equal(validateUpiRef('TXN2026ABC99').valid, true);
  assert.equal(validateUpiRef('12345').valid, false);
  assert.equal(validateUpiRef('UTR-123456').valid, false);
  assert.equal(validateUpiRef('').valid, false);
  assert.equal(validateUpiRef('', { required: false }).valid, true);
});

test('validateBookingItemsList rejects empty, duplicates, invalid ObjectIds, and non-integer quantities', () => {
  const id1 = new mongoose.Types.ObjectId().toString();
  const id2 = new mongoose.Types.ObjectId().toString();

  assert.equal(validateBookingItemsList([{ itemId: id1, quantity: 10 }, { itemId: id2, quantity: 5 }]).valid, true);
  assert.equal(validateBookingItemsList([]).valid, false);
  assert.equal(validateBookingItemsList([{ itemId: id1, quantity: 10 }, { itemId: id1, quantity: 5 }]).valid, false);
  assert.equal(validateBookingItemsList([{ itemId: 'not-an-id', quantity: 5 }]).valid, false);
  assert.equal(parseStrictItemQuantity('1.5'), null);
  assert.equal(parseStrictItemQuantity('501'), null);
  assert.equal(parseStrictItemQuantity('10'), 10);
});
