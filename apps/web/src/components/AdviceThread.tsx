import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { PERMISSIONS } from '@reportbd/shared';
import { api } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { PermissionGate } from './auth/PermissionGate.js';
import { ErrorState, Field } from './ui.js';

const Message: React.FC<{ author: string; at: string; body: string }> = ({ author, at, body }) => {
  const { formatDate } = useLanguage();
  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-3">
        <strong className="text-sm">{author}</strong>
        <time dateTime={at} className="text-xs text-ink-soft">
          {formatDate(at, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
        </time>
      </p>
      <p className="mt-0.5 max-w-prose whitespace-pre-wrap break-words text-pretty italic">{body}</p>
    </div>
  );
};

/** One piece of advice, its replies, and a box to answer. Used by both students and supervisors. */
export const AdviceThread: React.FC<{ advice: any; onChanged: () => void; isNew?: boolean; children?: React.ReactNode }> = ({
  advice,
  onChanged,
  isNew,
  children,
}) => {
  const { t, formatMonthKey } = useLanguage();
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState('');
  const reply = useMutation({
    mutationFn: () => api.replyAdvice(advice.id, text.trim()),
    onSuccess: () => {
      setText('');
      setReplying(false);
      onChanged();
    },
  });

  return (
    <article className={`sheet space-y-4 p-4 sm:p-6 ${isNew ? 'pt-[22px] shadow-[inset_0_6px_0_var(--primary)] sm:pt-[30px]' : ''}`}>
      {advice.monthKey && <p className="text-sm text-ink-soft">{t('advice.about', { month: formatMonthKey(advice.monthKey) })}</p>}
      <Message author={advice.authorName} at={advice.createdAt} body={advice.body} />
      {advice.replies?.length > 0 && (
        <div className="ms-3 space-y-4 rounded bg-page p-4 sm:ms-6">
          {advice.replies.map((item: any) => (
            <Message key={item.id} author={item.authorName} at={item.createdAt} body={item.body} />
          ))}
        </div>
      )}
      {replying ? (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            reply.mutate();
          }}
        >
          <Field label={t('advice.replyLabel')}>
            {(props) => (
              <textarea {...props} autoFocus rows={3} maxLength={2000} className="input" value={text} onChange={(e) => setText(e.target.value)} />
            )}
          </Field>
          {reply.isError && <ErrorState error={reply.error} />}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary" disabled={!text.trim() || reply.isPending}>
              {t(reply.isPending ? 'advice.sending' : 'advice.send')}
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setReplying(false)}>
              {t('common.cancel')}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <PermissionGate permission={PERMISSIONS.ADVICE_REPLY}>
            <button type="button" className="btn btn-quiet" onClick={() => setReplying(true)}>
              {t('advice.reply')}
            </button>
          </PermissionGate>
          {children}
        </div>
      )}
    </article>
  );
};
