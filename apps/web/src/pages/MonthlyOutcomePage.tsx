import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { api } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { BandText, Disc, FlagBand, StatusSteps } from '../components/Flag.js';
import { PlanVsActual } from '../components/PlanVsActual.js';
import { PrintSheet } from '../components/PrintParts.js';
import { UnsavedGuard } from '../components/UnsavedGuard.js';
import { Chip, ConfirmDialog, ErrorState, Field, Loading, MonthPicker, Notice, PageHeader } from '../components/ui.js';
import { errorKey } from '../lib/errors.js';
import { outcomeStatus } from '../lib/outcomeStatus.js';
import { currentMonthKey, daysOfMonth, todayKey } from '../lib/dates.js';
import { sectionsFilled } from '../lib/metrics.js';
import { useMonthParam } from '../lib/useMonthParam.js';
import { printPage } from '../lib/platform.js';

const REFLECTIONS = [
  ['achievements', 'outcome.achievements'],
  ['challenges', 'outcome.challenges'],
  ['nextMonthPriorities', 'outcome.nextMonth'],
] as const;

type Reflections = Partial<Record<(typeof REFLECTIONS)[number][0], string>>;

export const MonthlyOutcomePage: React.FC = () => {
  const { t, formatDate, formatNumber, formatMonthKey } = useLanguage();
  const [month, setMonth] = useMonthParam();
  const query = useQuery({ queryKey: ['outcome', month], queryFn: () => api.getMonthlyOutcome(month) });
  const daily = useQuery({ queryKey: ['daily', month], queryFn: () => api.getDailyReportsForMonth(month) });
  const [draft, setDraft] = useState<{ month: string; reflections: Reflections } | null>(null);
  const [confirming, setConfirming] = useState(false);

  const outcome = query.data;
  const dirty = draft?.month === month;
  const reflections: Reflections = dirty ? draft.reflections : outcome?.reflections ?? {};
  const status: string = outcome?.status ?? 'draft';
  const editable = status === 'draft' || status === 'returned';
  const display = outcomeStatus(status);
  const reports: Record<string, any> = daily.data?.reports ?? {};
  const days = daysOfMonth(month);
  const daysSoFar = month === currentMonthKey() ? days.slice(0, Number(todayKey().slice(8))) : days;
  const filledDays = daysSoFar.map((day) => sectionsFilled(reports[day]?.values) > 0);
  const daysFilled = filledDays.filter(Boolean).length;

  const save = useMutation({
    mutationFn: async (submit: boolean) => {
      if (dirty) await api.saveMonthlyOutcome(month, { reflections, revision: outcome?.revision || undefined });
      if (submit) await api.submitMonthlyOutcome(month);
    },
    onSettled: async (_data, error) => {
      if ((error as any)?.code !== 'CONFLICT') await query.refetch();
    },
    onSuccess: () => setDraft(null),
  });
  const conflict = (save.error as any)?.code === 'CONFLICT';
  const loadLatest = async () => {
    await query.refetch();
    setDraft(null);
    save.reset();
  };

  return (
    <>
      <div className="no-print space-y-6">
        <PageHeader title={t('outcome.title')} subtitle={t('outcome.subtitle')} band>
          <MonthPicker month={month} onChange={setMonth} />
          <button type="button" className="btn btn-quiet" onClick={printPage}>
            <Printer className="h-5 w-5" aria-hidden />
            {t('common.print')}
          </button>
        </PageHeader>

        {query.isPending ? (
          <Loading />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={query.refetch} />
        ) : (
          <>
            <FlagBand
              now={
                <>
                  <Disc parts={filledDays}>{daily.data ? formatNumber(daysFilled) : '–'}</Disc>
                  <BandText>
                    <h2 className="text-lg font-bold sm:text-xl">{formatMonthKey(month)}</h2>
                    {daily.data && <p>{t(month === currentMonthKey() ? 'home.daysFilled' : 'outcome.daysFilled', { done: formatNumber(daysFilled), total: formatNumber(daysSoFar.length) })}</p>}
                  </BandText>
                </>
              }
              record={
                <>
                  <StatusSteps
                    steps={[t('outcome.draft'), t('outcome.submitted'), t('outcome.approved')]}
                    current={status === 'acknowledged' ? 2 : status === 'submitted' || status === 'in_review' ? 1 : 0}
                  />
                  {status === 'returned' && (
                    <p>
                      <Chip tone={display.tone} icon={display.icon}>{t(display.label)}</Chip>
                    </p>
                  )}
                </>
              }
            />
            {status === 'returned' && (
              <Notice tone="alert" action={<Link to="/app/advice" className="btn btn-quiet">{t('home.openAdvice')}</Link>}>
                {t('outcome.returnedBody')}
              </Notice>
            )}
            {(status === 'submitted' || status === 'in_review') && (
              <Notice>{t('outcome.submittedBody', { date: formatDate(outcome.submittedAt) })}</Notice>
            )}
            {status === 'acknowledged' && <Notice tone="good">{t('outcome.approvedBody')}</Notice>}
            {outcome.isStale && <Notice tone="caution">{t('outcome.stale')}</Notice>}

            <div className="flex flex-col gap-7 xl:flex-row xl:items-start">
              <div className="min-w-0 flex-1">
                <PlanVsActual targets={outcome.targets ?? {}} actuals={outcome.derivedValues ?? {}} />
              </div>

              <div className="space-y-5 xl:w-80 xl:shrink-0">
                <section className="space-y-4">
                  <h2 className="text-lg font-bold">{t('outcome.reflections')}</h2>
                  <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-1">
                    {REFLECTIONS.map(([key, label]) => (
                      <Field key={key} label={t(label)}>
                        {(props) => (
                          <textarea
                            {...props}
                            rows={4}
                            maxLength={2000}
                            disabled={!editable || save.isPending}
                            className="input"
                            value={reflections[key] ?? ''}
                            onChange={(event) => {
                              if (!save.isIdle) save.reset();
                              setDraft({ month, reflections: { ...reflections, [key]: event.target.value } });
                            }}
                          />
                        )}
                      </Field>
                    ))}
                  </div>
                </section>

                {save.isError && (
                  <Notice
                    tone="alert"
                    action={
                      conflict && (
                        <button type="button" className="btn btn-quiet" onClick={loadLatest}>
                          {t('common.loadLatest')}
                        </button>
                      )
                    }
                  >
                    {t(errorKey(save.error))}
                  </Notice>
                )}
                {save.isSuccess && !dirty && <Notice tone="good">{t(save.variables ? 'outcome.submitDone' : 'outcome.draftSaved')}</Notice>}
                {editable && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" className="btn btn-primary" disabled={save.isPending} onClick={() => setConfirming(true)}>
                      {t(save.isPending && save.variables ? 'outcome.submitting' : 'outcome.submit')}
                    </button>
                    <button type="button" className="btn btn-quiet" disabled={!dirty || save.isPending} onClick={() => save.mutate(false)}>
                      {t(save.isPending && !save.variables ? 'common.saving' : 'outcome.saveDraft')}
                    </button>
                    {dirty && <span className="text-sm text-ink-soft">{t('common.unsaved')}</span>}
                  </div>
                )}
              </div>
            </div>
            <ConfirmDialog
              open={confirming}
              title={t('outcome.confirmTitle', { month: formatMonthKey(month) })}
              body={t('outcome.confirmBody')}
              confirmLabel={t('outcome.submit')}
              onCancel={() => setConfirming(false)}
              onConfirm={() => {
                setConfirming(false);
                save.mutate(true);
              }}
            />
          </>
        )}
        {/* Last, because the closed dialog would otherwise push the page down */}
        <UnsavedGuard dirty={dirty} onDiscard={() => setDraft(null)} />
      </div>
      {outcome && (
        <PrintSheet title={t('outcome.title')} month={month} status={t(display.label)}>
          <PlanVsActual targets={outcome.targets ?? {}} actuals={outcome.derivedValues ?? {}} />
          <dl>
            {REFLECTIONS.map(([key, label]) => (
              <React.Fragment key={key}>
                <dt>{t(label)}</dt>
                <dd>{reflections[key] || '–'}</dd>
              </React.Fragment>
            ))}
          </dl>
        </PrintSheet>
      )}
    </>
  );
};
