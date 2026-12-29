import React, { Suspense, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.js';
import { Loading } from '../ui.js';
import { BottomNav } from './BottomNav.js';
import { MobileHeader } from './MobileNav.js';
import { Sidebar } from './Sidebar.js';

export const AppLayout: React.FC = () => {
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  // A new page starts at its top, and screen readers hear that it changed
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="lg:flex">
      <a href="#main" className="btn btn-primary sr-only z-50 focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:px-4">
        {t('common.skipToContent')}
      </a>
      <Sidebar />
      <MobileHeader />
      <main
        ref={main}
        id="main"
        tabIndex={-1}
        className="mx-auto min-h-dvh w-full min-w-0 max-w-6xl flex-1 px-4 pb-[calc(var(--nav-clear)+1.5rem)] pt-6 outline-none sm:px-6 lg:px-10 lg:pb-12 lg:pt-10 print:min-h-0 print:max-w-none print:p-0"
      >
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
      <BottomNav />
    </div>
  );
};
