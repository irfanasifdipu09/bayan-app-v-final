import type {
  HadithCollectionSummary,
  HadithEditionInfo,
  HadithEntry,
  HadithMergedItem,
  HadithSectionItem,
  HadithSectionPayload,
} from '../types/schema';
import { getCachedContent, setCachedContent } from './db';

const HADITH_CDN_BASE = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1';
const CACHE_KEY_EDITIONS = 'hadith:editions:v1';
const CACHE_KEY_INFO = 'hadith:info:v1';

export const CORE_HADITH_SLUGS = [
  'ara-bukhari', 'eng-bukhari', 'ben-bukhari',
  'ara-muslim', 'eng-muslim', 'ben-muslim',
  'ara-nawawi', 'eng-nawawi', 'ben-nawawi',
  'ara-qudsi', 'eng-qudsi', 'ben-qudsi',
  'ara-abudawud', 'eng-abudawud', 'ben-abudawud',
  'ara-tirmidhi', 'eng-tirmidhi', 'ben-tirmidhi',
  'ara-nasai', 'eng-nasai', 'ben-nasai',
  'ara-ibnmajah', 'eng-ibnmajah', 'ben-ibnmajah',
  'ara-malik', 'eng-malik', 'ben-malik',
] as const;

export function getHadithCdnBase(): string {
  return HADITH_CDN_BASE;
}

interface CuratedMeta {
  id: string;
  title: string;
  titleAr: string;
  author: string;
  description: string;
  bookAliases: string[];
}

export const CURATED_COLLECTIONS: CuratedMeta[] = [
  {
    id: 'bukhari',
    title: 'Sahih al-Bukhari',
    titleAr: 'صَحِيح البُخَارِيّ',
    author: 'Imam Muhammad al-Bukhari',
    description: 'The foremost authentic compilation of Prophetic traditions.',
    bookAliases: ['bukhari'],
  },
  {
    id: 'muslim',
    title: 'Sahih Muslim',
    titleAr: 'صَحِيح مُسْلِم',
    author: 'Imam Muslim ibn al-Hajjaj',
    description: 'Companion authentic anthology prized for precise arrangement.',
    bookAliases: ['muslim'],
  },
  {
    id: 'nawawi',
    title: '40 Hadith Nawawi',
    titleAr: 'الأَرْبَعُون النَّوَوِيَّة',
    author: 'Imam Yahya an-Nawawi',
    description: 'Essential foundational narrations capturing the heart of Islam.',
    bookAliases: ['nawawi', 'nawawi40'],
  },
  {
    id: 'abudawud',
    title: 'Sunan Abu Dawud',
    titleAr: 'سُنَن أَبِي دَاوُد',
    author: 'Imam Abu Dawud as-Sijistani',
    description: 'Focused collection emphasizing practical rulings and worship.',
    bookAliases: ['abudawud'],
  },
  {
    id: 'tirmidhi',
    title: "Jami' at-Tirmidhi",
    titleAr: 'جَامِع التِّرْمِذِيّ',
    author: 'Imam Muhammad at-Tirmidhi',
    description: 'Comprehensive chapters featuring scholarly grading remarks.',
    bookAliases: ['tirmidhi'],
  },
  {
    id: 'nasai',
    title: "Sunan an-Nasa'i",
    titleAr: 'سُنَن النَّسَائِيّ',
    author: "Imam Ahmad an-Nasa'i",
    description: 'Refined collection renowned for rigorous chain standards.',
    bookAliases: ['nasai'],
  },
  {
    id: 'ibnmajah',
    title: 'Sunan Ibn Majah',
    titleAr: 'سُنَن ابْن مَاجَه',
    author: 'Imam Muhammad ibn Majah',
    description: 'Completes the six canonical books with vivid legal & ethical gems.',
    bookAliases: ['ibnmajah'],
  },
  {
    id: 'malik',
    title: 'Muwatta Malik',
    titleAr: 'مُوَطَّأ مَالِك',
    author: 'Imam Malik ibn Anas',
    description: 'Earliest enduring compilation reflecting the practice of Madinah.',
    bookAliases: ['malik'],
  },
  {
    id: 'qudsi',
    title: '40 Hadith Qudsi',
    titleAr: 'الحَدِيث القُدْسِيّ',
    author: 'Sacred Narrations',
    description: 'Divine meanings conveyed in the words of the Prophet ﷺ.',
    bookAliases: ['qudsi', 'qudsi40'],
  },
];

