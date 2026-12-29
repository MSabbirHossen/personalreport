import React, { useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext.js';
import { ConfirmDialog } from './ui.js';

/**
 * Asks before unsaved work is lost, whether by a link, the back button or closing the tab.
 * `samePlace` lets a page change its own address (say, switching view) without a question.
 */
export const UnsavedGuard: React.FC<{
  dirty: boolean;
  onDiscard: () => void;
  samePlace?: (from: URLSearchParams, to: URLSearchParams) => boolean;
}> = ({ dirty, onDiscard, samePlace }) => {
  const { t } = useLanguage();
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (!dirty) return false;
    if (currentLocation.pathname !== nextLocation.pathname) return true;
    if (currentLocation.search === nextLocation.search) return false;
    return !samePlace?.(new URLSearchParams(currentLocation.search), new URLSearchParams(nextLocation.search));
  });

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  return (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      title={t('common.leaveTitle')}
      body={t('common.leaveBody')}
      confirmLabel={t('common.leaveConfirm')}
      cancelLabel={t('common.leaveStay')}
      danger
      onCancel={() => blocker.reset?.()}
      onConfirm={() => {
        onDiscard();
        blocker.proceed?.();
      }}
    />
  );
};
