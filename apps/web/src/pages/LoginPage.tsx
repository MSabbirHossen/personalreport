import React, { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { AuthFrame } from '../components/layout/AuthFrame.js';
import { GoogleSignIn } from '../components/auth/GoogleButton.js';
import { Field, Notice, PasswordInput } from '../components/ui.js';
import { safeRedirect, withRedirect } from '../lib/redirect.js';
import { IS_APP } from '../lib/platform.js';
import { useSubmit } from '../lib/useSubmit.js';

/** Set by `npm run dev:demo`, whose API has made-up accounts */
const DEMO = import.meta.env.DEV && import.meta.env.MODE === 'demo';

export const LoginPage: React.FC = () => {
  const { status, loginWithEmail, loginWithGoogle, loginDemo } = useAuth();
  const { t } = useLanguage();
  const [params] = useSearchParams();
  const target = safeRedirect(params.get('redirect'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useSubmit();

  if (status === 'ready' || status === 'failed') return <Navigate to={target} replace />;

  return (
    <AuthFrame title={t('auth.loginTitle')}>
      {error && <Notice tone="alert">{t(error)}</Notice>}
      <GoogleSignIn disabled={busy} onClick={() => run(loginWithGoogle)} />
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          run(() => loginWithEmail(email, password));
        }}
      >
        <Field label={t('auth.emailLabel')}>
          {(props) => (
            <input {...props} type="email" dir="ltr" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          )}
        </Field>
        <Field label={t('auth.passwordLabel')}>
          {(props) => (
            <PasswordInput {...props} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
        </Field>
        <button type="submit" disabled={busy} className="btn btn-primary w-full">
          {t(busy ? 'auth.loggingIn' : 'auth.loginButton')}
        </button>
      </form>
      <p className="text-sm">
        <Link to="/forgot-password" className="link">{t('auth.forgotPasswordLink')}</Link>
      </p>
      {IS_APP && <p className="text-sm text-ink-soft">{t('auth.googleInApp')}</p>}
      <p className="border-t border-rule pt-5 text-sm">
        {t('auth.noAccount')}{' '}
        <Link to={withRedirect('/register', target)} className="link">{t('auth.registerTitle')}</Link>
      </p>
      {DEMO && (
        <section className="space-y-3 border-t border-rule pt-5">
          <h2 className="text-sm font-semibold">{t('auth.demoTitle')}</h2>
          <div className="flex flex-wrap gap-2">
            {(['student', 'supervisor', 'org_admin'] as const).map((role) => (
              <button key={role} type="button" className="btn btn-quiet" disabled={busy} onClick={() => run(() => loginDemo(role))}>
                {t(`roles.${role}`)}
              </button>
            ))}
          </div>
        </section>
      )}
    </AuthFrame>
  );
};
