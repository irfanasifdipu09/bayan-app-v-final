import type { AppSettings } from '../types/schema';
import {
  fetchJsonFromRemote,
  getCacheNamespace,
  getResolvedDataVersionFallback,
  isRemoteConfigured,
  normalizeChecksums,
  normalizeRawTafsirStore,
  normalizeRegistry,
  normalizeSeerahIndex,
  normalizeSeerahTimeline,
  normalizeSurahIndex,
  nsCacheKey,
  padSurah,
  resolveEffectiveDataTag,
} from './dataSource';
import {
  getAllContentCacheKeys,
  getRawTafsirCacheKey,
  isFullOfflineArchiveActive,
  setCachedContent,
  setFullOfflineArchiveActive,
} from './db';
import {
  CORE_HADITH_SLUGS,
  downloadHadithFullEditionRaw,
  resolveExistingCoreHadithSlugs,
} from './hadithService';
import { cacheTwoMonthPrayerSchedule } from './prayerService';

export type OfflineCategoryId = 'quran' | 'tafsir' | 'seerah' | 'hadith' | 'prayer';

export type OfflineCategoryStatus =
  | 'pending'
  | 'active'
  | 'done'
  | 'skipped'
  | 'partial'
  | 'error'
  | 'cancelled';

export interface OfflineCategoryProgress {
  id: OfflineCategoryId;
  label: string;
  done: number;
  total: number;
  bytes: number;
  status: OfflineCategoryStatus;
  detail: string;
  failedCount: number;
}

export interface OfflineSyncSnapshot {
  running: boolean;
  paused: boolean;
  cancelled: boolean;
  persistentStorageGranted: boolean | null;
  totalDone: number;
  totalExpected: number;
  totalBytes: number;
  currentLabel: string;
  dataVersion: string;
  categories: Record<OfflineCategoryId, OfflineCategoryProgress>;
  failedFiles: string[];
  error?: string;
}

export interface OfflineReadinessStatus {
  quranCount: number;
  quranTotal: number;
  rawTafsirCount: number;
  rawTafsirTotal: number;
  fullTafsirMode: boolean;
  seerahReady: boolean;
  seerahEventsExpected: number;
  hadithCount: number;
  hadithTotal: number;
  prayerMonthsCount: number;
  prayerDaysCount: number;
  isFullyReady: boolean;
  isCoreReady: boolean;
  shortLabel: string;
  detailSummary: string;
}

export class OfflineSyncController {
  private abortController = new AbortController();
  private paused = false;
  private resumeWaiters: Array<() => void> = [];

  get signal(): AbortSignal {
    return this.abortController.signal;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  get isCancelled(): boolean {
    return this.abortController.signal.aborted;
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    const waiters = this.resumeWaiters.splice(0);
    waiters.forEach((resolve) => resolve());
  }

  cancel(): void {
    this.abortController.abort();
    if (this.paused) {
      this.resume();
    }
  }

  async waitIfPaused(): Promise<void> {
    while (this.paused && !this.abortController.signal.aborted) {
      await new Promise<void>((resolve) => {
        this.resumeWaiters.push(resolve);
      });
    }
  }
}

function isNonRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : '';
  return (
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('404') ||
    (err instanceof DOMException && err.name === 'AbortError')
  );
}

async function withRetry<T>(
  fn: () => Promise<T>,
  controller: OfflineSyncController,
  maxAttempts = 3
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    await controller.waitIfPaused();
    if (controller.isCancelled) {
      throw new DOMException('Download cancelled by user.', 'AbortError');
    }
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (controller.isCancelled || isNonRetryableError(err) || attempt === maxAttempts) {
        throw err;
      }
      const delay = 550 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 200);
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, delay);
        controller.signal.addEventListener(
          'abort',
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
      });
    }
  }
  throw lastErr;
}

async function runWithConcurrency<T>(
  items: T[],
  concurrency: number,
  controller: OfflineSyncController,
  worker: (item: T) => Promise<void>
): Promise<void> {
  let cursor = 0;
  const count = Math.max(1, Math.min(concurrency, items.length));

  async function next(): Promise<void> {
    while (cursor < items.length) {
      await controller.waitIfPaused();
      if (controller.isCancelled) return;
      const idx = cursor++;
      const item = items[idx];
      await worker(item);
    }
  }

  await Promise.all(Array.from({ length: count }, () => next()));
}

