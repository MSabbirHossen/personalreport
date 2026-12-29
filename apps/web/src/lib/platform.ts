/**
 * What differs between the website and the phone app (apps/mobile), which shows these same screens.
 * IS_APP is fixed at build time, so the website carries none of the phone code.
 */
export const IS_APP = import.meta.env.VITE_APP_TARGET === 'mobile';

/** Address for links that other people open. Inside the app, window.location is not a real address. */
export const SITE_ORIGIN = (IS_APP && import.meta.env.VITE_PUBLIC_SITE_URL) || window.location.origin;

/**
 * Whether to offer Google sign-in. The app needs its own Google client ids, and without them the
 * phone's Google window fails (on an iPhone it closes the app), so then only email is offered.
 */
export const GOOGLE_READY = !IS_APP || Boolean(import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID && import.meta.env.VITE_GOOGLE_IOS_CLIENT_ID);

async function phoneGoogle() {
  const { SocialLogin } = await import('@capgo/capacitor-social-login');
  await SocialLogin.initialize({
    google: {
      webClientId: import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID,
      iOSClientId: import.meta.env.VITE_GOOGLE_IOS_CLIENT_ID,
      skipAuthOnlyAuthorizationAfterSignIn: true, // knowing who it is suffices; no access to Google services
    },
  });
  return SocialLogin;
}

/**
 * Lets the person choose a Google account in the phone's own window, because Google refuses to sign
 * people in inside a web view. Returns the proof that Firebase accepts in place of its pop-up.
 */
export async function phoneGoogleToken(): Promise<string> {
  let token: string | null = null;
  try {
    const google = await phoneGoogle();
    // Without forcePrompt an iPhone goes on with the previous account and never asks
    const { result } = await google.login({ provider: 'google', options: { forcePrompt: true } });
    if (result.responseType === 'online') token = result.idToken;
  } catch (err) {
    if ((err as { code?: string }).code === 'USER_CANCELLED') throw err;
    console.error('Google sign-in failed:', err);
  }
  if (!token) throw Object.assign(new Error('Google gave no token'), { code: 'GOOGLE_UNAVAILABLE' });
  return token;
}

/** So that the next person on this phone is asked which account to use. */
export async function forgetPhoneGoogle(): Promise<void> {
  if (!IS_APP || !GOOGLE_READY) return;
  await (await phoneGoogle()).logout({ provider: 'google' });
}

/** Shared files wait here, in the app's private cache */
const EXPORTS = 'exports';

async function clearExports(): Promise<void> {
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  await Filesystem.rmdir({ path: EXPORTS, directory: Directory.Cache, recursive: true }).catch(() => undefined);
}

export async function printPage(): Promise<void> {
  if (!IS_APP) return window.print();
  const { Printer } = await import('@capgo/capacitor-printer');
  // The phone's print sheet does not announce itself as a browser does
  window.dispatchEvent(new Event('beforeprint'));
  await Printer.printWebView({ name: document.title });
}

/** Downloads a file on the website; opens the share sheet in the app, where downloads do not exist. */
export async function saveTextFile(name: string, text: string, type: string): Promise<void> {
  if (!IS_APP) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
    return;
  }
  const [{ Capacitor }, { Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
    import('@capacitor/core'),
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  const { uri } = await Filesystem.writeFile({
    path: `${EXPORTS}/${name}`,
    directory: Directory.Cache,
    data: text,
    encoding: Encoding.UTF8,
    recursive: true,
  });
  try {
    await Share.share({ files: [uri] });
  } catch (err) {
    // Closing the share sheet is a choice, not a failure
    if (!/cancel/i.test(String((err as Error)?.message))) throw err;
  } finally {
    // Android returns while the other app may still be reading, so there it waits for the next start
    if (Capacitor.getPlatform() === 'ios') await clearExports();
  }
}

export async function startApp(): Promise<void> {
  if (!IS_APP) return;
  const [{ SystemBars, SystemBarsStyle }, { App }] = await Promise.all([import('@capacitor/core'), import('@capacitor/app')]);
  await clearExports();
  // Light text, because the strip behind the status bar is always dark green
  await SystemBars.setStyle({ style: SystemBarsStyle.Dark }).catch(() => undefined);
  // Android's back button: close what is open, then go back, then leave
  await App.addListener('backButton', ({ canGoBack }) => {
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (dialog) dialog.close();
    else if (canGoBack) window.history.back();
    else App.exitApp();
  });
}
