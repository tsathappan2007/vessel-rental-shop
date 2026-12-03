const mongoose = require('mongoose');

const MAX_ITEM_QUANTITY = 500;
const MAX_RENTAL_DAYS = 90;
const MAX_ADVANCE_BOOKING_DAYS = 730;
const MAX_ADDRESS_LENGTH = 300;
const MIN_ADDRESS_LENGTH = 10;
const MAX_NAME_LENGTH = 100;
const MIN_NAME_LENGTH = 2;
const MAX_NOTES_LENGTH = 500;
const MAX_GMAPS_LENGTH = 500;
const MAX_AMOUNT_RUPEES = 10000000;

const EVENT_TYPES = [
  'Wedding',
  'Temple Festival',
  'Birthday',
  'Housewarming / Pooja',
  'Corporate / Catering',
  'Other',
];

const LEGACY_EVENT_TYPES = [...EVENT_TYPES, 'Corporate', 'General'];
const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
const UTR_REGEX = /^[A-Za-z0-9]{6,40}$/;

function dayNumberFromYmd(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return Math.floor(dt.getTime() / 86400000);
}

/**
 * Compute today's UTC day-number in Asia/Kolkata (IST, UTC+05:30)
 * so midnight-5:30 AM IST bookings match Indian calendar dates.
 */
function getIstTodayDayNumber(nowMs = Date.now()) {
  const istDate = new Date(nowMs + 330 * 60 * 1000);
  return Math.floor(
    Date.UTC(istDate.getUTCFullYear(), istDate.getUTCMonth(), istDate.getUTCDate()) / 86400000
  );
}

/**
 * Parse YYYY-MM-DD (or ISO string starting with YYYY-MM-DD) strictly without calendar rollover.
 */
function parseStrictDateInput(input) {
  if (!input) return null;
  if (input instanceof Date) {
    if (isNaN(input.getTime())) return null;
    return {
      date: input,
      dayNumber: Math.floor(
        Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()) / 86400000
      ),
    };
  }
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(trimmed);
  if (!ymdMatch) return null;

  const y = Number(ymdMatch[1]);
  const m = Number(ymdMatch[2]);
  const d = Number(ymdMatch[3]);
  const dayNum = dayNumberFromYmd(y, m, d);
  if (dayNum === null) return null;

  const parsed = new Date(trimmed.includes('T') ? trimmed : `${ymdMatch[1]}-${ymdMatch[2]}-${ymdMatch[3]}T00:00:00.000Z`);
  if (isNaN(parsed.getTime())) return null;

  return { date: parsed, dayNumber: dayNum };
}

/**
 * Parse a strictly valid integer item quantity in [1, maxQty].
 * Rejects decimals, booleans, empty strings, negatives, and out-of-range numbers.
 */
function parseStrictItemQuantity(raw, maxQty = MAX_ITEM_QUANTITY) {
  if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean' || typeof raw === 'object') {
    return null;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const num = Number(trimmed);
    return Number.isInteger(num) && num >= 1 && num <= maxQty ? num : null;
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1 || num > maxQty) {
    return null;
  }
  return num;
}

function validateCustomerName(raw) {
  if (typeof raw !== 'string') {
    return { valid: false, clean: '', error: 'Customer name is required' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, clean: '', error: 'Customer name is required' };
  }
  if (trimmed.length < MIN_NAME_LENGTH) {
    return { valid: false, clean: trimmed, error: `Customer name must be at least ${MIN_NAME_LENGTH} characters` };
  }
  if (trimmed.length > MAX_NAME_LENGTH) {
    return { valid: false, clean: trimmed, error: `Customer name cannot exceed ${MAX_NAME_LENGTH} characters` };
  }
  if (!/\p{L}/u.test(trimmed)) {
    return { valid: false, clean: trimmed, error: 'Customer name must contain letters' };
  }
  if (!/^[\p{L}\p{M}0-9\s.'\-&/,]+$/u.test(trimmed)) {
    return { valid: false, clean: trimmed, error: 'Customer name contains unsupported special characters' };
  }
  return { valid: true, clean: trimmed, error: '' };
}

function normalizeIndianPhone(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') {
    return { valid: false, clean: '', error: 'Mobile number is required' };
  }
  const trimmed = String(raw).trim();
  if (!trimmed) {
    return { valid: false, clean: '', error: 'Mobile number is required' };
  }
  if (!/^[+\d\s\-()]+$/.test(trimmed)) {
    return {
      valid: false,
      clean: '',
      error: 'Please enter a valid 10-digit Indian mobile number (digits only, optional +91)',
    };
  }
  let digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('+')) {
    if (digits.length === 12 && digits.startsWith('91')) {
      digits = digits.slice(2);
    } else {
      return { valid: false, clean: '', error: 'Only Indian (+91) 10-digit mobile numbers are supported' };
    }
  } else if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  if (!INDIAN_MOBILE_REGEX.test(digits)) {
    return {
      valid: false,
      clean: digits,
      error: 'Please enter a valid 10-digit mobile number starting with 6, 7, 8, or 9',
    };
  }
  return { valid: true, clean: digits, error: '' };
}