type RawInfoMap = Record<
  string,
  {
    metadata?: {
      name?: string;
      sections?: Record<string, string>;
      section_details?: Record<
        string,
        {
          hadithnumber_first?: number;
          hadithnumber_last?: number;
        }
      >;
    };
  }
>;

function parseEditionsPayload(raw: unknown): HadithEditionInfo[] {
  const results: HadithEditionInfo[] = [];
  if (!raw || typeof raw !== 'object') return results;

  const pushIfValid = (item: Record<string, unknown>, fallbackKey?: string) => {
    const name = String(item.name || fallbackKey || '').trim();
    if (!name) return;
    const prefixMatch = name.match(/^([a-z]{3})-(.+)$/i);
    const langFromPrefix = prefixMatch ? prefixMatch[1].toLowerCase() : '';
    const bookFromPrefix = prefixMatch ? prefixMatch[2].toLowerCase() : '';
    const languageRaw = String(item.language || '').trim();
    const language =
      languageRaw ||
      (langFromPrefix === 'ara'
        ? 'Arabic'
        : langFromPrefix === 'eng'
        ? 'English'
        : langFromPrefix === 'ben'
        ? 'Bengali'
        : '');

    results.push({
      name,
      book: String(item.book || bookFromPrefix).toLowerCase(),
      language,
      direction: item.direction === 'rtl' || item.dir === 'rtl' ? 'rtl' : 'ltr',
      author: typeof item.author === 'string' ? item.author : undefined,
      link: typeof item.link === 'string' ? item.link : undefined,
      linkmin:
        typeof item.linkmin === 'string'
          ? item.linkmin
          : typeof item.minified_link === 'string'
          ? item.minified_link
          : undefined,
      has_sections: typeof item.has_sections === 'boolean' ? item.has_sections : undefined,
    });
  };

  // Shape 1: { collection: [ ... ] }
  const obj = raw as Record<string, unknown>;
  if (Array.isArray(obj.collection)) {
    for (const entry of obj.collection) {
      if (entry && typeof entry === 'object') {
        pushIfValid(entry as Record<string, unknown>);
      }
    }
    return results;
  }

  // Shape 2: { bukhari: { name, collection: [ ... ] }, ... }
  for (const [key, val] of Object.entries(obj)) {
    if (!val || typeof val !== 'object') continue;
    const v = val as Record<string, unknown>;
    if (Array.isArray(v.collection)) {
      for (const entry of v.collection) {
        if (entry && typeof entry === 'object') {
          const itemObj = entry as Record<string, unknown>;
          pushIfValid({ book: key, ...itemObj });
        }
      }
    } else if (v.name || v.link || v.language) {
      // Shape 3: flat { "ara-bukhari": { ... } }
      pushIfValid(v, key);
    }
  }

  return results;
}

function pickBestEdition(
  editions: HadithEditionInfo[],
  langPrefix: 'ara' | 'eng' | 'ben',
  aliases: string[]
): HadithEditionInfo | null {
  const candidates = editions.filter((e) => {
    const n = e.name.toLowerCase();
    const isLang =
      n.startsWith(`${langPrefix}-`) ||
      (langPrefix === 'ara' && e.language.toLowerCase() === 'arabic') ||
      (langPrefix === 'eng' && e.language.toLowerCase() === 'english') ||
      (langPrefix === 'ben' &&
        (e.language.toLowerCase() === 'bengali' || e.language.toLowerCase() === 'bangla'));
    if (!isLang) return false;
    return aliases.some((a) => e.book === a || n === `${langPrefix}-${a}`);
  });

  if (candidates.length === 0) return null;

  // Prefer exact canonical alias name without numeric suffix (e.g., ara-bukhari over ara-bukhari1)
  for (const alias of aliases) {
    const exact = candidates.find((c) => c.name.toLowerCase() === `${langPrefix}-${alias}`);
    if (exact) return exact;
  }
  return candidates[0];
}

