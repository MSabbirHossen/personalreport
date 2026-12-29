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
}

/** The number itself, without the box around it. Accepts Bangla, Arabic or Latin digits, and shows them in the reader's language. */
const Digits: React.FC<Omit<NumberInputProps, 'stepper'>> = ({
  id,
  name,
  value,
  onChange,
  step = 1,
  invalid,
  describedBy,
}) => {
  const { formatNumber } = useLanguage();
  // What is being typed, kept so that "7." is not turned into "7" before the next digit
  const [draft, setDraft] = useState<string | null>(null);

  const type = (raw: string) => {
    const text = toLatinDigits(raw).trim();
    if (!(step < 1 ? /^\d{0,6}(\.\d{0,2})?$/ : /^\d{0,6}$/).test(text)) return;
    setDraft(text);
    onChange(text === '' || text === '.' ? null : Number(text));
  };

  return (
    <input
      id={id}
      type="text"
      inputMode={step < 1 ? 'decimal' : 'numeric'}
      autoComplete="off"
      aria-label={id ? undefined : name}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      // A dash for no answer, so that it never looks like a zero
      placeholder="–"
      value={formatNumber(draft ?? value ?? '')}
      onChange={(event) => type(event.target.value)}
      // Typing replaces the old number
      onFocus={(event) => event.target.select()}
      onBlur={() => setDraft(null)}
      className="amount-digits"
    />
  );
};

export const NumberInput: React.FC<NumberInputProps> = ({ stepper = false, ...field }) => {
  const { t } = useLanguage();
  const { name, value, onChange } = field;
  if (!stepper) {
    return (
      <div className="amount w-28">
        <Digits {...field} />
      </div>
    );
  }

  return (
    <div className="amount">
      {/* On an empty field this enters 0, for "none today" */}
      <button
        type="button"
        className="amount-step"
        aria-label={t('common.decrease', { name })}
        disabled={value === 0}
        onClick={() => onChange(Math.max(0, (value ?? 0) - 1))}
      >
        <Minus className="h-4 w-4" />
      </button>
      <Digits {...field} />
      <button type="button" className="amount-step" aria-label={t('common.increase', { name })} onClick={() => onChange((value ?? 0) + 1)}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
};

/** Hours and minutes, stored as total minutes. */
export const DurationInput: React.FC<Omit<NumberInputProps, 'step' | 'stepper'>> = ({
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
    <div className="amount">
      <label className="amount-part">
        <Digits id={id} name={name} value={hours} onChange={(h) => update(h, minutes)} invalid={invalid} describedBy={describedBy} />
        {t('common.hours')}
      </label>
      <label className="amount-part">
        <Digits
          name={`${name}, ${t('common.minutes')}`}
          value={minutes}
          onChange={(m) => update(hours, m)}
          invalid={invalid}
          describedBy={describedBy}
        />
        {t('common.minutes')}
      </label>
    </div>
  );
};
