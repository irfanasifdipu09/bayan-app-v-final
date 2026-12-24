import type { WordMorphology } from '../types/schema';
import { getCachedContent, setCachedContent } from './db';

const QURAN_COM_API = 'https://api.quran.com/api/v4';

export type VerseBengaliWordMap = Record<number, string>;
export type SurahBengaliWordMap = Record<string, VerseBengaliWordMap>;

interface QuranComWordDto {
  position?: number;
  char_type_name?: string;
  text_uthmani?: string;
  text?: string;
  translation?: {
    text?: string | null;
    language_name?: string;
  } | null;
}

interface QuranComVerseDto {
  verse_key?: string;
  words?: QuranComWordDto[];
}

interface QuranComChapterResponse {
  verses?: QuranComVerseDto[];
  pagination?: {
    next_page?: number | null;
  };
}

interface QuranComVerseResponse {
  verse?: QuranComVerseDto;
}

// Fast synchronous in-memory lookup tables
const surahMemoryCache = new Map<number, SurahBengaliWordMap>();
const verseMemoryCache = new Map<string, VerseBengaliWordMap>();
const inFlightSurahs = new Map<number, Promise<SurahBengaliWordMap | null>>();
const inFlightVerses = new Map<string, Promise<VerseBengaliWordMap | null>>();

function padSurah(num: number): string {
  return String(num).padStart(3, '0');
}

function getSurahCacheKey(surahNumber: number): string {
  return `wbw_bn:surah:v1:${padSurah(surahNumber)}`;
}

function getVerseCacheKey(verseKey: string): string {
  return `wbw_bn:verse:v1:${verseKey}`;
}

function extractVerseWordMap(rawWords: QuranComWordDto[] | undefined): VerseBengaliWordMap {
  const map: VerseBengaliWordMap = {};
  if (!Array.isArray(rawWords)) return map;

  let seqIdx = 0;
  for (const w of rawWords) {
    if (!w || typeof w !== 'object') continue;
    // Skip end-of-ayah markers or pause marks so 1-based word position aligns cleanly
    if (w.char_type_name && w.char_type_name !== 'word') continue;
    seqIdx += 1;
    const text = (w.translation?.text || '').trim();
    if (!text) continue;
    // Store both by sequential word index and by API position when available
    map[seqIdx] = text;
    if (typeof w.position === 'number' && w.position > 0 && !map[w.position]) {
      map[w.position] = text;
    }
  }
  return map;
}

export function lookupWordBengaliMeaning(
  verseKey: string | undefined,
  word: WordMorphology,
  wordSeqIndex?: number
): string {
  const inline = (word.meaning_bn || word.gloss_bn || '').trim();
  if (inline) return inline;
  if (!verseKey) return '';

  const surahNum = Number(verseKey.split(':')[0]);
  const surahMap = Number.isFinite(surahNum) ? surahMemoryCache.get(surahNum) : undefined;
  const verseMap = surahMap?.[verseKey] || verseMemoryCache.get(verseKey);
  if (!verseMap) return '';

  if (typeof wordSeqIndex === 'number' && verseMap[wordSeqIndex]) {
    return verseMap[wordSeqIndex];
  }
  if (typeof word.position === 'number' && verseMap[word.position]) {
    return verseMap[word.position];
  }
  return '';
}

export function getCachedSurahBengaliMap(surahNumber: number): SurahBengaliWordMap | null {
  return surahMemoryCache.get(surahNumber) || null;
}

/**
 * Loads Bengali word-by-word meanings for a single verse (cached permanently in IndexedDB).
 */
