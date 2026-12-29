import React from 'react';
import { useLanguage } from '../context/LanguageContext.js';
import { InfoPage, InfoSection } from '../components/layout/InfoPage.js';

const SECTIONS = ['stored', 'access', 'services', 'device', 'control', 'contact'];

export const PrivacyPage: React.FC = () => {
  const { t } = useLanguage();
  return (
    <InfoPage title={t('privacy.title')}>
      {SECTIONS.map((section) => (
        <InfoSection key={section} title={t(`privacy.${section}Title`)}>
          <p>{t(`privacy.${section}Body`)}</p>
        </InfoSection>
      ))}
    </InfoPage>
  );
};
