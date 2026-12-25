import {
  APP_RELEASES_URL,
  AUTO_UPDATE_CHECK_INTERVAL_MS,
  CURRENT_APP_VERSION,
} from '../config/dataConfig';
import type { AppSettings, AppUpdateInfo } from '../types/schema';
import {
  checkForUpdates,
  compareSemVer,
  markAutoUpdateChecked,
  runDeltaSync,
  shouldRunAutoUpdateCheck,
} from './dataSource';
import {
  isAndroidCapacitor,
  isTauriDesktop,
  loadOptionalNativeModule,
  notifyOtaAppReady,
} from './otaUpdater';

const SILENT_TIMEOUT_MS = 6000;
const ONLINE_DEBOUNCE_MS = 1500;
const ONLINE_THROTTLE_MS = 30 * 1000;

export interface StagedAppUpdate {
  platform: 'android' | 'windows';
  version: string;
  tag_name: string;
  notes: string;
  sizeBytes?: number;
  bundle?: unknown;
  tauriUpdateHandle?: {
    version?: string;
    body?: string;
    download: (onEvent?: (ev: unknown) => void) => Promise<void>;
    install: () => Promise<void>;
  };
}

export interface SilentUpdateState {
  status: 'idle' | 'checking' | 'downloading' | 'ready' | 'up_to_date';
  stagedAppUpdate: StagedAppUpdate | null;
  dataUpdatedVersion: string | null;
  dataUpdatedFileCount: number;
  latestManualRelease: AppUpdateInfo | null;
  lastCheckedAt: number | null;
}

type StateListener = (state: SilentUpdateState) => void;

let currentState: SilentUpdateState = {
  status: 'idle',
  stagedAppUpdate: null,
  dataUpdatedVersion: null,
  dataUpdatedFileCount: 0,
  latestManualRelease: null,
  lastCheckedAt: null,
};

let inFlightPromise: Promise<SilentUpdateState> | null = null;
let lastOnlineRunAt = 0;
const listeners = new Set<StateListener>();

function emitState(patch: Partial<SilentUpdateState>): SilentUpdateState {
  currentState = { ...currentState, ...patch };
  for (const fn of listeners) {
    try {
      fn(currentState);
    } catch {
      // Never break update flow from listener error
    }
  }
  return currentState;
}

export function getSilentUpdateState(): SilentUpdateState {
  return currentState;
}

export function subscribeSilentUpdates(listener: StateListener): () => void {
  listeners.add(listener);
  listener(currentState);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissDataUpdatePill(): void {
  emitState({ dataUpdatedVersion: null, dataUpdatedFileCount: 0 });
}

export function clearStagedAppUpdate(): void {
  emitState({ stagedAppUpdate: null, status: 'up_to_date' });
}

/**
 * Fetch wrapper with strict 6-second AbortController timeout.
 */
async function fetchWithTimeout(
  url: string,
  init?: RequestInit,
  timeoutMs: number = SILENT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    globalThis.clearTimeout(timer);
  }
}

function getCapacitorUpdaterPlugin(): {
  download?: (opts: { version: string; url: string }) => Promise<unknown>;
  next?: (bundle: unknown) => Promise<void>;
  set?: (bundle: unknown) => Promise<void>;
} | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    Capacitor?: {
      Plugins?: {
        CapacitorUpdater?: {
          download?: (opts: { version: string; url: string }) => Promise<unknown>;
          next?: (bundle: unknown) => Promise<void>;
          set?: (bundle: unknown) => Promise<void>;
        };
      };
    };
  };
  return w.Capacitor?.Plugins?.CapacitorUpdater ?? null;
}