export async function loadVerseBengaliMeanings(
  verseKey: string
): Promise<VerseBengaliWordMap | null> {
  if (!verseKey) return null;
  const surahNum = Number(verseKey.split(':')[0]);

  if (Number.isFinite(surahNum)) {
    const memSurah = surahMemoryCache.get(surahNum);
    if (memSurah && memSurah[verseKey]) {
      return memSurah[verseKey];
    }
  }

  const memVerse = verseMemoryCache.get(verseKey);
  if (memVerse) return memVerse;

  const existing = inFlightVerses.get(verseKey);
  if (existing) return existing;

  const promise = (async (): Promise<VerseBengaliWordMap | null> => {
    try {
      // Check chapter cache in IndexedDB first
      if (Number.isFinite(surahNum) && surahNum >= 1 && surahNum <= 114) {
        const cachedSurahEntry = await getCachedContent<SurahBengaliWordMap>(
          getSurahCacheKey(surahNum)
        );
        const cachedSurah = cachedSurahEntry?.data;
        if (cachedSurah && cachedSurah[verseKey]) {
          surahMemoryCache.set(surahNum, cachedSurah);
          return cachedSurah[verseKey];
        }
      }

      // Check single-verse cache in IndexedDB
      const cachedVerseEntry = await getCachedContent<VerseBengaliWordMap>(
        getVerseCacheKey(verseKey)
      );
      const cachedVerse = cachedVerseEntry?.data;
      if (cachedVerse && Object.keys(cachedVerse).length > 0) {
        verseMemoryCache.set(verseKey, cachedVerse);
        return cachedVerse;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return null;
      }

      const res = await fetch(
        `${QURAN_COM_API}/verses/by_key/${encodeURIComponent(
          verseKey
        )}?language=bn&words=true&word_fields=text_uthmani,translation`
      );
      if (!res.ok) return null;

      const json = (await res.json()) as QuranComVerseResponse;
      const map = extractVerseWordMap(json.verse?.words);
      if (Object.keys(map).length === 0) return null;

      verseMemoryCache.set(verseKey, map);
      await setCachedContent(
        getVerseCacheKey(verseKey),
        map,
        undefined,
        false,
        new Blob([JSON.stringify(map)]).size
      ).catch(() => {});
      return map;
    } catch {
      return null;
    } finally {
      inFlightVerses.delete(verseKey);
    }
  })();

  inFlightVerses.set(verseKey, promise);
  return promise;
}

/**
 * Prefetches & permanently caches Bengali word-by-word translations for an entire Surah.
 * Silently no-ops if offline or unreachable.
 */
export async function loadSurahBengaliMeanings(
  surahNumber: number
): Promise<SurahBengaliWordMap | null> {
  if (!Number.isFinite(surahNumber) || surahNumber < 1 || surahNumber > 114) {
    return null;
  }

  const mem = surahMemoryCache.get(surahNumber);
  if (mem) return mem;

  const existing = inFlightSurahs.get(surahNumber);
  if (existing) return existing;

  const promise = (async (): Promise<SurahBengaliWordMap | null> => {
    try {
      const cacheKey = getSurahCacheKey(surahNumber);
      const cachedEntry = await getCachedContent<SurahBengaliWordMap>(cacheKey);
      const cached = cachedEntry?.data;
      if (cached && Object.keys(cached).length > 0) {
        surahMemoryCache.set(surahNumber, cached);
        return cached;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return null;
      }

      const fullMap: SurahBengaliWordMap = {};
      let page = 1;
      let hasMore = true;

      while (hasMore && page <= 12) {
        const res = await fetch(
          `${QURAN_COM_API}/verses/by_chapter/${surahNumber}?language=bn&words=true&word_fields=text_uthmani,translation&per_page=50&page=${page}`
        );
        if (!res.ok) break;

        const payload = (await res.json()) as QuranComChapterResponse;
        for (const verse of payload.verses || []) {
          if (!verse.verse_key) continue;
          const vMap = extractVerseWordMap(verse.words);
          if (Object.keys(vMap).length > 0) {
            fullMap[verse.verse_key] = vMap;
            verseMemoryCache.set(verse.verse_key, vMap);
          }
        }

        const nextPage = payload.pagination?.next_page;
        if (nextPage && nextPage > page) {
          page = nextPage;
        } else {
          hasMore = false;
        }
      }

      if (Object.keys(fullMap).length === 0) return null;

      surahMemoryCache.set(surahNumber, fullMap);
      await setCachedContent(
        cacheKey,
        fullMap,
        undefined,
        false,
        new Blob([JSON.stringify(fullMap)]).size
      ).catch(() => {});

      return fullMap;
    } catch {
      return null;
    } finally {
      inFlightSurahs.delete(surahNumber);
    }
  })();

  inFlightSurahs.set(surahNumber, promise);
  return promise;
}
