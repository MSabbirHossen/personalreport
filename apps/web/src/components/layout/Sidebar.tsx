import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { getVisibleNavigationGroups, NavigationItem } from '../../config/navigation.js';
import { BPSReportLogo } from '../common/BPSReportLogo.js';
import { useUnreadCount } from '../../lib/useUnreadCount.js';

/** Every destination the person may open, in one list. Shown as the sidebar and inside the mobile menu. */
export const NavigationList: React.FC<{ onNavigate?: () => void }> = ({ onNavigate }) => {
  const { user, logout } = useAuth();
  const { t, formatNumber } = useLanguage();
  const unread = useUnreadCount();
  const groups = getVisibleNavigationGroups(user?.roles ?? []);
  const common = groups.find((group) => group.id === 'common')?.items ?? [];
  const work = groups.filter((group) => group.id !== 'common');

  const link = (item: NavigationItem) => (
    <li key={item.id}>
      <NavLink
        to={item.href}
        onClick={onNavigate}
        className={({ isActive }: { isActive: boolean }) =>
          `flex min-h-11 items-center gap-3 rounded px-3 py-2 text-sm -outline-offset-2 ${
            isActive ? 'bg-flag-bd font-bold text-flag-ink' : 'hover:bg-primary-soft'
          }`
        }
      >
        <item.icon className="h-5 w-5 shrink-0" aria-hidden />
        <span className="flex-1">{t(item.labelKey)}</span>
        {item.id === 'nav-notifications' && unread > 0 && (
          <span className="min-w-6 rounded-full bg-alert px-1.5 text-center text-xs font-bold text-sheet">
            {formatNumber(unread)}
            <span className="sr-only"> {t('notifications.unread')}</span>
          </span>
        )}
      </NavLink>
    </li>
  );

  return (
    <nav aria-label={t('nav.main')} className="flex flex-1 flex-col gap-5">
      <ul className="space-y-0.5">{common.filter((item) => item.id === 'nav-dashboard').map(link)}</ul>
      {work.map((group) => (
        <div key={group.id}>
          <p className="px-3 pb-1 text-xs text-ink-soft">{t(group.groupTitleKey)}</p>
          <ul className="space-y-0.5">{group.items.map(link)}</ul>
        </div>
      ))}
      <ul className="mt-auto space-y-0.5 border-t border-rule pt-4">
        {common.filter((item) => item.id !== 'nav-dashboard').map(link)}
        <li>
          <button
            type="button"
            onClick={logout}
            className="flex min-h-11 w-full items-center gap-3 rounded px-3 py-2 text-start text-sm -outline-offset-2 hover:bg-primary-soft"
          >
            <LogOut className="rtl-flip h-5 w-5 shrink-0" aria-hidden />
            {t('nav.signOut')}
          </button>
        </li>
      </ul>
    </nav>
  );
};

export const Sidebar: React.FC = () => (
  <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-7 overflow-y-auto border-e border-rule bg-sheet p-4 lg:flex">
    <Link to="/app/home" className="px-2 pt-2">
      <BPSReportLogo size={38} />
    </Link>
    <NavigationList />
  </aside>
);
