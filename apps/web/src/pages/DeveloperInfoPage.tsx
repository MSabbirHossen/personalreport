import React, { useState } from 'react';
import { useLanguage } from '../context/LanguageContext.js';
import { InfoPage, InfoSection } from '../components/layout/InfoPage.js';
import { Field } from '../components/ui.js';

export interface SocialLinkItem {
  name: string;
  handle?: string;
  category: 'Direct Chat' | 'Platforms' | 'Ventures';
  link: string | null;
  isEmail?: boolean;
  email?: string;
  isUpcoming?: boolean;
}

export const SOCIAL_LINKS: SocialLinkItem[] = [
  { name: 'WhatsApp', handle: '+8801773511874', category: 'Direct Chat', link: 'https://wa.me/+8801773511874' },
  { name: 'Telegram', handle: 'sabb1rhossen', category: 'Direct Chat', link: 'https://t.me/sabb1rhossen' },
  {
    name: 'Email',
    handle: 'mshossen724@gmail.com',
    email: 'mshossen724@gmail.com',
    category: 'Direct Chat',
    link: 'mailto:mshossen724@gmail.com',
    isEmail: true,
  },
  { name: 'Portfolio', handle: 'msabbirhossen.github.io', category: 'Platforms', link: 'https://msabbirhossen.github.io/' },
  { name: 'LinkedIn', handle: '@sabb1rhossen', category: 'Platforms', link: 'https://www.linkedin.com/in/sabb1rhossen/' },
  { name: 'YouTube', handle: '@sabb1rhossen', category: 'Platforms', link: 'https://www.youtube.com/@sabb1rhossen' },
  { name: 'GitHub', handle: '@MSabbirHossen', category: 'Platforms', link: 'https://github.com/MSabbirHossen' },
  { name: 'Facebook', handle: '@sabb1rhossen', category: 'Platforms', link: 'https://www.facebook.com/sabb1rhossen/' },
  { name: 'Instagram', handle: '@sabb1rhossen', category: 'Platforms', link: 'https://www.instagram.com/sabb1rhossen/' },
  { name: 'Exploratory Training Academy', category: 'Ventures', link: 'https://eta-web-omega.vercel.app/' },
  { name: 'Part-time Coder', category: 'Ventures', link: null, isUpcoming: true },
];

const CATEGORIES: [SocialLinkItem['category'], string][] = [
  ['Direct Chat', 'developer.directChat'],
  ['Platforms', 'developer.platforms'],
  ['Ventures', 'developer.ventures'],
];

export const DeveloperInfoPage: React.FC = () => {
  const { t } = useLanguage();
  const [message, setMessage] = useState('');

  return (
    <InfoPage title={t('developer.pageTitle')} intro={t('developer.intro')}>
      <InfoSection title={t('developer.aboutVisionTitle')}>
        <p>{t('developer.aboutVisionBody')}</p>
      </InfoSection>
      {CATEGORIES.map(([category, title]) => (
        <InfoSection key={category} title={t(title)}>
          <ul className="ruled border-y border-rule">
            {SOCIAL_LINKS.filter((item) => item.category === category).map((item) => (
              <li key={item.name} className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 py-2.5">
                <span className="font-semibold">{item.name}</span>
                {item.link ? (
                  <a
                    href={item.link}
                    dir="ltr"
                    className="link min-w-0 break-all text-sm"
                    {...(item.isEmail ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                  >
                    {item.handle ?? new URL(item.link).host}
                  </a>
                ) : (
                  <span className="text-sm text-ink-soft">{t('developer.comingSoon')}</span>
                )}
              </li>
            ))}
          </ul>
        </InfoSection>
      ))}
      <InfoSection title={t('developer.feedbackTitle')}>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            window.open(`https://wa.me/8801773511874?text=${encodeURIComponent(message.trim())}`, '_blank', 'noopener,noreferrer');
          }}
        >
          <Field label={t('developer.feedbackLabel')} hint={t('developer.feedbackHint')}>
            {(props) => (
              <textarea {...props} rows={4} maxLength={1000} required className="input" value={message} onChange={(event) => setMessage(event.target.value)} />
            )}
          </Field>
          <button type="submit" className="btn btn-primary">
            {t('developer.feedbackSend')}
          </button>
        </form>
      </InfoSection>
    </InfoPage>
  );
};
