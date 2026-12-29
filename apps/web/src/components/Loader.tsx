import React from 'react';
import { useLanguage } from '../context/LanguageContext.js';
import { Emblem } from './common/BPSReportLogo.js';
import { arc } from './Flag.js';

const PARTS = 9;

/**
 * Shown while a page or its data is on its way: the ring of nine sections fills up around the book,
 * and the disc dips and rises as it does in the bottom bar. index.html shows a copy before the app starts.
 */
export const Loading: React.FC<{ fullScreen?: boolean }> = ({ fullScreen }) => {
  const { t } = useLanguage();
  return (
    <div role="status" className={`loader ${fullScreen ? 'min-h-dvh' : 'min-h-60'}`}>
      <svg viewBox="0 0 200 200" className={fullScreen ? 'h-28 w-28' : 'h-20 w-20'} aria-hidden>
        <g fill="none" stroke="currentColor" strokeWidth="8">
          {Array.from({ length: PARTS }, (_, index) => (
            <path key={index} d={arc(index, PARTS)} className="loader-part" style={{ animationDelay: `${index * 160}ms` }} />
          ))}
        </g>
        <g transform="translate(52 50) scale(1.5)">
          <Emblem discClassName="loader-disc" />
        </g>
      </svg>
      <span>{t('common.loading')}</span>
    </div>
  );
};
