import { en } from './resources/en.js';
import { bn } from './resources/bn.js';
import { ar } from './resources/ar.js';
import { Locale, TranslationSchema } from './types.js';

export * from './types.js';
export * from './utils/formatters.js';

export const translations: Record<Locale, TranslationSchema> = {
  bn,
  en,
  ar,
};

const lookUp = (dict: TranslationSchema, path: string): unknown =>
  path.split('.').reduce<any>((at, part) => (at && typeof at === 'object' ? at[part] : undefined), dict);

/** The text at a path like "common.save", from the fallback when it is missing, or else the path itself. */
export function getNestedTranslation(dict: TranslationSchema, path: string, fallback?: TranslationSchema): string {
  const text = lookUp(dict, path) ?? (fallback && lookUp(fallback, path));
  return typeof text === 'string' ? text : path;
}

/** Fills in placeholders like {count} or {name}. */
export function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, key) => {
    return key in params ? String(params[key]) : `{${key}}`;
  });
}
