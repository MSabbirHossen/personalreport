import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { PERMISSIONS } from '@reportbd/shared';
import { api } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { AdviceThread } from '../components/AdviceThread.js';
import { PermissionGate } from '../components/auth/PermissionGate.js';
import { PlanVsActual } from '../components/PlanVsActual.js';
import { Chip, ErrorState, Field, Loading, Notice, PageHeader } from '../components/ui.js';
import { errorKey } from '../lib/errors.js';
import { outcomeStatus } from '../lib/outcomeStatus.js';
import { printPage } from '../lib/platform.js';

type Action = 'acknowledge' | 'return';

const CHOICES: [Action, string, string][] = [
  ['acknowledge', 'supervisor.approve', 'supervisor.approveBody'],
  ['return', 'supervisor.return', 'supervisor.returnBody'],
];

const Decision: React.FC<{ outcomeId: string; revision: number; onDone: (action: Action) => void; onReload: () => void }> = ({
  outcomeId,
  revision,
  onDone,
  onReload,
}) => {
  const { t } = useLanguage();
  const [action, setAction] = useState<Action>('acknowledge');
  const [feedback, setFeedback] = useState('');
  const [checked, setChecked] = useState(false);
  const missing = action === 'return' && !feedback.trim();
  const submit = useMutation({
    mutationFn: () => api.submitSupervisorReview(outcomeId, { action, feedback: feedback.trim() || undefined, revision }),
    onSuccess: () => onDone(action),
  });
  const changedElsewhere = ['CONFLICT', 'ALREADY_REVIEWED'].includes((submit.error as any)?.code);

  return (
    <form
      className="sheet space-y-4 p-4 sm:p-6"
      onSubmit={(event) => {
        event.preventDefault();
        setChecked(true);
        if (!missing) submit.mutate();
      }}
    >
      <fieldset className="space-y-2">
        <legend className="mb-2 text-lg font-bold">{t('supervisor.decision')}</legend>
        {CHOICES.map(([value, label, body]) => (
          <label
            key={value}
            className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 ${action === value ? 'border-primary bg-primary-soft' : 'border-rule'}`}
          >
            <input type="radio" name="decision" className="mt-1 h-4 w-4 accent-primary" checked={action === value} onChange={() => setAction(value)} />
            <span>
              <strong className="block">{t(label)}</strong>
              <span className="text-sm text-ink-soft">{t(body)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <Field
        label={action === 'return' ? t('supervisor.feedback') : `${t('supervisor.feedback')} (${t('common.optional')})`}
        error={checked && missing ? t('supervisor.feedbackRequired') : null}
      >
        {(props) => (
          <textarea {...props} rows={4} maxLength={2000} className="input" value={feedback} onChange={(event) => setFeedback(event.target.value)} />
        )}
      </Field>
      {submit.isError && (
        <Notice
          tone="alert"
          action={
            changedElsewhere && (
              <button type="button" className="btn btn-quiet" onClick={onReload}>
                {t('common.loadLatest')}
              </button>
            )
          }
        >
          {t(errorKey(submit.error))}
        </Notice>
      )}
      <button type="submit" className="btn btn-primary" disabled={submit.isPending}>
        {t(submit.isPending ? 'common.saving' : action === 'return' ? 'supervisor.return' : 'supervisor.approve')}
      </button>
    </form>
  );
};

export const SupervisorReportReviewPage: React.FC = () => {
  const { outcomeId = '' } = useParams<{ outcomeId: string }>();
  const { t, formatMonthKey, formatDate } = useLanguage();
  const queryClient = useQueryClient();
  const [decided, setDecided] = useState<Action | null>(null);
  const query = useQuery({
    queryKey: ['supervisor', 'report', outcomeId],
    queryFn: () => api.getSupervisorReportDetail(outcomeId),
  });

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;

  const { outcome, student, plan, adviceHistory } = query.data;
  const display = outcomeStatus(outcome.status);
  const open = outcome.status === 'submitted' || outcome.status === 'in_review';

  return (
    <div className="space-y-6">
      <PageHeader title={student.name} subtitle={student.email}>
        <button type="button" className="btn btn-quiet" onClick={printPage}>
          <Printer className="h-5 w-5" aria-hidden />
          {t('common.print')}
        </button>
        <Link to={`/supervisor/students/${student.id}/reports`} className="btn btn-quiet">
          {t('nav.monthlyReport')}
        </Link>
      </PageHeader>
      <p className="flex flex-wrap items-center gap-3">
        <strong>{formatMonthKey(outcome.monthKey)}</strong>
        <Chip tone={display.tone}>{t(display.label)}</Chip>
        {outcome.submittedAt && (
          <span className="text-sm text-ink-soft">{t('supervisor.submittedOn', { date: formatDate(outcome.submittedAt) })}</span>
        )}
      </p>
      {outcome.isStale && <Notice tone="caution">{t('supervisor.changedSince')}</Notice>}

      <PlanVsActual targets={plan?.targets ?? {}} actuals={outcome.derivedValues ?? {}} />

      <section className="space-y-3">
        <h2 className="text-lg font-bold">{t('supervisor.reflections')}</h2>
        <dl className="sheet ruled">
          {(
            [
              ['achievements', 'outcome.achievements'],
              ['challenges', 'outcome.challenges'],
              ['nextMonthPriorities', 'outcome.nextMonth'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="gap-6 px-4 py-3 md:grid md:grid-cols-[14rem_1fr]">
              <dt className="text-sm font-semibold">{t(label)}</dt>
              <dd className={`whitespace-pre-wrap break-words ${outcome.reflections[key] ? '' : 'text-ink-soft'}`}>
                {outcome.reflections[key] || t('supervisor.notWritten')}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="no-print max-w-3xl space-y-4">
        {decided ? (
          <Notice tone="good">{t(decided === 'acknowledge' ? 'supervisor.approvedDone' : 'supervisor.returnedDone')}</Notice>
        ) : (
          !open && <Notice>{t(outcome.status === 'returned' ? 'supervisor.returnedNote' : 'supervisor.reviewedNote')}</Notice>
        )}
        {open && (
          <PermissionGate permission={PERMISSIONS.SUPERVISOR_REVIEW_SUBMIT}>
            <Decision
              key={outcome.revision}
              outcomeId={outcome.id}
              revision={outcome.revision}
              onReload={query.refetch}
              onDone={(action) => {
                setDecided(action);
                queryClient.invalidateQueries({ queryKey: ['supervisor'] });
              }}
            />
          </PermissionGate>
        )}
        {adviceHistory.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold">{t('nav.advice')}</h2>
            {adviceHistory.map((advice) => (
              <AdviceThread key={advice.id} advice={advice} onChanged={query.refetch} />
            ))}
          </section>
        )}
      </div>
    </div>
  );
};
