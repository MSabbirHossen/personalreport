import React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { Chip, EmptyState, ErrorState, Loading, PageHeader } from '../components/ui.js';
import { HOME_PATH, safeRedirect } from '../lib/redirect.js';
import { notificationsQuery } from '../lib/useUnreadCount.js';

/** The server writes notifications in Bangla; known kinds are worded here in the reader's language. */
const TITLES: Record<string, string> = {
  report_submitted: 'notifications.reportSubmitted',
  report_acknowledged: 'notifications.reportAcknowledged',
  report_returned: 'notifications.reportReturned',
  advice_received: 'notifications.adviceReceived',
};

export const NotificationsPage: React.FC = () => {
  const { t, formatDate } = useLanguage();
  const query = useQuery(notificationsQuery);
  const markRead = useMutation({ mutationFn: api.markNotificationRead, onSuccess: () => query.refetch() });
  const markAll = useMutation({ mutationFn: api.markAllNotificationsRead, onSuccess: () => query.refetch() });
  const items = query.data?.notifications ?? [];

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={t('notifications.title')}>
        {Boolean(query.data?.unreadCount) && (
          <button type="button" className="btn btn-quiet" disabled={markAll.isPending} onClick={() => markAll.mutate()}>
            {t('notifications.markAll')}
          </button>
        )}
      </PageHeader>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : items.length === 0 ? (
        <EmptyState title={t('notifications.emptyTitle')}>{t('notifications.emptyBody')}</EmptyState>
      ) : (
        <ul className="sheet ruled">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                to={safeRedirect(item.link ?? HOME_PATH)}
                onClick={() => !item.isRead && markRead.mutate(item.id)}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 -outline-offset-2 hover:bg-sheet-muted"
              >
                <span className={`min-w-0 flex-1 basis-60 ${item.isRead ? '' : 'font-bold'}`}>
                  {TITLES[item.type] ? t(TITLES[item.type], { name: item.actorName ?? '' }) : item.title}
                </span>
                {!item.isRead && <Chip tone="caution">{t('notifications.unread')}</Chip>}
                <time dateTime={item.createdAt} className="text-sm text-ink-soft">
                  {formatDate(item.createdAt, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
