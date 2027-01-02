import React, { useEffect } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { DeveloperInfo } from '../components/developer/DeveloperInfo.js';
import { InfoPage } from '../components/layout/InfoPage.js';

export const DeveloperInfoPage: React.FC = () => {
  const { t, locale } = useLanguage();
  const { user } = useAuth();
  useEffect(() => {
    document.title = `${t('developer.pageTitle')} | ${t('common.appTitle')}`;
  }, [t]);
  return (
    <InfoPage>
      <DeveloperInfo lang={locale} sender={user?.name} />
    </InfoPage>
  );
};
