import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, EyeOff, LucideIcon, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';
import { errorKey } from '../lib/errors.js';
import { addMonths, currentMonthKey } from '../lib/dates.js';
import { FlagRule } from './Flag.js';

/** Every page opens with the two greens: a full band of its own (`band`), or a thin rule drawn here. */
export const PageHeader: React.FC<{ title: string; subtitle?: string; band?: boolean; unread?: number; children?: React.ReactNode }> = ({
  title,
  subtitle,
  band,
  unread,
  children,
}) => {
  const { t } = useLanguage();
  useEffect(() => {
    document.title = `${title} | ${t('common.appTitle')}`;
  }, [title, t]);

  return (
    <div className="space-y-3.5">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 max-w-2xl">
          <h1 className="text-xl font-bold sm:text-3xl">{title}</h1>
          {subtitle && <p className="no-print mt-1 text-sm text-ink-soft">{subtitle}</p>}
        </div>
        {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
      </header>
      {!band && <FlagRule count={unread} />}
    </div>
  );
};

type Tone = 'neutral' | 'good' | 'caution' | 'alert';

const TONES: Record<Tone, string> = {
  neutral: 'bg-sheet-muted text-ink border-rule',
  good: 'bg-primary-soft text-ink border-primary',
  caution: 'bg-caution-soft text-caution border-caution',
  alert: 'bg-alert-soft text-alert border-alert',
};

/** Message tied to the page. Problems interrupt screen readers; everything else waits its turn. */
export const Notice: React.FC<{ tone?: Tone; children: React.ReactNode; action?: React.ReactNode }> = ({
  tone = 'neutral',
  children,
  action,
}) => (
  <div
    role={tone === 'alert' ? 'alert' : 'status'}
    className={`no-print flex flex-wrap items-center justify-between gap-3 rounded border px-4 py-3 text-sm ${TONES[tone]}`}
  >
    <div className="min-w-0 flex-1 basis-60">{children}</div>
    {action}
  </div>
);

const CHIPS: Record<Tone, string> = {
  neutral: 'border-primary-soft bg-primary-soft',
  good: 'border-primary-soft bg-primary-soft',
  caution: 'border-rule-strong bg-sheet',
  alert: 'border-alert bg-alert text-sheet',
};

/** Never colour alone: the words say it, and an icon can repeat it. */
export const Chip: React.FC<{ tone?: Tone; icon?: LucideIcon; children: React.ReactNode }> = ({ tone = 'neutral', icon: Icon, children }) => (
  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border px-2.5 py-0.5 text-xs font-semibold ${CHIPS[tone]}`}>
    {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden />}
    {children}
  </span>
);

export const Loading: React.FC<{ fullScreen?: boolean }> = ({ fullScreen }) => {
  const { t } = useLanguage();
  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-3 text-ink-soft ${fullScreen ? 'min-h-dvh' : 'min-h-60'}`}
    >
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-rule-strong border-t-primary" aria-hidden />
      {t('common.loading')}
    </div>
  );
};

export const ErrorState: React.FC<{ error: unknown; onRetry?: () => void }> = ({ error, onRetry }) => {
  const { t } = useLanguage();
  return (
    <Notice
      tone="alert"
      action={
        onRetry && (
          <button type="button" className="btn btn-quiet" onClick={onRetry}>
            {t('common.retry')}
          </button>
        )
      }
    >
      {t(errorKey(error))}
    </Notice>
  );
};

export const EmptyState: React.FC<{ title: string; children?: React.ReactNode }> = ({ title, children }) => (
  <div className="sheet px-5 py-10 text-center">
    <p className="font-semibold">{title}</p>
    {children && <div className="mx-auto mt-1 max-w-md text-sm text-ink-soft">{children}</div>}
  </div>
);

interface FieldProps {
  label: string;
  hint?: string;
  error?: string | null;
  className?: string;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => React.ReactNode;
}

export const Field: React.FC<FieldProps> = ({ label, hint, error, className = '', children }) => {
  const id = useId();
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      {children({ id, 'aria-describedby': note ? `${id}-note` : undefined, 'aria-invalid': error ? true : undefined })}
      {note && (
        <p id={`${id}-note`} className={`field-note mt-1 text-xs ${error ? 'font-semibold text-alert' : 'text-ink-soft'}`}>
          {note}
        </p>
      )}
    </div>
  );
};

export const PasswordInput: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (props) => {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={visible ? 'text' : 'password'} dir="ltr" className="input pe-12" />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        aria-label={t(visible ? 'common.hidePassword' : 'common.showPassword')}
        className="absolute inset-y-0 end-0 flex w-11 items-center justify-center rounded text-ink-soft hover:text-ink"
      >
        {visible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
      </button>
    </div>
  );
};

/** One choice out of a few, shown side by side. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap rounded border border-rule-strong bg-sheet p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`min-h-10 rounded-sm px-3 text-sm font-semibold ${option.value === value ? 'bg-primary text-primary-ink' : 'text-ink-soft hover:text-ink'
            }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Steps through months by name; a native month field is missing in Safari and Firefox. */
export const MonthPicker: React.FC<{ month: string; onChange: (month: string) => void; max?: string }> = ({
  month,
  onChange,
  max = currentMonthKey(),
}) => {
  const { t, formatMonthKey } = useLanguage();
  return (
    <div className="inline-flex items-center rounded border border-rule-strong bg-sheet">
      <button type="button" className="btn btn-icon" aria-label={t('daily.previousMonth')} onClick={() => onChange(addMonths(month, -1))}>
        <ChevronLeft className="rtl-flip h-5 w-5" />
      </button>
      <span className="min-w-32 text-center text-sm font-semibold" aria-live="polite">
        {formatMonthKey(month)}
      </span>
      <button
        type="button"
        className="btn btn-icon"
        aria-label={t('daily.nextMonth')}
        disabled={month >= max}
        onClick={() => onChange(addMonths(month, 1))}
      >
        <ChevronRight className="rtl-flip h-5 w-5" />
      </button>
    </div>
  );
};

/** Native modal: the browser handles focus trapping, Escape and the backdrop. */
export const Dialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  drawer?: boolean;
  children: React.ReactNode;
}> = ({ open, onClose, title, drawer, children }) => {
  const { t } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={drawer ? 'drawer' : 'dialog'}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
    >
      {open && (
        <div className={drawer ? 'flex min-h-full flex-col p-4' : ''}>
          <div className="mb-3 flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-lg font-bold">
              {title}
            </h2>
            <button type="button" className="btn btn-icon -me-2 -mt-2 shrink-0" onClick={onClose} aria-label={t('common.close')}>
              <X className="h-5 w-5" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, body, confirmLabel, cancelLabel, danger, busy, onConfirm, onCancel }) => {
  const { t } = useLanguage();
  return (
    <Dialog open={open} onClose={onCancel} title={title}>
      <p className="text-sm">{body}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          {cancelLabel ?? t('common.cancel')}
        </button>
        <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} disabled={busy} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
};