async function resolveCapacitorUpdater() {
  const globalPlugin = getCapacitorUpdaterPlugin();
  if (globalPlugin && typeof globalPlugin.download === 'function') {
    return globalPlugin;
  }
  const mod = await loadOptionalNativeModule('@capgo/capacitor-updater');
  const modPlugin = mod?.CapacitorUpdater as
    | {
        download?: (opts: { version: string; url: string }) => Promise<unknown>;
        next?: (bundle: unknown) => Promise<void>;
        set?: (bundle: unknown) => Promise<void>;
      }
    | undefined;
  return modPlugin ?? null;
}

function extractManualReleaseInfo(rawReleases: unknown[]): AppUpdateInfo | null {
  const releases = rawReleases
    .filter(
      (r): r is Record<string, unknown> =>
        Boolean(r && typeof r === 'object' && typeof (r as Record<string, unknown>).tag_name === 'string')
    )
    .sort((a, b) => compareSemVer(String(b.tag_name || '0.0.0'), String(a.tag_name || '0.0.0')));

  const newest = releases[0];
  if (!newest) return null;

  const tagName = String(newest.tag_name).trim();
  const remoteVersion = tagName.replace(/^app-v|^v/i, '').trim();
  const isNewer = compareSemVer(remoteVersion, CURRENT_APP_VERSION) > 0;
  const rawAssets = Array.isArray(newest.assets) ? newest.assets : [];
  const assets = rawAssets.filter(
    (a): a is Record<string, unknown> =>
      Boolean(
        a &&
          typeof a === 'object' &&
          typeof (a as Record<string, unknown>).browser_download_url === 'string'
      )
  );
  const apkAsset = assets.find((a) => String(a.name ?? '').toLowerCase().endsWith('.apk'));
  const exeAsset = assets.find((a) => {
    const n = String(a.name ?? '').toLowerCase();
    return n.endsWith('.exe') || n.endsWith('.msi');
  });

  const androidUrl = apkAsset ? String(apkAsset.browser_download_url) : undefined;
  const windowsUrl = exeAsset ? String(exeAsset.browser_download_url) : undefined;

  return {
    tag_name: tagName,
    version: remoteVersion,
    name: typeof newest.name === 'string' && newest.name.trim() ? newest.name.trim() : tagName,
    body: typeof newest.body === 'string' ? newest.body.trim() : '',
    published_at: typeof newest.published_at === 'string' ? newest.published_at : '',
    html_url: typeof newest.html_url === 'string' ? newest.html_url : '',
    download_url: windowsUrl || androidUrl || String(newest.html_url || ''),
    platform: isAndroidCapacitor() ? 'android' : isTauriDesktop() ? 'windows' : 'other',
    is_newer: isNewer,
    android_download_url: androidUrl,
    android_asset_name: apkAsset ? String(apkAsset.name ?? '') : undefined,
    android_asset_size: typeof apkAsset?.size === 'number' ? apkAsset.size : undefined,
    windows_download_url: windowsUrl,
    windows_asset_name: exeAsset ? String(exeAsset.name ?? '') : undefined,
    windows_asset_size: typeof exeAsset?.size === 'number' ? exeAsset.size : undefined,
  };
}

/**
 * Checks GitHub releases for an Android OTA web bundle strictly newer than CURRENT_APP_VERSION
 * and downloads it silently in the background. Only resolves with StagedAppUpdate once complete.
 */
