/**
 * Central Data Source configuration for Bayan.
 *
 * Points by default to our live Cloudflare Worker proxy so no GitHub token is
 * ever required on any device.
 */
export const DEFAULT_PROXY_URL = 'https://bayan-quran-proxy.asifdipu88.workers.dev';

/**
 * Optional passcode header sent as `X-App-Passcode` when the Worker requires one.
 * Keep blank for public/passcode-less workers.
 */
export const DEFAULT_PROXY_PASSCODE = '';

export const PROXY_PASSCODE_HEADER = 'X-App-Passcode';

/**
 * Current Bayan native/web app version used by the SemVer auto-update checker.
 */
export const CURRENT_APP_VERSION =
  (import.meta.env.VITE_APP_VERSION as string | undefined)?.replace(/^app-v|^v/, '') || '1.0.0';

/**
 * GitHub Releases API endpoint for Bayan app installers (.apk / .exe).
 * 404 or private-repo responses are ignored gracefully.
 */
export const APP_RELEASES_URL =
  'https://api.github.com/repos/irfanasifdipu09/bayan-app-v-final/releases';

/**
 * Fallback data release tag if `/releases` cannot be reached when pinnedTag === 'latest'.
 */
export const DEFAULT_DATA_RELEASE_TAG = 'data-v2.0.0';

/**
 * Throttle interval for automatic launch update checks (6 hours).
 */
export const AUTO_UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
