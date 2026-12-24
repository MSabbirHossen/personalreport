import React from 'react';
import { useLanguage, Locale } from '../context/LanguageContext.js';
import { useTheme, Theme } from '../context/ThemeContext.js';
import { useTextSize, TextSize } from '../context/TextSizeContext.js';
import { Segmented } from './ui.js';

const LANGUAGES: { value: Locale; label: string }[] = [
  { value: 'bn', label: 'বাংলা' },
  { value: 'en', label: 'English' },
  { value: 'ar', label: 'العربية' },
];

export const LanguagePicker: React.FC = () => {
  const { t, locale, setLocale } = useLanguage();
  return <Segmented label={t('common.language')} options={LANGUAGES} value={locale} onChange={setLocale} />;
};

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <p className="mb-1.5 text-sm font-semibold">{label}</p>
    {children}
  </div>
);

export const Preferences: React.FC = () => {
  const { t } = useLanguage();
  const { theme, setTheme } = useTheme();
  const { textSize, setTextSize } = useTextSize();
  return (
    <div className="space-y-5">
      <Row label={t('common.language')}>
        <LanguagePicker />
      </Row>
      <Row label={t('common.theme')}>
        <Segmented<Theme>
          label={t('common.theme')}
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'system', label: t('common.themeSystem') },
            { value: 'light', label: t('common.themeLight') },
            { value: 'dark', label: t('common.themeDark') },
          ]}
        />
      </Row>
      <Row label={t('common.textSize')}>
        <Segmented<TextSize>
          label={t('common.textSize')}
          value={textSize}
          onChange={setTextSize}
          options={[
            { value: 'standard', label: t('common.textSizeStandard') },
            { value: 'large', label: t('common.textSizeLarge') },
            { value: 'extra-large', label: t('common.textSizeExtraLarge') },
          ]}
        />
        <p className="mt-2 text-xs text-ink-soft">{t('common.textSizeDescription')}</p>
        <figure className="mt-3 border-s-4 border-rule ps-4">
          <figcaption className="text-xs text-ink-soft">{t('common.textSizePreviewHeading')}</figcaption>
          <p>{t('common.textSizePreviewBody')}</p>
        </figure>
      </Row>
    </div>
  );
};
