import { APP_RELEASES_URL, CURRENT_APP_VERSION } from '../config/dataConfig';
import { compareSemVer } from './dataSource';

export interface OtaUpdateInfo {
  platform: 'android' | 'windows' | 'web';
  available: boolean;
  version: string;
  tag_name: string;
  notes: string;
  url: string;
  sizeBytes?: number;
  assetType: 'bundle' | 'apk' | 'exe' | 'installer';
  apkFallbackUrl?: string;
  exeFallbackUrl?: string;
  tauriUpdateHandle?: unknown;
}

export function isAndroidCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } };
  return Boolean(w.Capacitor?.isNativePlatform?.() && w.Capacitor?.getPlatform?.() === 'android');
}

export function isTauriDesktop(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);
}

/**
 * Loads an optional native Capacitor/Tauri plugin module at runtime without forcing
 * Vite/Rolldown to resolve or bundle it in standard web builds.
 */
export async function loadOptionalNativeModule(specifier: string): Promise<Record<string, unknown> | null> {
  try {
    return (await import(/* @vite-ignore */ specifier)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Notifies Capacitor that the current app version is successfully booted.
 * Prevents automatic rollback after an OTA web bundle restart.
 */
export async function notifyOtaAppReady(): Promise<void> {
  if (!isAndroidCapacitor()) return;
  try {
    const w = window as unknown as {
      Capacitor?: {
        Plugins?: {
          CapacitorUpdater?: {
            notifyAppReady?: () => Promise<void>;
          };
        };
      };
    };
    const plugin = w.Capacitor?.Plugins?.CapacitorUpdater;
    if (plugin && typeof plugin.notifyAppReady === 'function') {
      await plugin.notifyAppReady();
      return;
    }
    const capUpdater = await loadOptionalNativeModule('@capgo/capacitor-updater');
    const updaterPlugin = capUpdater?.CapacitorUpdater as { notifyAppReady?: () => Promise<void> } | undefined;
    if (updaterPlugin && typeof updaterPlugin.notifyAppReady === 'function') {
      await updaterPlugin.notifyAppReady();
    }
  } catch {
    // Non-blocking
  }
}

/**
 * Checks for OTA app updates on Android (Capacitor web bundle), Windows (Tauri v2 updater), and Web preview.
 */
export async function checkForOtaUpdate(currentAppVersion: string = CURRENT_APP_VERSION): Promise<OtaUpdateInfo | null> {
  const isAndroid = isAndroidCapacitor();
  const isTauri = isTauriDesktop();

  if (isTauri) {
    try {
      const tauriUpdater = await loadOptionalNativeModule('@tauri-apps/plugin-updater');
      const checkFn = tauriUpdater?.check as
        | (() => Promise<{
            available?: boolean;
            version?: string;
            body?: string;
            downloadUrl?: string;
          } | null>)
        | undefined;
      if (typeof checkFn === 'function') {
        const update = await checkFn();
        if (update && update.available) {
          return {
            platform: 'windows',
            available: true,
            version: update.version || '1.0.1',
            tag_name: `app-v${update.version || '1.0.1'}`,
            notes: update.body || 'New desktop version available.',
            url: update.downloadUrl || '',
            assetType: 'installer',
            tauriUpdateHandle: update,
          };
        }
      }
    } catch {
      // Fallback to GitHub releases API below
    }
  }

  // Fetch GitHub Releases
  try {
    const res = await fetch(APP_RELEASES_URL, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;

    const raw = (await res.json()) as unknown;
    if (!Array.isArray(raw)) return null;

    const releases = raw
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object' && typeof (r as Record<string, unknown>).tag_name === 'string'))
      .sort((a, b) => compareSemVer(String(b.tag_name || '0.0.0'), String(a.tag_name || '0.0.0')));

    const newest = releases[0];
    if (!newest) return null;

    const tagName = String(newest.tag_name).trim();
    const remoteVersion = tagName.replace(/^app-v|^v/i, '').trim();
    const isNewer = compareSemVer(remoteVersion, currentAppVersion) > 0 || /dev-latest/i.test(tagName);

    if (!isNewer) return null;

    const rawAssets = Array.isArray(newest.assets) ? newest.assets : [];
    const assets = rawAssets.filter(
      (a): a is Record<string, unknown> =>
        Boolean(a && typeof a === 'object' && typeof (a as Record<string, unknown>).browser_download_url === 'string')
    );

    const bundleAsset = assets.find((a) => String(a.name ?? '').toLowerCase().endsWith('bayan-web-bundle.zip'));
    const apkAsset = assets.find((a) => String(a.name ?? '').toLowerCase().endsWith('.apk'));
    const exeAsset = assets.find((a) => String(a.name ?? '').toLowerCase().endsWith('.exe') || String(a.name ?? '').toLowerCase().endsWith('.msi'));

    const notes = typeof newest.body === 'string' ? newest.body.trim() : '';

    if (isAndroid) {
      if (bundleAsset) {
        return {
          platform: 'android',
          available: true,
          version: remoteVersion,
          tag_name: tagName,
          notes,
          url: String(bundleAsset.browser_download_url),
          sizeBytes: typeof bundleAsset.size === 'number' ? bundleAsset.size : undefined,
          assetType: 'bundle',
          apkFallbackUrl: apkAsset ? String(apkAsset.browser_download_url) : undefined,
        };
      }
      if (apkAsset) {
        return {
          platform: 'android',
          available: true,
          version: remoteVersion,
          tag_name: tagName,
          notes,
          url: String(apkAsset.browser_download_url),
          sizeBytes: typeof apkAsset.size === 'number' ? apkAsset.size : undefined,
          assetType: 'apk',
        };
      }
    }

    // Default web / fallback info
    return {
      platform: isTauri ? 'windows' : 'web',
      available: true,
      version: remoteVersion,
      tag_name: tagName,
      notes,
      url: exeAsset ? String(exeAsset.browser_download_url) : apkAsset ? String(apkAsset.browser_download_url) : String(newest.html_url || ''),
      assetType: exeAsset ? 'exe' : 'installer',
      apkFallbackUrl: apkAsset ? String(apkAsset.browser_download_url) : undefined,
      exeFallbackUrl: exeAsset ? String(exeAsset.browser_download_url) : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Downloads and prepares the OTA update.
 */
export async function downloadAndPrepareOtaUpdate(
  updateInfo: OtaUpdateInfo,
  onProgress?: (progress: number) => void
): Promise<unknown> {
  if (updateInfo.platform === 'android' && updateInfo.assetType === 'bundle') {
    try {
      const w = window as unknown as {
        Capacitor?: {
          Plugins?: {
            CapacitorUpdater?: {
              download?: (opts: { version: string; url: string }) => Promise<unknown>;
            };
          };
        };
      };
      const plugin = w.Capacitor?.Plugins?.CapacitorUpdater;
      if (plugin && typeof plugin.download === 'function') {
        onProgress?.(50);
        const res = await plugin.download({ version: updateInfo.version, url: updateInfo.url });
        onProgress?.(100);
        return res;
      }
      const capUpdater = await loadOptionalNativeModule('@capgo/capacitor-updater');
      const updaterPlugin = capUpdater?.CapacitorUpdater as
        | { download?: (opts: { version: string; url: string }) => Promise<unknown> }
        | undefined;
      if (updaterPlugin && typeof updaterPlugin.download === 'function') {
        onProgress?.(50);
        const res = await updaterPlugin.download({ version: updateInfo.version, url: updateInfo.url });
        onProgress?.(100);
        return res;
      }
    } catch {
      // fallback
    }
  }

  if (updateInfo.tauriUpdateHandle) {
    try {
      const update = updateInfo.tauriUpdateHandle as {
        downloadAndInstall: (cb?: (progress: { event: string; data?: { chunkLength?: number; contentLength?: number } }) => void) => Promise<void>;
      };
      await update.downloadAndInstall((event) => {
        if (event.event === 'Progress' && event.data?.contentLength && event.data?.chunkLength) {
          const pct = Math.round((event.data.chunkLength / event.data.contentLength) * 100);
          onProgress?.(Math.min(98, Math.max(5, pct)));
        }
      });
      onProgress?.(100);
      return true;
    } catch {
      // fallback
    }
  }

  onProgress?.(100);
  return true;
}

/**
 * Applies the downloaded OTA bundle and restarts the app immediately.
 */
export async function applyAndRestart(pendingBundle?: unknown): Promise<void> {
  if (isAndroidCapacitor()) {
    try {
      const w = window as unknown as {
        Capacitor?: {
          Plugins?: {
            CapacitorUpdater?: {
              set?: (bundle: unknown) => Promise<void>;
            };
          };
        };
      };
      const plugin = w.Capacitor?.Plugins?.CapacitorUpdater;
      if (plugin && typeof plugin.set === 'function' && pendingBundle) {
        await plugin.set(pendingBundle);
        return;
      }
      const capUpdater = await loadOptionalNativeModule('@capgo/capacitor-updater');
      const updaterPlugin = capUpdater?.CapacitorUpdater as
        | { set?: (bundle: unknown) => Promise<void> }
        | undefined;
      if (updaterPlugin && typeof updaterPlugin.set === 'function' && pendingBundle) {
        await updaterPlugin.set(pendingBundle);
        return;
      }
    } catch {
      // fallback
    }
  }

  if (isTauriDesktop()) {
    try {
      const tauriProcess = await loadOptionalNativeModule('@tauri-apps/plugin-process');
      const relaunchFn = tauriProcess?.relaunch as (() => Promise<void>) | undefined;
      if (typeof relaunchFn === 'function') {
        await relaunchFn();
        return;
      }
    } catch {
      // fallback
    }
  }

  if (typeof window !== 'undefined') {
    window.location.reload();
  }
}
