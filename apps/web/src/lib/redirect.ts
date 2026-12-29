export const HOME_PATH = '/app/home';

/** Accepts only paths inside this app, so a crafted link cannot send people elsewhere after signing in. */
export function safeRedirect(target: string | null): string {
  if (!target || !target.startsWith('/') || /^\/[/\\]/.test(target) || /[\\\s]/.test(target)) return HOME_PATH;
  return target;
}

export const withRedirect = (path: string, target: string) =>
  target === HOME_PATH ? path : `${path}?redirect=${encodeURIComponent(target)}`;
