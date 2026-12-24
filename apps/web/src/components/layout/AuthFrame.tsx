import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.js';
import { currentMonthKey, daysOfMonth, todayKey } from '../../lib/dates.js';
import { BPSReportLogo } from '../common/BPSReportLogo.js';
import { LanguagePicker } from '../Preferences.js';

/** This month's page of the report book, with today marked: what the app is, before any words. */
const LedgerPage: React.FC = () => {
  const { formatNumber, formatMonthKey } = useLanguage();
  const month = currentMonthKey();
  const today = todayKey();
  return (
    <div aria-hidden className="max-w-md">
      <p className="mb-2 font-semibold text-cover-ink-soft">{formatMonthKey(month)}</p>
      <ol className="grid grid-cols-7 border-s border-t border-cover-ink-soft/40">
        {daysOfMonth(month).map((day) => (
          <li key={day} className="flex h-12 items-start border-b border-e border-cover-ink-soft/40 p-1.5 text-sm tabular-nums">
            <span
              className={`flex h-7 min-w-7 items-center justify-center rounded-full ${
                day === today ? 'bg-[#b3261e] font-bold text-cover-ink' : day < today ? 'text-cover-ink' : 'text-cover-ink-soft'
              }`}
            >
              {formatNumber(Number(day.slice(8)))}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};

export const AuthFrame: React.FC<{ title: string; subtitle?: string; children: React.ReactNode }> = ({ title, subtitle, children }) => {
  const { t } = useLanguage();
  useEffect(() => {
    document.title = `${title} | ${t('common.appTitle')}`;
  }, [title, t]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-between gap-10 bg-cover p-12 text-cover-ink lg:flex">
        <BPSReportLogo size={44} />
        <div>
          <p className="text-4xl font-bold leading-tight">{t('auth.coverLine')}</p>
          <p className="mt-3 max-w-md text-cover-ink-soft">{t('auth.coverBody')}</p>
        </div>
        <LedgerPage />
      </aside>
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
