import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Printer } from 'lucide-react';
import {
  calculateDailySummary,
  compareDailySummaries,
  getGroupTitle,
  MetricDefinition,
} from '@reportbd/shared';
import { api } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useAuth } from '../context/AuthContext.js';
import { DurationInput, NumberInput } from '../components/inputs.js';
import { MonthStrip } from '../components/MonthStrip.js';
import { UnsavedGuard } from '../components/UnsavedGuard.js';
import { ErrorState, Loading, MonthPicker, Notice, PageHeader, Segmented } from '../components/ui.js';
import { errorKey } from '../lib/errors.js';
import { addDays, daysOfMonth, isDateKey, todayKey } from '../lib/dates.js';
import { ALL_METRICS, GROUPS, isAnswered, SECTION_COUNT, sectionsFilled, Values, metricLabel, unitSuffix } from '../lib/metrics.js';
import { printPage } from '../lib/platform.js';

const CONFIRMED_ID = 'routine_report_confirmed';
const MAX_TEXT = 500;

type Problems = Record<string, string>;

/** Things the server would refuse, as translation keys by metric id. */
export function findProblems(values: Values): Problems {
  const problems: Problems = {};
  for (const metric of ALL_METRICS) {
    const value = values[metric.id];
    if (metric.type === 'count' && metric.id !== 'routine_sleep_hours' && typeof value === 'number' && !Number.isInteger(value)) {
      problems[metric.id] = 'daily.wholeNumber';
    }
  }
  const { class_total_count: total, class_attended_count: attended } = values;
  if (typeof total === 'number' && typeof attended === 'number' && attended > total) {
    problems.class_attended_count = 'daily.attendedTooHigh';
  }
  return problems;
}

const YesNo: React.FC<{ name: string; value: unknown; disabled?: boolean; onChange: (value: boolean | null) => void }> = ({
  name,
  value,
  disabled,
  onChange,
}) => {
  const { t } = useLanguage();
  return (
    <div role="group" aria-label={name} className="flex gap-1">
      {[true, false].map((option) => (
        <button
          key={String(option)}
          type="button"
          disabled={disabled}
          aria-pressed={value === option}
          // Pressing the chosen answer again clears it
          onClick={() => onChange(value === option ? null : option)}
          className={`btn min-w-16 ${value === option ? 'btn-primary' : 'btn-quiet'}`}
        >
          {t(option ? 'common.yes' : 'common.no')}
        </button>
      ))}
    </div>
  );
};

const MetricRow: React.FC<{
  metric: MetricDefinition;
  value: any;
  problem?: string;
  locked?: boolean;
  onChange: (value: any) => void;
}> = ({ metric, value, problem, locked, onChange }) => {
  const { t, locale, formatNumber, formatDuration } = useLanguage();
  const id = `field-${metric.id}`;
  const label = metricLabel(metric, locale);
  const unit = unitSuffix(metric, locale);

  // Unusual amounts are allowed (Ramadan, exams), but worth a second look
  const overMax = typeof value === 'number' && metric.max !== undefined && value > metric.max;
  const max = metric.type === 'duration_minutes' ? formatDuration(metric.max) : formatNumber(metric.max);
  const note = problem ? t(problem) : overMax ? t('daily.highValue', { max }) : locked ? t('daily.onlyToday') : null;
  const shared = { id, name: label, value, onChange, invalid: Boolean(problem), describedBy: note ? `${id}-note` : undefined };

  return (
    <div className="px-4 py-3">
      <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 ${metric.type === 'text' ? 'flex-col !items-stretch' : ''}`}>
        <label htmlFor={metric.type === 'boolean' ? undefined : id} className="min-w-0 flex-1 basis-32 text-sm">
          {label}
          {unit && <span className="text-ink-soft"> ({unit})</span>}
        </label>
        {metric.type === 'boolean' ? (
          <YesNo name={label} value={value} disabled={locked} onChange={onChange} />
        ) : metric.type === 'duration_minutes' ? (
          <DurationInput {...shared} />
        ) : metric.type === 'count' ? (
          <NumberInput {...shared} stepper step={metric.id === 'routine_sleep_hours' ? 0.5 : 1} className="w-16 px-1" />
        ) : (
          <textarea
            id={id}
            rows={2}
            maxLength={MAX_TEXT}
            className="input"
            placeholder={t('daily.hadithPlaceholder')}
            value={value ?? ''}
            onChange={(event) => onChange(event.target.value || null)}
          />
        )}
      </div>
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 text-xs ${problem ? 'font-semibold text-alert' : 'text-ink-soft'}`}>
          {note}
        </p>
      )}
    </div>
  );
};

