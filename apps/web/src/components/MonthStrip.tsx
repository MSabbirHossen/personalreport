import React, { useEffect, useRef } from 'react';
import { useLanguage } from '../context/LanguageContext.js';
import { SECTION_COUNT, sectionsFilled, Values } from '../lib/metrics.js';
import { daysOfMonth, todayKey } from '../lib/dates.js';

/**
 * The month as a row of ledger columns. The height of the ink in each one is how much of
 * that day's report is filled in, so gaps are visible at a glance. Today is marked in red.
 */
export const MonthStrip: React.FC<{
  month: string;
  reports: Record<string, { values?: Values } | undefined>;
  selected?: string;
  onSelect: (dateKey: string) => void;
}> = ({ month, reports, selected, onSelect }) => {
  const { t, formatNumber, formatDate } = useLanguage();
  const today = todayKey();
  const focusDay = selected ?? (today.startsWith(month) ? today : undefined);
  const scroller = useRef<HTMLDivElement>(null);

  // On narrow screens the strip scrolls; keep the day in question in view
  useEffect(() => {
    const cell = scroller.current?.querySelector<HTMLElement>('[data-focus-day]');
    const box = scroller.current;
    if (cell && box) box.scrollLeft += cell.getBoundingClientRect().left - box.getBoundingClientRect().left - box.clientWidth / 2;
  }, [focusDay, month]);

  return (
    <div ref={scroller} className="sheet no-print overflow-x-auto">
      <ol className="flex min-w-max lg:min-w-0">
        {daysOfMonth(month).map((dateKey) => {
          const filled = sectionsFilled(reports[dateKey]?.values);
          const isToday = dateKey === today;
          const isSelected = dateKey === selected;
          const date = formatDate(dateKey, { day: 'numeric', month: 'long' });
          return (
            <li key={dateKey} className="w-11 shrink-0 border-e border-rule last:border-e-0 lg:w-auto lg:min-w-0 lg:flex-1">
              <button
                type="button"
                data-focus-day={dateKey === focusDay ? '' : undefined}
                disabled={dateKey > today}
                aria-current={isSelected ? 'date' : undefined}
                aria-label={
                  filled ? t('daily.dayFilled', { date, done: formatNumber(filled), total: formatNumber(SECTION_COUNT) }) : t('daily.dayEmpty', { date })
                }
                onClick={() => onSelect(dateKey)}
                className={`flex w-full flex-col items-center gap-1 pb-1 pt-2 -outline-offset-2 disabled:opacity-45 ${
                  isSelected ? 'bg-primary-soft' : 'enabled:hover:bg-sheet-muted'
                }`}
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-sm tabular-nums ${
                    isToday ? 'bg-alert font-bold text-sheet' : isSelected ? 'font-bold' : 'text-ink-soft'
                  }`}
                >
                  {formatNumber(Number(dateKey.slice(8)))}
                </span>
                <span className="relative block h-9 w-full border-t border-rule" aria-hidden>
                  <span
                    className="absolute inset-x-1.5 bottom-0 bg-primary transition-[height] duration-300"
                    style={{ height: `${(filled / SECTION_COUNT) * 100}%` }}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
