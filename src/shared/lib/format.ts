// Small display formatters — stand-ins for humanize-duration / filesize
// style packages, since this app only needs these few shapes.
import { CURRENCY, LOCALE } from './constants';

// Minutes -> "N hours, M minutes", for lesson/module/course lengths.
export function formatDuration(totalMinutes: number) {
  const mins = Math.round(totalMinutes);
  const hours = Math.floor(mins / 60);
  const remainingMinutes = mins % 60;

  const parts = [];
  if (hours) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`);
  if (remainingMinutes || !hours) parts.push(`${remainingMinutes} ${remainingMinutes === 1 ? 'minute' : 'minutes'}`);

  return parts.join(', ');
}

// Minutes -> "27m" or "1h 5m", where space is tight (lesson lists).
export function formatDurationShort(minutes: number) {
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  return hours ? `${hours}h${total % 60 ? ` ${total % 60}m` : ''}` : `${total}m`;
}

// Seconds -> "m:ss", for video duration badges. Videos carry real
// second-level durations (unlike lessons, which are whole minutes only).
export const formatClock = (totalSeconds: number | undefined) => {
  const secs = Math.round(totalSeconds || 0);
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
};

// Whole lesson minutes -> "m:00". Lesson durations are stored in whole
// minutes only, so this matches formatClock's m:ss look for real videos.
export const formatLessonClock = (durationMinutes: number | string) => `${durationMinutes || 0}:00`;

// Bytes -> "12.3 MB", for video file sizes.
export function formatFileSize(bytes: number | undefined) {
  if (!bytes) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  return `${value.toFixed(value < 10 && unitIndex > 0 ? 1 : 0)} ${units[unitIndex]}`;
}

// Grouped whole amount for panels and dashboards: "₹2,399".
export const formatCurrency = (amount: number) => `${CURRENCY}${amount.toLocaleString(LOCALE)}`;

// Exact price with paise for the storefront: "₹2399.00".
export const formatPrice = (amount: number) => `${CURRENCY}${amount.toFixed(2)}`;

export const formatNumber = (value: number) => value.toLocaleString(LOCALE);

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString(LOCALE);

/** A time of day ("4:35 pm"), for deadlines later the same day. */
export const formatTime = (iso: string) => new Date(iso).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });

/** Date with time to the second, for logs and audit trails. */
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
