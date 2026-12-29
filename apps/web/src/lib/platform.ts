/**
 * What differs between the website and the phone app (apps/mobile), which shows these same screens.
 * IS_APP is fixed at build time, so the website carries none of the phone code.
 */
export const IS_APP = import.meta.env.VITE_APP_TARGET === 'mobile';

/** Address for links that other people open. Inside the app, window.location is not a real address. */
export const SITE_ORIGIN = (IS_APP && import.meta.env.VITE_PUBLIC_SITE_URL) || window.location.origin;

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
