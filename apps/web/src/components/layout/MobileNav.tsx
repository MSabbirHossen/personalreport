import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Bell, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { getVisibleMobileNavItems } from '../../config/navigation.js';
import { useUnreadCount } from '../../lib/useUnreadCount.js';
import { BPSReportLogo } from '../common/BPSReportLogo.js';
import { Dialog } from '../ui.js';
import { NavigationList } from './Sidebar.js';

export const MobileHeader: React.FC = () => {
  const { t, formatNumber } = useLanguage();
  const [open, setOpen] = useState(false);
  const unread = useUnreadCount();
  return (
    <header className="no-print sticky top-[var(--safe-top)] app-bar z-30 flex items-center gap-1 bg-cover py-1.5 text-cover-ink lg:hidden">
      <Link to="/app/home" className="me-auto rounded-md focus-visible:outline-cover-ink">
        <BPSReportLogo size={34} />
      </Link>
      <Link
        to="/app/notifications"
        className="btn btn-icon relative focus-visible:outline-cover-ink"
        aria-label={unread ? `${t('nav.notifications')}, ${formatNumber(unread)} ${t('notifications.unread')}` : t('nav.notifications')}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute end-2.5 top-2.5 h-2.5 w-2.5 rounded-full border-2 border-cover bg-cover-ink" />}
      </Link>
      <button type="button" className="btn btn-icon focus-visible:outline-cover-ink" aria-label={t('common.menu')} onClick={() => setOpen(true)}>
        <Menu className="h-6 w-6" />
      </button>
      <Dialog drawer open={open} onClose={() => setOpen(false)} title={t('common.menu')}>
        <NavigationList onNavigate={() => setOpen(false)} />
      </Dialog>
    </header>
  );
};

export const MobileNav: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  return (
    <nav
      aria-label={t('nav.main')}
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-sheet pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-xl">
        {getVisibleMobileNavItems(user?.roles ?? []).map((item) => (
          <li key={item.id} className="min-w-0 flex-1">
            <NavLink
              to={item.href}
              className={({ isActive }: { isActive: boolean }) =>
                `flex h-16 flex-col items-center justify-center gap-0.5 border-t-[3px] px-0.5 text-center text-2xs leading-tight -outline-offset-2 ${
                  isActive ? 'border-primary font-bold text-primary' : 'border-transparent text-ink-soft'
                }`
              }
            >
              <item.icon className="h-5 w-5 shrink-0" aria-hidden />
              <span className="line-clamp-2">{t(item.labelKey)}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
};
