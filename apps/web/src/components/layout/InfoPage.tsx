import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.js';
import { HOME_PATH } from '../../lib/redirect.js';
import { BPSReportLogo } from '../common/BPSReportLogo.js';
import { LanguagePicker } from '../Preferences.js';
import { PageHeader } from '../ui.js';

/**
 * Reading page, open to everyone. Inside the app the normal navigation is already around it.
 * `band` is for a page that opens with a flag band and uses the full width.
 */
export const InfoPage: React.FC<{ title: string; band?: boolean; children: React.ReactNode }> = ({ title, band, children }) => {
  const { t } = useLanguage();
  const body = (
    <div className={band ? 'space-y-6' : 'max-w-2xl space-y-8'}>
      <PageHeader band={band} title={title} />
      {children}
    </div>
  );
  if (useLocation().pathname.startsWith('/app')) return body;
  return (
    <div className="mx-auto max-w-5xl px-5 pb-16">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-rule py-4">
        <Link to={HOME_PATH} aria-label={t('errors.goHome')}>
          <BPSReportLogo size={36} />
        </Link>
        <LanguagePicker />
      </div>
      <main>{body}</main>
    </div>
  );
};

export const InfoSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-2">
    <h2 className="text-lg font-bold">{title}</h2>
    {children}
  </section>
);
