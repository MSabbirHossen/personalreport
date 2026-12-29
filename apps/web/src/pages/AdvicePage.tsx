import React from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { AdviceThread } from '../components/AdviceThread.js';
import { Chip, EmptyState, ErrorState, Loading, PageHeader } from '../components/ui.js';

export const AdvicePage: React.FC = () => {
  const { t } = useLanguage();
  const query = useQuery({ queryKey: ['advice'], queryFn: () => api.getAdvice() });
  const markRead = useMutation({ mutationFn: api.acknowledgeAdvice, onSuccess: () => query.refetch() });

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={t('advice.title')} unread={query.data?.advice.filter((advice) => !advice.isAcknowledged).length} />
      {markRead.isError && <ErrorState error={markRead.error} />}
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : query.data.advice.length === 0 ? (
        <EmptyState title={t('advice.emptyTitle')}>{t('advice.emptyBody')}</EmptyState>
      ) : (
        query.data.advice.map((advice) => (
          <AdviceThread key={advice.id} advice={advice} onChanged={query.refetch} isNew={!advice.isAcknowledged}>
            {!advice.isAcknowledged && (
              <>
                <button type="button" className="btn btn-quiet" disabled={markRead.isPending} onClick={() => markRead.mutate(advice.id)}>
                  {t('advice.markRead')}
                </button>
                <span className="self-center">
                  <Chip tone="alert">{t('advice.isNew')}</Chip>
                </span>
              </>
            )}
          </AdviceThread>
        ))
      )}
    </div>
  );
};
