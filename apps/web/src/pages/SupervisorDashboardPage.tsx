import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { api } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { BandText, Disc, FlagBand } from '../components/Flag.js';
import { Pager } from '../components/Pager.js';
import { Chip, EmptyState, ErrorState, Field, Loading, PageHeader, Segmented } from '../components/ui.js';
import { addMonths, currentMonthKey } from '../lib/dates.js';
import { outcomeStatus } from '../lib/outcomeStatus.js';

const PAGE_SIZE = 20;
const FILTERS = [
  ['submitted', 'supervisor.waiting'],
  ['returned', 'outcome.returned'],
  ['acknowledged', 'outcome.approved'],
  ['all', 'common.all'],
] as const;
type Filter = (typeof FILTERS)[number][0];

const rowClass = 'flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 -outline-offset-2 hover:bg-sheet-muted';

const Reports: React.FC = () => {
  const { t, formatMonthKey, formatDate } = useLanguage();
  const [status, setStatus] = useState<Filter>('submitted');
  const [month, setMonth] = useState('');
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['supervisor', 'queue', status, month, page],
    queryFn: () => api.getSupervisorQueue({ status, monthKey: month || undefined, page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const months = Array.from({ length: 12 }, (_, i) => addMonths(currentMonthKey(), -i));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label={t('common.status')}
          value={status}
          onChange={(next) => {
            setStatus(next);
            setPage(1);
          }}
          options={FILTERS.map(([value, label]) => ({ value, label: t(label) }))}
        />
        <select
          aria-label={t('common.month')}
          className="input w-auto"
          value={month}
          onChange={(event) => {
            setMonth(event.target.value);
            setPage(1);
          }}
        >
          <option value="">{t('supervisor.allMonths')}</option>
          {months.map((key) => (
            <option key={key} value={key}>
              {formatMonthKey(key)}
            </option>
          ))}
        </select>
      </div>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : query.data.queue.length === 0 ? (
        <EmptyState title={t('supervisor.noReports')}>{t('supervisor.noReportsBody')}</EmptyState>
      ) : (
        <>
          <ul className="sheet ruled">
            {query.data.queue.map((item) => {
              const display = outcomeStatus(item.status);
              return (
                <li key={item.id}>
                  <Link to={`/supervisor/reports/${item.id}`} className={rowClass}>
                    <span className="min-w-0 flex-1 basis-52">
                      <strong className="block truncate">{item.studentName}</strong>
                      <span className="text-sm text-ink-soft">
                        {formatMonthKey(item.monthKey)}
                        {item.submittedAt && `, ${t('supervisor.submittedOn', { date: formatDate(item.submittedAt) })}`}
                      </span>
                    </span>
                    {item.isStale && <Chip tone="caution">{t('supervisor.changedSince')}</Chip>}
                    <Chip tone={display.tone} icon={display.icon}>{t(display.label)}</Chip>
                    <ChevronRight className="rtl-flip h-5 w-5 text-ink-soft" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
          <Pager page={page} total={query.data.total} pageSize={PAGE_SIZE} onChange={setPage} />
        </>
      )}
    </div>
  );
};

const Students: React.FC = () => {
  const { t } = useLanguage();
  const [search, setSearch] = useState('');
  const query = useQuery({ queryKey: ['supervisor', 'students'], queryFn: api.getSupervisorStudents });

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  if (query.data.students.length === 0) {
    return <EmptyState title={t('supervisor.noStudents')}>{t('supervisor.noStudentsBody')}</EmptyState>;
  }
  const term = search.trim().toLowerCase();
  const students = query.data.students.filter((student) => `${student.name} ${student.email}`.toLowerCase().includes(term));

  return (
    <div className="space-y-4">
      <Field label={t('supervisor.search')} className="max-w-sm">
        {(props) => <input {...props} type="search" className="input" value={search} onChange={(event) => setSearch(event.target.value)} />}
      </Field>
      {students.length > 0 && (
        <ul className="sheet ruled">
          {students.map((student) => (
            <li key={student.id}>
              <Link to={`/supervisor/students/${student.id}/reports`} className={rowClass}>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate">{student.name}</strong>
                  <span className="block truncate text-sm text-ink-soft">{student.email}</span>
                </span>
                <ChevronRight className="rtl-flip h-5 w-5 text-ink-soft" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export const SupervisorDashboardPage: React.FC = () => {
  const { t, formatNumber } = useLanguage();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'students' ? 'students' : 'reports';
  const summary = useQuery({ queryKey: ['supervisor', 'dashboard'], queryFn: api.getSupervisorDashboard }).data?.summary;

  return (
    <div className="space-y-6">
      <PageHeader title={t('supervisor.title')} band={Boolean(summary)} />
      {summary && (
        <FlagBand
          now={
            <>
              <Disc>{formatNumber(summary.pendingReviewsCount)}</Disc>
              <BandText>
                <h2 className="text-lg font-bold sm:text-xl">{t(summary.pendingReviewsCount ? 'home.waitingReview' : 'home.nothingWaiting')}</h2>
                {summary.recentQueue?.[0] && (
                  <Link to={`/supervisor/reports/${summary.recentQueue[0].id}`} className="btn btn-flag">
                    {t('supervisor.openFirst')}
                  </Link>
                )}
              </BandText>
            </>
          }
          record={
            <>
              <h2>{t('supervisor.thisMonth')}</h2>
              <dl className="flex flex-wrap gap-x-14 gap-y-3">
                {[
                  ['outcome.approved', summary.acknowledgedThisMonthCount],
                  ['outcome.returned', summary.returnedThisMonthCount],
                ].map(([label, count]) => (
                  <div key={label} className="flex flex-col-reverse">
                    <dt>{t(String(label))}</dt>
                    <dd className="text-4xl font-bold leading-tight">{formatNumber(count)}</dd>
                  </div>
                ))}
              </dl>
            </>
          }
        />
      )}
      <Segmented
        label={t('supervisor.title')}
        value={tab}
        onChange={(next) => setParams(next === 'students' ? { tab: next } : {})}
        options={[
          { value: 'reports', label: t('supervisor.reportsTab') },
          { value: 'students', label: t('supervisor.studentsTab') },
        ]}
      />
      {tab === 'reports' ? <Reports /> : <Students />}
    </div>
  );
};
