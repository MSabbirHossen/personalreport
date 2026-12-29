import React from 'react';

/** The left page of an open report book, on a 64 by 64 grid. The right page is its mirror image. */
const PAGE = 'M9 20H11C16 20 17 23.2 19.5 26.8C22.5 31.2 26 33.6 30.5 34V60C25 56.2 17 54.5 9 54.5A5 5 0 0 1 4 49.5V25A5 5 0 0 1 9 20Z';

/** The book in the current text colour, with the red disc resting in the dip between its pages. */
export const Emblem: React.FC<{ discClassName?: string }> = ({ discClassName }) => (
  <>
    <path d={PAGE} fill="currentColor" />
    <path d={PAGE} fill="currentColor" transform="matrix(-1 0 0 1 64 0)" />
    <circle cx="32" cy="17" r="13" fill="var(--flag-red)" className={discClassName} />
  </>
);

/**
 * The logo: the emblem in white on the greens of the two flags, and the name beside it.
 * The same drawing is in public/favicon.svg and, for the icon files, in apps/mobile/assets/emblem.svg.
 */
export const BPSReportLogo: React.FC<{ size?: number; className?: string }> = ({ size = 40, className = '' }) => (
  <span className={`inline-flex min-w-0 items-center gap-2.5 ${className}`}>
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="shrink-0 text-flag-ink">
      <rect width="64" height="64" rx="15" fill="var(--flag-bd)" />
      <path d="M32 0H49A15 15 0 0 1 64 15V49A15 15 0 0 1 49 64H32Z" fill="var(--flag-ksa)" />
      <g transform="translate(7.68 7.68) scale(.76)">
        <Emblem />
      </g>
    </svg>
    <span className="whitespace-nowrap text-lg font-bold">BPS Report</span>
  </span>
);
