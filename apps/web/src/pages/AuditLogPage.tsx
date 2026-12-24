import React, { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { Pager } from '../components/Pager.js';
import { EmptyState, ErrorState, Field, Loading, PageHeader } from '../components/ui.js';
import { todayKey } from '../lib/dates.js';

const PAGE_SIZE = 25;
const ACTIONS: Record<string, string> = {
  'report.submitted': 'audit.reportSubmitted',
  'review.acknowledged': 'audit.reviewAcknowledged',
  'review.returned': 'audit.reviewReturned',
  'plan.shared': 'audit.planShared',
  'advice.created': 'audit.adviceCreated',
  'advice.replied': 'audit.adviceReplied',
  'assignment.created': 'audit.assignmentCreated',
  'assignment.ended': 'audit.assignmentEnded',
  'invitation.created': 'audit.invitationCreated',
  'invitation.accepted': 'audit.invitationAccepted',
  'invitation.revoked': 'audit.invitationRevoked',
  'member.roles_changed': 'audit.memberRolesChanged',
  'member.suspended': 'audit.memberSuspended',
  'member.reactivated': 'audit.memberReactivated',
  'member.admin_granted': 'audit.memberAdminGranted',
  'account.deleted': 'audit.accountDeleted',
};

const EMPTY = { from: '', to: '', action: '', actorId: '' };

export const AuditLogPage: React.FC = () => {
  const { t, formatDate } = useLanguage();
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const members = useQuery({ queryKey: ['organization', 'members'], queryFn: api.getMembers });
  const query = useQuery({
    queryKey: ['organization', 'audit', filters, page],
    queryFn: () =>
      api.getAuditEvents({
        ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      }),
    placeholderData: keepPreviousData,
  });
  const people = members.data?.users ?? [];
  const nameOf = (id: string) => people.find((member) => member.userId === id)?.name;
  const filter = (change: Partial<typeof EMPTY>) => {
    setFilters({ ...filters, ...change });
    setPage(1);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title={t('audit.title')} subtitle={t('audit.subtitle')} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t('audit.action')}>
          {(props) => (
            <select {...props} className="input" value={filters.action} onChange={(event) => filter({ action: event.target.value })}>
              <option value="">{t('audit.allActions')}</option>
              {Object.entries(ACTIONS).map(([action, label]) => (
                <option key={action} value={action}>
                  {t(label)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('audit.actor')}>
          {(props) => (
            <select {...props} className="input" value={filters.actorId} onChange={(event) => filter({ actorId: event.target.value })}>
              <option value="">{t('common.all')}</option>
              {people.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {member.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('audit.from')}>
          {(props) => (
            <input {...props} type="date" max={filters.to || todayKey()} className="input" value={filters.from} onChange={(event) => filter({ from: event.target.value })} />
          )}
        </Field>
        <Field label={t('audit.to')}>
          {(props) => (
            <input {...props} type="date" min={filters.from} max={todayKey()} className="input" value={filters.to} onChange={(event) => filter({ to: event.target.value })} />
          )}
        </Field>
      </div>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : query.data.events.length === 0 ? (
        <EmptyState title={t('audit.empty')} />
      ) : (
        <>
          <ul className="sheet ruled">
            {query.data.events.map((event) => {
              const about = event.metadata?.studentId !== event.actorId ? nameOf(event.metadata?.studentId ?? event.metadata?.userId) : undefined;
              return (
                <li key={event.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <p>
                      <strong>{nameOf(event.actorId) ?? t('audit.someone')}</strong>
                      <span className="block sm:ms-2 sm:inline">{ACTIONS[event.action] ? t(ACTIONS[event.action]) : event.action}</span>
                      {about && <span className="text-ink-soft"> ({about})</span>}
                    </p>
                    <time dateTime={event.time} className="text-sm text-ink-soft">
                      {formatDate(event.time, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
                    </time>
                  </div>
                  <details className="mt-1 text-sm">
                    <summary className="w-fit cursor-pointer text-ink-soft">{t('audit.details')}</summary>
                    <dl dir="ltr" className="mt-2 space-y-1 break-words text-start text-xs text-ink-soft">
                      {Object.entries({ ...event.metadata, ip: event.ip })
                        .filter(([, value]) => value !== undefined && value !== null && value !== '')
                        .map(([key, value]) => (
                          <div key={key}>
                            <dt className="inline font-semibold">{key}: </dt>
                            <dd className="inline">{typeof value === 'object' ? JSON.stringify(value) : String(value)}</dd>
                          </div>
                        ))}
                    </dl>
                  </details>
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
