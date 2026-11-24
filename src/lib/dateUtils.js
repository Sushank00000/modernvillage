import { formatDistanceToNow, format } from 'date-fns';

/**
 * Parse a server date string into a correct Date object.
 * Some timestamps lack a trailing "Z", which browsers read as local time.
 * Appending "Z" to naive ISO strings keeps the instant correct (e.g. for IST users).
 */
export function parseServerDate(dateStr) {
  if (!dateStr) return null;
  if (dateStr instanceof Date) return dateStr;
  const s = String(dateStr);
  if (/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(s) && !s.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(s)) {
    return new Date(s + 'Z');
  }
  return new Date(s);
}

/** "x time ago" using the correctly parsed date. */
export function timeAgo(dateStr) {
  const d = parseServerDate(dateStr);
  if (!d || isNaN(d.getTime())) return '-';
  return formatDistanceToNow(d, { addSuffix: true });
}

/** Formatted date/time, e.g. "24 Jul 2026, 3:30 PM" in the user's local timezone. */
export function formatDateTime(dateStr) {
  const d = parseServerDate(dateStr);
  if (!d || isNaN(d.getTime())) return '-';
  return format(d, 'd MMM yyyy, h:mm a');
}
