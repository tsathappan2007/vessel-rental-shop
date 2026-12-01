function toUtcDayNumber(dateInput) {
  if (!dateInput) return null;
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateInput)) {
    const [y, m, d] = dateInput.slice(0, 10).split('-').map(Number);
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  }
  const dt = new Date(dateInput);
  if (isNaN(dt.getTime())) return null;
  return Math.floor(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()) / 86400000);
}

/**
 * Compute billable rental days between eventDate and returnDate using UTC calendar days.
 * Same-day (10->10) = 1 day, next-day (10->11) = 1 day, 10->12 = 2 days, etc.
 */
function calculateRentalDays(eventDate, returnDate) {
  const start = toUtcDayNumber(eventDate);
  const end = toUtcDayNumber(returnDate);
  if (start === null || end === null) return 1;
  return Math.max(1, end - start);
}

module.exports = {
  toUtcDayNumber,
  calculateRentalDays,
};
