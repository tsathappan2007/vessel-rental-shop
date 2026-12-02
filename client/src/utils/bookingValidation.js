export const MAX_ITEM_QUANTITY = 500;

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
 * Validate item rows before submitting: requires >= 1 valid item,
 * whole-number quantities in [1, maxPerItem], and combined per-item total <= maxPerItem.
 */
export function validateBookingItems(itemRows, inventory = [], maxPerItem = MAX_ITEM_QUANTITY) {
  const activeRows = itemRows.filter((r) => Boolean(r.itemId));
  if (activeRows.length === 0) {
    return { valid: false, message: 'Please choose at least one vessel item' };
  }

  const perItemTotals = {};
  const sanitized = [];

  for (const row of activeRows) {
    const qty = Number(row.quantity);
    const itemName = inventory.find((i) => i._id === row.itemId)?.name || 'selected vessel';

    if (!Number.isInteger(qty) || qty < 1 || qty > maxPerItem) {
      return {
        valid: false,
        message: `Quantity for "${itemName}" must be a whole number between 1 and ${maxPerItem}`,
      };
    }

    perItemTotals[row.itemId] = (perItemTotals[row.itemId] || 0) + qty;
    if (perItemTotals[row.itemId] > maxPerItem) {
      return {
        valid: false,
        message: `Combined quantity for "${itemName}" cannot exceed ${maxPerItem} units`,
      };
    }

    sanitized.push({ ...row, quantity: qty });
  }

  return { valid: true, validItems: sanitized };
}