function validateAddress(raw) {
  if (typeof raw !== 'string') {
    return { valid: false, clean: '', error: 'Event / delivery address is required' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, clean: '', error: 'Event / delivery address is required' };
  }
  if (trimmed.length < MIN_ADDRESS_LENGTH) {
    return {
      valid: false,
      clean: trimmed,
      error: `Address must be at least ${MIN_ADDRESS_LENGTH} characters`,
    };
  }
  if (trimmed.length > MAX_ADDRESS_LENGTH) {
    return {
      valid: false,
      clean: trimmed,
      error: `Address cannot exceed ${MAX_ADDRESS_LENGTH} characters`,
    };
  }
  if (!/[\p{L}0-9]/u.test(trimmed)) {
    return { valid: false, clean: trimmed, error: 'Address must contain street, town, or landmark details' };
  }
  return { valid: true, clean: trimmed, error: '' };
}

function isOfficialGoogleMapsUrl(url) {
  const host = url.hostname.toLowerCase();
  const path = url.pathname.toLowerCase();
  if (host === 'maps.app.goo.gl' || host === 'g.page' || host === 'share.google') {
    return path.length > 1;
  }
  if (host === 'goo.gl') {
    return path.startsWith('/maps') && path.length > 5;
  }
  if (/^maps\.google\.[a-z.]{2,}$/.test(host)) {
    return true;
  }
  if (/^(www\.)?google\.[a-z.]{2,}$/.test(host)) {
    return path.startsWith('/maps') || url.searchParams.has('q');
  }
  return false;
}

function validateGoogleMapsUrl(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { valid: true, clean: '', error: '' };
  }
  if (typeof raw !== 'string') {
    return { valid: false, clean: '', error: 'Google Maps link must be a valid URL' };
  }
  const trimmed = raw.trim();
  if (trimmed.length > MAX_GMAPS_LENGTH) {
    return {
      valid: false,
      clean: trimmed,
      error: `Google Maps link cannot exceed ${MAX_GMAPS_LENGTH} characters`,
    };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, clean: trimmed, error: 'Google Maps link must be a valid http(s):// URL' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, clean: trimmed, error: 'Google Maps link must start with http:// or https://' };
  }
  if (!isOfficialGoogleMapsUrl(parsed)) {
    return {
      valid: false,
      clean: trimmed,
      error: 'Google Maps link must point to a valid Google Maps domain',
    };
  }
  return { valid: true, clean: trimmed, error: '' };
}

function validateNotes(raw) {
  if (raw === undefined || raw === null || raw === '') {
    return { valid: true, clean: '', error: '' };
  }
  if (typeof raw !== 'string') {
    return { valid: false, clean: '', error: 'Notes must be text' };
  }
  const trimmed = raw.trim();
  if (trimmed.length > MAX_NOTES_LENGTH) {
    return { valid: false, clean: trimmed, error: `Notes cannot exceed ${MAX_NOTES_LENGTH} characters` };
  }
  return { valid: true, clean: trimmed, error: '' };
}

function validateEventType(raw, { allowLegacy = false } = {}) {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { valid: false, clean: '', error: 'Event type is required' };
  }
  const trimmed = raw.trim();
  const allowed = allowLegacy ? LEGACY_EVENT_TYPES : EVENT_TYPES;
  if (!allowed.includes(trimmed)) {
    return { valid: false, clean: trimmed, error: 'Invalid event type selected' };
  }
  return { valid: true, clean: trimmed, error: '' };
}

function validateEventDates(
  eventDate,
  returnDate,
  { minToday = true, requireReturnDate = true, todayDay = getIstTodayDayNumber() } = {}
) {
  const parsedEvent = parseStrictDateInput(eventDate);
  if (!parsedEvent) {
    return { valid: false, error: 'Invalid event date', eventDate: null, returnDate: null };
  }
  if (minToday && parsedEvent.dayNumber < todayDay) {
    return { valid: false, error: 'Event date cannot be in the past', eventDate: null, returnDate: null };
  }
  if (parsedEvent.dayNumber > todayDay + MAX_ADVANCE_BOOKING_DAYS) {
    return {
      valid: false,
      error: `Event date cannot be more than ${MAX_ADVANCE_BOOKING_DAYS} days (2 years) in the future`,
      eventDate: null,
      returnDate: null,
    };
  }

  if (!returnDate) {
    if (requireReturnDate) {
      return { valid: false, error: 'Return date is required', eventDate: null, returnDate: null };
    }
    return {
      valid: true,
      error: '',
      eventDate: parsedEvent.date,
      returnDate: null,
      rentalDays: 1,
    };
  }

  const parsedReturn = parseStrictDateInput(returnDate);
  if (!parsedReturn) {
    return { valid: false, error: 'Invalid return date', eventDate: null, returnDate: null };
  }
  if (parsedReturn.dayNumber < parsedEvent.dayNumber) {
    return {
      valid: false,
      error: 'Return date cannot be earlier than event date',
      eventDate: null,
      returnDate: null,
    };
  }
  const diffDays = parsedReturn.dayNumber - parsedEvent.dayNumber;
  if (diffDays > MAX_RENTAL_DAYS) {
    return {
      valid: false,
      error: `Rental duration cannot exceed ${MAX_RENTAL_DAYS} days`,
      eventDate: null,
      returnDate: null,
    };
  }

  return {
    valid: true,
    error: '',
    eventDate: parsedEvent.date,
    returnDate: parsedReturn.date,
    rentalDays: Math.max(1, diffDays),
  };
}

