import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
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

export const ThemePicker: React.FC = () => {
  const { t } = useLanguage();
  const { theme, setTheme } = useTheme();
  return (
    <Segmented<Theme>
      label={t('common.theme')}
      value={theme}
      onChange={setTheme}
      options={[
        { value: 'system', label: t('common.themeSystem'), icon: Monitor },
        { value: 'light', label: t('common.themeLight'), icon: Sun },
        { value: 'dark', label: t('common.themeDark'), icon: Moon },
      ]}
    />
  );
};

export const TextSizePicker: React.FC = () => {
  const { t } = useLanguage();
  const { textSize, setTextSize } = useTextSize();
  return (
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
  );
};
