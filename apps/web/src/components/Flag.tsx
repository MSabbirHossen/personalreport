import React, { useId } from 'react';
import { useLanguage } from '../context/LanguageContext.js';

const GAP = 9;

/** One stretch of the ring around the disc, clockwise from the top. */
export function arc(index: number, count: number): string {
  const point = (degrees: number) => {
    const angle = ((degrees - 90) * Math.PI) / 180;
    return `${(100 + 93 * Math.cos(angle)).toFixed(1)} ${(100 + 93 * Math.sin(angle)).toFixed(1)}`;
  };
  const size = 360 / count;
  const gap = Math.min(GAP, size / 3);
  // A single stretch goes nearly all the way round, as on the first day of a month
  const large = size - gap > 180 ? 1 : 0;
  return `M${point(index * size + gap / 2)}A93 93 0 ${large} 1 ${point((index + 1) * size - gap / 2)}`;
}

const SIZES = { sm: '6rem', md: 'clamp(5.25rem, 22vw, 9.5rem)', lg: 'clamp(6.5rem, 28vw, 12.25rem)', xl: '20rem' };

/** The red disc of the Bangladesh flag. Its ring has one stretch per part of the job, bright when that part is done. */
export const Disc: React.FC<{ children: React.ReactNode; size?: keyof typeof SIZES; parts?: boolean[] }> = ({
  children,
  size = 'md',
  parts = Array<boolean>(9).fill(false),
}) => (
  <div
    className="relative flex shrink-0 items-center justify-center"
    style={{ width: SIZES[size], height: SIZES[size], fontSize: `calc(${SIZES[size]} * 0.46)` }}
  >
    <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" aria-hidden>
      <circle cx="100" cy="100" r="80" fill="var(--flag-red)" />
      <g fill="none" stroke="var(--flag-ink)" strokeWidth="7">
        {parts.map((done, index) => (
          <path key={index} d={arc(index, parts.length)} strokeOpacity={done ? 1 : 0.38} />
        ))}
      </g>
    </svg>
    <span className="relative font-bold leading-none">{children}</span>
  </div>
);

/** What needs doing now on the Bangladesh green; the record so far on the Saudi green. */
export const FlagBand: React.FC<{ now: React.ReactNode; record: React.ReactNode }> = ({ now, record }) => (
  <section className="flag no-print grid gap-1.5 overflow-hidden rounded-lg md:grid-cols-2">
    <div className="flex flex-wrap items-center gap-x-4 gap-y-4 bg-flag-bd p-4 sm:gap-x-7 sm:p-7">{now}</div>
    <div className="flex min-w-0 flex-col justify-center gap-3.5 bg-flag-ksa p-4 sm:p-7">{record}</div>
  </section>
);

/** Text beside a disc. */
export const BandText: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex min-w-0 flex-1 basis-44 flex-col items-start gap-2.5">{children}</div>
);

/** The band drawn thin, under the title of quieter pages. The disc appears only while something is unread. */
export const FlagRule: React.FC<{ count?: number }> = ({ count = 0 }) => {
  const { formatNumber } = useLanguage();
  return (
    <div aria-hidden className={`no-print relative flex items-center ${count ? 'h-12' : 'h-2.5'}`}>
      <div className="grid h-2.5 w-full grid-cols-2 gap-1.5 overflow-hidden rounded-full">
        <span className="bg-flag-bd" />
        <span className="bg-flag-ksa" />
      </div>
      {count > 0 && (
        <span className="absolute start-8 flex h-12 min-w-12 items-center justify-center rounded-full border-4 border-page bg-flag-red px-1 text-lg font-bold leading-none text-flag-ink">
          {formatNumber(count)}
        </span>
      )}
    </div>
  );
};

/** Where a plan or report is on its way from draft to accepted. */
export const StatusSteps: React.FC<{ steps: string[]; current: number }> = ({ steps, current }) => {
  const { formatNumber } = useLanguage();
  return (
    <ol className="flex flex-wrap gap-x-5 gap-y-3">
      {steps.map((step, index) => (
        <li key={step} aria-current={index === current ? 'step' : undefined} className="flex items-center gap-2.5">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-flag-ink font-bold leading-none ${
              index === current ? 'bg-flag-ink text-flag-ksa' : ''
            }`}
          >
            {formatNumber(index + 1)}
          </span>
          <span className={index === current ? 'font-bold' : ''}>{step}</span>
        </li>
      ))}
    </ol>
  );
};

/** Eight-pointed stars, as on tiles and doors across the Muslim world. */
export const StarStrip: React.FC<{ size?: number }> = ({ size = 72 }) => {
  const id = useId();
  return (
    <svg aria-hidden className="h-full w-full" fill="none" stroke="var(--flag-ink)" strokeWidth="1.5" strokeOpacity=".7">
      <defs>
        <pattern id={id} width="72" height="72" patternUnits="userSpaceOnUse" x="6" patternTransform={`scale(${size / 72})`}>
          <path d="M36 6l9 9h12v12l9 9-9 9v12H45l-9 9-9-9H15V45l-9-9 9-9V15h12zM36 22l14 14-14 14-14-14z" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} stroke="none" />
    </svg>
  );
};

/** A Bangla or Arabic letter keeps the signs written on it. */
const firstLetter = (name: string) => name.trim().match(/^.\p{M}*/u)?.[0] ?? '';

/** Stands in for a person's picture, so its letters keep their size with the circle. White, because the red disc is kept for today and for what needs attention. */
export const Monogram: React.FC<{ name: string; letters?: string; large?: boolean }> = ({ name, letters, large }) => (
  <span
    aria-hidden
    className={`flex shrink-0 items-center justify-center rounded-full border border-flag-bd bg-flag-ink font-bold leading-none text-flag-bd ${
      large ? 'h-20 w-20 text-[2rem] sm:h-28 sm:w-28 sm:text-[3.25rem]' : 'h-11 w-11 text-[1.4rem]'
    }`}
  >
    {letters ?? firstLetter(name).toLocaleUpperCase()}
  </span>
);
