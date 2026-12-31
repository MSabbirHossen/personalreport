import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { useStoredChoice } from '../lib/useStoredChoice.js';

const TEXT_SIZES = ['standard', 'large', 'extra-large'] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

const TextSizeContext = createContext<{ textSize: TextSize; setTextSize: (size: TextSize) => void } | null>(null);

export const TextSizeProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [textSize, setTextSize] = useStoredChoice<TextSize>('bps-report-text-size', TEXT_SIZES, 'standard');

  // The sizes themselves are in styles/tokens.css
  useEffect(() => {
    document.documentElement.dataset.textSize = textSize;
  }, [textSize]);

  const value = useMemo(() => ({ textSize, setTextSize }), [textSize, setTextSize]);
  return <TextSizeContext.Provider value={value}>{children}</TextSizeContext.Provider>;
};

export function useTextSize() {
  const context = useContext(TextSizeContext);
  if (!context) throw new Error('useTextSize must be used within TextSizeProvider');
  return context;
}
