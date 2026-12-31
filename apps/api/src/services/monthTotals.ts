import { Db } from 'mongodb';
import { DEFAULT_METRIC_GROUPS, calculateMonthlyAggregates } from '@reportbd/shared';

const ALL_METRICS = DEFAULT_METRIC_GROUPS.flatMap((group) => group.metrics);

/** Everything a student entered in a month, day by day and added up. */
export async function loadMonth(db: Db, orgId: string, studentId: string, month: string) {
  const days = await db
    .collection('dailyReports')
    .find({ orgId, studentId, dateKey: { $regex: `^${month}-\\d{2}$` } })
    .toArray();
  const valuesByDate: Record<string, any> = Object.fromEntries(days.map((d) => [d.dateKey, d.values]));
  const [year, monthNumber] = month.split('-').map(Number);
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  return { days, valuesByDate, totals: calculateMonthlyAggregates(ALL_METRICS, valuesByDate, daysInMonth) };
}
