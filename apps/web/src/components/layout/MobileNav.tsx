import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Menu } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.js';
import { useUnreadCount } from '../../lib/useUnreadCount.js';
import { BPSReportLogo } from '../common/BPSReportLogo.js';
import { Dialog } from '../ui.js';
import { NavigationList } from './Sidebar.js';

export const MobileHeader: React.FC = () => {
  const { t, formatNumber } = useLanguage();
  const [open, setOpen] = useState(false);
  const unread = useUnreadCount();
  return (
    <header className="no-print sticky top-[var(--safe-top)] app-bar z-30 flex items-center gap-1 border-b border-rule bg-sheet py-1.5 lg:hidden">
      <Link to="/app/home" className="me-auto">
        <BPSReportLogo size={34} />
      </Link>
      <Link
        to="/app/notifications"
        className="btn btn-icon relative"
        aria-label={unread ? `${t('nav.notifications')}, ${formatNumber(unread)} ${t('notifications.unread')}` : t('nav.notifications')}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute end-2.5 top-2.5 h-2.5 w-2.5 rounded-full border-2 border-sheet bg-flag-red" />}
      </Link>
      <button type="button" className="btn btn-icon" aria-label={t('common.menu')} onClick={() => setOpen(true)}>
        <Menu className="h-6 w-6" />
      </button>
      <Dialog drawer open={open} onClose={() => setOpen(false)} title={t('common.menu')}>
        <NavigationList onNavigate={() => setOpen(false)} />
      </Dialog>
    </header>
  );
};
