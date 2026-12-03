export const MAX_ITEM_QUANTITY = 500;
export const MAX_RENTAL_DAYS = 90;
export const MAX_ADVANCE_BOOKING_DAYS = 730;
export const MAX_ADDRESS_LENGTH = 300;
export const MIN_ADDRESS_LENGTH = 10;
export const MAX_NAME_LENGTH = 100;
export const MIN_NAME_LENGTH = 2;
export const MAX_NOTES_LENGTH = 500;
export const MAX_GMAPS_LENGTH = 500;
export const MAX_AMOUNT_RUPEES = 10000000;

export const EVENT_TYPES = [
  'Wedding',
  'Temple Festival',
  'Birthday',
  'Housewarming / Pooja',
  'Corporate / Catering',
  'Other',
];

export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
export const UTR_REGEX = /^[A-Za-z0-9]{6,40}$/;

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

export function formatLocalDateYmd(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToYmd(ymd, days) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
  if (!match) return '';
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  dt.setUTCDate(dt.getUTCDate() + days);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseStrictCalendarDayNumber(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  return dayNumberFromYmd(Number(match[1]), Number(match[2]), Number(match[3]));
}

export function getLocalTodayDayNumber() {
  const now = new Date();
  return dayNumberFromYmd(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function validateCustomerName(raw) {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    return { valid: false, clean: '', error: 'Full name is required' };
  }
  if (trimmed.length < MIN_NAME_LENGTH) {
    return { valid: false, clean: trimmed, error: `Full name must be at least ${MIN_NAME_LENGTH} characters` };
  }
  if (trimmed.length > MAX_NAME_LENGTH) {
    return { valid: false, clean: trimmed, error: `Full name cannot exceed ${MAX_NAME_LENGTH} characters` };
  }
  if (!/\p{L}/u.test(trimmed)) {
    return { valid: false, clean: trimmed, error: 'Full name must contain letters' };
  }
  if (!/^[\p{L}\p{M}0-9\s.'\-&/,]+$/u.test(trimmed)) {
    return { valid: false, clean: trimmed, error: 'Full name contains unsupported special characters' };
  }
  return { valid: true, clean: trimmed, error: '' };
}

export function normalizeIndianPhone(raw) {
  const trimmed = typeof raw === 'string' || typeof raw === 'number' ? String(raw).trim() : '';
  if (!trimmed) {
    return { valid: false, clean: '', error: 'Mobile number is required' };
  }
  if (!/^[+\d\s\-()]+$/.test(trimmed)) {
    return {
      valid: false,
      clean: '',
      error: 'Enter a valid 10-digit Indian mobile number (digits only, optional +91)',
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
      error: 'Enter a valid 10-digit mobile number starting with 6, 7, 8, or 9',
    };
  }
  return { valid: true, clean: digits, error: '' };
}

export function validateAddress(raw) {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    return { valid: false, clean: '', error: 'Event / delivery address is required' };
  }
  if (trimmed.length < MIN_ADDRESS_LENGTH) {
    return {
      valid: false,
      clean: trimmed,
      error: `Please enter a complete address (at least ${MIN_ADDRESS_LENGTH} characters)`,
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

export function isOfficialGoogleMapsUrl(url) {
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

export function validateGoogleMapsUrl(raw) {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    return { valid: true, clean: '', error: '' };
  }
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
    return { valid: false, clean: trimmed, error: 'Please enter a valid URL starting with https://' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, clean: trimmed, error: 'Google Maps link must start with http:// or https://' };
  }
  if (!isOfficialGoogleMapsUrl(parsed)) {
    return {
      valid: false,
      clean: trimmed,
      error: 'Please enter a valid Google Maps link (e.g. maps.google.com or maps.app.goo.gl)',
    };
  }
  return { valid: true, clean: trimmed, error: '' };
}

export function validateNotes(raw) {
  if (raw === undefined || raw === null) {
    return { valid: true, clean: '', error: '' };
  }
  const trimmed = typeof raw === 'string' ? raw.trim() : String(raw).trim();
  if (trimmed.length > MAX_NOTES_LENGTH) {
    return { valid: false, clean: trimmed, error: `Notes cannot exceed ${MAX_NOTES_LENGTH} characters` };
  }
  return { valid: true, clean: trimmed, error: '' };
}

export function validateEventType(raw) {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed || !EVENT_TYPES.includes(trimmed)) {
    return { valid: false, clean: '', error: 'Please select a valid event type' };
  }
  return { valid: true, clean: trimmed, error: '' };
}

export function validateEventDates(eventDate, returnDate, { minToday = true, todayDay = getLocalTodayDayNumber() } = {}) {
  const errors = { eventDate: '', returnDate: '' };

  if (!eventDate) {
    errors.eventDate = 'Event date is required';
  }
  if (!returnDate) {
    errors.returnDate = 'Return date is required';
  }

  const evDay = eventDate ? parseStrictCalendarDayNumber(eventDate) : null;
  if (eventDate && evDay === null) {
    errors.eventDate = 'Please enter a valid event date';
  } else if (evDay !== null) {
    if (minToday && evDay < todayDay) {
      errors.eventDate = 'Event date cannot be in the past';
    } else if (evDay > todayDay + MAX_ADVANCE_BOOKING_DAYS) {
      errors.eventDate = `Event date cannot be more than ${MAX_ADVANCE_BOOKING_DAYS} days (2 years) ahead`;
    }
  }

  const retDay = returnDate ? parseStrictCalendarDayNumber(returnDate) : null;
  if (returnDate && retDay === null) {
    errors.returnDate = 'Please enter a valid return date';
  } else if (retDay !== null && evDay !== null) {
    if (retDay < evDay) {
      errors.returnDate = 'Return date cannot be earlier than event date';
    } else if (retDay - evDay > MAX_RENTAL_DAYS) {
      errors.returnDate = `Rental duration cannot exceed ${MAX_RENTAL_DAYS} days`;
    }
  }

  return {
    valid: !errors.eventDate && !errors.returnDate,
    errors,
  };
}

export function validateWholeRupeeAmount(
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

export function validateUpiRef(raw, { required = true } = {}) {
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
      error: 'UPI UTR / Reference must be 6-40 alphanumeric characters (e.g. 12-digit UTR)',
    };
  }
  return { valid: true, clean: trimmed, error: '' };
}

/**
 * Compute max allowed quantity for a given row without letting duplicate rows
 * referencing the same itemId exceed MAX_ITEM_QUANTITY combined.
 */
export function getRemainingItemLimit(itemRows, rowIndex, maxPerItem = MAX_ITEM_QUANTITY) {
  const currentRow = itemRows[rowIndex];
  if (!currentRow?.itemId) return maxPerItem;

  const usedByOtherRows = itemRows.reduce((sum, r, idx) => {
    if (idx === rowIndex || r.itemId !== currentRow.itemId) return sum;
    return sum + Math.max(0, Number(r.quantity) || 0);
  }, 0);

  return Math.max(1, maxPerItem - usedByOtherRows);
}

/**
 * Validate every item row: requires >= 1 row, no blank rows, no duplicate vessels,
 * active inventory match (when inventory is loaded), and whole-number quantity in [1, maxPerItem].
 */
export function validateBookingItems(itemRows, inventory = [], maxPerItem = MAX_ITEM_QUANTITY) {
  if (!Array.isArray(itemRows) || itemRows.length === 0) {
    return {
      valid: false,
      message: 'Please add at least one vessel item',
      rowErrors: [],
      validItems: [],
    };
  }

  if (itemRows.length > 100) {
    return {
      valid: false,
      message: 'Too many line items in a single booking (max 100)',
      rowErrors: itemRows.map(() => ''),
      validItems: [],
    };
  }

  const invMap = new Map(inventory.map((i) => [i._id, i]));
  const seenIds = new Set();
  const rowErrors = itemRows.map(() => '');
  const sanitized = [];
  let firstMessage = '';

  itemRows.forEach((row, idx) => {
    if (!row?.itemId) {
      rowErrors[idx] = 'Please select a vessel or remove this empty row';
      if (!firstMessage) firstMessage = rowErrors[idx];
      return;
    }

    if (inventory.length > 0 && !invMap.has(row.itemId)) {
      rowErrors[idx] = 'Selected vessel is no longer available';
      if (!firstMessage) firstMessage = rowErrors[idx];
      return;
    }

    const itemName = invMap.get(row.itemId)?.name || 'selected vessel';

    if (seenIds.has(row.itemId)) {
      rowErrors[idx] = `"${itemName}" is already selected above — update its quantity instead`;
      if (!firstMessage) firstMessage = rowErrors[idx];
      return;
    }
    seenIds.add(row.itemId);

    const qtyStr = row.quantity === undefined || row.quantity === null ? '' : String(row.quantity).trim();
    const qty = /^\d+$/.test(qtyStr) ? Number(qtyStr) : NaN;
    if (!Number.isInteger(qty) || qty < 1 || qty > maxPerItem) {
      rowErrors[idx] = `Quantity for "${itemName}" must be a whole number between 1 and ${maxPerItem}`;
      if (!firstMessage) firstMessage = rowErrors[idx];
      return;
    }

    sanitized.push({ ...row, quantity: qty });
  });

  const valid = rowErrors.every((err) => !err) && sanitized.length > 0;
  return {
    valid,
    message: firstMessage || (valid ? '' : 'Please select at least one valid vessel item'),
    rowErrors,
    validItems: valid ? sanitized : [],
  };
}
