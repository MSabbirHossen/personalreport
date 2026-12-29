import { DEFAULT_METRIC_GROUPS, getMetricLabel, getMetricUnit, MetricDefinition, MetricGroup } from '@reportbd/shared';
import type { Locale } from '../context/LanguageContext.js';

export const GROUPS: MetricGroup[] = DEFAULT_METRIC_GROUPS;
export const ALL_METRICS: MetricDefinition[] = GROUPS.flatMap((group) => group.metrics);
export const SECTION_COUNT = GROUPS.length;

export type Values = Record<string, any>;

export const isAnswered = (value: unknown) => value !== undefined && value !== null && value !== '';

/** For each section of the report, whether it has at least one entry. */
export const answeredSections = (values: Values = {}): boolean[] =>
  GROUPS.map((group) => group.metrics.some((metric) => isAnswered(values[metric.id])));

export const sectionsFilled = (values?: Values): number => answeredSections(values).filter(Boolean).length;

/** One column of the month added up: amounts and times as they are, yes/no as the number of days with a yes. */
export function columnTotal(metric: MetricDefinition, days: (Values | undefined)[]): number | null {
  if (metric.type === 'text') return null;
  const answers = days.map((values) => values?.[metric.id]).filter(isAnswered);
  if (answers.length === 0) return null;
  const sum = answers.reduce((total: number, value) => total + Number(value), 0);
  // Half hours of sleep, without the tail that adding fractions can leave
  return Math.round(sum * 100) / 100;
}

/** Only quantities can be planned for; notes and yes/no answers cannot. */
export const plannableMetrics = (group: MetricGroup) =>
  group.metrics.filter((metric) => metric.type === 'count' || metric.type === 'duration_minutes');

/** Durations are entered and shown as hours and minutes, so a "(minutes)" in the label would mislead. */
export function metricLabel(metric: MetricDefinition, locale: Locale): string {
  const label = getMetricLabel(metric, locale);
  return metric.type === 'duration_minutes' ? label.replace(/\s*\([^)]*\)\s*$/, '') : label;
}

/** The unit to print after a label, unless the label already ends with one in brackets. */
export function unitSuffix(metric: MetricDefinition, locale: Locale): string | null {
  if (metric.type !== 'count' || getMetricLabel(metric, locale).trim().endsWith(')')) return null;
  return getMetricUnit(metric, locale) || null;
}
