import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { Preferences } from '../components/Preferences.js';
import { UnsavedGuard } from '../components/UnsavedGuard.js';
import { Dialog, ErrorState, Field, Notice, PageHeader } from '../components/ui.js';
import { saveTextFile } from '../lib/platform.js';

const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const TEXT_FIELDS = [
  ['institution', 150],
  ['department', 100],
  ['academicYear', 50],
  ['contactNumber', 20],
] as const;

const Panel: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="sheet min-w-0 p-4 sm:p-6">
    <h2 className="mb-4 text-lg font-bold">{title}</h2>
    {children}
  </section>
);

const AboutForm: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { t } = useLanguage();
  const [draft, setDraft] = useState<{ name: string; profile: Record<string, string> } | null>(null);
  const name = draft?.name ?? user?.name ?? '';
  const profile = draft?.profile ?? user?.profile ?? {};
  const save = useMutation({
    mutationFn: async () => {
      await api.updateProfile({ name: name.trim(), profile });
      await refreshUser();
    },
    onSuccess: () => setDraft(null),
  });
  const edit = (key: string, value: string) => {
    if (!save.isIdle) save.reset();
    setDraft({ name, profile: { ...profile, [key]: value } });
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <p className="text-sm text-ink-soft">
        {user?.email}
        <br />
        {user?.roles.map((role) => t(`roles.${role}`)).join(', ')}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('profile.name')} className="sm:col-span-2">
          {(props) => (
            <input
              {...props}
              required
              minLength={2}
              maxLength={100}
              autoComplete="name"
              className="input"
              value={name}
              onChange={(event) => {
                if (!save.isIdle) save.reset();
                setDraft({ name: event.target.value, profile });
              }}
            />
          )}
        </Field>
        {TEXT_FIELDS.map(([key, max]) => (
          <Field key={key} label={t(`profile.${key}`)}>
            {(props) => (
              <input
                {...props}
                maxLength={max}
                {...(key === 'contactNumber' ? { type: 'tel', dir: 'ltr', autoComplete: 'tel' } : {})}
                className="input"
                value={profile[key] ?? ''}
                onChange={(event) => edit(key, event.target.value)}
              />
            )}
          </Field>
        ))}
        <Field label={t('profile.bloodGroup')}>
          {(props) => (
            <select {...props} className="input" value={profile.bloodGroup ?? ''} onChange={(event) => edit('bloodGroup', event.target.value)}>
              {BLOOD_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {group || '–'}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('profile.address')}>
          {(props) => (
            <input {...props} maxLength={300} autoComplete="street-address" className="input" value={profile.address ?? ''} onChange={(event) => edit('address', event.target.value)} />
          )}
        </Field>
        <Field label={t('profile.bio')} className="sm:col-span-2">
          {(props) => (
            <textarea {...props} rows={3} maxLength={500} className="input" value={profile.bio ?? ''} onChange={(event) => edit('bio', event.target.value)} />
          )}
        </Field>
      </div>
      {save.isError && <ErrorState error={save.error} />}
      {save.isSuccess && !draft && <Notice tone="good">{t('profile.saved')}</Notice>}
      <button type="submit" className="btn btn-primary" disabled={!draft || save.isPending}>
        {t(save.isPending ? 'common.saving' : 'profile.save')}
      </button>
      <UnsavedGuard dirty={draft !== null} onDiscard={() => setDraft(null)} />
    </form>
  );
};

const YourData: React.FC = () => {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');

  const download = useMutation({
    mutationFn: async () => {
      const data = await api.exportMyData();
      await saveTextFile('bps-report-data.json', JSON.stringify(data, null, 2), 'application/json');
    },
  });
  const remove = useMutation({
    mutationFn: api.deleteMyAccount,
    // The identity is already gone on the server, so signing out locally must not be able to fail
    onSuccess: () => logout().catch(() => window.location.assign('/login')),
  });
  const matches = typed.trim().toLowerCase() === user?.email.toLowerCase();

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <p className="text-sm">{t('profile.exportBody')}</p>
        {download.isError && <ErrorState error={download.error} />}
        <button type="button" className="btn btn-quiet" disabled={download.isPending} onClick={() => download.mutate()}>
          {t('profile.exportButton')}
        </button>
      </div>
      <div className="space-y-3">
        <p className="text-sm">{t('profile.deleteBody')}</p>
        <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)}>
          {t('profile.deleteButton')}
        </button>
      </div>
      <Link to="/privacy" className="link inline-block text-sm">
        {t('profile.privacyLink')}
      </Link>

      <Dialog open={confirming} onClose={() => setConfirming(false)} title={t('profile.deleteTitle')}>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (matches) remove.mutate();
          }}
        >
          <p className="text-sm">{t('profile.deleteBody')}</p>
          <Field label={t('profile.deleteType', { email: user?.email ?? '' })}>
            {(props) => <input {...props} dir="ltr" autoComplete="off" className="input" value={typed} onChange={(event) => setTyped(event.target.value)} />}
          </Field>
          {remove.isError && <ErrorState error={remove.error} />}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-quiet" onClick={() => setConfirming(false)}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-danger" disabled={!matches || remove.isPending}>
              {t(remove.isPending ? 'profile.deleting' : 'profile.deleteButton')}
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};

export const ProfilePage: React.FC = () => {
  const { t } = useLanguage();
  return (
    <div className="space-y-6">
      <PageHeader title={t('profile.title')} />
      <div className="grid items-start gap-6 xl:grid-cols-[3fr_2fr]">
        <Panel title={t('profile.about')}>
          <AboutForm />
        </Panel>
        <div className="space-y-6">
          <Panel title={t('profile.display')}>
            <Preferences />
          </Panel>
          <Panel title={t('profile.yourData')}>
            <YourData />
          </Panel>
        </div>
      </div>
    </div>
  );
};
