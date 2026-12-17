export const OFFER_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export function isOfferOlderThanOneMonth(dateValue, now = Date.now()) {
  const created = Date.parse(dateValue || '');
  if (!Number.isFinite(created)) return false;
  return now - created > OFFER_MAX_AGE_MS;
}

export function classifyOfferCheck(statusCode) {
  if (statusCode === 200) return 'exists';
  if (statusCode === 404 || statusCode === 410) return 'gone';
  return 'unknown';
}

export function planFreshness(offers, { now = Date.now(), canVerify = false, checks = new Map() } = {}) {
  const deleteIds = [];
  const keepIds = [];

  for (const offer of offers) {
    if (!offer?.id || !isOfferOlderThanOneMonth(offer.dateCreation, now)) continue;
    if (!canVerify) {
      deleteIds.push(offer.id);
      continue;
    }
    const status = checks.get(offer.id);
    if (status === 'exists') keepIds.push(offer.id);
    else if (status === 'gone') deleteIds.push(offer.id);
  }

  return { deleteIds, keepIds };
}
