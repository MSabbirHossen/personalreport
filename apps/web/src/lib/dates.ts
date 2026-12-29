/** Reports belong to calendar days in Bangladesh, wherever the reader is. */
const REPORT_TIMEZONE = 'Asia/Dhaka';

export function todayKey(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: REPORT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export const currentMonthKey = () => todayKey().slice(0, 7);

export function addDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function addMonths(monthKey: string, months: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 7);
}

export function daysOfMonth(monthKey: string): string[] {
  const [year, month] = monthKey.split('-').map(Number);
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${monthKey}-${String(i + 1).padStart(2, '0')}`);
}

/** A real calendar day, not just the right shape (rejects 2026-02-30). */
export function isDateKey(value: string | null): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value)) && addDays(value, 0) === value);
}

export function isMonthKey(value: string | null): value is string {
  return Boolean(value && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value));
}