function makeInitialCategories(includeRawTafsirs: boolean): Record<OfflineCategoryId, OfflineCategoryProgress> {
  return {
    quran: {
      id: 'quran',
      label: 'Quran Digests & Word-by-Word',
      done: 0,
      total: 115,
      bytes: 0,
      status: 'pending',
      detail: '114 Surahs + Index (~44 MB)',
      failedCount: 0,
    },
    tafsir: {
      id: 'tafsir',
      label: '10-Book Raw Tafsir Archive',
      done: 0,
      total: includeRawTafsirs ? 115 : 0,
      bytes: 0,
      status: includeRawTafsirs ? 'pending' : 'skipped',
      detail: includeRawTafsirs ? '114 Surahs + Manifest (~164 MB)' : 'Skipped (light sync)',
      failedCount: 0,
    },
    seerah: {
      id: 'seerah',
      label: 'Yasir Qadhi Seerah Timeline',
      done: 0,
      total: 2,
      bytes: 0,
      status: 'pending',
      detail: '310 Events + Index (~1.3 MB)',
      failedCount: 0,
    },
    hadith: {
      id: 'hadith',
      label: 'Hadith Collections (AR · EN · BN)',
      done: 0,
      total: CORE_HADITH_SLUGS.length,
      bytes: 0,
      status: 'pending',
      detail: 'Bukhari, Muslim, Nawawi & 6 core books',
      failedCount: 0,
    },
    prayer: {
      id: 'prayer',
      label: '60-Day Prayer Times & Hijri',
      done: 0,
      total: 2,
      bytes: 0,
      status: 'pending',
      detail: 'Current + next month offline schedule',
      failedCount: 0,
    },
  };
}

export function createInitialSyncSnapshot(includeRawTafsirs: boolean): OfflineSyncSnapshot {
  const categories = makeInitialCategories(includeRawTafsirs);
  const totalExpected = Object.values(categories).reduce((sum, c) => sum + c.total, 0);
  return {
    running: false,
    paused: false,
    cancelled: false,
    persistentStorageGranted: null,
    totalDone: 0,
    totalExpected,
    totalBytes: 0,
    currentLabel: '',
    dataVersion: getResolvedDataVersionFallback(),
    categories,
    failedFiles: [],
  };
}