async function checkAndDownloadAndroidBundle(rawReleases: unknown[]): Promise<StagedAppUpdate | null> {
  if (!isAndroidCapacitor()) return null;

  try {
    const releases = rawReleases
      .filter(
        (r): r is Record<string, unknown> =>
          Boolean(
            r &&
              typeof r === 'object' &&
              typeof (r as Record<string, unknown>).tag_name === 'string' &&
              !/dev-latest/i.test(String((r as Record<string, unknown>).tag_name))
          )
      )
      .map((r) => ({
        raw: r,
        tag: String(r.tag_name).trim(),
        version: String(r.tag_name).trim().replace(/^app-v|^v/i, '').trim(),
      }))
      .filter((item) => /^\d+\.\d+\.\d+/.test(item.version))
      .sort((a, b) => compareSemVer(b.version, a.version));

    const candidate = releases.find((item) => {
      if (compareSemVer(item.version, CURRENT_APP_VERSION) <= 0) return false;
      const assets = Array.isArray(item.raw.assets) ? item.raw.assets : [];
      return assets.some(
        (a) =>
          a &&
          typeof a === 'object' &&
          String((a as Record<string, unknown>).name ?? '').toLowerCase().endsWith('bayan-web-bundle.zip') &&
          typeof (a as Record<string, unknown>).browser_download_url === 'string'
      );
    });

    if (!candidate) return null;

    // Skip re-downloading if the exact version is already staged
    if (currentState.stagedAppUpdate?.version === candidate.version && currentState.stagedAppUpdate.bundle) {
      return currentState.stagedAppUpdate;
    }

    const assets = Array.isArray(candidate.raw.assets) ? candidate.raw.assets : [];
    const bundleAsset = assets.find(
      (a) =>
        a &&
        typeof a === 'object' &&
        String((a as Record<string, unknown>).name ?? '').toLowerCase().endsWith('bayan-web-bundle.zip')
    ) as Record<string, unknown> | undefined;

    if (!bundleAsset || typeof bundleAsset.browser_download_url !== 'string') return null;

    const updater = await resolveCapacitorUpdater();
    if (!updater || typeof updater.download !== 'function') return null;

    emitState({ status: 'downloading' });

    const bundle = await updater.download({
      version: candidate.version,
      url: bundleAsset.browser_download_url,
    });

    if (!bundle) return null;

    // Optionally queue for next natural app launch so closing the app applies cleanly
    if (typeof updater.next === 'function') {
      updater.next(bundle).catch(() => {});
    }

    return {
      platform: 'android',
      version: candidate.version,
      tag_name: candidate.tag,
      notes: typeof candidate.raw.body === 'string' ? candidate.raw.body.trim() : '',
      sizeBytes: typeof bundleAsset.size === 'number' ? bundleAsset.size : undefined,
      bundle,
    };
  } catch {
    return null;
  }
}

/**
 * Checks Tauri v2 Windows updater and downloads silently (`update.download()`, NOT `downloadAndInstall()`).
 * Only returns StagedAppUpdate after `update.download()` completes cleanly.
 */
async function checkAndDownloadWindowsTauri(): Promise<StagedAppUpdate | null> {
  if (!isTauriDesktop()) return null;

  try {
    const tauriUpdater = await loadOptionalNativeModule('@tauri-apps/plugin-updater');
    const checkFn = tauriUpdater?.check as
      | (() => Promise<{
          available?: boolean;
          version?: string;
          body?: string;
          download?: () => Promise<void>;
          install?: () => Promise<void>;
        } | null>)
      | undefined;

    if (typeof checkFn !== 'function') return null;

    const update = await checkFn();
    if (!update || update.available === false) return null;
    if (typeof update.download !== 'function' || typeof update.install !== 'function') return null;

    const remoteVersion = String(update.version || '').replace(/^app-v|^v/i, '').trim();
    if (!remoteVersion) return null;

    if (
      currentState.stagedAppUpdate?.version === remoteVersion &&
      currentState.stagedAppUpdate.tauriUpdateHandle
    ) {
      return currentState.stagedAppUpdate;
    }

    emitState({ status: 'downloading' });

    // Download silently — never popup installer before user clicks Restart Now
    await update.download();

    return {
      platform: 'windows',
      version: remoteVersion,
      tag_name: `app-v${remoteVersion}`,
      notes: typeof update.body === 'string' ? update.body.trim() : '',
      tauriUpdateHandle: update as StagedAppUpdate['tauriUpdateHandle'],
    };
  } catch {
    return null;
  }
}

export interface RunSilentUpdateOptions {
  settings: AppSettings;
  currentDataVersion: string;
  force?: boolean;
  reason?: 'launch' | 'online' | 'manual';
  onDataSynced?: (newVersion: string, fileCount: number) => Promise<void> | void;
}

