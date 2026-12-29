import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasPermission, PERMISSIONS } from '@reportbd/shared';
import { api, Member } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { Chip, ConfirmDialog, Dialog, EmptyState, ErrorState, Field, Loading, Notice, PageHeader, Segmented } from '../components/ui.js';
import { SITE_ORIGIN } from '../lib/platform.js';

const ROLES = ['student', 'supervisor', 'org_admin'];
const membersQuery = { queryKey: ['organization', 'members'], queryFn: api.getMembers };

const Members: React.FC = () => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const query = useQuery(membersQuery);
  const [search, setSearch] = useState('');
  const [suspending, setSuspending] = useState<Member | null>(null);
  const [editing, setEditing] = useState<Member | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const canManage = hasPermission(user?.roles ?? [], PERMISSIONS.ORG_INVITATIONS_MANAGE);

  const update = useMutation({
    mutationFn: ({ userId, ...change }: { userId: string; roles?: string[]; status?: 'active' | 'suspended' }) => api.updateMember(userId, change),
    onSuccess: () => {
      setEditing(null);
      setSuspending(null);
      queryClient.invalidateQueries({ queryKey: ['organization'] });
    },
    onError: () => setSuspending(null),
  });

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;

  const term = search.trim().toLowerCase();
  const members = query.data.users.filter((member) => `${member.name} ${member.email}`.toLowerCase().includes(term));

  return (
    <div className="space-y-4">
      <Field label={t('people.search')} className="max-w-sm">
        {(props) => <input {...props} type="search" className="input" value={search} onChange={(event) => setSearch(event.target.value)} />}
      </Field>
      {update.isError && !editing && <ErrorState error={update.error} />}
      {members.length === 0 ? (
        <EmptyState title={t('people.noMembers')} />
      ) : (
        <ul className="sheet ruled">
          {members.map((member) => {
            const isSelf = member.userId === user?.id;
            const suspended = member.status !== 'active';
            return (
              <li key={member.userId} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="truncate font-bold">
                    {member.name} {isSelf && <span className="font-normal text-ink-soft">({t('people.you')})</span>}
                  </p>
                  <p className="truncate text-sm text-ink-soft">{member.email}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {suspended && <Chip tone="alert">{t('people.suspended')}</Chip>}
                  {member.roles.map((role) => (
                    <Chip key={role}>{t(`roles.${role}`)}</Chip>
                  ))}
                </div>
                {canManage && !isSelf && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-quiet"
                      onClick={() => {
                        update.reset();
                        setRoles(member.roles);
                        setEditing(member);
                      }}
                    >
                      {t('people.editRoles')}
                    </button>
                    {suspended ? (
                      <button
                        type="button"
                        className="btn btn-quiet"
                        disabled={update.isPending}
                        onClick={() => update.mutate({ userId: member.userId, status: 'active' })}
                      >
                        {t('people.restore')}
                      </button>
                    ) : (
                      <button type="button" className="btn btn-danger" onClick={() => setSuspending(member)}>
                        {t('people.suspend')}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={suspending !== null}
        title={t('people.suspendTitle', { name: suspending?.name ?? '' })}
        body={t('people.suspendBody')}
        confirmLabel={t('people.suspend')}
        danger
        busy={update.isPending}
        onCancel={() => setSuspending(null)}
        onConfirm={() => suspending && update.mutate({ userId: suspending.userId, status: 'suspended' })}
      />
      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={t('people.editRolesFor', { name: editing?.name ?? '' })}>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (editing && roles.length) update.mutate({ userId: editing.userId, roles });
          }}
        >
          <div className="ruled border-y border-rule">
            {ROLES.map((role) => (
              <label key={role} className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-primary"
                  checked={roles.includes(role)}
                  onChange={(event) => setRoles(event.target.checked ? [...roles, role] : roles.filter((item) => item !== role))}
                />
                {t(`roles.${role}`)}
              </label>
            ))}
          </div>
          {roles.length === 0 && <p className="text-sm font-semibold text-alert">{t('people.chooseRole')}</p>}
          {update.isError && <ErrorState error={update.error} />}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-quiet" onClick={() => setEditing(null)}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-primary" disabled={roles.length === 0 || update.isPending}>
              {t(update.isPending ? 'common.saving' : 'common.save')}
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};

const Invitations: React.FC = () => {
  const { t, formatDate } = useLanguage();
  const query = useQuery({ queryKey: ['organization', 'invitations'], queryFn: api.getOrganizationInvitations });
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('student');
  const [copied, setCopied] = useState(false);
  const create = useMutation({
    mutationFn: () => api.createInvitation({ email: email.trim(), role }),
    onSuccess: () => {
      setEmail('');
      setCopied(false);
      query.refetch();
    },
  });
  const revoke = useMutation({
    mutationFn: api.revokeInvitation,
    onSuccess: (_, id) => {
      // Its link no longer works, and it no longer blocks a new one
      if (create.isError || id === create.data?.invitation.id) create.reset();
      query.refetch();
    },
  });
  const created = create.data?.invitation;
  const link = created && `${SITE_ORIGIN}/invite/${created.token}`;
  const open = (query.data?.invitations ?? []).filter((item) => item.status === 'pending' && item.expiresAt > new Date().toISOString());

  return (
    <div className="space-y-6">
      <form
        className="sheet space-y-4 p-4 sm:p-6"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate();
        }}
      >
        <div>
          <h2 className="text-lg font-bold">{t('people.inviteTitle')}</h2>
          <p className="text-sm text-ink-soft">{t('people.inviteBody')}</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Field label={t('common.email')} className="flex-1 basis-60">
            {(props) => (
              <input {...props} type="email" dir="ltr" required className="input" value={email} onChange={(event) => setEmail(event.target.value)} />
            )}
          </Field>
          <Field label={t('common.role')} className="basis-44">
            {(props) => (
              <select {...props} className="input" value={role} onChange={(event) => setRole(event.target.value)}>
                {ROLES.map((item) => (
                  <option key={item} value={item}>
                    {t(`roles.${item}`)}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <button type="submit" className="btn btn-primary" disabled={create.isPending}>
            {t(create.isPending ? 'common.saving' : 'people.createInvite')}
          </button>
        </div>
        {create.isError && <ErrorState error={create.error} />}
        {link && (
          <div className="space-y-2 rounded bg-primary-soft p-4">
            <Field label={t('people.linkReady', { email: created.email })}>
              {(props) => <input {...props} readOnly dir="ltr" className="input" value={link} onFocus={(event) => event.target.select()} />}
            </Field>
            <button type="button" className="btn btn-quiet" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => undefined)}>
              {t(copied ? 'people.copied' : 'people.copyLink')}
            </button>
          </div>
        )}
      </form>

      {revoke.isError && <ErrorState error={revoke.error} />}
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : open.length === 0 ? (
        <p className="text-sm text-ink-soft">{t('people.noInvitations')}</p>
      ) : (
        <ul className="sheet ruled">
          {open.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <div className="min-w-0 flex-1 basis-60">
                <p className="truncate font-bold">{item.email}</p>
                <p className="text-sm text-ink-soft">{t('people.validUntil', { date: formatDate(item.expiresAt) })}</p>
              </div>
              <Chip>{t(`roles.${item.role}`)}</Chip>
              <button type="button" className="btn btn-quiet" disabled={revoke.isPending} onClick={() => revoke.mutate(item.id)}>
                {t('people.revoke')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const Assignments: React.FC = () => {
  const { t } = useLanguage();
  const members = useQuery(membersQuery);
  const query = useQuery({ queryKey: ['organization', 'assignments'], queryFn: api.getAssignments });
  const [studentId, setStudentId] = useState('');
  const [supervisorId, setSupervisorId] = useState('');
  const assign = useMutation({
    mutationFn: () => api.createAssignment({ studentId, supervisorId }),
    onSuccess: () => {
      setStudentId('');
      query.refetch();
    },
  });
  const remove = useMutation({ mutationFn: api.removeAssignment, onSuccess: () => query.refetch() });
  const withRole = (role: string) =>
    (members.data?.users ?? []).filter((member) => member.status === 'active' && member.roles.includes(role));

  const picker = (label: string, role: string, value: string, onChange: (value: string) => void) => (
    <Field label={label} className="flex-1 basis-52">
      {(props) => (
        <select {...props} required className="input" value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">{t('people.choose')}</option>
          {withRole(role).map((member) => (
            <option key={member.userId} value={member.userId}>
              {member.name} ({member.email})
            </option>
          ))}
        </select>
      )}
    </Field>
  );

  return (
    <div className="space-y-6">
      <form
        className="sheet flex flex-wrap items-end gap-3 p-4 sm:p-6"
        onSubmit={(event) => {
          event.preventDefault();
          assign.mutate();
        }}
      >
        {picker(t('people.student'), 'student', studentId, setStudentId)}
        {picker(t('people.supervisor'), 'supervisor', supervisorId, setSupervisorId)}
        <button type="submit" className="btn btn-primary" disabled={!studentId || !supervisorId || assign.isPending}>
          {t('people.assign')}
        </button>
      </form>
      {(assign.isError || remove.isError) && <ErrorState error={assign.error ?? remove.error} />}
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : query.data.assignments.length === 0 ? (
        <Notice>{t('people.noAssignments')}</Notice>
      ) : (
        <ul className="sheet ruled">
          {query.data.assignments.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <div className="min-w-0 flex-1 basis-60">
                <p className="truncate font-bold">{item.studentName}</p>
                <p className="truncate text-sm text-ink-soft">{t('people.supervisedBy', { name: item.supervisorName })}</p>
              </div>
              <button type="button" className="btn btn-quiet" disabled={remove.isPending} onClick={() => remove.mutate(item.id)}>
                {t('people.unassign')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const TABS = [
  ['members', 'people.members', PERMISSIONS.ORG_USERS_READ, Members],
  ['invitations', 'people.invitations', PERMISSIONS.ORG_INVITATIONS_MANAGE, Invitations],
  ['assignments', 'people.assignments', PERMISSIONS.ORG_ASSIGNMENTS_MANAGE, Assignments],
] as const;

export const PeoplePage: React.FC = () => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tabs = TABS.filter(([, , permission]) => hasPermission(user?.roles ?? [], permission));
  const [current, , , Content] = tabs.find(([id]) => id === params.get('tab')) ?? tabs[0];

  return (
    <div className="space-y-6">
      <PageHeader title={t('people.title')} />
      <Segmented
        label={t('people.title')}
        value={current as string}
        onChange={(tab) => setParams({ tab })}
        options={tabs.map(([value, label]) => ({ value: value as string, label: t(label) }))}
      />
      <Content />
    </div>
  );
};
