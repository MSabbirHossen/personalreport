import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { hasPermission, PERMISSIONS } from '@reportbd/shared';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { BandText, Disc, FlagBand } from '../components/Flag.js';
import { MonthCalendar } from '../components/MonthCalendar.js';
import { ProgressBar, ratioOf, useMetricFormat } from '../components/PlanVsActual.js';
import { ErrorState, Loading, PageHeader } from '../components/ui.js';
import { currentMonthKey, todayKey } from '../lib/dates.js';
import { ALL_METRICS, answeredSections, SECTION_COUNT, sectionsFilled, metricLabel } from '../lib/metrics.js';

/** The totals people ask about first; the rest is on the monthly report. */
const HEADLINE_METRICS = ['salah_jamaat_count', 'quran_study_ayat', 'academic_study_minutes', 'islamic_book_pages'];

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-3">
    <h2 className="text-lg font-bold">{title}</h2>
    {children}
  </section>
);

const StudentHome: React.FC = () => {
  const { t, locale, formatNumber, formatDate, formatMonthKey } = useLanguage();
  const format = useMetricFormat();
  const month = currentMonthKey();
  const today = todayKey();

  const daily = useQuery({ queryKey: ['daily', month], queryFn: () => api.getDailyReportsForMonth(month) });
  const outcome = useQuery({ queryKey: ['outcome', month], queryFn: () => api.getMonthlyOutcome(month) });
  const advice = useQuery({ queryKey: ['advice'], queryFn: () => api.getAdvice() });

  if (daily.isPending) return <Loading />;
  if (daily.isError) return <ErrorState error={daily.error} onRetry={daily.refetch} />;

  const { reports } = daily.data;
  const filledToday = sectionsFilled(reports[today]?.values);
  const daysFilled = Object.values(reports).filter((report) => sectionsFilled(report?.values) > 0).length;
  const latest = advice.data?.advice[0];
  const targets = outcome.data?.targets ?? {};
  const hasTargets = Object.keys(targets).length > 0;

  return (
    <>
      <FlagBand
        now={
          <>
            <Disc size="lg" parts={answeredSections(reports[today]?.values)}>
              {formatNumber(Number(today.slice(8)))}
            </Disc>
            <BandText>
              <p className="text-sm">{formatDate(today, { weekday: 'long' })}</p>
              <h2 className="text-lg font-bold sm:text-xl">
                {filledToday
                  ? t('home.todayDone', { done: formatNumber(filledToday), total: formatNumber(SECTION_COUNT) })
                  : t('home.todayEmpty')}
              </h2>
              <Link to="/app/reports/daily" className="btn btn-flag">
                {t(filledToday ? 'home.editToday' : 'home.fillToday')}
              </Link>
            </BandText>
          </>
        }
        record={
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="text-lg font-bold">{formatMonthKey(month)}</h2>
              <p className="text-xs">{t('home.daysFilled', { done: formatNumber(daysFilled), total: formatNumber(Number(today.slice(8))) })}</p>
            </div>
            <MonthCalendar month={month} reports={reports} />
          </>
        }
      />

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title={t('home.monthSoFar')}>
          {outcome.isError ? (
            <ErrorState error={outcome.error} onRetry={outcome.refetch} />
          ) : (
            <>
              <dl className="ruled border-y border-rule">
                {ALL_METRICS.filter((metric) => HEADLINE_METRICS.includes(metric.id)).map((metric) => {
                  const actual = outcome.data?.derivedValues?.[metric.id];
                  const ratio = ratioOf(actual, targets[metric.id]);
                  return (
                    <div key={metric.id} className="py-3.5">
                      <div className="flex items-baseline justify-between gap-4">
                        <dt className="text-sm">{metricLabel(metric, locale)}</dt>
                        <dd className="text-end">
                          <strong className="text-lg tabular-nums text-primary">{format(metric, actual ?? 0)}</strong>{' '}
                          <span className="text-sm text-ink-soft">
                            {ratio === null ? '' : t('home.ofTarget', { target: format(metric, targets[metric.id]) })}
                          </span>
                        </dd>
                      </div>
                      {ratio !== null && (
                        <dd className="mt-2">
                          <ProgressBar ratio={ratio} />
                        </dd>
                      )}
                    </div>
                  );
                })}
              </dl>
              <Link to={hasTargets ? '/app/reports/monthly-outcome' : '/app/reports/monthly-plan'} className="link text-sm">
                {t(hasTargets ? 'nav.monthlyReport' : 'home.setTargets')}
              </Link>
            </>
          )}
        </Section>

        <Section title={t('home.latestAdvice')}>
          {latest ? (
            <>
              <blockquote className="sheet p-5 sm:p-6">
                <p className="line-clamp-6 whitespace-pre-wrap text-pretty italic">{latest.body}</p>
                <footer className="mt-4 text-sm not-italic">{latest.authorName}</footer>
              </blockquote>
              <Link to="/app/advice" className="link text-sm">
                {t('home.openAdvice')}
              </Link>
            </>
          ) : advice.isError ? (
            <ErrorState error={advice.error} onRetry={advice.refetch} />
          ) : (
            <p className="text-sm text-ink-soft">{t('home.noAdvice')}</p>
          )}
        </Section>
      </div>
    </>
  );
};

const SupervisorHome: React.FC = () => {
  const { t, formatMonthKey, formatDate } = useLanguage();
  const query = useQuery({ queryKey: ['supervisor', 'dashboard'], queryFn: () => api.getSupervisorDashboard() });
  const waiting: any[] = query.data?.summary.recentQueue ?? [];

  return (
    <Section title={t('home.waitingReview')}>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : (
        <>
          {waiting.length === 0 ? (
            <p className="text-sm text-ink-soft">{t('home.nothingWaiting')}</p>
          ) : (
            <ul className="sheet ruled">
              {waiting.slice(0, 5).map((item) => (
                <li key={item.id}>
                  <Link
                    to={`/supervisor/reports/${item.id}`}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-3 -outline-offset-2 hover:bg-sheet-muted"
                  >
                    <strong>{item.studentName}</strong>
                    <span className="text-sm text-ink-soft">
                      {formatMonthKey(item.monthKey)}, {t('supervisor.submittedOn', { date: formatDate(item.submittedAt) })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link to="/supervisor/dashboard" className="link text-sm">
            {t('home.openQueue')}
          </Link>
        </>
      )}
    </Section>
  );
};

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { t, formatDate } = useLanguage();
  const roles = user?.roles ?? [];
  const isStudent = hasPermission(roles, PERMISSIONS.DAILY_REPORT_READ_OWN);

  return (
    <div className="space-y-8">
      <PageHeader
        title={t('home.greeting', { name: user?.name ?? '' })}
        // The student's band already carries the date
        subtitle={isStudent ? undefined : formatDate(todayKey(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        band={isStudent}
      />
      {isStudent && <StudentHome />}
      {hasPermission(roles, PERMISSIONS.SUPERVISOR_DASHBOARD_READ) && <SupervisorHome />}
      {hasPermission(roles, PERMISSIONS.ORG_USERS_READ) && (
        <Section title={t('home.adminTitle')}>
          <p className="text-sm text-ink-soft">{t('home.adminBody')}</p>
          <Link to="/organization/people" className="btn btn-quiet">
            {t('home.openPeople')}
          </Link>
        </Section>
      )}
    </div>
  );
};
