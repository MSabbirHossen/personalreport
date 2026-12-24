import React from 'react';
import { useLanguage } from '../context/LanguageContext.js';

export const Pager: React.FC<{ page: number; total: number; pageSize: number; onChange: (page: number) => void }> = ({
  page,
  total,
  pageSize,
  onChange,
}) => {
  const { t, formatNumber } = useLanguage();
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <button type="button" className="btn btn-quiet" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {t('common.previous')}
      </button>
      <span aria-live="polite">{t('common.pageOf', { page: formatNumber(page), total: formatNumber(pages) })}</span>
      <button type="button" className="btn btn-quiet" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        {t('common.next')}
      </button>
    </div>
  );
};
