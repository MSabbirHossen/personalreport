import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { LanguagePicker, TextSizePicker, ThemePicker } from '../components/Preferences.js';
import { Dialog, ErrorState, Field, PageHeader } from '../components/ui.js';
import { saveTextFile } from '../lib/platform.js';

/** What the settings are about on one side, the settings themselves on ruled paper on the other. */
const Group: React.FC<{ title: string; body?: string; children: React.ReactNode }> = ({ title, body, children }) => (
  <section className="grid gap-3 xl:grid-cols-[14rem_minmax(0,1fr)] xl:gap-8">
    <div className="xl:pt-4">
      <h2 className="text-lg font-bold">{title}</h2>
      {body && <p className="text-sm text-ink-soft">{body}</p>}
    </div>
    <div className="sheet ruled min-w-0">{children}</div>
  </section>
);

const Setting: React.FC<{ title: string; body?: string; control?: React.ReactNode; children?: React.ReactNode }> = ({
  title,
  body,
  control,
  children,
}) => (
  <div className="space-y-3 p-4 sm:px-6">
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-0 flex-1 basis-60">
        <h3 className="font-semibold">{title}</h3>
        {body && <p className="break-words text-sm text-ink-soft">{body}</p>}
      </div>
      {control}
    </div>
    {children}
  </div>
);

const LinkRow: React.FC<{ to: string; title: string; body?: string }> = ({ to, title, body }) => (
  <Link to={to} className="flex min-h-14 items-center justify-between gap-4 p-4 -outline-offset-2 hover:bg-sheet-muted sm:px-6">
    <span className="min-w-0">
      <span className="block font-semibold">{title}</span>
      {body && <span className="block text-sm text-ink-soft">{body}</span>}
    </span>
    <ChevronRight className="rtl-flip h-5 w-5 shrink-0 text-primary" aria-hidden />
  </Link>
);

const DownloadData: React.FC = () => {
  const { t } = useLanguage();
  const download = useMutation({
    mutationFn: async () => {
      const data = await api.exportMyData();
      await saveTextFile('bps-report-data.json', JSON.stringify(data, null, 2), 'application/json');
    },
  });
  return (
    <Setting
      title={t('settings.exportTitle')}
      body={t('settings.exportBody')}
      control={
        <button type="button" className="btn btn-quiet" disabled={download.isPending} onClick={() => download.mutate()}>
          {t('settings.exportButton')}
        </button>
      }
    >
      {download.isError && <ErrorState error={download.error} />}
    </Setting>
  );
};

const DeleteAccount: React.FC = () => {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const remove = useMutation({
    mutationFn: api.deleteMyAccount,
    // The identity is already gone on the server, so signing out locally must not be able to fail
    onSuccess: () => logout().catch(() => window.location.assign('/login')),
  });
  const matches = typed.trim().toLowerCase() === user?.email.toLowerCase();

  return (
    <Setting
      title={t('settings.deleteButton')}
      body={t('settings.deleteBody')}
      control={
        <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)}>
          {t('settings.deleteButton')}
        </button>
      }
    >
      <Dialog open={confirming} onClose={() => setConfirming(false)} title={t('settings.deleteTitle')}>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (matches) remove.mutate();
          }}
        >
          <p className="text-sm">{t('settings.deleteBody')}</p>
          <Field label={t('settings.deleteType', { email: user?.email ?? '' })}>
            {(props) => <input {...props} dir="ltr" autoComplete="off" className="input" value={typed} onChange={(event) => setTyped(event.target.value)} />}
          </Field>
          {remove.isError && <ErrorState error={remove.error} />}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-quiet" onClick={() => setConfirming(false)}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-danger" disabled={!matches || remove.isPending}>
              {t(remove.isPending ? 'settings.deleting' : 'settings.deleteButton')}
            </button>
          </div>
        </form>
      </Dialog>
    </Setting>
  );
};

export const SettingsPage: React.FC = () => {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  return (
    <div className="space-y-8">
      <PageHeader title={t('settings.title')} />

      <Group title={t('settings.display')} body={t('settings.displayBody')}>
        <Setting title={t('common.language')} body={t('settings.languageBody')} control={<LanguagePicker />} />
        <Setting title={t('common.theme')} body={t('settings.themeBody')} control={<ThemePicker />} />
        <Setting title={t('common.textSize')} body={t('common.textSizeDescription')} control={<TextSizePicker />}>
          <figure className="rounded bg-page p-4">
            <figcaption className="text-xs text-ink-soft">{t('common.textSizePreviewHeading')}</figcaption>
            <p>{t('common.textSizePreviewBody')}</p>
          </figure>
        </Setting>
      </Group>

      <Group title={t('settings.account')}>
        <LinkRow to="/app/profile" title={t('nav.profile')} body={user?.name} />
        <Setting
          title={t('settings.signedInAs')}
          body={user?.email}
          control={
            <button type="button" className="btn btn-quiet" onClick={logout}>
              {t('nav.signOut')}
            </button>
          }
        />
      </Group>

      <Group title={t('settings.data')}>
        <LinkRow to="/privacy" title={t('settings.privacyLink')} />
        <DownloadData />
        <DeleteAccount />
      </Group>

      <Group title={t('settings.help')}>
        <LinkRow to="/app/developer" title={t('nav.developerInfo')} body={t('settings.helpDeveloper')} />
      </Group>
    </div>
  );
};
