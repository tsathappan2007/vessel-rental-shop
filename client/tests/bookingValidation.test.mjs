import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EVENT_TYPES,
  formatLocalDateYmd,
  addDaysToYmd,
  validateCustomerName,
  normalizeIndianPhone,
  validateAddress,
  validateGoogleMapsUrl,
  validateNotes,
  validateEventType,
  validateEventDates,
  validateWholeRupeeAmount,
  validateUpiRef,
  validateBookingItems,
} from '../src/utils/bookingValidation.js';

const INV = [
  { _id: 'item1', name: 'Biriyani Anda', pricePerUnit: 200 },
  { _id: 'item2', name: 'Serving Spoon', pricePerUnit: 0 },
];

test('client phone, name, address, maps URL, notes, eventType validation', () => {
  assert.equal(normalizeIndianPhone('+91 98765 43210').clean, '9876543210');
  assert.equal(normalizeIndianPhone('5876543210').valid, false);
  assert.equal(validateCustomerName('தமிழ்செல்வன்').valid, true);
  assert.equal(validateCustomerName('99').valid, false);
  assert.equal(validateAddress('No. 5, Temple Street, Devakottai').valid, true);
  assert.equal(validateAddress('short').valid, false);
  assert.equal(validateGoogleMapsUrl('https://maps.app.goo.gl/xyz999').valid, true);
  assert.equal(validateGoogleMapsUrl('https://example.com/maps').valid, false);
  assert.equal(validateNotes('N'.repeat(501)).valid, false);
  assert.equal(validateEventType(EVENT_TYPES[0]).valid, true);
  assert.equal(validateEventType('Unknown').valid, false);
});

test('client date validation enforces today..+730d and returnDate..+90d', () => {
  const today = formatLocalDateYmd();
  const yesterday = addDaysToYmd(today, -1);
  const tomorrow = addDaysToYmd(today, 1);
  const plus91 = addDaysToYmd(today, 91);

  assert.equal(validateEventDates(today, tomorrow).valid, true);
  assert.equal(validateEventDates(yesterday, today).valid, false);
  assert.equal(validateEventDates(tomorrow, today).valid, false);
  assert.equal(validateEventDates(today, plus91).valid, false);
});

test('client validateBookingItems flags blank rows, duplicate rows, and fractional quantities', () => {
  const ok = validateBookingItems([{ itemId: 'item1', quantity: '10' }], INV);
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.validItems, [{ itemId: 'item1', quantity: 10 }]);

  const blankRow = validateBookingItems(
    [
      { itemId: 'item1', quantity: 2 },
      { itemId: '', quantity: 1 },
    ],
    INV
  );
  assert.equal(blankRow.valid, false);
  assert.ok(blankRow.rowErrors[1]);

  const dupRow = validateBookingItems(
    [
      { itemId: 'item1', quantity: 2 },
      { itemId: 'item1', quantity: 3 },
    ],
    INV
  );
  assert.equal(dupRow.valid, false);
  assert.ok(dupRow.rowErrors[1]);

  const decQty = validateBookingItems([{ itemId: 'item1', quantity: '2.5' }], INV);
  assert.equal(decQty.valid, false);
  assert.ok(decQty.rowErrors[0]);
});

test('client whole rupee & UTR validation rejects clamping/decimal/zero UPI loopholes', () => {
  assert.equal(validateWholeRupeeAmount('0', { min: 1, max: 500, label: 'Advance amount' }).valid, false);
  assert.equal(validateWholeRupeeAmount('600', { min: 1, max: 500, label: 'Amount Paid' }).valid, false);
  assert.equal(validateWholeRupeeAmount('250.5', { min: 1, max: 500, label: 'Amount Paid' }).valid, false);
  assert.equal(validateWholeRupeeAmount('250', { min: 1, max: 500, label: 'Amount Paid' }).valid, true);
  assert.equal(validateUpiRef('412389123456').valid, true);
  assert.equal(validateUpiRef('1234').valid, false);
});