/**
 * Single deduplicated silent update runner.
 * Strict quiet-failure rule: never throws, never shows errors/toasts on offline/timeout/fetch failure.
 */
export function runSilentUpdateCheck(options: RunSilentUpdateOptions): Promise<SilentUpdateState> {
  if (inFlightPromise) return inFlightPromise;

  const { settings, currentDataVersion, force = false, reason = 'launch', onDataSynced } = options;

  // Immediate quiet return if offline
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return Promise.resolve(currentState);
  }

  // Throttle automatic checks cleanly
  if (!force) {
    if (settings.auto_check_updates === false) {
      return Promise.resolve(currentState);
    }
    if (reason === 'launch' && !shouldRunAutoUpdateCheck()) {
      return Promise.resolve(currentState);
    }
    if (reason === 'online' && Date.now() - lastOnlineRunAt < ONLINE_THROTTLE_MS) {
      return Promise.resolve(currentState);
    }
  }

  lastOnlineRunAt = Date.now();
  if (reason === 'launch' || force) {
    markAutoUpdateChecked();
  }

  inFlightPromise = (async (): Promise<SilentUpdateState> => {
    emitState({ status: currentState.stagedAppUpdate ? 'ready' : 'checking' });

    let nextStaged = currentState.stagedAppUpdate;
    let manualRelease = currentState.latestManualRelease;
    let dataVer: string | null = null;
    let dataCount = 0;

    try {
      // Run data delta check and app release metadata fetch in parallel (strict 6s timeout for GitHub API)
      const [dataCheckOutcome, releasesOutcome, tauriOutcome] = await Promise.allSettled([
        settings.data_source_mode !== 'starter'
          ? Promise.race([
              checkForUpdates(settings, currentDataVersion, true),
              new Promise<null>((resolve) =>
                globalThis.setTimeout(() => resolve(null), SILENT_TIMEOUT_MS)
              ),
            ])
          : Promise.resolve(null),
        fetchWithTimeout(
          APP_RELEASES_URL,
          { headers: { Accept: 'application/vnd.github+json' } },
          SILENT_TIMEOUT_MS
        )
          .then((res) => (res.ok ? res.json() : null))
          .catch(() => null),
        isTauriDesktop() ? checkAndDownloadWindowsTauri() : Promise.resolve(null),
      ]);

      // 1. Silent Data Delta Sync (SHA-256 changed files only; user_state untouched)
      if (
        dataCheckOutcome.status === 'fulfilled' &&
        dataCheckOutcome.value &&
        !dataCheckOutcome.value.error
      ) {
        const res = dataCheckOutcome.value;
        const filesToSync = [
          ...(Array.isArray(res.changed_files) ? res.changed_files : []),
          ...(Array.isArray(res.new_files) ? res.new_files : []),
        ];
        const shouldApplyData = settings.auto_apply_delta_updates !== false || force;
        if (shouldApplyData && filesToSync.length > 0) {
          try {
            const syncOutcome = await runDeltaSync(
              settings,
              filesToSync,
              res.registry,
              res.checksums
            );
            // Notify ONLY once all changed files are written cleanly
            if (syncOutcome.syncedCount > 0 && syncOutcome.failed.length === 0) {
              dataVer = res.latest_data_version;
              dataCount = syncOutcome.syncedCount;
              await onDataSynced?.(res.latest_data_version, syncOutcome.syncedCount);
            }
          } catch {
            // Silent failure
          }
        }
      }

      // 2. GitHub Releases metadata (for collapsed Manual Recovery ONLY) + Android OTA silent download
      if (releasesOutcome.status === 'fulfilled' && Array.isArray(releasesOutcome.value)) {
        const rawReleases = releasesOutcome.value;
        manualRelease = extractManualReleaseInfo(rawReleases);

        if (isAndroidCapacitor()) {
          const androidStaged = await checkAndDownloadAndroidBundle(rawReleases);
          if (androidStaged) {
            nextStaged = androidStaged;
          }
        }
      }

      // 3. Windows Tauri silent download result
      if (tauriOutcome.status === 'fulfilled' && tauriOutcome.value) {
        nextStaged = tauriOutcome.value;
      }

      // Web preview: never auto-redirect or trigger binary downloads
      return emitState({
        status: nextStaged ? 'ready' : 'up_to_date',
        stagedAppUpdate: nextStaged,
        latestManualRelease: manualRelease,
        lastCheckedAt: Date.now(),
        ...(dataVer
          ? { dataUpdatedVersion: dataVer, dataUpdatedFileCount: dataCount }
          : {}),
      });
    } catch {
      return emitState({
        status: nextStaged ? 'ready' : 'idle',
        stagedAppUpdate: nextStaged,
        latestManualRelease: manualRelease,
      });
    } finally {
      inFlightPromise = null;
    }
  })();

  return inFlightPromise;
}

