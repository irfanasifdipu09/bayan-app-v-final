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