const DayComparison: React.FC<{ values: Values; before: Values | null; dateBefore: string }> = ({ values, before, dateBefore }) => {
  const { t, locale } = useLanguage();
  const { categories } = compareDailySummaries(
    calculateDailySummary(values),
    before ? calculateDailySummary(before) : null,
    dateBefore,
    locale
  );
  const cell = 'px-3 py-2.5 sm:px-4';
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">{t('daily.compareTitle')}</h2>
      {!before ? (
        <p className="text-sm text-ink-soft">{t('daily.noDayBefore')}</p>
      ) : (
        <div className="sheet overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b-2 border-rule-strong">
                <th scope="col" className={`${cell} text-start`}>{t('outcome.activity')}</th>
                <th scope="col" className={`${cell} text-end`}>{t('daily.thisDay')}</th>
                <th scope="col" className={`${cell} text-end`}>{t('daily.dayBefore')}</th>
                <th scope="col" className={`${cell} text-end`}>{t('daily.change')}</th>
              </tr>
            </thead>
            <tbody className="ruled">
              {categories.map((item) => (
                <tr key={item.id}>
                  <th scope="row" className={`${cell} text-start font-normal`}>{item.label}</th>
                  <td className={`${cell} text-end font-semibold tabular-nums`}>{item.todayValue === null ? '–' : item.todayFormatted}</td>
                  <td className={`${cell} text-end tabular-nums text-ink-soft`}>{item.yesterdayValue === null ? '–' : item.yesterdayFormatted}</td>
                  <td className={`${cell} text-end tabular-nums`}>{item.status === 'no_comparison' ? '–' : item.diffFormatted}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

/** The whole month on one ruled sheet: a row per day, as in the paper report book. */
const MonthGrid: React.FC<{ month: string; reports: Record<string, any>; onOpen: (day: string) => void }> = ({ month, reports, onOpen }) => {
  const { t, locale, formatNumber, formatDate, formatDuration, formatMonthKey } = useLanguage();
  const { user } = useAuth();
  const today = todayKey();

  const show = (metric: MetricDefinition, value: any) => {
    if (!isAnswered(value)) return '';
    if (metric.type === 'boolean') return t(value ? 'common.yes' : 'common.no');
    if (metric.type === 'duration_minutes') return formatDuration(value);
    return metric.type === 'count' ? formatNumber(value) : value;
  };

  return (
    <div className="print-wide">
      <p className="print-only mb-2 font-bold">
        {t('daily.title')}, {formatMonthKey(month)}, {user?.name}
      </p>
      <p className="no-print mb-3 text-sm text-ink-soft">{t('daily.gridHint')}</p>
      <div className="sheet print-flow max-h-[75dvh] overflow-auto">
        <table className="w-full border-separate border-spacing-0 text-xs">
          <thead>
            <tr>
              <th scope="col" className="sticky start-0 top-0 z-20 border-b-2 border-e border-rule-strong bg-sheet p-2 text-start">
                {t('common.date')}
              </th>
              {ALL_METRICS.map((metric) => (
                <th
                  key={metric.id}
                  scope="col"
                  className="sticky top-0 z-10 min-w-24 border-b-2 border-e border-b-rule-strong border-e-rule bg-sheet p-2 align-bottom font-semibold"
                >
                  {metricLabel(metric, locale)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {daysOfMonth(month).map((day) => (
              <tr key={day} className="group">
                <th scope="row" className="sticky start-0 z-10 border-b border-e border-b-rule border-e-rule-strong bg-sheet p-0 group-hover:bg-sheet-muted">
                  <button
                    type="button"
                    disabled={day > today}
                    onClick={() => onOpen(day)}
                    className={`min-h-9 w-full whitespace-nowrap px-2 text-start font-semibold -outline-offset-2 disabled:text-ink-soft ${
                      day === today ? 'text-alert' : 'text-primary underline underline-offset-2 disabled:no-underline'
                    }`}
                  >
                    {formatDate(day, { day: 'numeric', month: 'short' })}
                  </button>
                </th>
                {ALL_METRICS.map((metric) => (
                  <td key={metric.id} className="max-w-40 truncate border-b border-e border-rule p-2 text-center tabular-nums group-hover:bg-sheet-muted print:whitespace-normal">
                    {show(metric, reports[day]?.values?.[metric.id])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const DailyReportPage: React.FC = () => {
  const { t, locale, formatDate, formatNumber } = useLanguage();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();

  const today = todayKey();
  const requested = params.get('date');
  const date = isDateKey(requested) && requested <= today ? requested : today;
  const month = date.slice(0, 7);
  const view = params.get('view') === 'month' ? 'month' : 'day';
  const go = (next: { date?: string; view?: string }) => {
    const nextView = next.view ?? view;
    setParams({ date: next.date ?? date, ...(nextView === 'month' ? { view: 'month' } : {}) });
  };

  const query = useQuery({ queryKey: ['daily', month], queryFn: () => api.getDailyReportsForMonth(month) });
  const dateBefore = addDays(date, -1);
  const needsOtherMonth = !dateBefore.startsWith(month);
  const beforeQuery = useQuery({
    queryKey: ['daily', dateBefore.slice(0, 7)],
    queryFn: () => api.getDailyReportsForMonth(dateBefore.slice(0, 7)),
    enabled: needsOtherMonth,
  });

  // Unsaved edits, tied to the day they were made for
  const [draft, setDraft] = useState<{ date: string; values: Values } | null>(null);
  const reports: Record<string, any> = query.data?.reports ?? {};
  const saved = reports[date];
  const dirty = draft?.date === date;
  const values: Values = dirty ? draft.values : saved?.values ?? {};
  const problems = findProblems(values);
  const hasProblems = Object.keys(problems).length > 0;
  const before = (needsOtherMonth ? beforeQuery.data?.reports : reports)?.[dateBefore]?.values ?? null;

  const save = useMutation({
    mutationFn: (target: { date: string; values: Values; revision?: number }) =>
      api.saveDailyReport(target.date, { values: target.values, revision: target.revision }),
    onSuccess: ({ report }, target) => {
      queryClient.setQueryData(['daily', target.date.slice(0, 7)], (old: any) => ({
        ...old,
        reports: { ...old?.reports, [target.date]: report },
      }));
      queryClient.invalidateQueries({ queryKey: ['outcome', target.date.slice(0, 7)] });
      setDraft(null);
    },
  });

  const loadLatest = async () => {
    await query.refetch();
    setDraft(null);
    save.reset();
  };

  const setValue = (id: string, value: unknown) => {
    if (!save.isIdle) save.reset();
    setDraft({ date, values: { ...values, [id]: value } });
  };

  const conflict = (save.error as any)?.code === 'CONFLICT';
  const savedAt = saved?.updatedAt || saved?.lastSavedAt;
  const savedLabel = savedAt
    ? t('daily.savedAt', { time: formatDate(savedAt, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) })
    : t('daily.notSaved');

  return (
    <div className="space-y-6">
      <PageHeader title={view === 'day' ? formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' }) : t('daily.title')}>
        <Segmented
          label={t('daily.title')}
          value={view}
          onChange={(next) => go({ view: next })}
          options={[
            { value: 'day', label: t('daily.oneDay') },
            { value: 'month', label: t('daily.wholeMonth') },
          ]}
        />
        <MonthPicker
          month={month}
          onChange={(next) => {
            const days = daysOfMonth(next);
            const last = days[days.length - 1];
            go({ date: last > today ? today : last });
          }}
        />
        {view === 'month' && (
          <button type="button" className="btn btn-quiet" onClick={printPage}>
            <Printer className="h-5 w-5" aria-hidden />
            {t('common.print')}
          </button>
        )}
      </PageHeader>

      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : view === 'month' ? (
        <MonthGrid month={month} reports={reports} onOpen={(day) => go({ date: day, view: 'day' })} />
      ) : (
        <>
          <div className="space-y-2">
            <MonthStrip
              month={month}
              reports={dirty ? { ...reports, [date]: { values } } : reports}
              selected={date}
              onSelect={(day) => go({ date: day })}
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-quiet" onClick={() => go({ date: dateBefore })}>
                <ChevronLeft className="rtl-flip h-5 w-5" aria-hidden />
                {t('daily.previousDay')}
              </button>
              {date < today && (
                <>
                  <button type="button" className="btn btn-quiet" onClick={() => go({ date: addDays(date, 1) })}>
                    {t('daily.nextDay')}
                    <ChevronRight className="rtl-flip h-5 w-5" aria-hidden />
                  </button>
                  <button type="button" className="btn btn-quiet" onClick={() => go({ date: today })}>
                    {t('daily.goToday')}
                  </button>
                </>
              )}
            </div>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!hasProblems && dirty) save.mutate({ date, values, revision: saved?.revision });
            }}
          >
            {/* Locked while saving, so nothing typed in between is lost */}
            <fieldset disabled={save.isPending} className="gap-5 lg:columns-2">
              {GROUPS.map((group) => (
                <section key={group.id} aria-labelledby={`group-${group.id}`} className="sheet mb-5 break-inside-avoid overflow-hidden">
                  <h2 id={`group-${group.id}`} className="border-b-2 border-rule-strong px-4 py-3 font-bold">
                    {getGroupTitle(group, locale)}
                  </h2>
                  <div className="ruled">
                    {group.metrics.map((metric) => (
                      <MetricRow
                        key={`${date}-${metric.id}`}
                        metric={metric}
                        value={values[metric.id]}
                        problem={problems[metric.id]}
                        locked={metric.id === CONFIRMED_ID && date !== today}
                        onChange={(value) => setValue(metric.id, value)}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </fieldset>

            <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 rounded-lg border border-rule-strong bg-sheet p-3 shadow-[0_4px_20px_rgb(8_30_22/18%)] lg:bottom-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div role="status" className="min-w-0 flex-1 basis-32 text-sm">
                  {save.isError ? (
                    <p className="font-semibold text-alert">{t(errorKey(save.error))}</p>
                  ) : hasProblems ? (
                    <p className="font-semibold text-alert">{t('daily.fixErrors')}</p>
                  ) : (
                    <>
                      <p className="font-semibold">
                        {save.isSuccess && !dirty ? t('daily.reportSaved') : dirty ? t('common.unsaved') : savedLabel}
                      </p>
                      <p className="hidden text-ink-soft sm:block">
                        {t('daily.sectionsFilled', { done: formatNumber(sectionsFilled(values)), total: formatNumber(SECTION_COUNT) })}
                      </p>
                    </>
                  )}
                </div>
                {conflict ? (
                  <button type="button" className="btn btn-primary" onClick={loadLatest}>
                    {t('common.loadLatest')}
                  </button>
                ) : (
                  <button type="submit" className="btn btn-primary" disabled={!dirty || hasProblems || save.isPending}>
                    {t(save.isPending ? 'common.saving' : 'daily.saveReport')}
                  </button>
                )}
              </div>
            </div>
          </form>

          <DayComparison values={values} before={before} dateBefore={dateBefore} />
        </>
      )}
      {/* Last, because the closed dialog would otherwise push the page down */}
      <UnsavedGuard dirty={dirty} onDiscard={() => setDraft(null)} samePlace={(_, to) => to.get('date') === date} />
    </div>
  );
};