export async function runCompleteOfflineSync(
  settings: AppSettings,
  options: {
    includeRawTafsirs: boolean;
    controller: OfflineSyncController;
    onProgress: (snap: OfflineSyncSnapshot) => void;
  }
): Promise<OfflineSyncSnapshot> {
  const { includeRawTafsirs, controller, onProgress } = options;

  const categories = makeInitialCategories(includeRawTafsirs);
  const failedFiles: string[] = [];
  let dataVersion = await resolveEffectiveDataTag(settings);
  let persistentStorageGranted: boolean | null = null;
  let currentLabel = 'Requesting durable browser storage…';

  const emit = (overrides?: Partial<OfflineSyncSnapshot>) => {
    const vals = Object.values(categories);
    const totalDone = vals.reduce((sum, c) => sum + c.done, 0);
    const totalExpected = vals.reduce((sum, c) => sum + c.total, 0);
    const totalBytes = vals.reduce((sum, c) => sum + c.bytes, 0);
    onProgress({
      running: !controller.isCancelled,
      paused: controller.isPaused,
      cancelled: controller.isCancelled,
      persistentStorageGranted,
      totalDone,
      totalExpected,
      totalBytes,
      currentLabel,
      dataVersion,
      categories: {
        quran: { ...categories.quran },
        tafsir: { ...categories.tafsir },
        seerah: { ...categories.seerah },
        hadith: { ...categories.hadith },
        prayer: { ...categories.prayer },
      },
      failedFiles: [...failedFiles],
      ...overrides,
    });
  };

  // Request durable storage so browser/OS won't auto-evict IndexedDB
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      persistentStorageGranted = await navigator.storage.persist();
    }
  } catch {
    persistentStorageGranted = null;
  }

  // Note: We allow Hadith + Prayer sync even in Starter mode, while Quran/Tafsir/Seerah require remote source.
  const remoteReady = settings.data_source_mode !== 'starter' && isRemoteConfigured(settings);
  const ns = getCacheNamespace(settings);
  let checksumMap: Record<string, string> = {};

  emit();

  if (remoteReady) {
    // 0. Fetch registry + checksums opportunistically so SHA-256 delta checks stay accurate
    currentLabel = 'Checking manifest & SHA-256 checksums…';
    emit();
    const [regRes, sumRes] = await Promise.allSettled([
      withRetry(() => fetchJsonFromRemote<unknown>('resources/registry.json', settings, undefined, controller.signal), controller, 2),
      withRetry(() => fetchJsonFromRemote<unknown>('resources/checksums.json', settings, undefined, controller.signal), controller, 2),
    ]);

    if (regRes.status === 'fulfilled') {
      const reg = normalizeRegistry(regRes.value.data);
      if (reg.data_version) dataVersion = reg.data_version;
      await setCachedContent(nsCacheKey(settings, 'resources/registry.json'), reg, regRes.value.sha256, false, regRes.value.byteLength);
    }
    if (sumRes.status === 'fulfilled') {
      const sum = normalizeChecksums(sumRes.value.data, dataVersion);
      checksumMap = sum.files ?? {};
      if (sum.data_version) dataVersion = sum.data_version;
      await setCachedContent(nsCacheKey(settings, 'resources/checksums.json'), sum, sumRes.value.sha256, false, sumRes.value.byteLength);
    }

    if (controller.isCancelled) {
      emit({ running: false, cancelled: true, currentLabel: 'Cancelled' });
      return buildFinalSnapshot(categories, failedFiles, dataVersion, persistentStorageGranted, true);
    }

    // 1. QURAN DIGESTS & WORD-BY-WORD (114/114 Surahs + Index)
    categories.quran.status = 'active';
    currentLabel = 'Downloading Quran index…';
    emit();

    let surahNumbers = Array.from({ length: 114 }, (_, i) => i + 1);
    try {
      const idxRes = await withRetry(
        () => fetchJsonFromRemote<unknown>('output/app_surah/index.json', settings, undefined, controller.signal),
        controller
      );
      const normIdx = normalizeSurahIndex(idxRes.data, dataVersion);
      if (normIdx.data_version) dataVersion = normIdx.data_version;
      const list = normIdx.surahs
        .map((s) => Number(s.surah_number))
        .filter((n) => Number.isFinite(n) && n >= 1 && n <= 114);
      if (list.length > 0) surahNumbers = list;
      await setCachedContent(
        nsCacheKey(settings, 'output/app_surah/index.json'),
        normIdx,
        checksumMap['output/app_surah/index.json'] || idxRes.sha256,
        false,
        idxRes.byteLength
      );
      categories.quran.done += 1;
      categories.quran.bytes += idxRes.byteLength;
      categories.quran.total = surahNumbers.length + 1;
      emit();
    } catch (err) {
      if (controller.isCancelled) {
        categories.quran.status = 'cancelled';
        emit({ running: false, cancelled: true, currentLabel: 'Cancelled' });
        return buildFinalSnapshot(categories, failedFiles, dataVersion, persistentStorageGranted, true);
      }
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('401') || msg.includes('403')) {
        categories.quran.status = 'error';
        categories.quran.detail = msg;
        emit({ running: false, error: msg, currentLabel: 'Authentication failed' });
        throw err;
      }
      categories.quran.failedCount += 1;
      failedFiles.push('output/app_surah/index.json');
      emit();
    }

    await runWithConcurrency(surahNumbers, 4, controller, async (num) => {
      const filePath = `output/app_surah/${padSurah(num)}.json`;
      currentLabel = `Quran Surah ${padSurah(num)} / 114`;
      try {
        const res = await withRetry(
          () => fetchJsonFromRemote<unknown>(filePath, settings, undefined, controller.signal),
          controller
        );
        await setCachedContent(
          nsCacheKey(settings, filePath),
          res.data,
          checksumMap[filePath] || res.sha256,
          false,
          res.byteLength
        );
        categories.quran.done += 1;
        categories.quran.bytes += res.byteLength;
        categories.quran.detail = `${Math.max(0, categories.quran.done - 1)}/${surahNumbers.length} Surahs cached`;
      } catch (err) {
        if (!controller.isCancelled) {
          categories.quran.failedCount += 1;
          failedFiles.push(filePath);
          const msg = err instanceof Error ? err.message : '';
          if (msg.includes('401') || msg.includes('403')) {
            controller.cancel();
            emit({ running: false, error: msg, currentLabel: 'Authentication failed' });
          }
        }
      }
      emit();
    });

    categories.quran.status = controller.isCancelled
      ? 'cancelled'
      : categories.quran.failedCount === 0
      ? 'done'
      : categories.quran.done > 0
      ? 'partial'
      : 'error';
    if (categories.quran.status === 'done') {
      categories.quran.detail = `${surahNumbers.length}/${surahNumbers.length} Surahs ready offline`;
    }
    emit();

    // 2. ORIGINAL 10-BOOK VERBATIM TAFSIRS (114/114 Surahs + Manifest)
    if (includeRawTafsirs && !controller.isCancelled) {
      // Disable tiny LRU cap permanently while Full Offline Archive is downloaded!
      setFullOfflineArchiveActive(true);
      categories.tafsir.status = 'active';
      currentLabel = 'Downloading Tafsir manifest…';
      emit();

      try {
        const manRes = await withRetry(
          () => fetchJsonFromRemote<unknown>('output/manifest.json', settings, undefined, controller.signal),
          controller
        );
        await setCachedContent(
          nsCacheKey(settings, 'output/manifest.json'),
          manRes.data,
          checksumMap['output/manifest.json'] || manRes.sha256,
          false,
          manRes.byteLength
        );
        categories.tafsir.done += 1;
        categories.tafsir.bytes += manRes.byteLength;
      } catch {
        if (!controller.isCancelled) {
          categories.tafsir.failedCount += 1;
          failedFiles.push('output/manifest.json');
        }
      }
      emit();

      await runWithConcurrency(surahNumbers, 4, controller, async (num) => {
        const filePath = `output/surah/${padSurah(num)}.json`;
        currentLabel = `10-Book Tafsir ${padSurah(num)} / 114`;
        try {
          const res = await withRetry(
            () => fetchJsonFromRemote<unknown>(filePath, settings, undefined, controller.signal),
            controller
          );
          const normalized = normalizeRawTafsirStore(res.data, num);
          await setCachedContent(
            getRawTafsirCacheKey(num, ns),
            normalized || res.data,
            checksumMap[filePath] || res.sha256,
            false,
            res.byteLength
          );
          categories.tafsir.done += 1;
          categories.tafsir.bytes += res.byteLength;
          categories.tafsir.detail = `${Math.max(0, categories.tafsir.done - 1)}/${surahNumbers.length} Raw Tafsirs cached`;
        } catch {
          if (!controller.isCancelled) {
            categories.tafsir.failedCount += 1;
            failedFiles.push(filePath);
          }
        }
        emit();
      });

      categories.tafsir.status = controller.isCancelled
        ? 'cancelled'
        : categories.tafsir.failedCount === 0
        ? 'done'
        : categories.tafsir.done > 0
        ? 'partial'
        : 'error';
      if (categories.tafsir.status === 'done') {
        categories.tafsir.detail = `${surahNumbers.length}/${surahNumbers.length} Raw Tafsirs pinned (LRU off)`;
      }
      emit();
    }

    // 3. COMPLETE YASIR QADHI SEERAH TIMELINE (310 Events)
    if (!controller.isCancelled) {
      categories.seerah.status = 'active';
      currentLabel = 'Downloading Seerah Timeline (310 events)…';
      emit();

      const seerahTasks: Array<{ path: string; kind: 'index' | 'timeline' }> = [
        { path: 'seerah/seerah_index.json', kind: 'index' },
        { path: 'seerah/seerah_timeline.json', kind: 'timeline' },
      ];

      await runWithConcurrency(seerahTasks, 2, controller, async (task) => {
        try {
          const res = await withRetry(
            () => fetchJsonFromRemote<unknown>(task.path, settings, undefined, controller.signal),
            controller
          );
          const payload =
            task.kind === 'index'
              ? normalizeSeerahIndex(res.data, dataVersion)
              : normalizeSeerahTimeline(res.data, dataVersion);
          await setCachedContent(
            nsCacheKey(settings, task.path),
            payload,
            checksumMap[task.path] || res.sha256,
            false,
            res.byteLength
          );
          categories.seerah.done += 1;
          categories.seerah.bytes += res.byteLength;
          if (task.kind === 'timeline') {
            const evCount = (payload as ReturnType<typeof normalizeSeerahTimeline>).events.length;
            categories.seerah.detail = `${evCount} Seerah events ready offline`;
          }
        } catch {
          if (!controller.isCancelled) {
            categories.seerah.failedCount += 1;
            failedFiles.push(task.path);
          }
        }
        emit();
      });

      categories.seerah.status = controller.isCancelled
        ? 'cancelled'
        : categories.seerah.failedCount === 0
        ? 'done'
        : categories.seerah.done > 0
        ? 'partial'
        : 'error';
      emit();
    }
  } else {
    categories.quran.status = 'skipped';
    categories.quran.detail = 'Connect Proxy or GitHub token to sync 114 Surahs';
    categories.tafsir.status = 'skipped';
    categories.tafsir.detail = 'Connect Proxy or GitHub token to sync Raw Tafsirs';
    categories.seerah.status = 'skipped';
    categories.seerah.detail = 'Connect Proxy or GitHub token to sync 310 events';
    emit();
  }

  // 4. HADITH COLLECTIONS (Arabic + English + Bengali via fawazahmed0/hadith-api)
  if (!controller.isCancelled) {
    categories.hadith.status = 'active';
    currentLabel = 'Checking Hadith catalog (editions.json)…';
    emit();

    let slugsToDownload: string[] = [];
    try {
      slugsToDownload = await withRetry(
        () => resolveExistingCoreHadithSlugs(controller.signal),
        controller
      );
      categories.hadith.total = slugsToDownload.length;
      categories.hadith.detail = `${slugsToDownload.length} AR/EN/BN editions found`;
      emit();
    } catch {
      if (!controller.isCancelled) {
        categories.hadith.failedCount += 1;
        failedFiles.push('hadith:editions.json');
        categories.hadith.status = 'error';
        categories.hadith.detail = 'Unable to fetch Hadith catalog';
        emit();
      }
    }

    if (slugsToDownload.length > 0 && !controller.isCancelled) {
      await runWithConcurrency(slugsToDownload, 4, controller, async (slug) => {
        currentLabel = `Hadith edition · ${slug}`;
        try {
          const res = await withRetry(
            () => downloadHadithFullEditionRaw(slug, controller.signal),
            controller
          );
          categories.hadith.done += 1;
          categories.hadith.bytes += res.byteLength;
          categories.hadith.detail = `${categories.hadith.done}/${slugsToDownload.length} editions cached`;
        } catch {
          if (!controller.isCancelled) {
            categories.hadith.failedCount += 1;
            failedFiles.push(`hadith:${slug}`);
          }
        }
        emit();
      });

      categories.hadith.status = controller.isCancelled
        ? 'cancelled'
        : categories.hadith.failedCount === 0
        ? 'done'
        : categories.hadith.done > 0
        ? 'partial'
        : 'error';
      if (categories.hadith.status === 'done') {
        categories.hadith.detail = `${slugsToDownload.length} editions ready offline`;
      }
      emit();
    }
  }

  // 5. 2-MONTH OFFLINE PRAYER TIMES & HIJRI CALENDAR (60 Days)
  if (!controller.isCancelled) {
    categories.prayer.status = 'active';
    currentLabel = 'Caching 60-day prayer schedule & Hijri calendar…';
    emit();

    try {
      const prayerRes = await withRetry(
        () => cacheTwoMonthPrayerSchedule(settings.prayer, true),
        controller,
        2
      );
      categories.prayer.done = prayerRes.monthsCached;
      categories.prayer.bytes = prayerRes.byteLength;
      categories.prayer.status = 'done';
      categories.prayer.detail = `${prayerRes.totalDays} days cached offline`;
    } catch {
      if (!controller.isCancelled) {
        categories.prayer.failedCount = 1;
        failedFiles.push('aladhan:calendarByCity');
        categories.prayer.status = 'error';
        categories.prayer.detail = 'Could not reach AlAdhan API';
      }
    }
    emit();
  }

  const finalSnap = buildFinalSnapshot(
    categories,
    failedFiles,
    dataVersion,
    persistentStorageGranted,
    controller.isCancelled
  );
  onProgress({
    ...finalSnap,
    running: false,
    currentLabel: controller.isCancelled
      ? 'Download cancelled'
      : failedFiles.length === 0
      ? 'Complete Offline Library ready!'
      : `Completed with ${failedFiles.length} unavailable item(s)`,
  });
  return finalSnap;
}

