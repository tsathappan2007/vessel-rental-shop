const MAX_ITEM_QUANTITY = 500;

/**
 * Parse a strictly valid integer item quantity in [1, maxQty].
 * Rejects decimals, booleans, empty strings, negatives, and out-of-range numbers.
 */
function parseStrictItemQuantity(raw, maxQty = MAX_ITEM_QUANTITY) {
  if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean') {
    return null;
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1 || num > maxQty) {
    return null;
  }
  return num;
}

module.exports = {
  MAX_ITEM_QUANTITY,
  parseStrictItemQuantity,
};
