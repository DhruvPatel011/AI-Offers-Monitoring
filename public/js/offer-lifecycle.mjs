import { calendarDate, fmt, scanTimestamp, snapshotStaleMs } from './data.mjs';

export const activeOffer = 'Active (reviewed terms)';
export const claimDeadline = item => item.claimDeadline ?? item.expiry;

export function offerStatus(item, today, now = Date.now()) {
  const deadline = claimDeadline(item);
  if (item.status === 'Ended' || (calendarDate(deadline) && deadline < today) ||
      (scanTimestamp(deadline) && Date.parse(deadline) <= now)) return 'Ended';
  if (item.availability === 'benefit' && (scanTimestamp(item.benefitExpiry)
    ? Date.parse(item.benefitExpiry) <= now : calendarDate(item.benefitExpiry) && item.benefitExpiry < today)) return 'Ended';
  if (item.status === 'Needs recheck' || item.stale ||
      (item.verifiedAt && now - Date.parse(item.verifiedAt) > snapshotStaleMs)) return 'Needs recheck';
  if (item.status === 'Upcoming' && calendarDate(item.start) && item.start <= today) {
    return deadline === 'Unknown' ? 'Unknown' : activeOffer;
  }
  if (item.status === activeOffer && deadline === 'Unknown') return 'Unknown';
  return item.status || 'Unknown';
}

export function claimDays(item, today, now = Date.now()) {
  const deadline = claimDeadline(item);
  if (scanTimestamp(deadline)) return Math.ceil((Date.parse(deadline) - now) / 86400000);
  if (calendarDate(deadline)) return (Date.parse(deadline) - Date.parse(today)) / 86400000;
  return null;
}

export function offerDate(value) {
  return scanTimestamp(value) ? fmt(value) : value || 'Unknown';
}