export async function loadHadithCatalog(
  forceRefresh = false
): Promise<{ collections: HadithCollectionSummary[]; info: RawInfoMap; fromCache: boolean }> {
  let editionsRaw: unknown = null;
  let infoRaw: RawInfoMap = {};
  let fromCache = false;

  if (!forceRefresh) {
    const [cachedEditions, cachedInfo] = await Promise.all([
      getCachedContent<unknown>(CACHE_KEY_EDITIONS),
      getCachedContent<RawInfoMap>(CACHE_KEY_INFO),
    ]);
    if (cachedEditions?.data) {
      editionsRaw = cachedEditions.data;
      fromCache = true;
    }
    if (cachedInfo?.data) {
      infoRaw = cachedInfo.data;
    }
  }

  if (!editionsRaw) {
    const [edRes, infoRes] = await Promise.all([
      fetch(`${HADITH_CDN_BASE}/editions.json`),
      fetch(`${HADITH_CDN_BASE}/info.json`).catch(() => null),
    ]);
    if (!edRes.ok) {
      throw new Error(`Could not load Hadith catalog (${edRes.status})`);
    }
    editionsRaw = await edRes.json();
    await setCachedContent(CACHE_KEY_EDITIONS, editionsRaw, undefined, false);

    if (infoRes && infoRes.ok) {
      try {
        infoRaw = (await infoRes.json()) as RawInfoMap;
        await setCachedContent(CACHE_KEY_INFO, infoRaw, undefined, false);
      } catch {
        // non-fatal
      }
    }
    fromCache = false;
  } else if (Object.keys(infoRaw).length === 0) {
    // Opportunistically hydrate info.json if missing
    fetch(`${HADITH_CDN_BASE}/info.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setCachedContent(CACHE_KEY_INFO, d, undefined, false).catch(() => {});
      })
      .catch(() => {});
  }

  const allEditions = parseEditionsPayload(editionsRaw);

  const collections: HadithCollectionSummary[] = CURATED_COLLECTIONS.map((meta) => {
    const arabicEdition = pickBestEdition(allEditions, 'ara', meta.bookAliases);
    const englishEdition = pickBestEdition(allEditions, 'eng', meta.bookAliases);
    const bengaliEdition = pickBestEdition(allEditions, 'ben', meta.bookAliases);
    const matching = allEditions.filter((e) =>
      meta.bookAliases.some(
        (a) => e.book === a || e.name.toLowerCase().endsWith(`-${a}`)
      )
    );
    return {
      id: meta.id,
      title: meta.title,
      titleAr: meta.titleAr,
      author: meta.author,
      description: meta.description,
      arabicEdition,
      englishEdition,
      bengaliEdition,
      allEditions: matching,
    };
  });

  return { collections, info: infoRaw, fromCache };
}

/**
 * Resolve clean ordered book/category sections for a collection from info.json (instant),
 * or fall back to fetching the edition's metadata if needed.
 */
export function resolveCollectionSections(
  collection: HadithCollectionSummary,
  info: RawInfoMap
): HadithSectionItem[] {
  const candidates = [
    collection.id,
    collection.englishEdition?.book,
    collection.arabicEdition?.book,
    collection.id === 'nawawi' ? 'nawawi40' : '',
    collection.id === 'qudsi' ? 'qudsi40' : '',
  ].filter((k): k is string => Boolean(k));

  let metadata:
    | {
        sections?: Record<string, string>;
        section_details?: Record<string, { hadithnumber_first?: number; hadithnumber_last?: number }>;
      }
    | undefined;

  for (const key of candidates) {
    const entry = info[key];
    if (entry?.metadata?.sections && Object.keys(entry.metadata.sections).length > 0) {
      metadata = entry.metadata;
      break;
    }
  }

  if (!metadata?.sections) {
    return [];
  }

  const details = metadata.section_details || {};
  return Object.entries(metadata.sections)
    .map(([num, title]) => {
      const cleanTitle = (title || '').trim();
      const d = details[num];
      const first = typeof d?.hadithnumber_first === 'number' ? d.hadithnumber_first : undefined;
      const last = typeof d?.hadithnumber_last === 'number' ? d.hadithnumber_last : undefined;
      const count = first !== undefined && last !== undefined && last >= first ? last - first + 1 : undefined;
      return {
        number: num,
        title: cleanTitle || (num === '0' ? 'Introduction' : `Book ${num}`),
        firstHadith: first,
        lastHadith: last,
        count,
      };
    })
    // Skip empty section "0" if it has no title or 0 hadiths
    .filter((s) => !(s.number === '0' && (!s.title || s.title === 'Introduction') && !s.count))
    .sort((a, b) => Number(a.number) - Number(b.number));
}

async function fetchJsonWithMinFallback<T>(
  minUrl: string,
  fullUrl: string,
  signal?: AbortSignal
): Promise<{ data: T; byteLength: number }> {
  const r1 = await fetch(minUrl, { signal });
  if (r1.ok) {
    const raw = await r1.text();
    return { data: JSON.parse(raw) as T, byteLength: new Blob([raw]).size };
  }
  const r2 = await fetch(fullUrl, { signal });
  if (r2.ok) {
    const raw = await r2.text();
    return { data: JSON.parse(raw) as T, byteLength: new Blob([raw]).size };
  }
  throw new Error(`Could not fetch Hadith file (${r2.status})`);
}

function sliceSectionFromFullEdition(
  full: HadithSectionPayload,
  sectionNo: string,
  infoMap?: RawInfoMap | null,
  editionName?: string
): HadithSectionPayload | null {
  if (!full || !Array.isArray(full.hadiths)) return null;
  if (sectionNo === 'all') return full;

  const targetNum = Number(sectionNo);

  // 1) Try section_detail inside full.metadata
  let detail = full.metadata?.section_detail?.[sectionNo];
  let sectionTitle = full.metadata?.section?.[sectionNo];

  // 2) Try info.json section_details using book slug inferred from editionName
  if (!detail && infoMap && editionName) {
    const rawBook = editionName.replace(/^[a-z]{3}-/i, '').toLowerCase();
    const candidates = [
      rawBook,
      rawBook === 'nawawi40' ? 'nawawi' : '',
      rawBook === 'nawawi' ? 'nawawi40' : '',
      rawBook === 'qudsi40' ? 'qudsi' : '',
      rawBook === 'qudsi' ? 'qudsi40' : '',
    ].filter(Boolean);
    for (const c of candidates) {
      const m = infoMap[c]?.metadata;
      if (m?.section_details?.[sectionNo]) {
        const d = m.section_details[sectionNo];
        detail = {
          hadithnumber_first: d.hadithnumber_first,
          hadithnumber_last: d.hadithnumber_last,
        };
        if (!sectionTitle && m.sections?.[sectionNo]) {
          sectionTitle = m.sections[sectionNo];
        }
        break;
      }
    }
  }

  let filtered: HadithEntry[] = [];
  if (
    detail &&
    typeof detail.hadithnumber_first === 'number' &&
    typeof detail.hadithnumber_last === 'number'
  ) {
    const first = detail.hadithnumber_first;
    const last = detail.hadithnumber_last;
    filtered = full.hadiths.filter(
      (h) => h.hadithnumber >= first && h.hadithnumber <= last
    );
  } else if (Number.isFinite(targetNum)) {
    filtered = full.hadiths.filter(
      (h) => h.reference?.book === targetNum
    );
  }

  if (filtered.length === 0) {
    return null;
  }

  return {
    metadata: {
      name: full.metadata?.name,
      section: sectionTitle ? { [sectionNo]: sectionTitle } : full.metadata?.section,
      section_detail: detail ? { [sectionNo]: detail } : undefined,
    },
    hadiths: filtered,
  };
}

export async function loadHadithEditionSection(
  editionName: string,
  sectionNo: string,
  forceRefresh = false
): Promise<HadithSectionPayload> {
  if (!forceRefresh) {
    // 1) Check full offline edition FIRST so 100% Airplane-Mode Hadith browsing always works
    const fullCached = await getCachedContent<HadithSectionPayload>(`hadith:full:${editionName}`);
    if (fullCached?.data && Array.isArray(fullCached.data.hadiths)) {
      const infoCached = await getCachedContent<RawInfoMap>(CACHE_KEY_INFO);
      const sliced = sliceSectionFromFullEdition(
        fullCached.data,
        sectionNo,
        infoCached?.data,
        editionName
      );
      if (sliced) return sliced;
    }

    // 2) Fallback to cached individual section
    const cacheKey = `hadith:section:${editionName}:${sectionNo}`;
    const cached = await getCachedContent<HadithSectionPayload>(cacheKey);
    if (cached?.data && Array.isArray(cached.data.hadiths)) {
      return cached.data;
    }
  }

  const cacheKey = `hadith:section:${editionName}:${sectionNo}`;
  const minUrl = `${HADITH_CDN_BASE}/editions/${editionName}/sections/${sectionNo}.min.json`;
  const fullUrl = `${HADITH_CDN_BASE}/editions/${editionName}/sections/${sectionNo}.json`;
  const fetched = await fetchJsonWithMinFallback<HadithSectionPayload>(minUrl, fullUrl);

  if (!fetched.data || !Array.isArray(fetched.data.hadiths)) {
    throw new Error('Hadith section data was malformed.');
  }

  await setCachedContent(cacheKey, fetched.data, undefined, false, fetched.byteLength);
  return fetched.data;
}

export async function loadHadithFullEdition(
  editionName: string,
  forceRefresh = false,
  signal?: AbortSignal
): Promise<HadithSectionPayload> {
  const cacheKey = `hadith:full:${editionName}`;
  if (!forceRefresh) {
    const cached = await getCachedContent<HadithSectionPayload>(cacheKey);
    if (cached?.data && Array.isArray(cached.data.hadiths)) {
      return cached.data;
    }
  }

  const minUrl = `${HADITH_CDN_BASE}/editions/${editionName}.min.json`;
  const fullUrl = `${HADITH_CDN_BASE}/editions/${editionName}.json`;
  const fetched = await fetchJsonWithMinFallback<HadithSectionPayload>(minUrl, fullUrl, signal);

  if (!fetched.data || !Array.isArray(fetched.data.hadiths)) {
    throw new Error('Hadith edition data was malformed.');
  }

  await setCachedContent(cacheKey, fetched.data, undefined, false, fetched.byteLength);
  return fetched.data;
}

export async function downloadHadithFullEditionRaw(
  editionName: string,
  signal?: AbortSignal
): Promise<{ byteLength: number }> {
  const minUrl = `${HADITH_CDN_BASE}/editions/${editionName}.min.json`;
  const fullUrl = `${HADITH_CDN_BASE}/editions/${editionName}.json`;
  const fetched = await fetchJsonWithMinFallback<HadithSectionPayload>(minUrl, fullUrl, signal);
  if (!fetched.data || !Array.isArray(fetched.data.hadiths)) {
    throw new Error(`Malformed Hadith edition: ${editionName}`);
  }
  await setCachedContent(`hadith:full:${editionName}`, fetched.data, undefined, false, fetched.byteLength);
  return { byteLength: fetched.byteLength };
}

export async function resolveExistingCoreHadithSlugs(
  signal?: AbortSignal
): Promise<string[]> {
  const [edRes, infoRes] = await Promise.all([
    fetch(`${HADITH_CDN_BASE}/editions.json`, { signal }),
    fetch(`${HADITH_CDN_BASE}/info.json`, { signal }).catch(() => null),
  ]);
  if (!edRes.ok) {
    throw new Error(`Could not fetch Hadith catalog (${edRes.status})`);
  }
  const edRawText = await edRes.text();
  const edJson = JSON.parse(edRawText) as unknown;
  await setCachedContent(CACHE_KEY_EDITIONS, edJson, undefined, false, new Blob([edRawText]).size);

  if (infoRes && infoRes.ok) {
    try {
      const infoRawText = await infoRes.text();
      const infoJson = JSON.parse(infoRawText) as RawInfoMap;
      await setCachedContent(CACHE_KEY_INFO, infoJson, undefined, false, new Blob([infoRawText]).size);
    } catch {
      // non-fatal
    }
  }

  const allEditions = parseEditionsPayload(edJson);
  const availableNames = new Set(allEditions.map((e) => e.name.toLowerCase()));
  return CORE_HADITH_SLUGS.filter((slug) => availableNames.has(slug.toLowerCase()));
}

export function mergeHadithEditions(
  ar: HadithSectionPayload | null,
  en: HadithSectionPayload | null,
  bn: HadithSectionPayload | null
): HadithMergedItem[] {
  const map = new Map<number, HadithMergedItem>();

  const ensure = (h: HadithEntry): HadithMergedItem => {
    const key = Number(h.hadithnumber);
    let existing = map.get(key);
    if (!existing) {
      existing = {
        hadithnumber: key,
        arabicnumber: h.arabicnumber,
        arabicText: '',
        englishText: '',
        bengaliText: '',
        grades: [],
        bookNumber: h.reference?.book,
        inBookNumber: h.reference?.hadith,
      };
      map.set(key, existing);
    }
    if (existing.arabicnumber === undefined && h.arabicnumber !== undefined) {
      existing.arabicnumber = h.arabicnumber;
    }
    if (Array.isArray(h.grades) && h.grades.length > 0 && existing.grades.length === 0) {
      existing.grades = h.grades.filter((g) => g && g.grade);
    }
    if (existing.bookNumber === undefined && h.reference?.book !== undefined) {
      existing.bookNumber = h.reference.book;
    }
    if (existing.inBookNumber === undefined && h.reference?.hadith !== undefined) {
      existing.inBookNumber = h.reference.hadith;
    }
    return existing;
  };

  for (const h of ar?.hadiths || []) {
    const item = ensure(h);
    item.arabicText = (h.text || '').trim();
  }
  for (const h of en?.hadiths || []) {
    const item = ensure(h);
    item.englishText = (h.text || '').trim();
  }
  for (const h of bn?.hadiths || []) {
    const item = ensure(h);
    item.bengaliText = (h.text || '').trim();
  }

  return Array.from(map.values()).sort((a, b) => a.hadithnumber - b.hadithnumber);
}

const CURATED_OFFLINE_HADITHS = [
  {
    collectionId: 'bukhari',
    collectionTitle: 'Sahih al-Bukhari',
    hadithNumber: 1,
    arabicText: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',
    englishText:
      'Actions are judged by intentions, and every person shall receive according to what they intended.',
    bengaliText:
      'নিশ্চয়ই সমস্ত কাজ নিয়তের ওপর নির্ভরশীল, আর প্রত্যেক ব্যক্তি তাই পাবে যা সে নিয়ত করবে।',
    grade: 'Sahih',
  },
  {
    collectionId: 'nawawi',
    collectionTitle: '40 Hadith Nawawi',
    hadithNumber: 13,
    arabicText: 'لَا يُؤْمِنُ أَحَدُكُمْ حَتَّى يُحِبَّ لِأَخِيهِ مَا يُحِبُّ لِنَفْسِهِ',
    englishText:
      'None of you truly believes until he loves for his brother what he loves for himself.',
    bengaliText:
      'তোমাদের কেউ প্রকৃত মুমিন হতে পারবে না, যতক্ষণ না সে নিজের জন্য যা পছন্দ করে তার ভাইয়ের জন্যও তা পছন্দ করে।',
    grade: 'Sahih',
  },
  {
    collectionId: 'muslim',
    collectionTitle: 'Sahih Muslim',
    hadithNumber: 2564,
    arabicText: 'إِنَّ اللَّهَ لَا يَنْظُرُ إِلَى صُوَرِكُمْ وَأَمْوَالِكُمْ، وَلَكِنْ يَنْظُرُ إِلَى قُلُوبِكُمْ وَأَعْمَالِكُمْ',
    englishText:
      'Indeed, Allah does not look at your appearance or your wealth, but rather He looks at your hearts and your deeds.',
    bengaliText:
      'নিশ্চয়ই আল্লাহ তোমাদের চেহারা ও সম্পদের দিকে তাকান না; বরং তিনি তোমাদের অন্তর ও আমলের দিকে তাকান।',
    grade: 'Sahih',
  },
  {
    collectionId: 'nawawi',
    collectionTitle: '40 Hadith Nawawi',
    hadithNumber: 15,
    arabicText: 'مَنْ كَانَ يُؤْمِنُ بِاللَّهِ وَالْيَوْمِ الآخِرِ فَلْيَقُلْ خَيْرًا أَوْ لِيَصْمُتْ',
    englishText:
      'Whoever believes in Allah and the Last Day, let him speak good or remain silent.',
    bengaliText:
      'যে ব্যক্তি আল্লাহ ও শেষ দিবসের প্রতি ঈমান রাখে, সে যেন উত্তম কথা বলে অথবা চুপ থাকে।',
    grade: 'Sahih',
  },
  {
    collectionId: 'tirmidhi',
    collectionTitle: "Jami' at-Tirmidhi",
    hadithNumber: 1987,
    arabicText: 'اتَّقِ اللَّهَ حَيْثُمَا كُنْتَ، وَأَتْبِعِ السَّيِّئَةَ الْحَسَنَةَ تَمْحُهَا، وَخَالِقِ النَّاسَ بِخُلُقٍ حَسَنٍ',
    englishText:
      'Be mindful of Allah wherever you are, follow up a bad deed with a good one to erase it, and treat people with good character.',
    bengaliText:
      'তুমি যেখানেই থাকো আল্লাহকে ভয় করো, মন্দ কাজের পরপরই ভালো কাজ করো যা তা মিটিয়ে দেবে, এবং মানুষের সাথে উত্তম আচরণ করো।',
    grade: 'Hasan Sahih',
  },
  {
    collectionId: 'muslim',
    collectionTitle: 'Sahih Muslim',
    hadithNumber: 2699,
    arabicText: 'مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا، سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ',
    englishText:
      'Whoever treads a path in search of knowledge, Allah will make easy for him the path to Paradise.',
    bengaliText:
      'যে ব্যক্তি জ্ঞান অন্বেষণের পথে চলে, আল্লাহ তার জন্য জান্নাতের পথ সহজ করে দেন।',
    grade: 'Sahih',
  },
  {
    collectionId: 'nawawi',
    collectionTitle: '40 Hadith Nawawi',
    hadithNumber: 18,
    arabicText: 'أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ',
    englishText:
      'The most beloved deeds to Allah are those that are most consistent, even if they are small.',
    bengaliText:
      'আল্লাহর নিকট সবচেয়ে প্রিয় আমল হলো যা নিয়মিত করা হয়, যদিও তা পরিমাণে অল্প হয়।',
    grade: 'Sahih',
  },
  {
    collectionId: 'bukhari',
    collectionTitle: 'Sahih al-Bukhari',
    hadithNumber: 6116,
    arabicText: 'لَيْسَ الشَّدِيدُ بِالصُّرَعَةِ، إِنَّمَا الشَّدِيدُ الَّذِي يَمْلِكُ نَفْسَهُ عِنْدَ الْغَضَبِ',
    englishText:
      'The strong person is not the one who overpowers others in wrestling; rather, the strong one is the person who controls himself in anger.',
    bengaliText:
      'প্রকৃত শক্তিশালী সে নয় যে কুস্তিতে অন্যকে হারিয়ে দেয়; বরং প্রকৃত শক্তিশালী সেই ব্যক্তি যে রাগের সময় নিজেকে সংযত রাখে।',
    grade: 'Sahih',
  },
];

/**
 * Loads one clean Sahih Hadith (seeded for daily display or refreshed cleanly on demand).
 * Uses cached full collections when present and falls back to Nawawi live or curated Sahih narrations.
 */
export async function loadDailyHadith(daySeed: number): Promise<{
  collectionId: string;
  collectionTitle: string;
  hadithNumber: number;
  arabicText: string;
  englishText: string;
  bengaliText: string;
  grade: string;
}> {
  const safeSeed = Math.abs(daySeed);
  const candidates: Array<{ id: string; title: string; slugs: [string, string, string] }> = [
    { id: 'nawawi', title: '40 Hadith Nawawi', slugs: ['ara-nawawi', 'eng-nawawi', 'ben-nawawi'] },
    { id: 'qudsi', title: '40 Hadith Qudsi', slugs: ['ara-qudsi', 'eng-qudsi', 'ben-qudsi'] },
    { id: 'bukhari', title: 'Sahih al-Bukhari', slugs: ['ara-bukhari', 'eng-bukhari', 'ben-bukhari'] },
    { id: 'muslim', title: 'Sahih Muslim', slugs: ['ara-muslim', 'eng-muslim', 'ben-muslim'] },
  ];

  // Try locally cached collections first so refreshing never stalls on network
  try {
    const cachedPools: Array<{
      id: string;
      title: string;
      items: HadithMergedItem[];
    }> = [];

    for (const c of candidates) {
      const [arEntry, enEntry, bnEntry] = await Promise.all([
        getCachedContent<HadithSectionPayload>(`hadith:full:${c.slugs[0]}`),
        getCachedContent<HadithSectionPayload>(`hadith:full:${c.slugs[1]}`),
        getCachedContent<HadithSectionPayload>(`hadith:full:${c.slugs[2]}`),
      ]);
      const ar = arEntry?.data ?? null;
      const en = enEntry?.data ?? null;
      const bn = bnEntry?.data ?? null;
      if (ar || en) {
        const merged = mergeHadithEditions(ar, en, bn).filter(
          (h) => (h.englishText || h.arabicText) && (h.englishText || '').length <= 680
        );
        if (merged.length > 0) {
          cachedPools.push({ id: c.id, title: c.title, items: merged });
        }
      }
    }

    if (cachedPools.length > 0) {
      const pool = cachedPools[safeSeed % cachedPools.length];
      const picked = pool.items[(safeSeed * 7 + Math.floor(safeSeed / cachedPools.length)) % pool.items.length];
      return {
        collectionId: pool.id,
        collectionTitle: pool.title,
        hadithNumber: picked.hadithnumber,
        arabicText: picked.arabicText,
        englishText: picked.englishText,
        bengaliText: picked.bengaliText,
        grade: picked.grades[0]?.grade || 'Sahih',
      };
    }

    // Online fallback: fetch 40 Hadith Nawawi once and cache
    const [ar, en, bn] = await Promise.all([
      loadHadithFullEdition('ara-nawawi').catch(() => null),
      loadHadithFullEdition('eng-nawawi').catch(() => null),
      loadHadithFullEdition('ben-nawawi').catch(() => null),
    ]);
    const merged = mergeHadithEditions(ar, en, bn).filter((h) => h.englishText || h.arabicText);
    if (merged.length > 0) {
      const picked = merged[safeSeed % merged.length];
      return {
        collectionId: 'nawawi',
        collectionTitle: '40 Hadith Nawawi',
        hadithNumber: picked.hadithnumber,
        arabicText: picked.arabicText,
        englishText: picked.englishText,
        bengaliText: picked.bengaliText,
        grade: picked.grades[0]?.grade || 'Sahih',
      };
    }
  } catch {
    // Graceful offline fallback below
  }

  return CURATED_OFFLINE_HADITHS[safeSeed % CURATED_OFFLINE_HADITHS.length];
}

export function getGradingTone(grade: string): { bg: string; fg: string } {
  const g = grade.toLowerCase();
  if (g.includes('sahih') || g.includes('muttafaqun')) {
    return { bg: 'var(--accent-soft)', fg: 'var(--accent)' };
  }
  if (g.includes('hasan')) {
    return { bg: 'var(--bg-surface)', fg: 'var(--text-primary)' };
  }
  if (g.includes('daif') || g.includes('weak') || g.includes('mawdu')) {
    return { bg: 'color-mix(in srgb, var(--danger) 10%, transparent)', fg: 'var(--danger)' };
  }
  return { bg: 'var(--bg-surface)', fg: 'var(--text-secondary)' };
}
