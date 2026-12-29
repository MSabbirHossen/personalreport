import React, { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';

/** Height to width of the printable part of an A4 page (186 × 273 mm inside the @page margins), less a little to spare. */
const PAGE_RATIO = 265 / 186;

/** Finds the largest text, up to the normal size, with which the whole sheet stays on one page. */
function fitToPage(sheet: HTMLElement): void {
  const fits = (scale: number) => {
    sheet.style.setProperty('--fit', String(scale));
    const { width, height } = sheet.getBoundingClientRect();
    return height <= width * PAGE_RATIO;
  };
  sheet.dataset.measuring = '';
  if (!fits(1)) {
    let low = 0.2;
    let high = 1;
    for (let step = 0; step < 8; step++) {
      const middle = (low + high) / 2;
      if (fits(middle)) low = middle;
      else high = middle;
    }
    fits(low);
  }
  delete sheet.dataset.measuring;
}

/** The paper version of a monthly page: always one A4 page, with who and when above and signatures below. */
export const PrintSheet: React.FC<{ title: string; month: string; status: string; children: React.ReactNode }> = ({
  title,
  month,
  status,
  children,
}) => {
  const { t, locale, formatDate, formatMonthKey } = useLanguage();
  const { user } = useAuth();
  const organization = useQuery({ queryKey: ['memberships'], queryFn: api.getMemberships, staleTime: Infinity }).data?.memberships[0]
    ?.organization;
  const sheet = useRef<HTMLDivElement>(null);

  // Covers the page's own button (lib/platform.ts) and the browser's print command
  useEffect(() => {
    const fit = () => sheet.current && fitToPage(sheet.current);
    window.addEventListener('beforeprint', fit);
    return () => window.removeEventListener('beforeprint', fit);
  }, []);

  return (
    <div ref={sheet} className="print-sheet">
      <header>
        <h1>
          {title}, {formatMonthKey(month)}
        </h1>
        <p>{locale === 'bn' ? organization?.nameBn : organization?.nameEn}</p>
        <p>
          {user?.name} ({user?.email})
        </p>
        <p>
          {status}. {t('print.printedOn', { date: formatDate(new Date()) })}
        </p>
      </header>
      {children}
      <div className="print-signatures">
        {['print.studentSignature', 'print.supervisorSignature'].map((key) => (
          <p key={key}>{t(key)}</p>
        ))}
      </div>
    </div>
  );
};
