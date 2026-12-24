/** A local-only token for running the app without Firebase. Compiled out of production builds. */
const KEY = 'dev_token';

export const getDevToken = (): string | null => (import.meta.env.DEV ? sessionStorage.getItem(KEY) : null);

export function setDevToken(token: string | null): void {
  if (!import.meta.env.DEV) return;
  if (token) sessionStorage.setItem(KEY, token);
  else sessionStorage.removeItem(KEY);
}
