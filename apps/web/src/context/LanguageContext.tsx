import React, { createContext, useContext, useEffect, useMemo } from 'react';
import {
  Locale,
  Direction,
  translations,
  getNestedTranslation,
  interpolate,
  formatNumber,
  formatDate,
  formatDuration,
  formatMonthKey,
} from '../i18n/index.js';
import { useStoredChoice } from '../lib/useStoredChoice.js';

export type { Locale, Direction };

const LOCALES = ['bn', 'en', 'ar'] as const;

/** Everything that depends on the language, bound to the one in use. */
const speak = (locale: Locale, setLocale: (locale: Locale) => void) => ({
  locale,
  setLocale,
  direction: (locale === 'ar' ? 'rtl' : 'ltr') as Direction,
  t: (key: string, params?: Record<string, string | number>) =>
    interpolate(getNestedTranslation(translations[locale], key, translations.en), params),
  formatNumber: (value: number | string | null | undefined) => formatNumber(value, locale),
  formatDate: (date: string | Date | null | undefined, options?: Intl.DateTimeFormatOptions) => formatDate(date, locale, options),
  formatDuration: (minutes: number | null | undefined) => formatDuration(minutes, locale),
  formatMonthKey: (monthKey: string) => formatMonthKey(monthKey, locale),
});

const LanguageContext = createContext<ReturnType<typeof speak> | null>(null);

export const LanguageProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [locale, setLocale] = useStoredChoice<Locale>('bps-report-locale', LOCALES, 'bn', 'report-bd-locale');
  const value = useMemo(() => speak(locale, setLocale), [locale, setLocale]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = value.direction;
  }, [locale, value]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
}
