export const DEFAULT_TIMEZONE = 'Asia/Dhaka';

/** Today's date as YYYY-MM-DD in the organization's reporting timezone. */
export function todayKey(timeZone: string = DEFAULT_TIMEZONE): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function currentMonthKey(timeZone?: string): string {
  return todayKey(timeZone).substring(0, 7);
}
