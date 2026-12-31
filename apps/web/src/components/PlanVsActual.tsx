import React from 'react';
import { getGroupTitle, getMetricUnit, MetricDefinition } from '@reportbd/shared';
import { useLanguage } from '../context/LanguageContext.js';
import { ALL_METRICS, GROUPS, Values, metricLabel } from '../lib/metrics.js';

export function useMetricFormat() {
  const { locale, t, formatNumber, formatDuration } = useLanguage();
  /** A month's value for one metric, with its unit. */
  return (metric: MetricDefinition, value: unknown): string => {
    if (typeof value !== 'number') return '–';
    if (metric.type === 'duration_minutes') return formatDuration(Math.round(value));
    const unit = metric.type === 'boolean' ? t('common.days') : getMetricUnit(metric, locale);
    return `${formatNumber(Math.round(value * 10) / 10)} ${unit ?? ''}`.trim();
  };
}

export const ProgressBar: React.FC<{ ratio: number }> = ({ ratio }) => (
  <span className="block h-2 w-full overflow-hidden rounded-full bg-primary-soft" aria-hidden>
    <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, ratio * 100)}%` }} />
  </span>
);

export const ratioOf = (actual: unknown, target: unknown): number | null =>
  typeof target === 'number' && target > 0 ? (typeof actual === 'number' ? actual : 0) / target : null;

/** The targets of one plan, without results. */
export const PlanTargets: React.FC<{ targets: Values }> = ({ targets }) => {
  const { locale } = useLanguage();
  const format = useMetricFormat();
  return (
    <table className="w-full text-sm">
      <tbody className="ruled">
        {ALL_METRICS.filter((metric) => typeof targets[metric.id] === 'number').map((metric) => (
          <tr key={metric.id}>
            <th scope="row" className="py-2 text-start font-normal">{metricLabel(metric, locale)}</th>
            <td className="py-2 text-end font-semibold tabular-nums">{format(metric, targets[metric.id])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

/** Lines without a plan or a result are left out: they would only hide the ones that matter. */
export const PlanVsActual: React.FC<{ targets: Values; actuals: Values }> = ({ targets, actuals }) => {
  const { t, locale, formatNumber } = useLanguage();
  const format = useMetricFormat();
  const shown = new Set(
    ALL_METRICS.filter((m) => m.type !== 'text' && (typeof targets[m.id] === 'number' || Boolean(actuals[m.id]))).map((m) => m.id)
  );
  const cell = 'px-2 py-2.5 sm:px-4';

  if (shown.size === 0) return <p className="sheet px-5 py-8 text-center text-sm text-ink-soft">{t('outcome.nothing')}</p>;

  return (
    <div className="sheet overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="double-rule text-start">
            <th scope="col" className={`${cell} text-start`}>{t('outcome.activity')}</th>
            <th scope="col" className={`${cell} text-end`}>{t('outcome.planned')}</th>
            <th scope="col" className={`${cell} text-end`}>{t('outcome.achieved')}</th>
            <th scope="col" className={`${cell} hidden w-48 text-start sm:table-cell`}>{t('outcome.progress')}</th>
          </tr>
        </thead>
        {GROUPS.map((group) => {
          const rows = group.metrics.filter((metric) => shown.has(metric.id));
          if (rows.length === 0) return null;
          return (
            <tbody key={group.id}>
              <tr className="border-b border-rule bg-sheet-muted">
                <th scope="colgroup" colSpan={4} className={`${cell} text-start font-bold`}>
                  {getGroupTitle(group, locale)}
                </th>
              </tr>
              {rows.map((metric) => {
                const ratio = ratioOf(actuals[metric.id], targets[metric.id]);
                return (
                  <tr key={metric.id} className="border-b border-rule last:border-b-0">
                    <th scope="row" className={`${cell} text-start font-normal`}>{metricLabel(metric, locale)}</th>
                    <td className={`${cell} text-end tabular-nums text-ink-soft`}>{format(metric, targets[metric.id])}</td>
                    <td className={`${cell} text-end text-base font-semibold tabular-nums text-primary`}>{format(metric, actuals[metric.id])}</td>
                    <td className={`${cell} hidden sm:table-cell`}>
                      {ratio !== null && (
                        <span className="flex items-center gap-3">
                          <ProgressBar ratio={ratio} />
                          <span className="w-12 shrink-0 text-end tabular-nums">{formatNumber(Math.round(ratio * 100))}%</span>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          );
        })}
      </table>
    </div>
  );
};
