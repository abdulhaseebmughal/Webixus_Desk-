export const KARACHI_TIMEZONE = 'Asia/Karachi';

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * Returns the current calendar date in Asia/Karachi formatted internally as YYYY-MM-DD.
 */
export function getTodayKarachi(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: KARACHI_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Returns current hour (0-23) in Asia/Karachi.
 */
export function getHourKarachi(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: KARACHI_TIMEZONE,
    hour: 'numeric',
    hour12: false,
  }).formatToParts(now);
  const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '12';
  const hour = Number(hourStr);
  return Number.isFinite(hour) ? hour % 24 : 12;
}

/**
 * Returns calm time-of-day greeting in Asia/Karachi without any name, commas, or dashes.
 */
export function getGreetingKarachi(now: Date = new Date()): string {
  const hour = getHourKarachi(now);
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 21) return 'Good evening';
  return 'Good night';
}

function parseYmdParts(ymd: string): [number, number, number] | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
  return [y, m, d];
}

export function isValidYmd(ymd: string): boolean {
  const parts = parseYmdParts(ymd);
  if (!parts) return false;
  const [y, m, d] = parts;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * Adds a number of calendar days to an internal YYYY-MM-DD date string.
 */
export function addDaysYmd(ymd: string, days: number): string {
  const parts = parseYmdParts(ymd);
  if (!parts) return getTodayKarachi();
  const [y, m, d] = parts;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = String(dt.getUTCFullYear()).padStart(4, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Returns signed calendar day difference (toYmd - fromYmd).
 */
export function diffDaysYmd(fromYmd: string, toYmd: string): number {
  const a = parseYmdParts(fromYmd);
  const b = parseYmdParts(toYmd);
  if (!a || !b) return 0;
  const utcA = Date.UTC(a[0], a[1] - 1, a[2]);
  const utcB = Date.UTC(b[0], b[1] - 1, b[2]);
  return Math.round((utcB - utcA) / 86400000);
}

/**
 * Formats YYYY-MM-DD as "22 December 2026" (no dashes, no commas).
 */
export function formatDisplayDate(ymd: string): string {
  const parts = parseYmdParts(ymd);
  if (!parts) return '';
  const [y, m, d] = parts;
  const monthName = MONTHS_FULL[m - 1] ?? '';
  return `${d} ${monthName} ${y}`;
}

/**
 * Formats YYYY-MM-DD as "22 Dec 2026" (no dashes, no commas).
 */
export function formatShortDate(ymd: string): string {
  const parts = parseYmdParts(ymd);
  if (!parts) return '';
  const [y, m, d] = parts;
  const monthName = MONTHS_SHORT[m - 1] ?? '';
  return `${d} ${monthName} ${y}`;
}

/**
 * Formats YYYY-MM-DD as "Tuesday 22 December 2026" (no dashes, no commas).
 */
export function formatFullDayDate(ymd: string): string {
  const parts = parseYmdParts(ymd);
  if (!parts) return '';
  const [y, m, d] = parts;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekday = WEEKDAYS[dt.getUTCDay()] ?? '';
  const monthName = MONTHS_FULL[m - 1] ?? '';
  return `${weekday} ${d} ${monthName} ${y}`;
}

/**
 * Returns human text for how many days have passed since last message (no dashes/commas/quotes).
 */
export function formatDaysPassed(fromYmd: string, todayYmd: string): string {
  if (!fromYmd) return 'Date not set';
  const diff = diffDaysYmd(fromYmd, todayYmd);
  if (diff <= 0) return '0 days passed';
  if (diff === 1) return '1 day passed';
  return `${diff} days passed`;
}

/**
 * Returns status label relative to today (no dashes/commas/quotes).
 */
export function formatDueStatus(targetYmd: string, todayYmd: string): string {
  if (!targetYmd) return 'No date set';
  const diff = diffDaysYmd(todayYmd, targetYmd);
  if (diff < -1) return `${Math.abs(diff)} days overdue`;
  if (diff === -1) return '1 day overdue';
  if (diff === 0) return 'Due today';
  if (diff === 1) return 'In 1 day';
  return `In ${diff} days`;
}
