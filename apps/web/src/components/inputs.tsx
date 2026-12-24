import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';
import { toLatinDigits } from '../lib/numbers.js';

interface NumberInputProps {
  id?: string;
  /** Read out with the +/- buttons, and as the field's name when no label points at it */
  name: string;
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  /** Smaller than 1 allows decimals */
  step?: number;
  stepper?: boolean;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
}

/** Accepts Bangla, Arabic or Latin digits, and shows them in the reader's language. */
export const NumberInput: React.FC<NumberInputProps> = ({
  id,
  name,
  value,
  onChange,
  step = 1,
  stepper = false,
  invalid,
  describedBy,
  className = 'w-20',
}) => {
  const { t, formatNumber } = useLanguage();
  // What is being typed, kept so that "7." is not turned into "7" before the next digit
  const [draft, setDraft] = useState<string | null>(null);

  const type = (raw: string) => {
    const text = toLatinDigits(raw).trim();
    if (!(step < 1 ? /^\d{0,6}(\.\d{0,2})?$/ : /^\d{0,6}$/).test(text)) return;
    setDraft(text);
    onChange(text === '' || text === '.' ? null : Number(text));
  };

  const nudge = (by: number) => {
    setDraft(null);
    onChange(Math.max(0, (value ?? 0) + by));
  };

  const input = (
    <input
      id={id}
      type="text"
      inputMode={step < 1 ? 'decimal' : 'numeric'}
      autoComplete="off"
      aria-label={id ? undefined : name}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      value={formatNumber(draft ?? value ?? '')}
      onChange={(event) => type(event.target.value)}
      onBlur={() => setDraft(null)}
      className={`input text-center tabular-nums ${className}`}
    />
  );
  if (!stepper) return input;

  return (
    <div className="flex items-center gap-1">
      <button type="button" className="btn btn-quiet btn-icon" aria-label={t('common.decrease', { name })} disabled={!value} onClick={() => nudge(-1)}>
        <Minus className="h-4 w-4" />
      </button>
      {input}
      <button type="button" className="btn btn-quiet btn-icon" aria-label={t('common.increase', { name })} onClick={() => nudge(1)}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
};

/** Hours and minutes, stored as total minutes. */
export const DurationInput: React.FC<Omit<NumberInputProps, 'step' | 'stepper' | 'className'>> = ({
  id,
  name,
  value,
  onChange,
  invalid,
  describedBy,
}) => {
  const { t } = useLanguage();
  const hours = value == null ? null : Math.floor(value / 60);
  const minutes = value == null ? null : value % 60;
  const update = (h: number | null, m: number | null) => onChange(h === null && m === null ? null : (h ?? 0) * 60 + (m ?? 0));

  // Typing 90 into minutes becomes 1 hour 30, which is what was meant
  return (
    <div className="flex items-center gap-1.5 text-sm text-ink-soft">
      <NumberInput id={id} name={name} value={hours} onChange={(h) => update(h, minutes)} invalid={invalid} describedBy={describedBy} className="w-14 px-1" />
      <span>{t('common.hours')}</span>
      <NumberInput
        name={`${name}, ${t('common.minutes')}`}
        value={minutes}
        onChange={(m) => update(hours, m)}
        invalid={invalid}
        describedBy={describedBy}
        className="w-14 px-1"
      />
      <span>{t('common.minutes')}</span>
    </div>
  );
};
