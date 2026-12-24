/**
 * Dual-Store IndexedDB wrapper.
 * Strictly isolates `user_state` (NEVER wiped during content updates or cache clears)
 * from `content_cache` (offline-first cached indexes, surahs, Seerah timeline, and LRU raw tafsirs).
 */

const DB_NAME = 'quran_seerah_study_db';
const DB_VERSION = 1;

export const STORE_USER_STATE = 'user_state';
export const STORE_CONTENT_CACHE = 'content_cache';

const RAW_TAFSIR_LRU_LIMIT = 15;
const RAW_TAFSIR_PREFIX = 'raw_tafsir:';
const FULL_OFFLINE_ARCHIVE_FLAG_KEY = 'qs_full_offline_archive_v1';

export function isFullOfflineArchiveActive(): boolean {
  try {
    return localStorage.getItem(FULL_OFFLINE_ARCHIVE_FLAG_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setFullOfflineArchiveActive(active: boolean): void {
  try {
    if (active) {
      localStorage.setItem(FULL_OFFLINE_ARCHIVE_FLAG_KEY, 'true');
    } else {
      localStorage.removeItem(FULL_OFFLINE_ARCHIVE_FLAG_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}

export function isRawTafsirCacheKey(key: string): boolean {
  return key.startsWith(RAW_TAFSIR_PREFIX) || key.includes(`:${RAW_TAFSIR_PREFIX}`);
}

interface CacheEntry<T = unknown> {
  key: string;
  data: T;
  hash?: string;
  updated_at: number;
  last_accessed_at: number;
  size_bytes?: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser context.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_USER_STATE)) {
        db.createObjectStore(STORE_USER_STATE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_CONTENT_CACHE)) {
        db.createObjectStore(STORE_CONTENT_CACHE, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });

  return dbPromise;
}

// ---------------------------------------------------------------------------
// STORE 1: user_state (NEVER wiped on content updates or cache clears)
// ---------------------------------------------------------------------------

export async function getUserState<T>(key: string): Promise<T | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_USER_STATE, 'readonly');
      const store = tx.objectStore(STORE_USER_STATE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ? (req.result.value as T) : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Graceful fallback to localStorage if IndexedDB is restricted
    try {
      const raw = localStorage.getItem(`qs_user_${key}`);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
}

export async function setUserState<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_USER_STATE, 'readwrite');
      const store = tx.objectStore(STORE_USER_STATE);
      const req = store.put({ key, value, updated_at: Date.now() });
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      localStorage.setItem(`qs_user_${key}`, JSON.stringify(value));
    } catch {
      // Ignore storage quota issues silently
    }
  }
}

export async function getAllUserStateEntries(): Promise<Record<string, unknown>> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_USER_STATE, 'readonly');
      const store = tx.objectStore(STORE_USER_STATE);
      const req = store.getAll();
      req.onsuccess = () => {
        const result: Record<string, unknown> = {};
        for (const row of req.result || []) {
          result[row.key] = row.value;
        }
        resolve(result);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------------------
// STORE 2: content_cache (Offline-first content + LRU raw tafsirs)
// ---------------------------------------------------------------------------

export async function getCachedContent<T>(key: string): Promise<CacheEntry<T> | null> {
  try {
    const db = await openDB();
    const entry = await new Promise<CacheEntry<T> | null>((resolve, reject) => {
      const tx = db.transaction(STORE_CONTENT_CACHE, 'readonly');
      const store = tx.objectStore(STORE_CONTENT_CACHE);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as CacheEntry<T>) || null);
      req.onerror = () => reject(req.error);
    });

    if (entry && isRawTafsirCacheKey(key)) {
      // Touch LRU timestamp asynchronously
      const now = Date.now();
      entry.last_accessed_at = now;
      setCachedContent(key, entry.data, entry.hash, false).catch(() => {});
    }

    return entry;
  } catch {
    return null;
  }
}

