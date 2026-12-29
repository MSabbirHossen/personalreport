import React, { useEffect } from 'react';
import { Link, useRouteError } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext.js';
import { HOME_PATH } from '../lib/redirect.js';

const Message: React.FC<{ title: string; body: string; children?: React.ReactNode }> = ({ title, body, children }) => (
  <div className="mx-auto max-w-lg px-5 py-20">
    <h1 className="text-2xl font-bold">{title}</h1>
    <p className="mb-6 mt-2 text-ink-soft">{body}</p>
    {children}
  </div>
);

const HomeLink = () => {
  const { t } = useLanguage();
  return (
    <Link to={HOME_PATH} className="btn btn-primary">
      {t('errors.goHome')}
    </Link>
  );
};

export const NotFoundPage: React.FC = () => {
  const { t } = useLanguage();
  return (
    <Message title={t('errors.pageNotFoundTitle')} body={t('errors.pageNotFoundBody')}>
      <HomeLink />
    </Message>
  );
};

export const AccessDenied: React.FC = () => {
  const { t } = useLanguage();
  return (
    <Message title={t('errors.accessDeniedTitle')} body={t('errors.accessDeniedBody')}>
      <HomeLink />
    </Message>
  );
};

const RELOADED_KEY = 'reloaded_after_update';

/** Shown when a screen throws. After a new release old page files are gone, which one reload fixes. */
export const CrashPage: React.FC = () => {
  const { t } = useLanguage();
  const error = useRouteError() as Error | undefined;

  useEffect(() => {
    console.error(error);
    const staleFiles = /dynamically imported module|Importing a module script failed/i.test(error?.message ?? '');
    if (staleFiles && !sessionStorage.getItem(RELOADED_KEY)) {
      sessionStorage.setItem(RELOADED_KEY, '1');
      window.location.reload();
    }
  }, [error]);

  return (
    <Message title={t('errors.crashTitle')} body={t('errors.crashBody')}>
      <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
        {t('errors.reloadPage')}
      </button>
    </Message>
  );
};
