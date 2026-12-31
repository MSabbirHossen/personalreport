import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { getGroupTitle } from '@reportbd/shared';
import { api } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { DurationInput, NumberInput } from '../components/inputs.js';
import { BandText, Disc, FlagBand, StatusSteps } from '../components/Flag.js';
import { PrintSheet } from '../components/PrintParts.js';
import { useMetricFormat } from '../components/PlanVsActual.js';
import { UnsavedGuard } from '../components/UnsavedGuard.js';
import { ErrorState, Field, Loading, MonthPicker, Notice, PageHeader } from '../components/ui.js';
import { addMonths, currentMonthKey, todayKey } from '../lib/dates.js';
import { errorKey } from '../lib/errors.js';
import { GROUPS, plannableMetrics, Values, metricLabel, unitSuffix } from '../lib/metrics.js';
import { useMonthParam } from '../lib/useMonthParam.js';
import { printPage } from '../lib/platform.js';

export const MonthlyPlanPage: React.FC = () => {
  const { t, locale, formatNumber, formatMonthKey } = useLanguage();
  const queryClient = useQueryClient();
  const format = useMetricFormat();
  // Next month can be planned ahead of time
  const furthest = addMonths(currentMonthKey(), 1);
  const [month, setMonth] = useMonthParam(furthest);
  const query = useQuery({ queryKey: ['plan', month], queryFn: () => api.getMonthlyPlan(month) });

  const [draft, setDraft] = useState<{ month: string; targets: Values; notes: string } | null>(null);
  const dirty = draft?.month === month;
  const plan = query.data;
  const targets: Values = dirty ? draft.targets : plan?.targets ?? {};
  const notes = dirty ? draft.notes : plan?.notes ?? '';
  const locked = plan?.status === 'acknowledged';

  const save = useMutation({
    mutationFn: async (share: boolean) => {
      if (dirty || !plan?.revision) {
        // An emptied field means "no target", which the server expects to be left out
        const filled = Object.fromEntries(Object.entries(targets).filter(([, value]) => typeof value === 'number'));
        await api.saveMonthlyPlan(month, { targets: filled, notes, revision: plan?.revision || undefined });
      }
      if (share) await api.shareMonthlyPlan(month);
    },
    onSettled: async (_data, error) => {
      if ((error as any)?.code === 'CONFLICT') return;
      await query.refetch();
      queryClient.invalidateQueries({ queryKey: ['outcome', month] });
    },
    onSuccess: () => setDraft(null),
  });

  const edit = (change: { targets?: Values; notes?: string }) => {
    if (!save.isIdle) save.reset();
    setDraft({ month, targets, notes, ...change });
  };
  const loadLatest = async () => {
    await query.refetch();
    setDraft(null);
    save.reset();
  };

  const conflict = (save.error as any)?.code === 'CONFLICT';
  const targetCount = Object.values(targets).filter((value) => typeof value === 'number').length;
  const daysToGo = Math.round((Date.parse(`${month}-01`) - Date.parse(todayKey())) / 86_400_000);
  const status = locked ? 'accepted' : plan?.status === 'shared' ? 'shared' : 'draft';

  return (
    <>
      <div className="no-print space-y-6">
        <PageHeader title={t('plan.title')} subtitle={t('plan.subtitle')} band>
          <MonthPicker month={month} max={furthest} onChange={setMonth} />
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
                  <Disc>{formatNumber(daysToGo > 0 ? daysToGo : targetCount)}</Disc>
                  <BandText>
                    <h2 className="text-lg font-bold sm:text-xl">{formatMonthKey(month)}</h2>
                    <p>{t(daysToGo > 0 ? 'plan.startsIn' : 'plan.targetsSet', { count: formatNumber(daysToGo > 0 ? daysToGo : targetCount) })}</p>
                  </BandText>
                </>
              }
              record={
                <StatusSteps
                  steps={[t('plan.draft'), t('plan.shared'), ...(locked ? [t('plan.accepted')] : [])]}
                  current={['draft', 'shared', 'accepted'].indexOf(status)}
                />
              }
            />
            {locked && <Notice>{t('errors.planLocked')}</Notice>}

            <form
              className="space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                save.mutate(false);
              }}
            >
              <fieldset disabled={locked || save.isPending} className="sheet gap-9 p-4 pb-0 sm:p-6 sm:pb-0 md:columns-2 xl:columns-3">
                {GROUPS.map((group) => {
                  const metrics = plannableMetrics(group);
                  if (metrics.length === 0) return null;
                  return (
                    <section key={group.id} aria-labelledby={`plan-${group.id}`} className="mb-6 break-inside-avoid">
                      <h2 id={`plan-${group.id}`} className="border-b border-rule pb-2.5 font-bold leading-snug text-primary">
                        {getGroupTitle(group, locale)}
                      </h2>
                      <div className="ruled">
                        {metrics.map((metric) => {
                          const id = `target-${metric.id}`;
                          const label = metricLabel(metric, locale);
                          const unit = unitSuffix(metric, locale);
                          const shared = {
                            id,
                            name: label,
                            value: typeof targets[metric.id] === 'number' ? targets[metric.id] : null,
                            onChange: (value: number | null) => edit({ targets: { ...targets, [metric.id]: value } }),
                          };
                          return (
                            <div key={metric.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 py-2">
                              <label htmlFor={id} className="min-w-0 flex-1 basis-32 text-sm">
                                {label}
                                {unit && <span className="text-ink-soft"> ({unit})</span>}
                              </label>
                              {metric.type === 'duration_minutes' ? <DurationInput {...shared} /> : <NumberInput {...shared} />}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </fieldset>

              <Field label={t('common.notes')}>
                {(props) => (
                  <textarea
                    {...props}
                    rows={3}
                    maxLength={1000}
                    disabled={locked || save.isPending}
                    className="input"
                    placeholder={t('plan.notesPlaceholder')}
                    value={notes}
                    onChange={(event) => edit({ notes: event.target.value })}
                  />
                )}
              </Field>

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
              {save.isSuccess && !dirty && <Notice tone="good">{t(save.variables ? 'plan.sharedDone' : 'plan.saved')}</Notice>}
              {!locked && (
                <div className="flex flex-wrap items-center gap-2">
                  <button type="submit" className={`btn ${dirty ? 'btn-primary' : 'btn-quiet'}`} disabled={!dirty || save.isPending}>
                    {t(save.isPending && !save.variables ? 'common.saving' : 'plan.save')}
                  </button>
                  <button
                    type="button"
                    className={`btn ${dirty ? 'btn-quiet' : 'btn-primary'}`}
                    disabled={save.isPending || (status === 'shared' && !dirty) || !Object.values(targets).some((v) => typeof v === 'number')}
                    onClick={() => save.mutate(true)}
                  >
                    {t(save.isPending && save.variables ? 'plan.sharing' : 'plan.share')}
                  </button>
                  {dirty && <span className="text-sm text-ink-soft">{t('common.unsaved')}</span>}
                </div>
              )}
            </form>

          </>
        )}
        {/* Last, because the closed dialog would otherwise push the page down */}
        <UnsavedGuard dirty={dirty} onDiscard={() => setDraft(null)} />
      </div>
      {plan && (
        <PrintSheet title={t('plan.title')} month={month} status={t(`plan.${status}`)}>
          <table>
            <tbody>
              {GROUPS.flatMap(plannableMetrics)
                .filter((metric) => typeof targets[metric.id] === 'number')
                .map((metric) => (
                  <tr key={metric.id}>
                    <th scope="row">{metricLabel(metric, locale)}</th>
                    <td>{format(metric, targets[metric.id])}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          {notes && (
            <dl>
              <dt>{t('common.notes')}</dt>
              <dd>{notes}</dd>
            </dl>
          )}
        </PrintSheet>
      )}
    </>
  );
};