export async function setCachedContent<T>(
  key: string,
  data: T,
  hash?: string,
  enforceLru = true,
  precomputedSizeBytes?: number
): Promise<number> {
  try {
    const db = await openDB();
    let size_bytes = typeof precomputedSizeBytes === 'number' && precomputedSizeBytes >= 0 ? precomputedSizeBytes : 0;
    if (size_bytes === 0 && precomputedSizeBytes === undefined) {
      const serialized = JSON.stringify(data);
      size_bytes = new Blob([serialized]).size;
    }
    const now = Date.now();

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CONTENT_CACHE, 'readwrite');
      const store = tx.objectStore(STORE_CONTENT_CACHE);
      const req = store.put({
        key,
        data,
        hash,
        updated_at: now,
        last_accessed_at: now,
        size_bytes,
      } satisfies CacheEntry<T>);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });

    if (enforceLru && !isFullOfflineArchiveActive() && isRawTafsirCacheKey(key)) {
      await evictOldRawTafsirs(db);
    }
    return size_bytes;
  } catch {
    // Non-fatal in private browsing quota scenarios
    return 0;
  }
}

async function evictOldRawTafsirs(db: IDBDatabase): Promise<void> {
  if (isFullOfflineArchiveActive()) return;

  const entries = await new Promise<CacheEntry[]>((resolve, reject) => {
    const tx = db.transaction(STORE_CONTENT_CACHE, 'readonly');
    const store = tx.objectStore(STORE_CONTENT_CACHE);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as CacheEntry[]) || []);
    req.onerror = () => reject(req.error);
  });

  const rawEntries = entries
    .filter((e) => isRawTafsirCacheKey(e.key))
    .sort((a, b) => b.last_accessed_at - a.last_accessed_at);

  if (rawEntries.length <= RAW_TAFSIR_LRU_LIMIT) return;

  const toDelete = rawEntries.slice(RAW_TAFSIR_LRU_LIMIT);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CONTENT_CACHE, 'readwrite');
    const store = tx.objectStore(STORE_CONTENT_CACHE);
    for (const item of toDelete) {
      store.delete(item.key);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearContentCacheOnly(): Promise<void> {
  try {
    setFullOfflineArchiveActive(false);
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CONTENT_CACHE, 'readwrite');
      const store = tx.objectStore(STORE_CONTENT_CACHE);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore
  }
}

export async function clearCacheByPrefix(prefix: string): Promise<number> {
  try {
    const db = await openDB();
    const entries = await new Promise<CacheEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_CONTENT_CACHE, 'readonly');
      const store = tx.objectStore(STORE_CONTENT_CACHE);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as CacheEntry[]) || []);
      req.onerror = () => reject(req.error);
    });

    const keysToDelete = entries.filter((e) => e.key.startsWith(prefix)).map((e) => e.key);
    if (keysToDelete.length === 0) return 0;

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CONTENT_CACHE, 'readwrite');
      const store = tx.objectStore(STORE_CONTENT_CACHE);
      for (const k of keysToDelete) store.delete(k);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return keysToDelete.length;
  } catch {
    return 0;
  }
}

export async function clearStarterCacheEntries(): Promise<number> {
  try {
    const db = await openDB();
    const entries = await new Promise<CacheEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_CONTENT_CACHE, 'readonly');
      const store = tx.objectStore(STORE_CONTENT_CACHE);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as CacheEntry[]) || []);
      req.onerror = () => reject(req.error);
    });

    const legacyPrefixes = ['starter:', 'raw_tafsir:', 'output/', 'seerah/', 'resources/'];
    const keysToDelete = entries
      .filter((e) => {
        if (legacyPrefixes.some((p) => e.key.startsWith(p))) return true;
        const d = e.data as Record<string, unknown> | null | undefined;
        return Boolean(d && typeof d === 'object' && (d.is_starter_excerpt === true || d.is_starter_preview === true));
      })
      .map((e) => e.key);

    if (keysToDelete.length === 0) return 0;

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CONTENT_CACHE, 'readwrite');
      const store = tx.objectStore(STORE_CONTENT_CACHE);
      for (const k of keysToDelete) store.delete(k);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return keysToDelete.length;
  } catch {
    return 0;
  }
}

export async function deleteCachedContentKey(key: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CONTENT_CACHE, 'readwrite');
      const store = tx.objectStore(STORE_CONTENT_CACHE);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore
  }
}

