import { Locale } from '../types.js';

const DIGITS = { bn: '০১২৩৪৫৬৭৮৯', ar: '٠١٢٣٤٥٦٧٨٩' };
/**
 * ar-EG rather than ar-SA: the latter defaults to the Hijri calendar, while reports use Gregorian dates.
 * The digits are named because iPhones otherwise write Bangla dates with 0-9.
 */
const INTL_LOCALE: Record<Locale, string> = { bn: 'bn-BD-u-nu-beng', en: 'en-GB', ar: 'ar-EG-u-nu-arab' };

const DURATION_UNITS: Record<Locale, [string, string]> = { bn: ['ঘ', 'মি'], en: ['h', 'm'], ar: [' س', ' د'] };

export function formatNumber(value: number | string | null | undefined, locale: Locale): string {
  if (value === null || value === undefined || value === '') return '';
  const text = String(value);
  return locale === 'en' ? text : text.replace(/\d/g, (d) => DIGITS[locale][Number(d)]);
}

export function formatDate(
  dateInput: string | Date | null | undefined,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }
): string {
  if (!dateInput) return '';
  try {
    const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    if (isNaN(d.getTime())) return String(dateInput);
    // A bare YYYY-MM-DD is a calendar day, so it must not shift with the viewer's timezone
    const isDay = typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput);
    return new Intl.DateTimeFormat(INTL_LOCALE[locale], isDay ? { ...options, timeZone: 'UTC' } : options).format(d);
  } catch {
    return String(dateInput);
  }
}

export function formatDuration(minutes: number | null | undefined, locale: Locale): string {
  if (minutes === null || minutes === undefined) return '';
  if (isNaN(minutes) || minutes < 0) return formatNumber(0, locale);

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const [h, m] = DURATION_UNITS[locale];
  const parts = [hours > 0 && formatNumber(hours, locale) + h, (rest > 0 || hours === 0) && formatNumber(rest, locale) + m];
  return parts.filter(Boolean).join(' ');
}

export function formatMonthKey(monthKey: string, locale: Locale): string {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr) - 1;

  const date = new Date(year, month, 1);

  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { month: 'long', year: 'numeric' }).format(date);
}
