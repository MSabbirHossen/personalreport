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

/** When the current month began, as a UTC timestamp. Bangladesh is UTC+6 all year. */
export function currentMonthStart(): string {
  return new Date(`${currentMonthKey()}-01T00:00:00+06:00`).toISOString();
}

export function currentMonthKey(timeZone?: string): string {
  return todayKey(timeZone).substring(0, 7);
}