export async function getAllContentCacheKeys(): Promise<string[]> {
  try {
    const db = await openDB();
    return await new Promise<string[]>((resolve, reject) => {
      const tx = db.transaction(STORE_CONTENT_CACHE, 'readonly');
      const store = tx.objectStore(STORE_CONTENT_CACHE);
      const req = store.getAllKeys();
      req.onsuccess = () =>
        resolve((req.result || []).map((k) => String(k)));
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getContentCacheStats(): Promise<{
  item_count: number;
  raw_tafsir_count: number;
  total_bytes: number;
  hashes: Record<string, string>;
}> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CONTENT_CACHE, 'readonly');
      const store = tx.objectStore(STORE_CONTENT_CACHE);
      const hashes: Record<string, string> = {};
      let total_bytes = 0;
      let raw_tafsir_count = 0;
      let item_count = 0;

      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve({ item_count, raw_tafsir_count, total_bytes, hashes });
          return;
        }
        const e = cursor.value as CacheEntry;
        item_count++;
        total_bytes += e.size_bytes || 0;
        if (isRawTafsirCacheKey(e.key)) raw_tafsir_count++;
        if (e.hash) hashes[e.key] = e.hash;
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return { item_count: 0, raw_tafsir_count: 0, total_bytes: 0, hashes: {} };
  }
}

export async function exportContentCacheSnapshot(): Promise<{
  version: 1;
  kind: 'content_cache_snapshot';
  exported_at: string;
  entry_count: number;
  entries: CacheEntry[];
}> {
  try {
    const db = await openDB();
    const entries = await new Promise<CacheEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_CONTENT_CACHE, 'readonly');
      const store = tx.objectStore(STORE_CONTENT_CACHE);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as CacheEntry[]) || []);
      req.onerror = () => reject(req.error);
    });
    return {
      version: 1,
      kind: 'content_cache_snapshot',
      exported_at: new Date().toISOString(),
      entry_count: entries.length,
      entries,
    };
  } catch {
    return {
      version: 1,
      kind: 'content_cache_snapshot',
      exported_at: new Date().toISOString(),
      entry_count: 0,
      entries: [],
    };
  }
}

export async function importContentCacheSnapshot(
  entries: Array<{
    key: string;
    data: unknown;
    hash?: string;
    updated_at?: number;
    last_accessed_at?: number;
    size_bytes?: number;
  }>
): Promise<number> {
  if (!Array.isArray(entries) || entries.length === 0) return 0;
  try {
    const db = await openDB();
    const now = Date.now();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CONTENT_CACHE, 'readwrite');
      const store = tx.objectStore(STORE_CONTENT_CACHE);
      for (const item of entries) {
        if (!item || typeof item.key !== 'string' || !item.key.trim() || item.data === undefined) {
          continue;
        }
        let size_bytes = typeof item.size_bytes === 'number' ? item.size_bytes : undefined;
        if (size_bytes === undefined) {
          try {
            size_bytes = new Blob([JSON.stringify(item.data)]).size;
          } catch {
            size_bytes = 0;
          }
        }
        store.put({
          key: item.key,
          data: item.data,
          hash: typeof item.hash === 'string' ? item.hash : undefined,
          updated_at: typeof item.updated_at === 'number' ? item.updated_at : now,
          last_accessed_at: typeof item.last_accessed_at === 'number' ? item.last_accessed_at : now,
          size_bytes,
        } satisfies CacheEntry);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return entries.filter((e) => e && typeof e.key === 'string' && e.key.trim() && e.data !== undefined).length;
  } catch {
    return 0;
  }
}

export async function getCachedEntriesByPrefix<T = unknown>(
  prefix: string
): Promise<Array<{ key: string; data: T }>> {
  try {
    const db = await openDB();
    const entries = await new Promise<CacheEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_CONTENT_CACHE, 'readonly');
      const store = tx.objectStore(STORE_CONTENT_CACHE);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as CacheEntry[]) || []);
      req.onerror = () => reject(req.error);
    });
    return entries
      .filter((e) => e.key.startsWith(prefix))
      .map((e) => ({ key: e.key, data: e.data as T }));
  } catch {
    return [];
  }
}

export function getRawTafsirCacheKey(surahNumber: number, namespace?: string): string {
  const base = `${RAW_TAFSIR_PREFIX}${String(surahNumber).padStart(3, '0')}`;
  return namespace ? `${namespace}:${base}` : base;
}
