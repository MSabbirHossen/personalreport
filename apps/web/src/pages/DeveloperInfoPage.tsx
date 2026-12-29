import React, { useState } from 'react';
import { ArrowUpRight, Facebook, Github, Globe, GraduationCap, Instagram, Code2, Linkedin, LucideIcon, Mail, MessageCircle, Send, Youtube } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';
import { BandText, FlagBand, Monogram } from '../components/Flag.js';
import { InfoPage, InfoSection } from '../components/layout/InfoPage.js';
import { Chip, Field } from '../components/ui.js';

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

const WHATSAPP = 'https://wa.me/8801773511874';

const ICONS: Record<string, LucideIcon> = {
  WhatsApp: MessageCircle,
  Telegram: Send,
  Email: Mail,
  Portfolio: Globe,
  LinkedIn: Linkedin,
  YouTube: Youtube,
  GitHub: Github,
  Facebook,
  Instagram,
  'Exploratory Training Academy': GraduationCap,
  'Part-time Coder': Code2,
};

const Contact: React.FC<{ item: SocialLinkItem }> = ({ item }) => {
  const { t } = useLanguage();
  const Icon = ICONS[item.name] ?? Globe;
  const body = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded bg-primary-soft text-primary">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <bdi className="block font-semibold">{item.name}</bdi>
        {item.link && (
          <bdi dir="ltr" className="block text-xs text-ink-soft [overflow-wrap:anywhere]">
            {item.handle ?? new URL(item.link).host}
          </bdi>
        )}
      </span>
      {item.link ? <ArrowUpRight className="rtl-flip h-4 w-4 shrink-0 text-primary" aria-hidden /> : <Chip>{t('developer.comingSoon')}</Chip>}
    </>
  );
  const shape = 'sheet flex min-h-[4.5rem] flex-wrap items-center gap-3 p-3';
  return item.link ? (
    <a href={item.link} className={`${shape} !flex-nowrap hover:bg-sheet-muted`} {...(item.isEmail ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
      {body}
    </a>
  ) : (
    <div className={shape}>{body}</div>
  );
};

const Contacts: React.FC<{ title: string; category: SocialLinkItem['category']; stacked?: boolean }> = ({ title, category, stacked }) => (
  <InfoSection title={title}>
    <ul className={`grid gap-3 ${stacked ? '' : 'sm:grid-cols-2 xl:grid-cols-3'}`}>
      {SOCIAL_LINKS.filter((item) => item.category === category).map((item) => (
        <li key={item.name} className={`min-w-0 ${stacked ? '' : 'sm:last:odd:col-span-2 xl:last:odd:col-span-1'}`}>
          <Contact item={item} />
        </li>
      ))}
    </ul>
  </InfoSection>
);

export const DeveloperInfoPage: React.FC = () => {
  const { t } = useLanguage();
  const [message, setMessage] = useState('');

  return (
    <InfoPage band title={t('developer.pageTitle')}>
      <FlagBand
        now={
          <>
            <Monogram large name={t('developer.name')} letters="MS" />
            <BandText>
              <h2 className="text-xl font-bold">{t('developer.name')}</h2>
              <p>{t('developer.intro')}</p>
              <a href="#feedback" className="btn btn-flag">
                {t('developer.feedbackTitle')}
              </a>
            </BandText>
          </>
        }
        record={
          <>
            <h2 className="text-lg font-bold">{t('developer.aboutVisionTitle')}</h2>
            <p className="text-pretty text-sm">{t('developer.aboutVisionBody')}</p>
          </>
        }
      />
      <Contacts title={t('developer.directChat')} category="Direct Chat" />
      <Contacts title={t('developer.platforms')} category="Platforms" />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Contacts stacked title={t('developer.ventures')} category="Ventures" />
        <section id="feedback" className="sheet scroll-mt-20 p-4 sm:p-6 lg:scroll-mt-6">
          <h2 className="mb-4 text-lg font-bold">{t('developer.feedbackTitle')}</h2>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              window.open(`${WHATSAPP}?text=${encodeURIComponent(message.trim())}`, '_blank', 'noopener,noreferrer');
            }}
          >
            <Field label={t('developer.feedbackLabel')} hint={t('developer.feedbackHint')}>
              {(props) => (
                <textarea {...props} rows={5} maxLength={1000} required className="input" value={message} onChange={(event) => setMessage(event.target.value)} />
              )}
            </Field>
            <button type="submit" className="btn btn-primary w-full">
              {t('developer.feedbackSend')}
            </button>
          </form>
        </section>
      </div>
    </InfoPage>
  );
};
