import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { BandText, FlagBand, Monogram } from '../components/Flag.js';
import { UnsavedGuard } from '../components/UnsavedGuard.js';
import { ErrorState, Field, Notice, PageHeader } from '../components/ui.js';

const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const EDUCATION = [
  ['institution', 150],
  ['department', 100],
  ['academicYear', 50],
] as const;
const ON_CARD = ['institution', 'department', 'academicYear', 'bloodGroup'] as const;

const Panel: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="sheet min-w-0 p-4 sm:p-6">
    <h2 className="mb-4 text-lg font-bold">{title}</h2>
    <div className="grid gap-4 sm:grid-cols-2">{children}</div>
  </section>
);

/** The saved profile, as it would stand on an identity card. */
const IdentityCard: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const filled = ON_CARD.filter((key) => user?.profile?.[key]);
  return (
    <FlagBand
      now={
        <>
          <Monogram large name={user?.name || user?.email || ''} />
          <BandText>
            <h2 dir="auto" className="max-w-full break-words text-xl font-bold leading-snug">
              {user?.name}
            </h2>
            <p>{user?.roles.map((role) => t(`roles.${role}`)).join(', ')}</p>
            <p dir="ltr" className="max-w-full break-all text-sm">
              {user?.email}
            </p>
          </BandText>
        </>
      }
      record={
        <>
          <h2 className="text-lg font-bold">{t('profile.identity')}</h2>
          {filled.length ? (
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {filled.map((key) => (
                <div key={key} className="min-w-0">
                  <dt className="text-xs">{t(`profile.${key}`)}</dt>
                  <dd className="break-words font-bold">
                    <bdi>{user?.profile?.[key]}</bdi>
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm">{t('profile.identityEmpty')}</p>
          )}
        </>
      }
    />
  );
};

const ProfileForm: React.FC = () => {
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
  const change = (next: { name: string; profile: Record<string, string> }) => {
    if (!save.isIdle) save.reset();
    setDraft(next);
  };
  const edit = (key: string, value: string) => change({ name, profile: { ...profile, [key]: value } });

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title={t('profile.personal')}>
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
                onChange={(event) => change({ name: event.target.value, profile })}
              />
            )}
          </Field>
          <Field label={t('profile.contactNumber')}>
            {(props) => (
              <input
                {...props}
                type="tel"
                dir="ltr"
                maxLength={20}
                autoComplete="tel"
                className="input"
                value={profile.contactNumber ?? ''}
                onChange={(event) => edit('contactNumber', event.target.value)}
              />
            )}
          </Field>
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
          <Field label={t('profile.address')} className="sm:col-span-2">
            {(props) => (
              <input {...props} maxLength={300} autoComplete="street-address" className="input" value={profile.address ?? ''} onChange={(event) => edit('address', event.target.value)} />
            )}
          </Field>
        </Panel>
        <Panel title={t('profile.education')}>
          {EDUCATION.map(([key, max]) => (
            <Field key={key} label={t(`profile.${key}`)} className={key === 'institution' ? 'sm:col-span-2' : ''}>
              {(props) => (
                <input {...props} maxLength={max} className="input" value={profile[key] ?? ''} onChange={(event) => edit(key, event.target.value)} />
              )}
            </Field>
          ))}
          <Field label={t('profile.bio')} className="sm:col-span-2">
            {(props) => (
              <textarea {...props} rows={3} maxLength={500} className="input" value={profile.bio ?? ''} onChange={(event) => edit('bio', event.target.value)} />
            )}
          </Field>
        </Panel>
      </div>
      {save.isError && <ErrorState error={save.error} />}
      {save.isSuccess && !draft && <Notice tone="good">{t('profile.saved')}</Notice>}
      {/* Follows the reader down the form only while there is something to save */}
      <div
        className={
          draft
            ? 'sticky bottom-[var(--dock)] z-20 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rule-strong bg-sheet p-3 shadow-[0_4px_20px_rgb(8_30_22/18%)] lg:bottom-4'
            : ''
        }
      >
        {draft && (
          <p role="status" className="min-w-0 flex-1 basis-32 text-sm font-semibold">
            {t('common.unsaved')}
          </p>
        )}
        <button type="submit" className="btn btn-primary" disabled={!draft || save.isPending}>
          {t(save.isPending ? 'common.saving' : 'profile.save')}
        </button>
      </div>
      <UnsavedGuard dirty={draft !== null} onDiscard={() => setDraft(null)} />
    </form>
  );
};

export const ProfilePage: React.FC = () => {
  const { t } = useLanguage();
  return (
    <div className="space-y-6">
      <PageHeader band title={t('profile.title')} />
      <IdentityCard />
      <ProfileForm />
    </div>
  );
};
