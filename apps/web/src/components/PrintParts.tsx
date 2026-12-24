import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';

/** Who and when, for a sheet that will be separated from the screen it came from. */
export const PrintHeader: React.FC<{ month: string }> = ({ month }) => {
  const { t, locale, formatDate, formatMonthKey } = useLanguage();
  const { user } = useAuth();
  const organization = useQuery({ queryKey: ['memberships'], queryFn: api.getMemberships, staleTime: Infinity }).data?.memberships[0]
    ?.organization;
  return (
    <div className="print-only border-b-2 border-rule-strong pb-2 text-sm">
      <p className="font-bold">{locale === 'bn' ? organization?.nameBn : organization?.nameEn}</p>
      <p>
        {user?.name} ({user?.email})
      </p>
      <p>
        {formatMonthKey(month)}. {t('print.printedOn', { date: formatDate(new Date()) })}
      </p>
    </div>
  );
};

export const PrintSignatures: React.FC = () => {
  const { t } = useLanguage();
  return (
    <div className="print-only avoid-break">
      <div className="grid grid-cols-2 gap-16 pt-20 text-sm">
        {['print.studentSignature', 'print.supervisorSignature'].map((key) => (
          <p key={key} className="border-t border-rule-strong pt-1 text-center">
            {t(key)}
          </p>
        ))}
      </div>
    </div>
  );
};
