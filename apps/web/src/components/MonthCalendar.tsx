import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext.js';
import { SECTION_COUNT, sectionsFilled, Values } from '../lib/metrics.js';
import { daysOfMonth, todayKey } from '../lib/dates.js';

/** A Saturday, the first day of the week here */
const SATURDAY = Date.UTC(2024, 0, 6);
const DAY = 86_400_000;

const FULL = 'rounded-sm bg-flag-ink text-flag-bd';
const PARTLY = 'rounded-sm border-2 border-b-[9px] border-flag-ink';
const EMPTY = 'rounded-sm border border-dashed border-flag-ink';

/** The month in white on green: solid days are complete, open ones are not. Today is the red disc. */
export const MonthCalendar: React.FC<{ month: string; reports: Record<string, { values?: Values } | undefined> }> = ({ month, reports }) => {
  const { t, formatNumber, formatDate } = useLanguage();
  const today = todayKey();
  const days = daysOfMonth(month);
  const lead = (new Date(`${days[0]}T00:00:00Z`).getUTCDay() + 1) % 7;
  const cell = 'flex h-11 items-center justify-center tabular-nums';

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-7 text-center text-2xs" aria-hidden>
        {Array.from({ length: 7 }, (_, index) => (
          <span key={index}>{formatDate(new Date(SATURDAY + index * DAY), { weekday: 'short', timeZone: 'UTC' })}</span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {days.map((day, index) => {
          const filled = sectionsFilled(reports[day]?.values);
          const date = formatDate(day, { day: 'numeric', month: 'long' });
          const number = formatNumber(Number(day.slice(8)));
          const look =
            day === today ? 'mx-auto w-11 rounded-full bg-flag-red text-lg font-bold' : filled === SECTION_COUNT ? FULL : filled ? PARTLY : EMPTY;
          return (
            <li key={day} style={index === 0 ? { gridColumnStart: lead + 1 } : undefined}>
              {day > today ? (
                <span className={cell}>{number}</span>
              ) : (
                <Link
                  to={`/app/reports/daily?date=${day}`}
                  aria-current={day === today ? 'date' : undefined}
                  aria-label={
                    filled ? t('daily.dayFilled', { date, done: formatNumber(filled), total: formatNumber(SECTION_COUNT) }) : t('daily.dayEmpty', { date })
                  }
                  className={`${cell} ${look}`}
                >
                  {number}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs" aria-hidden>
        {[
          [FULL.replace('rounded-sm', 'rounded-xs'), 'home.legendFull'],
          ['rounded-xs border-2 border-b-[6px] border-flag-ink', 'home.legendPartly'],
          [EMPTY.replace('rounded-sm', 'rounded-xs'), 'home.legendEmpty'],
        ].map(([look, label]) => (
          <li key={label} className="flex items-center gap-2">
            <span className={`h-4 w-4 ${look}`} />
            {t(label)}
          </li>
        ))}
      </ul>
    </div>
  );
};
