// Plan date rules, shared by the browser (route guards, mock payments) and the payment server functions
// (functions/_lib/server.js activatePlan, functions/api/test-activate.js). No imports: safe everywhere.

// Accepts a Firestore Timestamp, a Date, an ISO string or a millisecond number.
export const toDate = (value) => {
  if (value == null || value === '') return null;
  const d = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** A plan counts as active only with a plan type, planActive true AND an end date that is still ahead. */
export function isPlanActive(profile, now = new Date()) {
  if (!profile?.planType || !profile.planActive) return false;
  const expiry = toDate(profile.planExpiry);
  return !!expiry && expiry > now;
}

/**
 * End date after a new payment. Still active: one year from the CURRENT end date (no days are lost when
 * renewing early). Expired or never bought: one year from the payment date. planExpiry and renewalDate
 * are always set to this same date.
 */
export function nextPlanExpiry(profile, now = new Date()) {
  const base = isPlanActive(profile, now) ? toDate(profile.planExpiry) : now;
  const next = new Date(base.getTime());
  next.setFullYear(next.getFullYear() + 1);
  return next;
}
