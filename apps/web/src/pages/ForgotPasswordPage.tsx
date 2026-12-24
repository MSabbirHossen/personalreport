import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { AuthFrame } from '../components/layout/AuthFrame.js';
import { Field, Notice } from '../components/ui.js';
import { useSubmit } from '../lib/useSubmit.js';

export const ForgotPasswordPage: React.FC = () => {
  const { resetPassword } = useAuth();
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useSubmit();

  return (
    <AuthFrame title={t('auth.forgotPasswordTitle')} subtitle={t('auth.forgotPasswordSubtitle')}>
      {error && <Notice tone="alert">{t(error)}</Notice>}
      {sent ? (
        <Notice tone="good">{t('auth.resetEmailSent')}</Notice>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(async () => {
              await resetPassword(email);
              setSent(true);
            });
          }}
        >
          <Field label={t('auth.emailLabel')}>
            {(props) => (
              <input {...props} type="email" dir="ltr" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
            )}
          </Field>
          <button type="submit" disabled={busy} className="btn btn-primary w-full">
            {t(busy ? 'auth.resetting' : 'auth.resetButton')}
          </button>
        </form>
      )}
      <p className="text-sm">
        <Link to="/login" className="link">{t('auth.backToLogin')}</Link>
      </p>
    </AuthFrame>
  );
};
