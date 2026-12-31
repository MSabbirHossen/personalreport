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

/** When a day begins in Bangladesh, as a UTC timestamp. It is UTC+6 all year. */
export function dayStart(dateKey: string): string {
  return new Date(`${dateKey}T00:00:00+06:00`).toISOString();
}

export function dayEnd(dateKey: string): string {
  return new Date(`${dateKey}T23:59:59.999+06:00`).toISOString();
}

export const currentMonthStart = (): string => dayStart(`${currentMonthKey()}-01`);

export function currentMonthKey(timeZone?: string): string {
  return todayKey(timeZone).substring(0, 7);
}
