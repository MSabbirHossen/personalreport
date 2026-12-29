import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { getVisibleNavigationGroups, NavigationItem, openItemIndex } from '../../config/navigation.js';
import { Monogram, StarStrip } from '../Flag.js';
import { BPSReportLogo } from '../common/BPSReportLogo.js';
import { useUnreadCount } from '../../lib/useUnreadCount.js';

/** Opened every day, so at the top. The person has a card of their own; the rest waits below. */
const FIRST = ['nav-dashboard', 'nav-notifications'];
const PERSON = 'nav-profile';

/**
 * Every destination the person may open, on the green of the phone's bottom bar.
 * Shown as the sidebar and inside the mobile menu.
 */
export const NavigationList: React.FC<{ onNavigate?: () => void }> = ({ onNavigate }) => {
  const { user, logout } = useAuth();
  const { t, formatNumber } = useLanguage();
  const { pathname } = useLocation();
  const unread = useUnreadCount();
  const groups = getVisibleNavigationGroups(user?.roles ?? []);
  const common = groups.find((group) => group.id === 'common')?.items ?? [];
  const work = groups.filter((group) => group.id !== 'common');
  const person = common.find((item) => item.id === PERSON);

  const current = (item: NavigationItem) => (openItemIndex([item], pathname) === 0 ? 'page' : undefined);

  const link = (item: NavigationItem) => (
    <li key={item.id}>
      <Link to={item.href} onClick={onNavigate} aria-current={current(item)} className="nav-link">
        <item.icon className="h-5 w-5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1">{t(item.labelKey)}</span>
        {item.id === 'nav-notifications' && unread > 0 && (
          <span className="flex items-center gap-1.5 font-bold">
            <span aria-hidden className="h-2.5 w-2.5 rounded-full border border-flag-ink bg-flag-red" />
            {formatNumber(unread)}
            <span className="sr-only"> {t('notifications.unread')}</span>
          </span>
        )}
      </Link>
    </li>
  );

  return (
    <nav aria-label={t('nav.main')} className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-1 flex-col gap-4 lg:min-h-0 lg:overflow-y-auto">
        <ul className="space-y-0.5">{common.filter((item) => FIRST.includes(item.id)).map(link)}</ul>
        {work.map((group) => (
          <div key={group.id}>
            <p className="mb-1.5 flex items-center gap-3 px-3 text-xs">
              {t(group.groupTitleKey)}
              <span aria-hidden className="h-px flex-1 bg-flag-ink opacity-40" />
            </p>
            <ul className="space-y-0.5">{group.items.map(link)}</ul>
          </div>
        ))}
        <ul className="mt-auto space-y-0.5">
          {common.filter((item) => item.id !== PERSON && !FIRST.includes(item.id)).map(link)}
          <li>
            <button type="button" onClick={logout} className="nav-link">
              <LogOut className="rtl-flip h-5 w-5 shrink-0" aria-hidden />
              {t('nav.signOut')}
            </button>
          </li>
        </ul>
      </div>
      {person && user && (
        <Link to={person.href} onClick={onNavigate} aria-current={current(person)} className="nav-link shrink-0 border border-flag-ink !p-2">
          <Monogram name={user.name || user.email} />
          <span className="min-w-0 flex-1">
            <span className="sr-only">{t(person.labelKey)}: </span>
            <span className="line-clamp-2 break-words font-bold">
              <bdi>{user.name || user.email}</bdi>
            </span>
            <span className="block text-xs font-normal">{user.roles.map((role) => t(`roles.${role}`)).join(', ')}</span>
          </span>
          <ChevronRight className="rtl-flip h-5 w-5 shrink-0" aria-hidden />
        </Link>
      )}
    </nav>
  );
};

export const Sidebar: React.FC = () => (
  <aside className="flag no-print sticky top-0 hidden h-dvh w-[18rem] shrink-0 lg:flex">
    <div className="flex min-w-0 flex-1 flex-col gap-6 bg-flag-bd p-4">
      <Link to="/app/home" className="shrink-0 rounded bg-flag-ink py-2 pe-4 ps-2.5 text-flag-bd">
        <BPSReportLogo size={38} />
      </Link>
      <NavigationList />
    </div>
    <div aria-hidden className="w-6 shrink-0 border-s-[3px] border-page bg-flag-ksa">
      <StarStrip size={21} />
    </div>
  </aside>
);
