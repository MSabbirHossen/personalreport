import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.js';
import { todayKey } from '../../lib/dates.js';
import { Disc } from '../Flag.js';
import { BPSReportLogo } from '../common/BPSReportLogo.js';
import { LanguagePicker } from '../Preferences.js';

/** Eight-pointed stars, as on tiles and doors across the Muslim world. */
const StarStrip: React.FC = () => (
  <svg aria-hidden className="h-full w-full" fill="none" stroke="var(--flag-ink)" strokeWidth="1.5" strokeOpacity=".7">
    <defs>
      <pattern id="stars" width="72" height="72" patternUnits="userSpaceOnUse" x="6">
        <path d="M36 6l9 9h12v12l9 9-9 9v12H45l-9 9-9-9H15V45l-9-9 9-9V15h12zM36 22l14 14-14 14-14-14z" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#stars)" stroke="none" />
  </svg>
);

export const AuthFrame: React.FC<{ title: string; subtitle?: string; children: React.ReactNode }> = ({ title, subtitle, children }) => {
  const { t, formatNumber } = useLanguage();
  useEffect(() => {
    document.title = `${title} | ${t('common.appTitle')}`;
  }, [title, t]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_5.25rem_minmax(0,6fr)]">
      <aside className="flag hidden flex-col justify-between gap-10 bg-flag-bd p-12 lg:flex">
        <div className="self-start rounded bg-flag-ink py-2 pe-4 ps-2.5 text-flag-bd">
          <BPSReportLogo size={40} />
        </div>
        <div aria-hidden className="ps-[8%]">
          <Disc size="xl">{formatNumber(Number(todayKey().slice(8)))}</Disc>
        </div>
        <div>
          <p className="text-4xl font-bold leading-tight">{t('auth.coverLine')}</p>
          <p className="mt-3 max-w-md">{t('auth.coverBody')}</p>
        </div>
      </aside>
      <div className="hidden border-s-[6px] border-sheet bg-flag-ksa lg:block">
        <StarStrip />
      </div>
      <div className="flex min-h-dvh flex-col bg-sheet">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-8 lg:justify-end">
          <BPSReportLogo size={36} className="lg:hidden" />
          <LanguagePicker />
        </div>
        <main className="mx-auto w-full max-w-md flex-1 px-5 py-8 lg:py-16">
          <h1 className="text-2xl font-bold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
          <div className="mt-6 space-y-5">{children}</div>
        </main>
        <footer className="flex flex-wrap justify-center gap-x-6 gap-y-2 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-sm">
          <Link to="/privacy" className="link">{t('nav.privacy')}</Link>
          <Link to="/developer" className="link">{t('nav.developerInfo')}</Link>
        </footer>
      </div>
    </div>
  );
};
