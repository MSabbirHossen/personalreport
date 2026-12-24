import React, { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { AuthFrame } from '../components/layout/AuthFrame.js';
import { GoogleButton, OrDivider } from '../components/auth/GoogleButton.js';
import { Field, Notice, PasswordInput } from '../components/ui.js';
import { safeRedirect, withRedirect } from '../lib/redirect.js';
import { useSubmit } from '../lib/useSubmit.js';

const MIN_PASSWORD = 8;

export const RegisterPage: React.FC = () => {
  const { status, registerWithEmail, loginWithGoogle } = useAuth();
  const { t } = useLanguage();
  const [params] = useSearchParams();
  const target = safeRedirect(params.get('redirect'));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [checked, setChecked] = useState(false);
  const { busy, error, run } = useSubmit();

  // While registering, stay here until the name and confirmation email are done
  if (!busy && (status === 'ready' || status === 'failed')) return <Navigate to={target} replace />;

  const tooShort = checked && password.length < MIN_PASSWORD;
  const different = checked && !tooShort && password !== repeat;

  return (
    <AuthFrame title={t('auth.registerTitle')} subtitle={t('auth.registerSubtitle')}>
      {error && <Notice tone="alert">{t(error)}</Notice>}
      <GoogleButton disabled={busy} onClick={() => run(loginWithGoogle)} />
      <OrDivider />
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setChecked(true);
          if (password.length < MIN_PASSWORD || password !== repeat) return;
          run(() => registerWithEmail(email, password, name, target));
        }}
      >
        <Field label={t('auth.fullNameLabel')}>
          {(props) => (
            <input {...props} required minLength={2} maxLength={100} autoComplete="name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
          )}
        </Field>
        <Field label={t('auth.emailLabel')}>
          {(props) => (
            <input {...props} type="email" dir="ltr" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          )}
        </Field>
        <Field label={t('auth.passwordLabel')} hint={t('auth.passwordHint')} error={tooShort ? t('validation.passwordTooShort') : null}>
          {(props) => <PasswordInput {...props} required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <Field label={t('auth.confirmPasswordLabel')} error={different ? t('validation.passwordsDoNotMatch') : null}>
          {(props) => <PasswordInput {...props} required autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />}
        </Field>
        <button type="submit" disabled={busy} className="btn btn-primary w-full">
          {t(busy ? 'auth.registering' : 'auth.registerButton')}
        </button>
      </form>
      <p className="text-sm text-ink-soft">
        {t('auth.privacyNote')}{' '}
        <Link to="/privacy" className="link">{t('nav.privacy')}</Link>
      </p>
      <p className="border-t border-rule pt-5 text-sm">
        {t('auth.haveAccount')}{' '}
        <Link to={withRedirect('/login', target)} className="link">{t('auth.loginTitle')}</Link>
      </p>
    </AuthFrame>
  );
};