function validateWholeRupeeAmount(
  raw,
  { min = 0, max = MAX_AMOUNT_RUPEES, required = true, label = 'Amount' } = {}
) {
  if (typeof raw === 'boolean' || (raw !== null && typeof raw === 'object')) {
    return { valid: false, value: 0, error: `${label} must be a whole number` };
  }
  const str = raw === undefined || raw === null ? '' : String(raw).trim();
  if (!str) {
    if (required) {
      return { valid: false, value: 0, error: `${label} is required` };
    }
    return { valid: true, value: 0, error: '' };
  }
  if (!/^\d+$/.test(str)) {
    return { valid: false, value: 0, error: `${label} must be a whole rupee amount (no decimals)` };
  }
  const num = Number(str);
  if (!Number.isSafeInteger(num)) {
    return { valid: false, value: 0, error: `${label} is too large` };
  }
  if (num < min) {
    return { valid: false, value: num, error: `${label} must be at least ₹${min.toLocaleString('en-IN')}` };
  }
  if (num > max) {
    return { valid: false, value: num, error: `${label} cannot exceed ₹${max.toLocaleString('en-IN')}` };
  }
  return { valid: true, value: num, error: '' };
}

function validateUpiRef(raw, { required = true } = {}) {
  if (raw !== undefined && raw !== null && typeof raw !== 'string') {
    return { valid: false, clean: '', error: 'UPI UTR / Reference must be a text string' };
  }
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    if (required) {
      return { valid: false, clean: '', error: 'UPI UTR / Transaction Reference is required' };
    }
    return { valid: true, clean: '', error: '' };
  }
  if (!UTR_REGEX.test(trimmed)) {
    return {
      valid: false,
      clean: trimmed,
      error: 'Please provide a valid alphanumeric UPI UTR / Transaction Reference (6-40 characters)',
    };
  }
  return { valid: true, clean: trimmed, error: '' };
}

function validateBookingItemsList(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { valid: false, error: 'At least one vessel item is required' };
  }
  if (items.length > 100) {
    return { valid: false, error: 'Too many line items in a single booking' };
  }

  const seenIds = new Set();
  const normalized = [];
  for (const item of items) {
    if (!item || typeof item !== 'object' || !item.itemId) {
      return { valid: false, error: 'Each line item must specify a vessel item' };
    }
    const idStr = String(item.itemId);
    if (!mongoose.Types.ObjectId.isValid(idStr)) {
      return { valid: false, error: 'Invalid vessel item ID provided' };
    }
    if (seenIds.has(idStr)) {
      return { valid: false, error: 'Duplicate vessel items are not allowed; combine quantities into one row' };
    }
    seenIds.add(idStr);

    const quantity = parseStrictItemQuantity(item.quantity);
    if (!quantity) {
      return {
        valid: false,
        error: `Quantity must be a whole number between 1 and ${MAX_ITEM_QUANTITY}`,
      };
    }
    normalized.push({
      itemId: idStr,
      quantity,
      returnedQuantity: item.returnedQuantity,
    });
  }

  return { valid: true, error: '', items: normalized };
}

module.exports = {
  MAX_ITEM_QUANTITY,
  MAX_RENTAL_DAYS,
  MAX_ADVANCE_BOOKING_DAYS,
  MAX_ADDRESS_LENGTH,
  MIN_ADDRESS_LENGTH,
  MAX_NAME_LENGTH,
  MIN_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  MAX_GMAPS_LENGTH,
  MAX_AMOUNT_RUPEES,
  EVENT_TYPES,
  LEGACY_EVENT_TYPES,
  INDIAN_MOBILE_REGEX,
  UTR_REGEX,
  getIstTodayDayNumber,
  parseStrictDateInput,
  parseStrictItemQuantity,
  validateCustomerName,
  normalizeIndianPhone,
  validateAddress,
  isOfficialGoogleMapsUrl,
  validateGoogleMapsUrl,
  validateNotes,
  validateEventType,
  validateEventDates,
  validateWholeRupeeAmount,
  validateUpiRef,
  validateBookingItemsList,
};
