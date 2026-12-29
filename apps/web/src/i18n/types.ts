import type { en } from './resources/en.js';

export type Locale = 'bn' | 'en' | 'ar';
export type Direction = 'ltr' | 'rtl';

/** Shape every catalog must match, taken from the English one. */
export type TranslationSchema = {
  [Section in keyof typeof en]: { [Key in keyof (typeof en)[Section]]: string };
};
