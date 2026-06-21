/**
 * Runtime configuration loader.
 *
 * Reads /.config.json (served from the public folder) so the API base URL can
 * be changed without rebuilding the app. Loaded once at start-up.
 */

/** @type {{ apiBaseUrl: string } | null} */
let cached = null;

/**
 * Fetches and caches the front-end configuration.
 *
 * @returns {Promise<{ apiBaseUrl: string }>} The parsed configuration.
 */
export async function loadConfig() {
  if (cached) {
    return cached;
  }
  const res = await fetch('/.config.json', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Could not load /.config.json');
  }
  cached = await res.json();
  return cached;
}

/**
 * Returns the already-loaded configuration.
 *
 * @returns {{ apiBaseUrl: string }} The configuration (throws if not yet loaded).
 */
export function getConfig() {
  if (!cached) {
    throw new Error('Configuration not loaded yet');
  }
  return cached;
}
