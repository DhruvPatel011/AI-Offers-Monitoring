import { calendarDate, fmtIST, scanTimestamp, snapshotStaleMs } from './data.mjs';

export const activeOffer = 'Active (reviewed terms)';
export const claimDeadline = item => item.claimDeadline ?? item.expiry;

export function offerVerification(item, now = Date.now()) {
  if (item.verification === 'unverified') return 'Unverified';
  if (item.verification === 'needs-recheck' || item.stale || item.status === 'Needs recheck' ||
      (scanTimestamp(item.verifiedAt) && now - Date.parse(item.verifiedAt) > snapshotStaleMs)) return 'Needs recheck';
  return item.verifiedAt || item.verification === 'verified' ? 'Verified' : 'Legacy review';
}

export function deadlineTime(value) {
  if (scanTimestamp(value)) return Date.parse(value);
  if (calendarDate(value)) return Date.parse(value + 'T00:00:00+05:30') + 86400000;
  return Infinity;
}

export function offerLifecycle(item, today, now = Date.now()) {
  const reviewed = item.lifecycle ?? item.status;
  const deadline = claimDeadline(item);
  if (item.availability === 'closed' || reviewed === 'Ended' ||
      (calendarDate(deadline) ? deadline < today : deadlineTime(deadline) <= now)) return 'Ended';
  if (item.availability === 'benefit' && (scanTimestamp(item.benefitExpiry)
    ? Date.parse(item.benefitExpiry) <= now : calendarDate(item.benefitExpiry) && item.benefitExpiry < today)) return 'Ended';
  if (item.availability === 'public') {
    if (calendarDate(item.start) && item.start > today) return 'Upcoming';
    return Number.isFinite(deadlineTime(deadline)) ? activeOffer : 'Unknown';
  }
  if (reviewed === 'Upcoming' && calendarDate(item.start) && item.start <= today) {
    return deadline === 'Unknown' ? 'Unknown' : activeOffer;
  }
  if (reviewed === activeOffer && deadline === 'Unknown') return 'Unknown';
  if (item.availability === 'account') return 'Account-specific';
  if (item.availability === 'existing') return 'Existing users only';
  if (item.availability === 'benefit') return 'Ongoing benefit';
  if (reviewed === 'Needs recheck') return 'Unknown';
  return reviewed || 'Unknown';
}

export function offerStatus(item, today, now = Date.now()) {
  const verification = offerVerification(item, now);
  const lifecycle = offerLifecycle(item, today, now);
  if (verification === 'Unverified') return verification;
  return lifecycle !== 'Ended' && verification === 'Needs recheck' ? verification : lifecycle;
}

export function claimDays(item, today) {
  const deadline = claimDeadline(item);
  const localDate = scanTimestamp(deadline)
    ? new Date(Date.parse(deadline) + 19800000).toISOString().slice(0, 10) : deadline;
  return calendarDate(localDate) ? (Date.parse(localDate) - Date.parse(today)) / 86400000 : null;
}

export function offerDate(value) {
  return calendarDate(value) || scanTimestamp(value) ? fmtIST(value) : value || 'Unknown';
}
