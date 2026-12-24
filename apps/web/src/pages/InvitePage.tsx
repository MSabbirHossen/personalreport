import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { AuthFrame } from '../components/layout/AuthFrame.js';
import { ErrorState, Loading, Notice } from '../components/ui.js';
import { errorKey } from '../lib/errors.js';
import { HOME_PATH, withRedirect } from '../lib/redirect.js';
import { useSubmit } from '../lib/useSubmit.js';

/** An email account must be confirmed before it can claim an invitation sent to that address. */
const ConfirmEmail: React.FC<{ email: string; returnPath: string }> = ({ email, returnPath }) => {
  const { t } = useLanguage();
  const { recheckVerification, sendVerification } = useAuth();
  const { busy, error, setError, run } = useSubmit();
  const [sent, setSent] = useState(false);
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">{t('invite.verifyTitle')}</h2>
      <p className="text-sm">{t('invite.verifyBody', { email })}</p>
      {error && <Notice tone="alert">{t(error)}</Notice>}
      {sent && !error && <Notice tone="good">{t('invite.verifySent')}</Notice>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={() =>
            run(async () => {
              if (!(await recheckVerification())) setError('invite.verifyNotYet');
            })
          }
        >
          {t('invite.verifyDone')}
        </button>
        <button
          type="button"
          className="btn btn-quiet"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await sendVerification(returnPath);
              setSent(true);
            })
          }
        >
          {t('invite.verifyResend')}
        </button>
      </div>
    </section>
  );
};

export const InvitePage: React.FC = () => {
  const { token = '' } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { status, user, error: accountError, refreshUser, logout } = useAuth();
  const { t, locale, formatDate } = useLanguage();
  const { busy, error, run } = useSubmit();
  const [accepted, setAccepted] = useState(false);
  const path = `/invite/${token}`;

  const query = useQuery({ queryKey: ['invitation', token], queryFn: () => api.getInvitation(token), staleTime: Infinity });

  if (query.isPending || status === 'loading') return <Loading fullScreen />;
  if (query.isError) {
    return (
      <AuthFrame title={t('invite.invalidTitle')} subtitle={t(errorKey(query.error))}>
        <Link to={HOME_PATH} className="btn btn-primary">{t('errors.goHome')}</Link>
      </AuthFrame>
    );
  }

  const { invitation, organization } = query.data;
  const orgName = (locale === 'bn' ? organization?.nameBn : organization?.nameEn) || t('common.appTitle');
  const isInvitedPerson = user?.email.toLowerCase() === String(invitation.email).toLowerCase();

  const accept = () =>
    run(async () => {
      await api.acceptInvitation(token);
      setAccepted(true);
      await refreshUser();
      navigate(HOME_PATH, { replace: true });
    });

  const signOut = (
    <button type="button" className="btn btn-quiet" onClick={logout}>
      {t('nav.signOut')}
    </button>
  );

  return (
    <AuthFrame title={t('invite.title', { org: orgName })}>
      <dl className="ruled border-y border-rule text-sm">
        {[
          [t('invite.invitedEmail'), invitation.email],
          [t('invite.role'), t(`roles.${invitation.role}`)],
          [t('invite.expires'), formatDate(invitation.expiresAt)],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-4 py-2.5">
            <dt className="text-ink-soft">{label}</dt>
            <dd className="min-w-0 break-words font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      {error && <Notice tone="alert">{t(error)}</Notice>}

      {accepted ? (
        <Notice tone="good">{t('invite.accepted')}</Notice>
      ) : status === 'failed' ? (
        <ErrorState error={accountError} onRetry={refreshUser} />
      ) : !user ? (
        <div className="space-y-3">
          <p className="text-sm">{t('invite.signInFirst')}</p>
          <div className="flex flex-wrap gap-2">
            <Link to={withRedirect('/login', path)} className="btn btn-primary">{t('auth.loginButton')}</Link>
            <Link to={withRedirect('/register', path)} className="btn btn-quiet">{t('auth.registerTitle')}</Link>
          </div>
        </div>
      ) : !isInvitedPerson ? (
        <div className="space-y-3">
          <p className="text-sm">{t('invite.signedInAs', { email: user.email })}</p>
          <Notice tone="caution">{t('invite.wrongAccount')}</Notice>
          {signOut}
        </div>
      ) : !user.emailVerified ? (
        <ConfirmEmail email={user.email} returnPath={path} />
      ) : (
        <div className="space-y-3">
          <p className="text-sm">{t('invite.signedInAs', { email: user.email })}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={accept}>
              {t(busy ? 'invite.accepting' : 'invite.accept')}
            </button>
            {signOut}
          </div>
        </div>
      )}
    </AuthFrame>
  );
};