/**
 * Installs an already-downloaded staged update and restarts the app immediately.
 * Call `saveSessionBeforeRestart()` right before invoking this.
 */
export async function applyStagedUpdateAndRestart(staged: StagedAppUpdate): Promise<void> {
  if (staged.platform === 'android' && staged.bundle) {
    try {
      const updater = await resolveCapacitorUpdater();
      if (updater && typeof updater.set === 'function') {
        await updater.set(staged.bundle);
        return;
      }
    } catch {
      // Fallback below
    }
  }

  if (staged.platform === 'windows' && staged.tauriUpdateHandle) {
    try {
      await staged.tauriUpdateHandle.install();
      const tauriProcess = await loadOptionalNativeModule('@tauri-apps/plugin-process');
      const relaunchFn = tauriProcess?.relaunch as (() => Promise<void>) | undefined;
      if (typeof relaunchFn === 'function') {
        await relaunchFn();
        return;
      }
    } catch {
      // Fallback below
    }
  }

  if (typeof window !== 'undefined') {
    window.location.reload();
  }
}

/**
 * Boots the silent update manager:
 *  - Calls CapacitorUpdater.notifyAppReady() immediately on Android startup
 *  - Runs a silent check on launch
 *  - Listens to `window.addEventListener('online', ...)` (debounced & throttled)
 */
export function startSilentUpdateListeners(
  getContext: () => {
    settings: AppSettings;
    currentDataVersion: string;
    onDataSynced: (newVersion: string, fileCount: number) => Promise<void> | void;
  }
): () => void {
  // Always acknowledge successful boot immediately on Android to prevent rollback
  notifyOtaAppReady().catch(() => {});

  const trigger = (reason: 'launch' | 'online') => {
    const ctx = getContext();
    runSilentUpdateCheck({
      settings: ctx.settings,
      currentDataVersion: ctx.currentDataVersion,
      reason,
      onDataSynced: ctx.onDataSynced,
    }).catch(() => {});
  };

  // Launch silent check
  trigger('launch');

  // Re-check whenever connectivity returns
  let onlineTimer: ReturnType<typeof globalThis.setTimeout> | null = null;
  const onOnline = () => {
    if (onlineTimer !== null) {
      globalThis.clearTimeout(onlineTimer);
    }
    onlineTimer = globalThis.setTimeout(() => {
      onlineTimer = null;
      trigger('online');
    }, ONLINE_DEBOUNCE_MS);
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('online', onOnline);
  }

  // Optional periodic check if app stays open longer than throttle interval
  const periodicTimer = globalThis.setInterval(() => {
    trigger('launch');
  }, Math.max(AUTO_UPDATE_CHECK_INTERVAL_MS, 60 * 60 * 1000));

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', onOnline);
    }
    if (onlineTimer !== null) {
      globalThis.clearTimeout(onlineTimer);
    }
    globalThis.clearInterval(periodicTimer);
  };
}
