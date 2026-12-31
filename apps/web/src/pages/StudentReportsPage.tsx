import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { PERMISSIONS } from '@reportbd/shared';
import { api } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { AdviceThread } from '../components/AdviceThread.js';
import { PlanTargets } from '../components/PlanVsActual.js';
import { PermissionGate } from '../components/auth/PermissionGate.js';
import { Chip, EmptyState, ErrorState, Field, Loading, Notice, PageHeader } from '../components/ui.js';
import { outcomeStatus } from '../lib/outcomeStatus.js';

const AdviceForm: React.FC<{ studentId: string; onSent: () => void }> = ({ studentId, onSent }) => {
  const { t } = useLanguage();
  const [text, setText] = useState('');
  const send = useMutation({
    mutationFn: () => api.postSupervisorAdvice({ studentId, targetType: 'general', body: text.trim() }),
    onSuccess: () => {
      setText('');
      onSent();
    },
  });
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        send.mutate();
      }}
    >
      <Field label={t('supervisor.writeAdvice')}>
        {(props) => (
          <textarea
            {...props}
            rows={4}
            minLength={5}
            maxLength={3000}
            required
            className="input"
            value={text}
            onChange={(event) => {
              if (!send.isIdle) send.reset();
              setText(event.target.value);
            }}
          />
        )}
      </Field>
      {send.isError && <ErrorState error={send.error} />}
      {send.isSuccess && <Notice tone="good">{t('supervisor.adviceSent')}</Notice>}
      <button type="submit" className="btn btn-primary" disabled={text.trim().length < 5 || send.isPending}>
        {t(send.isPending ? 'advice.sending' : 'supervisor.sendAdvice')}
      </button>
    </form>
  );
};

export const StudentReportsPage: React.FC = () => {
  const { studentId = '' } = useParams<{ studentId: string }>();
  const { t, formatMonthKey, formatDate } = useLanguage();
  const query = useQuery({
    queryKey: ['supervisor', 'student', studentId],
    queryFn: () => api.getSupervisorStudentReports(studentId),
  });
  const advice = useQuery({ queryKey: ['advice', studentId], queryFn: () => api.getAdvice({ studentId }) });

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;

  return (
    <div className="space-y-8">
      <PageHeader title={t('supervisor.studentReports', { name: query.data.studentName })} />
      {query.data.reports.length === 0 ? (
        <EmptyState title={t('supervisor.noStudentReports')} />
      ) : (
        <ul className="sheet ruled">
          {query.data.reports.map((report) => {
            const display = outcomeStatus(report.status);
            return (
              <li key={report.id}>
                <Link
                  to={`/supervisor/reports/${report.id}`}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 -outline-offset-2 hover:bg-sheet-muted"
                >
                  <span className="min-w-0 flex-1 basis-52">
                    <strong className="block">{formatMonthKey(report.monthKey)}</strong>
                    {report.submittedAt && (
                      <span className="text-sm text-ink-soft">{t('supervisor.submittedOn', { date: formatDate(report.submittedAt) })}</span>
                    )}
                  </span>
                  <Chip tone={display.tone} icon={display.icon}>{t(display.label)}</Chip>
                  <ChevronRight className="rtl-flip h-5 w-5 text-ink-soft" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {query.data.plans.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold">{t('supervisor.sharedPlans')}</h2>
          <div className="sheet ruled">
            {query.data.plans.map((plan) => (
              <details key={plan.monthKey} className="px-4">
                <summary className="min-h-11 cursor-pointer py-3 font-semibold">{formatMonthKey(plan.monthKey)}</summary>
                <PlanTargets targets={plan.targets} />
                {plan.notes && <p className="whitespace-pre-wrap break-words border-t border-rule py-3 text-sm">{plan.notes}</p>}
              </details>
            ))}
          </div>
        </section>
      )}
      <section className="grid items-start gap-7 xl:grid-cols-[2fr_3fr]">
        <div className="space-y-4">
          <h2 className="text-lg font-bold">{t('nav.advice')}</h2>
          <PermissionGate permission={PERMISSIONS.SUPERVISOR_ADVICE_CREATE}>
            <AdviceForm studentId={studentId} onSent={advice.refetch} />
          </PermissionGate>
        </div>
        <div className="space-y-4">
          {advice.isError && <ErrorState error={advice.error} onRetry={advice.refetch} />}
          {advice.data?.advice.map((item) => (
            <AdviceThread key={item.id} advice={item} onChanged={advice.refetch} />
          ))}
        </div>
      </section>
    </div>
  );
};