function buildFinalSnapshot(
  categories: Record<OfflineCategoryId, OfflineCategoryProgress>,
  failedFiles: string[],
  dataVersion: string,
  persistentStorageGranted: boolean | null,
  cancelled: boolean
): OfflineSyncSnapshot {
  const vals = Object.values(categories);
  return {
    running: false,
    paused: false,
    cancelled,
    persistentStorageGranted,
    totalDone: vals.reduce((s, c) => s + c.done, 0),
    totalExpected: vals.reduce((s, c) => s + c.total, 0),
    totalBytes: vals.reduce((s, c) => s + c.bytes, 0),
    currentLabel: '',
    dataVersion,
    categories,
    failedFiles,
  };
}

/**
 * Ultra-fast key-only inspection of IndexedDB `content_cache` to report Offline Readiness
 * without deserializing 200 MB of JSON.
 */
export async function getOfflineReadinessStatus(
  settings: AppSettings
): Promise<OfflineReadinessStatus> {
  const keys = await getAllContentCacheKeys();
  const ns = getCacheNamespace(settings);
  const fullTafsirMode = isFullOfflineArchiveActive();

  const quranPrefix = `${ns}:output/app_surah/`;
  const rawPrefix = `${ns}:raw_tafsir:`;

  const quranNums = new Set<string>();
  const rawNums = new Set<string>();
  const hadithSet = new Set<string>();
  const prayerMonthKeys = new Set<string>();
  let seerahReady = false;

  for (const key of keys) {
    if (key.startsWith(quranPrefix)) {
      const m = key.match(/(\d{3})\.json$/);
      if (m) quranNums.add(m[1]);
    } else if (key.startsWith(rawPrefix)) {
      const m = key.match(/raw_tafsir:(\d{3})$/);
      if (m) rawNums.add(m[1]);
    } else if (key === `${ns}:seerah/seerah_timeline.json`) {
      seerahReady = true;
    } else if (key.startsWith('hadith:full:')) {
      hadithSet.add(key);
    } else if (key.startsWith('prayer_month:')) {
      prayerMonthKeys.add(key);
    }
  }

  const quranCount = quranNums.size;
  const rawTafsirCount = rawNums.size;
  const hadithCount = hadithSet.size;
  const prayerMonthsCount = prayerMonthKeys.size;
  const prayerDaysCount = Math.min(prayerMonthsCount * 30, 90);

  const isCoreReady = quranCount >= 114 && seerahReady;
  const isFullyReady =
    quranCount >= 114 &&
    seerahReady &&
    hadithCount >= 9 &&
    prayerMonthsCount >= 2 &&
    rawTafsirCount >= 114;

  const parts: string[] = [];
  if (isFullyReady) {
    parts.push('Offline Ready ✓');
  } else if (isCoreReady) {
    parts.push('Core Offline Ready ✓');
  } else {
    parts.push('Partial Offline Cache');
  }

  parts.push(`${quranCount}/114 Quran`);
  if (rawTafsirCount > 0 || fullTafsirMode) {
    parts.push(`${rawTafsirCount}/114 Raw Tafsirs`);
  }
  parts.push(seerahReady ? '310/310 Seerah' : 'Seerah pending');
  if (hadithCount > 0) {
    parts.push(`Hadith (${hadithCount})`);
  }
  if (prayerMonthsCount >= 2) {
    parts.push('60-Day Prayer');
  } else if (prayerMonthsCount === 1) {
    parts.push('30-Day Prayer');
  }

  return {
    quranCount,
    quranTotal: 114,
    rawTafsirCount,
    rawTafsirTotal: 114,
    fullTafsirMode,
    seerahReady,
    seerahEventsExpected: 310,
    hadithCount,
    hadithTotal: CORE_HADITH_SLUGS.length,
    prayerMonthsCount,
    prayerDaysCount,
    isFullyReady,
    isCoreReady,
    shortLabel: isFullyReady
      ? 'Offline Ready ✓'
      : isCoreReady
      ? 'Core Offline ✓'
      : quranCount > 0 || hadithCount > 0 || prayerMonthsCount > 0
      ? `Offline: ${quranCount}/114 Quran`
      : 'Online / Starter',
    detailSummary: parts.join(' · '),
  };
}
