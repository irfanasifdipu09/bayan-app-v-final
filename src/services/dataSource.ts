import {
  DEFAULT_GITHUB_OWNER,
  DEFAULT_GITHUB_REPO,
  STARTER_CHECKSUMS,
  STARTER_DATA_VERSION,
  STARTER_REGISTRY,
  STARTER_SEERAH_INDEX,
  STARTER_SURAH_INDEX,
} from '../data/starterIndex';
import { STARTER_RAW_TAFSIR } from '../data/starterRawTafsir';
import { STARTER_SEERAH_TIMELINE } from '../data/starterSeerah';
import { STARTER_SURAHS } from '../data/starterSurahs';
import type {
  AppSettings,
  AppSurahData,
  AppUpdateInfo,
  ChecksumsPayload,
  ContentCacheSnapshot,
  DataSourceMode,
  GitHubReleaseInfo,
  RawSurahStore,
  RawTafsirEntry,
  RegistryPayload,
  SeerahEvent,
  SeerahIndexPayload,
  SeerahTimelinePayload,
  SurahIndexItem,
  SurahIndexPayload,
  UpdateCheckResult,
  UserStateSnapshot,
} from '../types/schema';
import {
  clearStarterCacheEntries,
  deleteCachedContentKey,
  getCachedContent,
  getCachedEntriesByPrefix,
  getContentCacheStats,
  getRawTafsirCacheKey,
  isFullOfflineArchiveActive,
  setCachedContent,
} from './db';
import {
  APP_RELEASES_URL,
  AUTO_UPDATE_CHECK_INTERVAL_MS,
  CURRENT_APP_VERSION,
  DEFAULT_DATA_RELEASE_TAG,
  DEFAULT_PROXY_PASSCODE,
  DEFAULT_PROXY_URL,
  PROXY_PASSCODE_HEADER,
} from '../config/dataConfig';
import { inferRevelationType, parseGroupRangeSpan } from '../utils/study';

const GITHUB_TOKEN_KEY = 'qs_local_github_ro_token';
const SOURCE_CONFIG_KEY = 'qs_source_config_v1';
const RESOLVED_LATEST_DATA_TAG_KEY = 'qs_resolved_latest_data_tag_v1';
const LAST_AUTO_UPDATE_CHECK_KEY = 'qs_last_auto_update_check_v1';
const LATEST_TAG_MEMORY_TTL_MS = 5 * 60 * 1000;

export const QUICK_PACK_SURAHS = [1, 18, 36, 96, 108] as const;

export function extractSemVerString(input: string): string {
  return input
    .trim()
    .replace(/^(?:data|app)[-_]?v?/i, '')
    .replace(/^v/i, '');
}

export function compareSemVer(a: string, b: string): number {
  const parse = (val: string): [number, number, number] => {
    const cleaned = extractSemVerString(val);
    const m = cleaned.match(/(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
    if (!m) return [0, 0, 0];
    return [Number(m[1] || 0), Number(m[2] || 0), Number(m[3] || 0)];
  };
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

export function shouldRunAutoUpdateCheck(): boolean {
  try {
    const raw = localStorage.getItem(LAST_AUTO_UPDATE_CHECK_KEY);
    if (!raw) return true;
    const lastTs = Number(raw);
    if (!Number.isFinite(lastTs) || lastTs <= 0) return true;
    return Date.now() - lastTs >= AUTO_UPDATE_CHECK_INTERVAL_MS;
  } catch {
    return true;
  }
}

export function markAutoUpdateChecked(): void {
  try {
    localStorage.setItem(LAST_AUTO_UPDATE_CHECK_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota errors
  }
}

let cachedLatestDataTag: { scopeKey: string; tag: string; resolvedAt: number } | null = null;
let inFlightLatestTagLookup: { scopeKey: string; promise: Promise<string> } | null = null;

function getSourceScopeKey(settings: AppSettings): string {
  if (settings.data_source_mode === 'proxy') {
    return `proxy:${normalizeProxyUrl(settings.proxy_url || DEFAULT_PROXY_URL)}`;
  }
  const owner = (settings.github_owner || '').trim() || DEFAULT_GITHUB_OWNER;
  const repo = (settings.github_repo || '').trim() || DEFAULT_GITHUB_REPO;
  return `github:${owner}/${repo}`;
}

function readPersistedLatestDataTag(): string {
  try {
    const saved = localStorage.getItem(RESOLVED_LATEST_DATA_TAG_KEY)?.trim();
    return saved || DEFAULT_DATA_RELEASE_TAG;
  } catch {
    return DEFAULT_DATA_RELEASE_TAG;
  }
}

function persistLatestDataTag(tag: string): void {
  try {
    localStorage.setItem(RESOLVED_LATEST_DATA_TAG_KEY, tag);
  } catch {
    // Ignore storage issues
  }
}

export function getResolvedDataVersionFallback(settings?: AppSettings): string {
  if (settings) {
    if (settings.data_source_mode === 'starter') {
      return STARTER_DATA_VERSION;
    }
    const pinned = (settings.pinned_release_tag || '').trim();
    if (pinned && pinned !== 'latest' && pinned.toLowerCase() !== 'remote') {
      return pinned;
    }
  }
  return readPersistedLatestDataTag();
}

export function normalizeResolvedDataVersion(
  raw: string | undefined | null,
  settings?: AppSettings
): string {
  const trimmed = (raw || '').trim();
  if (trimmed && trimmed.toLowerCase() !== 'remote') {
    return trimmed;
  }
  return getResolvedDataVersionFallback(settings);
}

function pickDataVersion(raw: unknown, fallbackVersion?: string): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed && trimmed.toLowerCase() !== 'remote') return trimmed;
  }
  if (typeof fallbackVersion === 'string') {
    const trimmedFallback = fallbackVersion.trim();
    if (trimmedFallback && trimmedFallback.toLowerCase() !== 'remote') return trimmedFallback;
  }
  return readPersistedLatestDataTag();
}

/**
 * Dynamically resolves the newest non-draft `data-v*` release tag from `/releases`
 * when `pinned_release_tag === 'latest'`, falling back to `DEFAULT_DATA_RELEASE_TAG`.
 */
export async function resolveLatestDataTag(
  settings: AppSettings,
  forceRefresh = false
): Promise<string> {
  if (settings.data_source_mode === 'starter') {
    return STARTER_DATA_VERSION;
  }
  const scopeKey = getSourceScopeKey(settings);
  if (
    !forceRefresh &&
    cachedLatestDataTag &&
    cachedLatestDataTag.scopeKey === scopeKey &&
    Date.now() - cachedLatestDataTag.resolvedAt < LATEST_TAG_MEMORY_TTL_MS
  ) {
    return cachedLatestDataTag.tag;
  }
  if (!forceRefresh && inFlightLatestTagLookup && inFlightLatestTagLookup.scopeKey === scopeKey) {
    return inFlightLatestTagLookup.promise;
  }

  const promise = (async () => {
    try {
      const releases = await fetchGitHubReleases(settings);
      const dataReleases = releases
        .filter((r) => /^data-v/i.test(r.tag_name))
        .sort((a, b) => {
          const semDiff = compareSemVer(b.tag_name, a.tag_name);
          if (semDiff !== 0) return semDiff;
          return (b.published_at || '').localeCompare(a.published_at || '');
        });

      const resolved = dataReleases[0]?.tag_name || readPersistedLatestDataTag();
      cachedLatestDataTag = { scopeKey, tag: resolved, resolvedAt: Date.now() };
      if (dataReleases[0]?.tag_name) {
        persistLatestDataTag(resolved);
      }
      return resolved;
    } catch {
      const fallback = readPersistedLatestDataTag();
      cachedLatestDataTag = { scopeKey, tag: fallback, resolvedAt: Date.now() };
      return fallback;
    } finally {
      if (inFlightLatestTagLookup?.scopeKey === scopeKey) {
        inFlightLatestTagLookup = null;
      }
    }
  })();

  inFlightLatestTagLookup = { scopeKey, promise };
  return promise;
}

export async function resolveEffectiveDataTag(
  settings: AppSettings,
  tagOverride?: string,
  forceRefresh = false
): Promise<string> {
  if (tagOverride && tagOverride.trim()) {
    return tagOverride.trim();
  }
  const pinned = (settings.pinned_release_tag || 'latest').trim();
  if (pinned && pinned !== 'latest') {
    return pinned;
  }
  return resolveLatestDataTag(settings, forceRefresh);
}

export interface PersistedSourceConfig {
  data_source_mode?: DataSourceMode;
  proxy_url?: string;
  proxy_passcode?: string;
  pinned_release_tag?: string;
  github_owner?: string;
  github_repo?: string;
}

export function readPersistedSourceConfig(): PersistedSourceConfig {
  try {
    const raw = localStorage.getItem(SOURCE_CONFIG_KEY);
    if (!raw) {
      if (DEFAULT_PROXY_URL.trim()) {
        return {
          data_source_mode: 'proxy',
          proxy_url: DEFAULT_PROXY_URL.trim(),
          proxy_passcode: DEFAULT_PROXY_PASSCODE.trim(),
        };
      }
      return {};
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const obj = parsed as Record<string, unknown>;
    const mode = obj.data_source_mode;
    const validMode: DataSourceMode | undefined =
      mode === 'starter' || mode === 'proxy' || mode === 'github' ? mode : undefined;
    const storedProxyUrl = typeof obj.proxy_url === 'string' ? obj.proxy_url : undefined;
    const storedProxyPass = typeof obj.proxy_passcode === 'string' ? obj.proxy_passcode : undefined;

    const defaultProxy = DEFAULT_PROXY_URL.trim();
    const migrationKey = `qs_default_proxy_applied:${defaultProxy}`;
    let needsDefaultProxyMigration = false;
    if (defaultProxy && (!validMode || (validMode === 'starter' && !storedProxyUrl?.trim()))) {
      try {
        if (!localStorage.getItem(migrationKey)) {
          needsDefaultProxyMigration = true;
          localStorage.setItem(migrationKey, '1');
        }
      } catch {
        needsDefaultProxyMigration = !validMode;
      }
    }

    if (needsDefaultProxyMigration || (!validMode && defaultProxy)) {
      return {
        data_source_mode: 'proxy',
        proxy_url: storedProxyUrl?.trim() ? storedProxyUrl : defaultProxy,
        proxy_passcode: storedProxyPass !== undefined ? storedProxyPass : DEFAULT_PROXY_PASSCODE.trim(),
        pinned_release_tag: typeof obj.pinned_release_tag === 'string' ? obj.pinned_release_tag : undefined,
        github_owner: typeof obj.github_owner === 'string' ? obj.github_owner : undefined,
        github_repo: typeof obj.github_repo === 'string' ? obj.github_repo : undefined,
      };
    }

    return {
      data_source_mode: validMode,
      proxy_url: storedProxyUrl?.trim() ? storedProxyUrl : (validMode === 'proxy' ? defaultProxy : storedProxyUrl),
      proxy_passcode: storedProxyPass,
      pinned_release_tag: typeof obj.pinned_release_tag === 'string' ? obj.pinned_release_tag : undefined,
      github_owner: typeof obj.github_owner === 'string' ? obj.github_owner : undefined,
      github_repo: typeof obj.github_repo === 'string' ? obj.github_repo : undefined,
    };
  } catch {
    if (DEFAULT_PROXY_URL.trim()) {
      return {
        data_source_mode: 'proxy',
        proxy_url: DEFAULT_PROXY_URL.trim(),
        proxy_passcode: DEFAULT_PROXY_PASSCODE.trim(),
      };
    }
    return {};
  }
}

export function writePersistedSourceConfig(settings: Pick<
  AppSettings,
  'data_source_mode' | 'proxy_url' | 'proxy_passcode' | 'pinned_release_tag' | 'github_owner' | 'github_repo'
>): void {
  try {
    const payload: PersistedSourceConfig = {
      data_source_mode: settings.data_source_mode,
      proxy_url: settings.proxy_url,
      proxy_passcode: settings.proxy_passcode,
      pinned_release_tag: settings.pinned_release_tag,
      github_owner: settings.github_owner,
      github_repo: settings.github_repo,
    };
    localStorage.setItem(SOURCE_CONFIG_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota issues
  }
}

export function getLocalGitHubToken(): string {
  try {
    return localStorage.getItem(GITHUB_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setLocalGitHubToken(token: string): void {
  try {
    const trimmed = token.trim();
    if (trimmed) {
      localStorage.setItem(GITHUB_TOKEN_KEY, trimmed);
    } else {
      localStorage.removeItem(GITHUB_TOKEN_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}

export function padSurah(num: number): string {
  return String(num).padStart(3, '0');
}

export function getCacheNamespace(settings: AppSettings): string {
  if (settings.data_source_mode === 'starter') {
    return 'starter';
  }
  const tag = (settings.pinned_release_tag || 'latest').trim() || 'latest';
  if (settings.data_source_mode === 'proxy') {
    const base = normalizeProxyUrl(settings.proxy_url || 'unconfigured');
    return `proxy:${base}@${tag}`;
  }
  const owner = (settings.github_owner || '').trim() || DEFAULT_GITHUB_OWNER;
  const repo = (settings.github_repo || '').trim() || DEFAULT_GITHUB_REPO;
  return `github:${owner}/${repo}@${tag}`;
}

export function nsCacheKey(settings: AppSettings, path: string): string {
  return `${getCacheNamespace(settings)}:${path.replace(/^\/+/, '')}`;
}

export async function purgeStarterCache(): Promise<number> {
  return clearStarterCacheEntries();
}

export function normalizeTafsirLanguage(lang?: string): 'en' | 'bn' | 'ar' | 'other' {
  const norm = String(lang ?? '').trim().toLowerCase();
  if (norm === 'en' || norm === 'english' || norm.startsWith('en-')) return 'en';
  if (norm === 'bn' || norm === 'bengali' || norm === 'bangla' || norm.startsWith('bn-')) return 'bn';
  if (norm === 'ar' || norm === 'arabic' || norm.startsWith('ar-')) return 'ar';
  return 'other';
}

function inferLanguageFromSlug(slug: string): 'en' | 'bn' | 'ar' | 'other' {
  const s = slug.toLowerCase();
  if (
    s.startsWith('en-') ||
    s.startsWith('en_') ||
    s.includes('english') ||
    s.includes('wahidi') ||
    s.includes('maarif')
  ) {
    return 'en';
  }
  if (
    s.startsWith('bn-') ||
    s.startsWith('bn_') ||
    s.includes('bengali') ||
    s.includes('bangla') ||
    s.includes('ahsanul') ||
    s.includes('ibn-e-kaseer') ||
    s.includes('ibn_e_kaseer')
  ) {
    return 'bn';
  }
  if (
    s.startsWith('ar-') ||
    s.startsWith('ar_') ||
    s.includes('arabic') ||
    s.includes('qurtubi') ||
    s.includes('irab') ||
    s.includes('muyassar') ||
    s.includes('tahlil') ||
    s.includes('kalimat') ||
    s.includes('asseraj') ||
    s.includes('gharib')
  ) {
    return 'ar';
  }
  return 'other';
}

function humanizeSlug(slug: string): string {
  return slug
    .replace(/^(en|bn|ar)[-_]/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\btafisr\b/i, 'Tafsir')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function normalizeDisplayTier(tier: unknown): RawTafsirEntry['display_tier'] {
  const t = String(tier ?? '').trim().toLowerCase();
  if (t === 'primary' || t === 'tier1' || t === '1') return 'primary';
  if (t === 'reference' || t === 'tertiary' || t === 'tier3' || t === '3') return 'reference';
  return 'secondary';
}

function extractKeyParts(rawKey: string): { slug: string; range?: string } {
  const colonIdx = rawKey.indexOf(':');
  if (colonIdx === -1) return { slug: rawKey };
  return {
    slug: rawKey.slice(0, colonIdx),
    range: rawKey.slice(colonIdx + 1),
  };
}


function coerceRawStoreEntry(
  rawKey: string,
  val: unknown
): { entry: RawTafsirEntry; slug: string; range?: string } | null {
  if (!val) return null;
  const keyParts = extractKeyParts(rawKey);

  if (typeof val === 'string') {
    const text = val.trim();
    if (!text) return null;
    const slug = keyParts.slug || rawKey;
    const lang = inferLanguageFromSlug(slug);
    const normalizedLang: 'en' | 'bn' | 'ar' = lang === 'bn' ? 'bn' : lang === 'ar' ? 'ar' : 'en';
    const name = humanizeSlug(slug) || 'Tafsir Commentary';
    return {
      slug,
      range: keyParts.range,
      entry: {
        id: rawKey,
        source_slug: slug,
        source_name: name,
        short_label: name,
        language: normalizedLang,
        display_tier: 'secondary',
        attribution: name,
        text,
        group_range: keyParts.range,
      },
    };
  }

  if (typeof val !== 'object' || Array.isArray(val)) return null;
  const obj = val as Record<string, unknown>;

  const text = String(obj.text ?? obj.content ?? obj.body ?? obj.excerpt ?? obj.tafsir ?? '').trim();
  if (!text) return null;

  const slug = String(obj.source_slug ?? obj.slug ?? keyParts.slug ?? obj.id ?? obj.source_name ?? rawKey).trim();
  const rawLang = obj.language ?? obj.lang;
  let lang = normalizeTafsirLanguage(typeof rawLang === 'string' ? rawLang : undefined);
  if (lang === 'other') {
    lang = inferLanguageFromSlug(slug);
  }
  const finalLang: 'en' | 'bn' | 'ar' = lang === 'bn' ? 'bn' : lang === 'ar' ? 'ar' : 'en';

  const sourceName = String(
    obj.source_name ?? obj.name ?? obj.edition_name ?? obj.title ?? humanizeSlug(slug)
  ).trim();
  const shortLabel = String(obj.short_label ?? obj.label ?? sourceName).trim();
  const attribution = String(
    obj.attribution ?? obj.author ?? obj.work ?? obj.source ?? sourceName
  ).trim();
  const groupRange =
    typeof obj.group_range === 'string' && obj.group_range.trim()
      ? obj.group_range.trim()
      : typeof obj.verse_range === 'string' && obj.verse_range.trim()
      ? obj.verse_range.trim()
      : typeof obj.range === 'string' && obj.range.trim()
      ? obj.range.trim()
      : keyParts.range;

  return {
    slug,
    range: groupRange,
    entry: {
      id: typeof obj.id === 'string' && obj.id ? obj.id : rawKey,
      source_slug: slug,
      source_name: sourceName,
      short_label: shortLabel,
      language: finalLang,
      display_tier: normalizeDisplayTier(obj.display_tier ?? obj.tier),
      attribution,
      text,
      note: typeof obj.note === 'string' ? obj.note : undefined,
      group_range: groupRange,
    },
  };
}

const RAW_TIER_ORDER: Record<RawTafsirEntry['display_tier'], number> = {
  primary: 1,
  secondary: 2,
  reference: 3,
};

export function resolveRawTafsirEntriesForAyah(
  store: RawSurahStore | null,
  surahNumber: number,
  ayahNumber: number,
  rawExcerptRefs?: string[]
): RawTafsirEntry[] {
  if (!store) return [];
  const verseKey = `${surahNumber}:${ayahNumber}`;
  const deduped = new Map<string, { entry: RawTafsirEntry; span: number; directRef: boolean }>();

  const consider = (entry: RawTafsirEntry, dedupeKey: string, span: number, directRef: boolean) => {
    const existing = deduped.get(dedupeKey);
    if (!existing) {
      deduped.set(dedupeKey, { entry, span, directRef });
      return;
    }
    if (directRef && !existing.directRef) {
      deduped.set(dedupeKey, { entry, span, directRef });
      return;
    }
    if (directRef === existing.directRef && span < existing.span) {
      deduped.set(dedupeKey, { entry, span, directRef });
    }
  };

  const rawStore = store.raw_store && typeof store.raw_store === 'object' ? store.raw_store : {};

  // (a) Resolve explicit ayah.raw_excerpt_refs if present
  if (Array.isArray(rawExcerptRefs) && rawExcerptRefs.length > 0) {
    for (const ref of rawExcerptRefs) {
      if (typeof ref !== 'string' || !ref.trim()) continue;
      const val = rawStore[ref];
      if (val !== undefined) {
        const coerced = coerceRawStoreEntry(ref, val);
        if (coerced) {
          const parsed = parseGroupRangeSpan(coerced.range, surahNumber, ayahNumber);
          consider(coerced.entry, coerced.slug.toLowerCase(), parsed.matches ? parsed.span : 0, true);
        }
      }
    }
  }

  // (b) Scan all raw_store entries whose group_range (field or key) covers (surah, ayah)
  for (const [rawKey, val] of Object.entries(rawStore ?? {})) {
    const coerced = coerceRawStoreEntry(rawKey, val);
    if (!coerced) continue;
    const rangeFromEntry = coerced.range;
    const rangeFromKey = extractKeyParts(rawKey).range;
    const checkEntry = parseGroupRangeSpan(rangeFromEntry, surahNumber, ayahNumber);
    const checkKey = checkEntry.matches ? checkEntry : parseGroupRangeSpan(rangeFromKey, surahNumber, ayahNumber);
    if (checkKey.matches) {
      consider(coerced.entry, coerced.slug.toLowerCase(), checkKey.span, false);
    }
  }

  // (c) Starter preview / entries_by_verse arrays
  const byVerse = store.entries_by_verse?.[verseKey];
  if (Array.isArray(byVerse)) {
    for (const item of byVerse) {
      if (!item || typeof item !== 'object') continue;
      const normLang = normalizeTafsirLanguage(item.language);
      const finalLang: 'en' | 'bn' | 'ar' = normLang === 'bn' ? 'bn' : normLang === 'ar' ? 'ar' : 'en';
      const slug = (item.source_slug || item.id || item.source_name || '').toLowerCase();
      const entry: RawTafsirEntry = {
        ...item,
        language: finalLang,
        display_tier: normalizeDisplayTier(item.display_tier),
      };
      consider(entry, slug, 0, true);
    }
  }

  return Array.from(deduped.values())
    .map((x) => x.entry)
    .sort((a, b) => {
      const tierDiff = RAW_TIER_ORDER[a.display_tier] - RAW_TIER_ORDER[b.display_tier];
      if (tierDiff !== 0) return tierDiff;
      return a.source_name.localeCompare(b.source_name);
    });
}

// ---------------------------------------------------------------------------
// Defensive JSON normalizers (zero null/undefined Object crashes)
// ---------------------------------------------------------------------------

export function extractChecksumsMap(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  const candidate =
    obj.files ?? obj.checksums ?? (obj && typeof obj === 'object' ? obj : {});
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(candidate ?? {})) {
    if (typeof v === 'string' && v.trim().length > 0 && k !== 'data_version' && k !== 'generated_at' && k !== 'schema_version') {
      result[k] = v.trim();
    }
  }
  return result;
}

export function normalizeChecksums(raw: unknown, fallbackVersion = ''): ChecksumsPayload {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    data_version: typeof obj.data_version === 'string' ? obj.data_version : fallbackVersion,
    generated_at: typeof obj.generated_at === 'string' ? obj.generated_at : new Date().toISOString(),
    files: extractChecksumsMap(raw),
  };
}

export function normalizeSurahIndex(raw: unknown, fallbackVersion = ''): SurahIndexPayload {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const rawList = obj.surahs ?? obj.items ?? (Array.isArray(raw) ? raw : []);
  const arr = Array.isArray(rawList) ? rawList : [];

  const surahs: SurahIndexItem[] = arr
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const parsedNum = Number(
        item.surah_number ?? item.number ?? item.surah ?? item.id ?? item.surah_id ?? item.chapter ?? idx + 1
      );
      const surah_number = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : idx + 1;
      const revRaw = String(item.revelation_type ?? item.revelation_place ?? item.place ?? 'Makkan');
      const consensusNoteIdx = String(
        item.revelation_consensus_note ?? item.revelation_type_consensus ?? ''
      );
      const revelation_type = inferRevelationType([consensusNoteIdx], revRaw);
      const seerahCount = Number(item.seerah_link_count ?? item.seerah_events_count ?? 0) || 0;

      return {
        surah_number,
        name_ar: String(item.name_ar ?? item.arabic_name ?? item.arabic ?? ''),
        name_en: String(item.name_en ?? item.english_name ?? item.name ?? `Surah ${surah_number}`),
        name_en_translation: String(
          item.name_en_translation ?? item.translation_en ?? item.translation ?? item.meaning ?? ''
        ),
        revelation_type,
        revelation_consensus_note: String(item.revelation_consensus_note ?? ''),
        ayah_count:
          Number(item.ayah_count ?? item.verses_count ?? item.total_ayahs ?? item.verse_count ?? 0) || 0,
        has_seerah_links: Boolean(item.has_seerah_links ?? seerahCount > 0),
        seerah_link_count: seerahCount,
        is_bundled_in_starter: Boolean(item.is_bundled_in_starter),
      };
    });

  return {
    schema_version: typeof obj.schema_version === 'string' ? obj.schema_version : '1.0',
    data_version: pickDataVersion(obj.data_version, fallbackVersion),
    generated_at: typeof obj.generated_at === 'string' ? obj.generated_at : new Date().toISOString(),
    total_surahs: typeof obj.total_surahs === 'number' ? obj.total_surahs : surahs.length,
    surahs,
  };
}

function parseAyahRangeToLink(
  rawRange: unknown,
  fallbackSurahName = ''
): SeerahEvent['linked_verses'][number] | null {
  if (typeof rawRange === 'string') {
    const cleaned = rawRange.trim().replace(/[–—]/g, '-');
    const match = cleaned.match(/^(\d+):(\d+)(?:-(?:\d+:)?\d+)?$/);
    if (!match) return null;
    const surah_number = Number(match[1]);
    const ayah_number = Number(match[2]);
    if (!Number.isFinite(surah_number) || !Number.isFinite(ayah_number)) return null;
    return {
      verse_key: cleaned,
      surah_number,
      ayah_number,
      surah_name_en: fallbackSurahName || `Surah ${surah_number}`,
      relation_type: 'revealed_here',
    };
  }
  if (rawRange && typeof rawRange === 'object' && !Array.isArray(rawRange)) {
    const obj = rawRange as Record<string, unknown>;
    const key = String(
      obj.verse_range ?? obj.verse_key ?? obj.range ?? obj.ayah_range ?? obj.ref ?? ''
    ).trim();
    const match = key.match(/^(\d+):(\d+)/);
    const surah_number = Number(obj.surah_number ?? obj.surah ?? (match ? match[1] : 0));
    const ayah_number = Number(obj.ayah_number ?? obj.ayah ?? (match ? match[2] : 1));
    if (!surah_number) return null;
    const relRaw = String(obj.relation ?? obj.relation_type ?? obj.type ?? 'revealed_here').toLowerCase();
    const relation_type: SeerahEvent['linked_verses'][number]['relation_type'] =
      relRaw.includes('ref')
        ? 'references_event'
        : relRaw.includes('back') || relRaw.includes('context')
        ? 'background'
        : relRaw.includes('discuss')
        ? 'discussed_in_seerah'
        : 'revealed_here';
    const noteText =
      typeof obj.context_note === 'string' && obj.context_note.trim()
        ? obj.context_note.trim()
        : typeof obj.note === 'string' && obj.note.trim()
        ? obj.note.trim()
        : undefined;
    return {
      verse_key: key || `${surah_number}:${ayah_number}`,
      verse_range: typeof obj.verse_range === 'string' && obj.verse_range.trim() ? obj.verse_range.trim() : undefined,
      surah_number,
      ayah_number: ayah_number > 0 ? ayah_number : 1,
      surah_name_en: String(obj.surah_name_en ?? obj.surah_name ?? fallbackSurahName ?? `Surah ${surah_number}`),
      relation_type,
      note: noteText,
      context_note: noteText,
    };
  }
  return null;
}

export function normalizeSeerahIndex(raw: unknown, fallbackVersion = ''): SeerahIndexPayload {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const rawEras = Array.isArray(obj.eras) ? obj.eras : [];
  const rawEvents = obj.events ?? obj.items ?? (Array.isArray(raw) ? raw : []);
  const eventsCount = Array.isArray(rawEvents) ? rawEvents.length : 0;

  const normalizedEras: SeerahIndexPayload['eras'] = rawEras
    .map((item, idx) => {
      if (typeof item === 'string') {
        const title = item.trim();
        return {
          era_id: title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `era_${idx + 1}`,
          title,
          date_span: '',
          description: '',
          order_index: idx + 1,
        };
      }
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const e = item as Record<string, unknown>;
        const title = String(e.title ?? e.era_label ?? e.era ?? e.name ?? `Era ${idx + 1}`).trim();
        const era_id = String(
          e.era_id ?? e.id ?? title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
        );
        return {
          era_id: era_id || `era_${idx + 1}`,
          title,
          date_span: String(e.date_span ?? e.dates ?? ''),
          description: String(e.description ?? ''),
          order_index: Number(e.order_index ?? e.order ?? idx + 1) || idx + 1,
        };
      }
      return null;
    })
    .filter((e): e is SeerahIndexPayload['eras'][number] => Boolean(e));

  return {
    schema_version: typeof obj.schema_version === 'string' ? obj.schema_version : '1.0',
    data_version: pickDataVersion(obj.data_version, fallbackVersion),
    series_title:
      typeof obj.series_title === 'string' ? obj.series_title : STARTER_SEERAH_INDEX.series_title,
    episode_range:
      typeof obj.episode_range === 'string' ? obj.episode_range : STARTER_SEERAH_INDEX.episode_range,
    total_events:
      typeof obj.total_events === 'number' ? obj.total_events : eventsCount || STARTER_SEERAH_INDEX.total_events,
    revealed_here_count:
      typeof obj.revealed_here_count === 'number' ? obj.revealed_here_count : 0,
    eras: normalizedEras,
  };
}

export function normalizeSeerahTimeline(raw: unknown, fallbackVersion = ''): SeerahTimelinePayload {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const rawEvents = obj.events ?? obj.items ?? (Array.isArray(raw) ? raw : []);
  const arr = Array.isArray(rawEvents) ? rawEvents : [];

  const events: SeerahEvent[] = arr
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((ev, idx) => {
      const eraLabel = String(ev.era_label ?? ev.era ?? ev.phase ?? 'General').trim() || 'General';
      const eraId =
        String(ev.era_id ?? '').trim() ||
        eraLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') ||
        'general';

      const linkedVersesRaw = Array.isArray(ev.linked_verses) ? ev.linked_verses : [];
      const linkedRangesRaw = Array.isArray(ev.linked_ayah_ranges) ? ev.linked_ayah_ranges : [];

      const parsedVerses: SeerahEvent['linked_verses'] = [];
      const seenVerseKeys = new Set<string>();
      for (const candidate of [...linkedVersesRaw, ...linkedRangesRaw]) {
        const link = parseAyahRangeToLink(candidate);
        if (link && !seenVerseKeys.has(link.verse_key)) {
          seenVerseKeys.add(link.verse_key);
          parsedVerses.push(link);
        }
      }

      const linkedAyahRanges: string[] = linkedRangesRaw
        .map((r) =>
          typeof r === 'string'
            ? r.trim()
            : r && typeof r === 'object'
            ? String(
                (r as Record<string, unknown>).verse_range ??
                  (r as Record<string, unknown>).verse_key ??
                  (r as Record<string, unknown>).range ??
                  ''
              ).trim()
            : ''
        )
        .filter(Boolean);

      const episodesRaw = Array.isArray(ev.source_episodes)
        ? ev.source_episodes
        : Array.isArray(ev.episodes)
        ? ev.episodes
        : ev.episode !== undefined
        ? [ev.episode]
        : [];

      const normalizedEpisodes: SeerahEvent['source_episodes'] = episodesRaw
        .map((ep): SeerahEvent['source_episodes'][number] | null => {
          if (typeof ep === 'number' && Number.isFinite(ep)) return ep;
          if (typeof ep === 'string' && ep.trim()) {
            const num = Number(ep.trim());
            if (Number.isFinite(num)) return num;
            return { title: ep.trim() };
          }
          if (ep && typeof ep === 'object' && !Array.isArray(ep)) {
            const o = ep as Record<string, unknown>;
            const epNum = Number(o.episode ?? o.number ?? o.lecture ?? o.ep);
            const title = typeof o.title === 'string' ? o.title.trim() : undefined;
            const sourceUrl =
              typeof o.source_url === 'string' && o.source_url.trim()
                ? o.source_url.trim()
                : typeof o.url === 'string' && o.url.trim()
                ? o.url.trim()
                : undefined;
            if (!Number.isFinite(epNum) && !title && !sourceUrl) return null;
            return {
              ...(Number.isFinite(epNum) ? { episode: epNum } : {}),
              ...(title ? { title } : {}),
              ...(sourceUrl ? { source_url: sourceUrl } : {}),
            };
          }
          return null;
        })
        .filter((x): x is SeerahEvent['source_episodes'][number] => x !== null);

      const pointsRaw = Array.isArray(ev.what_happened_points)
        ? ev.what_happened_points
        : Array.isArray(ev.key_points)
        ? ev.key_points
        : [];

      const peopleRaw = Array.isArray(ev.key_people)
        ? ev.key_people
        : Array.isArray(ev.people)
        ? ev.people
        : [];

      return {
        event_id: String(ev.event_id ?? ev.id ?? `ev_${idx + 1}`),
        era_id: eraId,
        era_label: eraLabel,
        era: eraLabel,
        order_index: Number(ev.order_index ?? ev.order ?? idx + 1) || idx + 1,
        title: String(ev.title ?? ev.title_en ?? ev.name ?? `Event ${idx + 1}`),
        date_hijri_approx: String(ev.date_hijri_approx ?? ev.hijri_approx ?? ev.date_hijri ?? ev.hijri ?? ''),
        date_ce_approx: String(ev.date_ce_approx ?? ev.ce_approx ?? ev.date_ce ?? ev.ce ?? ev.date ?? ''),
        location: String(ev.location ?? ev.place ?? ''),
        summary_en: String(ev.summary_en ?? ev.summary ?? ''),
        summary_bn: String(ev.summary_bn ?? ''),
        what_happened_points: pointsRaw.map(String).filter(Boolean),
        key_people: peopleRaw.map(String).filter(Boolean),
        scholarly_confidence_note: String(ev.scholarly_confidence_note ?? ev.confidence_note ?? ev.note ?? ''),
        source_episodes: normalizedEpisodes,
        linked_verses: parsedVerses,
        linked_ayah_ranges: linkedAyahRanges.length > 0 ? linkedAyahRanges : undefined,
      };
    });

  return {
    data_version: pickDataVersion(obj.data_version, fallbackVersion),
    is_starter_preview: false,
    events,
  };
}

export function normalizeRegistry(raw: unknown): RegistryPayload {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const resources = Array.isArray(obj.resources)
    ? (obj.resources as RegistryPayload['resources'])
    : STARTER_REGISTRY.resources;

  return {
    app_min_version:
      typeof obj.app_min_version === 'string' ? obj.app_min_version : STARTER_REGISTRY.app_min_version,
    data_version: pickDataVersion(obj.data_version),
    released_at:
      typeof obj.released_at === 'string' ? obj.released_at : new Date().toISOString(),
    changelog: typeof obj.changelog === 'string' ? obj.changelog : '',
    total_offline_mb:
      typeof obj.total_offline_mb === 'number' ? obj.total_offline_mb : STARTER_REGISTRY.total_offline_mb,
    resources,
  };
}

async function computeSha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(text);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 5381;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) + hash) ^ text.charCodeAt(i);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function normalizeProxyUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

function encodeRepoPath(path: string): string {
  return path
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

export function isRemoteConfigured(settings: AppSettings): boolean {
  if (settings.data_source_mode === 'proxy') {
    return Boolean(settings.proxy_url?.trim());
  }
  if (settings.data_source_mode === 'github') {
    return Boolean(getLocalGitHubToken().trim());
  }
  return false;
}

function describeHttpError(status: number, path: string, ownerRepo?: string): string {
  if (status === 401) {
    return `Authentication failed (401) for ${path}. Verify your GitHub Read-Only Token or proxy passcode.`;
  }
  if (status === 403) {
    return `Access forbidden (403) for ${path}. Ensure your token has Contents read permission and is not rate-limited.`;
  }
  if (status === 404) {
    return `Not found (404): ${path}${ownerRepo ? ` in ${ownerRepo}` : ''}.`;
  }
  return `Remote request failed (${status}) while loading ${path}.`;
}

export async function fetchJsonFromRemote<T>(
  path: string,
  settings: AppSettings,
  tagOverride?: string,
  signal?: AbortSignal
): Promise<{ data: T; rawText: string; sha256: string; byteLength: number }> {
  const mode = settings.data_source_mode;
  const tag = await resolveEffectiveDataTag(settings, tagOverride);
  const cleanPath = path.replace(/^\/+/, '');

  if (mode === 'proxy') {
    const base = normalizeProxyUrl(settings.proxy_url?.trim() || DEFAULT_PROXY_URL);
    if (!base) {
      throw new Error('Proxy URL is empty. Enter your Cloudflare Worker endpoint in Data Source settings.');
    }
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (settings.proxy_passcode?.trim()) {
      headers[PROXY_PASSCODE_HEADER] = settings.proxy_passcode.trim();
    }
    const query = tag ? `?ref=${encodeURIComponent(tag)}` : '';
    const res = await fetch(`${base}/${cleanPath}${query}`, { headers, signal });
    if (!res.ok) {
      throw new Error(describeHttpError(res.status, cleanPath));
    }
    const rawText = await res.text();
    const byteLength = new Blob([rawText]).size;
    return {
      data: JSON.parse(rawText) as T,
      rawText,
      sha256: await computeSha256Hex(rawText),
      byteLength,
    };
  }

  if (mode === 'github') {
    const owner = (settings.github_owner || '').trim() || DEFAULT_GITHUB_OWNER;
    const repo = (settings.github_repo || '').trim() || DEFAULT_GITHUB_REPO;
    const token = getLocalGitHubToken().trim();
    const refQuery = tag ? `?ref=${encodeURIComponent(tag)}` : '';
    const encodedPath = encodeRepoPath(cleanPath);
    const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}${refQuery}`;

    const headers: Record<string, string> = {
      Accept: 'application/vnd.github.raw+json',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const fetchBlobBySha = async (blobSha: string): Promise<{ parsed: unknown; rawText: string }> => {
      const blobUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${encodeURIComponent(blobSha)}`;
      const blobRes = await fetch(blobUrl, { headers, signal });
      if (!blobRes.ok) {
        throw new Error(describeHttpError(blobRes.status, `git/blobs/${blobSha} (${cleanPath})`, `${owner}/${repo}`));
      }
      const text = await blobRes.text();
      const json = JSON.parse(text) as unknown;
      // Handle base64 JSON envelope if returned instead of raw bytes
      if (
        json &&
        typeof json === 'object' &&
        !Array.isArray(json) &&
        (json as Record<string, unknown>).encoding === 'base64' &&
        typeof (json as Record<string, unknown>).content === 'string'
      ) {
        const b64 = String((json as Record<string, unknown>).content).replace(/\s+/g, '');
        const binary = atob(b64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const decoded = new TextDecoder('utf-8').decode(bytes);
        return { parsed: JSON.parse(decoded) as unknown, rawText: decoded };
      }
      return { parsed: json, rawText: text };
    };

    const res = await fetch(url, { headers, signal });
    if (!res.ok) {
      // GitHub returns 403 with error code "too_large" for files > 1 MB (e.g. seerah_timeline.json 1.25 MB).
      // Automatically resolve its SHA from the parent directory listing and fetch via git/blobs/{sha}.
      if (res.status === 403) {
        const errBody = await res.clone().text().catch(() => '');
        if (errBody.includes('too_large') || errBody.includes('too large')) {
          const slashIdx = cleanPath.lastIndexOf('/');
          const parentDir = slashIdx > -1 ? cleanPath.slice(0, slashIdx) : '';
          const fileName = slashIdx > -1 ? cleanPath.slice(slashIdx + 1) : cleanPath;
          const dirUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${parentDir ? encodeRepoPath(parentDir) : ''}${refQuery}`;
          const dirRes = await fetch(dirUrl, {
            headers: {
              Accept: 'application/vnd.github+json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            signal,
          });
          if (dirRes.ok) {
            const listing = (await dirRes.json()) as unknown;
            if (Array.isArray(listing)) {
              const match = listing.find(
                (item): item is Record<string, unknown> =>
                  Boolean(item && typeof item === 'object' && (item as Record<string, unknown>).name === fileName)
              );
              if (match && typeof match.sha === 'string') {
                const blob = await fetchBlobBySha(match.sha);
                return {
                  data: blob.parsed as T,
                  rawText: blob.rawText,
                  sha256: await computeSha256Hex(blob.rawText),
                  byteLength: new Blob([blob.rawText]).size,
                };
              }
            }
          }
        }
      }
      throw new Error(describeHttpError(res.status, cleanPath, `${owner}/${repo}`));
    }

    let rawText = await res.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new Error(`Invalid JSON received for ${cleanPath}.`);
    }

    // Automatic Git Blobs fallback if GitHub returned a metadata envelope (e.g. file > 1 MB raw limit)
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      typeof (parsed as Record<string, unknown>).sha === 'string' &&
      ((parsed as Record<string, unknown>).type === 'file' ||
        (parsed as Record<string, unknown>).encoding === 'none' ||
        (typeof (parsed as Record<string, unknown>).git_url === 'string' &&
          ((parsed as Record<string, unknown>).content === '' ||
            (parsed as Record<string, unknown>).content === undefined)))
    ) {
      const blob = await fetchBlobBySha(String((parsed as Record<string, unknown>).sha));
      rawText = blob.rawText;
      parsed = blob.parsed;
    }

    return {
      data: parsed as T,
      rawText,
      sha256: await computeSha256Hex(rawText),
      byteLength: new Blob([rawText]).size,
    };
  }

  throw new Error(
    'Connect a Proxy URL or Read-Only GitHub Token in Data Source above to download all 114 surahs.'
  );
}

// ---------------------------------------------------------------------------
// Data Loading API (Offline-first: content_cache -> remote -> starter fallback)
// ---------------------------------------------------------------------------

export async function testDataSourceConnection(settings: AppSettings): Promise<{
  ok: boolean;
  dataVersion?: string;
  surahCount?: number;
  error?: string;
  sourceLabel: string;
}> {
  if (settings.data_source_mode === 'starter') {
    return {
      ok: true,
      dataVersion: STARTER_DATA_VERSION,
      surahCount: STARTER_SURAH_INDEX.surahs.length,
      sourceLabel: 'Starter Preview',
    };
  }

  const owner = (settings.github_owner || '').trim() || DEFAULT_GITHUB_OWNER;
  const repo = (settings.github_repo || '').trim() || DEFAULT_GITHUB_REPO;
  const sourceLabel =
    settings.data_source_mode === 'proxy'
      ? 'Private Proxy'
      : `${owner}/${repo}`;

  try {
    const remote = await fetchJsonFromRemote<unknown>('output/app_surah/index.json', settings);
    const normalized = normalizeSurahIndex(remote.data);
    await setCachedContent(nsCacheKey(settings, 'output/app_surah/index.json'), normalized, remote.sha256);
    return {
      ok: true,
      dataVersion: normalized.data_version,
      surahCount: normalized.surahs.length,
      sourceLabel,
    };
  } catch (err) {
    return {
      ok: false,
      sourceLabel,
      error: err instanceof Error ? err.message : 'Unable to connect to remote repository.',
    };
  }
}

export async function loadSurahIndex(settings: AppSettings): Promise<{
  payload: SurahIndexPayload;
  source: 'starter' | 'cache' | 'remote';
}> {
  if (settings.data_source_mode !== 'starter') {
    const cacheKey = nsCacheKey(settings, 'output/app_surah/index.json');
    const cached = await getCachedContent<unknown>(cacheKey);
    if (cached?.data) {
      return { payload: normalizeSurahIndex(cached.data), source: 'cache' };
    }
    try {
      const remote = await fetchJsonFromRemote<unknown>('output/app_surah/index.json', settings);
      const normalized = normalizeSurahIndex(remote.data);
      await setCachedContent(cacheKey, normalized, remote.sha256);
      return { payload: normalized, source: 'remote' };
    } catch {
      return { payload: STARTER_SURAH_INDEX, source: 'starter' };
    }
  }
  return { payload: STARTER_SURAH_INDEX, source: 'starter' };
}

function normalizeSurahData(raw: unknown, fallbackSurahNumber: number): AppSurahData | null {
  if (!raw || typeof raw !== 'object') return null;
  const top = Array.isArray(raw) ? ({ verses: raw } as Record<string, unknown>) : (raw as Record<string, unknown>);
  const nested =
    top.surah && typeof top.surah === 'object' && !Array.isArray(top.surah)
      ? (top.surah as Record<string, unknown>)
      : top.data && typeof top.data === 'object' && !Array.isArray(top.data)
      ? (top.data as Record<string, unknown>)
      : top;

  const surahNum = Number(nested.surah_number ?? top.surah_number ?? fallbackSurahNumber) || fallbackSurahNumber;
  const rawVersesCandidate =
    nested.verses ??
    nested.ayahs ??
    nested.ayat ??
    top.verses ??
    top.ayahs ??
    top.ayat ??
    [];

  let rawVersesArr: unknown[] = [];
  if (Array.isArray(rawVersesCandidate)) {
    rawVersesArr = rawVersesCandidate;
  } else if (rawVersesCandidate && typeof rawVersesCandidate === 'object') {
    rawVersesArr = Object.entries(rawVersesCandidate as Record<string, unknown>).map(([k, v]) => {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        return { verse_key: k, ...(v as Record<string, unknown>) };
      }
      return { verse_key: k, text_uthmani: typeof v === 'string' ? v : '' };
    });
  }

  const verses = rawVersesArr
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((v, idx) => {
      const keyStr = typeof v.verse_key === 'string' ? v.verse_key : `${surahNum}:${idx + 1}`;
      const parsedAyahFromKey = Number(keyStr.split(':')[1]);
      const ayah_number =
        Number(v.ayah_number ?? v.number ?? v.ayah ?? (Number.isFinite(parsedAyahFromKey) ? parsedAyahFromKey : idx + 1)) ||
        idx + 1;

      const rawWords = Array.isArray(v.words) ? v.words : [];
      const words = rawWords
        .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
        .map((w, wIdx) => {
          const meaningEn = String(
            w.meaning_en ?? w.gloss_en ?? w.translation ?? w.meaning ?? w.en ?? ''
          ).trim();
          const meaningBn = String(
            w.meaning_bn ?? w.gloss_bn ?? w.translation_bn ?? w.meaningBn ?? w.bn ?? ''
          ).trim();
          const rootStr =
            typeof w.root === 'string' && w.root.trim()
              ? w.root.trim()
              : typeof w.root_ar === 'string' && w.root_ar.trim()
              ? w.root_ar.trim()
              : null;
          const grammarNote = String(
            w.grammar_note ?? w.morphology ?? w.grammar ?? w.pos ?? ''
          ).trim();
          return {
            position: Number(w.position ?? wIdx + 1) || wIdx + 1,
            arabic: String(w.arabic ?? w.text ?? w.word ?? ''),
            transliteration: String(w.transliteration ?? w.translit ?? ''),
            gloss_en: meaningEn,
            meaning_en: meaningEn,
            gloss_bn: meaningBn || undefined,
            meaning_bn: meaningBn || undefined,
            root_ar: rootStr,
            root: rootStr,
            morphology: grammarNote,
            grammar_note: grammarNote,
          };
        });

      const rawLinks = Array.isArray(v.seerah_links) ? v.seerah_links : [];
      const seerah_links = rawLinks
        .filter((l): l is Record<string, unknown> => Boolean(l && typeof l === 'object'))
        .map((l) => {
          const rel = String(l.relation_type ?? l.relation ?? l.type ?? 'discussed_in_seerah').toLowerCase();
          const relation_type: AppSurahData['verses'][number]['seerah_links'][number]['relation_type'] =
            rel.includes('revealed')
              ? 'revealed_here'
              : rel.includes('ref')
              ? 'references_event'
              : rel.includes('back') || rel.includes('context')
              ? 'background'
              : 'discussed_in_seerah';
          const dateApprox =
            typeof l.date_approx === 'string' && l.date_approx.trim()
              ? l.date_approx.trim()
              : typeof l.hijri_approx === 'string' && l.hijri_approx.trim()
              ? l.hijri_approx.trim()
              : typeof l.date_hijri_approx === 'string' && l.date_hijri_approx.trim()
              ? l.date_hijri_approx.trim()
              : undefined;
          const contextNote =
            typeof l.context_note === 'string' && l.context_note.trim()
              ? l.context_note.trim()
              : typeof l.note === 'string' && l.note.trim()
              ? l.note.trim()
              : undefined;
          return {
            event_id: String(l.event_id ?? l.id ?? ''),
            title: String(l.title ?? l.event_title ?? 'Seerah Event'),
            era_label: String(l.era_label ?? l.era ?? ''),
            relation_type,
            date_approx: dateApprox,
            context_note: contextNote,
          };
        })
        .filter((l) => l.event_id.length > 0);

      const enObj = v.translation_en ?? v.english ?? v.en ?? v.translation ?? '';
      const bnObj = v.translation_bn ?? v.bengali ?? v.bn ?? '';

      const rawRefsCandidate = v.raw_excerpt_refs ?? v.raw_refs ?? v.excerpt_refs;
      const raw_excerpt_refs = Array.isArray(rawRefsCandidate)
        ? rawRefsCandidate.filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
        : undefined;

      const arabicText = String(
        v.arabic_uthmani ?? v.arabic ?? v.text_uthmani ?? v.text_ar ?? v.text ?? ''
      );

      const sections =
        v.sections && typeof v.sections === 'object' && !Array.isArray(v.sections)
          ? (v.sections as Record<string, unknown>)
          : undefined;

      return {
        ayah_number,
        verse_key: typeof v.verse_key === 'string' ? v.verse_key : `${surahNum}:${ayah_number}`,
        arabic_uthmani: arabicText,
        arabic: typeof v.arabic === 'string' && v.arabic ? v.arabic : arabicText,
        text_uthmani: arabicText,
        translation_en: typeof enObj === 'string' ? enObj : String((enObj as Record<string, unknown>)?.text ?? ''),
        translation_bn: typeof bnObj === 'string' ? bnObj : String((bnObj as Record<string, unknown>)?.text ?? ''),
        tafseer_group_range: typeof v.tafseer_group_range === 'string' ? v.tafseer_group_range : undefined,
        raw_excerpt_refs,
        sections,
        words,
        seerah_links,
      };
    });

  const rawSurahIntro = nested.surah_intro ?? top.surah_intro;
  const surahIntroMeta =
    rawSurahIntro && typeof rawSurahIntro === 'object' && !Array.isArray(rawSurahIntro)
      ? (rawSurahIntro as Record<string, unknown>)
      : undefined;

  const rawIntro = nested.surah_intro_digest ?? top.surah_intro_digest ?? surahIntroMeta?.digest;
  const introObj =
    rawIntro && typeof rawIntro === 'object' && !Array.isArray(rawIntro)
      ? (rawIntro as Record<string, unknown>)
      : {};
  const introSummary =
    typeof rawIntro === 'string'
      ? rawIntro.trim()
      : String(introObj.summary ?? introObj.overview ?? introObj.digest ?? introObj.text ?? introObj.content ?? '').trim();

  const introHistorical = String(
    introObj.historical_context ?? introObj.revelation_context ?? surahIntroMeta?.historical_context ?? ''
  ).trim();
  const introRevelationNote = String(
    introObj.revelation_note ?? introObj.revelation_type_consensus ?? surahIntroMeta?.revelation_note ?? ''
  ).trim();

  const consensusNote = String(
    nested.revelation_consensus_note ??
      surahIntroMeta?.revelation_type_consensus ??
      top.revelation_consensus_note ??
      (top.surah_intro && typeof top.surah_intro === 'object'
        ? (top.surah_intro as Record<string, unknown>).revelation_type_consensus
        : undefined) ??
      ''
  ).trim();

  const rawMetaCandidate =
    nested.surah_metadata ?? top.surah_metadata ?? nested.metadata ?? top.metadata;
  const surahMeta =
    rawMetaCandidate && typeof rawMetaCandidate === 'object' && !Array.isArray(rawMetaCandidate)
      ? (rawMetaCandidate as Record<string, unknown>)
      : undefined;

  const translatedObj =
    surahMeta?.translated_name && typeof surahMeta.translated_name === 'object'
      ? (surahMeta.translated_name as Record<string, unknown>)
      : nested.translated_name && typeof nested.translated_name === 'object'
      ? (nested.translated_name as Record<string, unknown>)
      : undefined;

  const revRaw = String(
    surahMeta?.revelation_type ?? nested.revelation_type ?? top.revelation_type ?? 'Makkan'
  );
  const revelation_type = inferRevelationType(
    [
      typeof surahIntroMeta?.revelation_type_consensus === 'string'
        ? surahIntroMeta.revelation_type_consensus
        : undefined,
      consensusNote,
      introRevelationNote,
      introSummary,
    ],
    revRaw
  );

  const ayah_digests =
    nested.ayah_digests && typeof nested.ayah_digests === 'object' && !Array.isArray(nested.ayah_digests)
      ? (nested.ayah_digests as AppSurahData['ayah_digests'])
      : top.ayah_digests && typeof top.ayah_digests === 'object' && !Array.isArray(top.ayah_digests)
      ? (top.ayah_digests as AppSurahData['ayah_digests'])
      : {};

  const group_digests =
    nested.group_digests && typeof nested.group_digests === 'object' && !Array.isArray(nested.group_digests)
      ? (nested.group_digests as AppSurahData['group_digests'])
      : top.group_digests && typeof top.group_digests === 'object' && !Array.isArray(top.group_digests)
      ? (top.group_digests as AppSurahData['group_digests'])
      : {};

  const rawStoreEmbedded =
    nested.raw_store && typeof nested.raw_store === 'object' && !Array.isArray(nested.raw_store)
      ? (nested.raw_store as Record<string, unknown>)
      : top.raw_store && typeof top.raw_store === 'object' && !Array.isArray(top.raw_store)
      ? (top.raw_store as Record<string, unknown>)
      : undefined;

  const resolvedNameAr = String(
    surahMeta?.name_ar ??
      surahMeta?.name_arabic ??
      nested.name_ar ??
      nested.name_arabic ??
      top.name_ar ??
      top.name_arabic ??
      ''
  ).trim();

  const resolvedNameEn = String(
    surahMeta?.name_en ??
      surahMeta?.name_simple ??
      surahMeta?.name_transliterated ??
      nested.name_en ??
      nested.name_simple ??
      top.name_en ??
      top.name_simple ??
      ''
  ).trim();

  const resolvedNameTranslation = String(
    surahMeta?.name_en_translation ??
      surahMeta?.translation_en ??
      surahMeta?.meaning_en ??
      translatedObj?.name ??
      nested.name_en_translation ??
      nested.translation_en ??
      top.name_en_translation ??
      top.translation_en ??
      ''
  ).trim();

  return {
    surah_number: surahNum,
    name_ar: resolvedNameAr,
    name_en: resolvedNameEn || `Surah ${surahNum}`,
    name_en_translation: resolvedNameTranslation,
    revelation_type,
    revelation_consensus_note: consensusNote,
    ayah_count:
      Number(surahMeta?.ayah_count ?? surahMeta?.verses_count ?? nested.ayah_count ?? top.ayah_count ?? verses.length) ||
      verses.length,
    bismillah_header:
      typeof nested.bismillah_header === 'boolean'
        ? nested.bismillah_header
        : surahNum !== 1 && surahNum !== 9,
    surah_metadata: surahMeta
      ? {
          ...surahMeta,
          name_ar: resolvedNameAr || undefined,
          name_en: resolvedNameEn || undefined,
          name_en_translation: resolvedNameTranslation || undefined,
        }
      : undefined,
    surah_intro: surahIntroMeta
      ? {
          ...surahIntroMeta,
          revelation_type_consensus:
            typeof surahIntroMeta.revelation_type_consensus === 'string'
              ? surahIntroMeta.revelation_type_consensus
              : consensusNote || undefined,
        }
      : consensusNote
      ? { revelation_type_consensus: consensusNote }
      : undefined,
    surah_intro_digest: {
      summary: introSummary,
      themes: Array.isArray(introObj.themes) ? introObj.themes.map(String) : [],
      historical_context: introHistorical,
      revelation_note: introRevelationNote,
      sources: Array.isArray(introObj.sources) ? (introObj.sources as AppSurahData['surah_intro_digest']['sources']) : [],
    },
    verses,
    ayah_digests,
    group_digests,
    raw_store: rawStoreEmbedded,
  };
}

export function normalizeRawTafsirStore(raw: unknown, fallbackSurahNumber: number): RawSurahStore | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const entries_by_verse: RawSurahStore['entries_by_verse'] = {};
  const raw_store: Record<string, unknown> = {};

  if (obj.entries_by_verse && typeof obj.entries_by_verse === 'object' && !Array.isArray(obj.entries_by_verse)) {
    for (const [verseKey, val] of Object.entries(obj.entries_by_verse as Record<string, unknown>)) {
      if (Array.isArray(val)) {
        entries_by_verse[verseKey] = val as RawSurahStore['entries_by_verse'][string];
      }
    }
  }

  if (obj.raw_store && typeof obj.raw_store === 'object' && !Array.isArray(obj.raw_store)) {
    for (const [k, v] of Object.entries(obj.raw_store as Record<string, unknown>)) {
      if (v !== undefined && v !== null) {
        raw_store[k] = v;
      }
    }
  } else if (Object.keys(entries_by_verse ?? {}).length === 0) {
    // Handle flat dictionary keyed by "{slug}:{group_range}" or nested raw wrapper
    for (const [k, v] of Object.entries(obj ?? {})) {
      if (k.includes(':') && v && (typeof v === 'object' || typeof v === 'string')) {
        if (Array.isArray(v)) {
          entries_by_verse[k] = v as RawSurahStore['entries_by_verse'][string];
        } else {
          raw_store[k] = v;
        }
      }
    }
  }

  return {
    surah_number: Number(obj.surah_number ?? fallbackSurahNumber) || fallbackSurahNumber,
    verse_range_note: typeof obj.verse_range_note === 'string' ? obj.verse_range_note : undefined,
    is_starter_excerpt: Boolean(obj.is_starter_excerpt),
    entries_by_verse,
    raw_store: Object.keys(raw_store ?? {}).length > 0 ? raw_store : undefined,
  };
}

export async function loadSurah(
  surahNumber: number,
  settings: AppSettings
): Promise<{ data: AppSurahData | null; source: 'starter' | 'cache' | 'remote'; error?: string }> {
  const path = `output/app_surah/${padSurah(surahNumber)}.json`;
  const cacheKey = nsCacheKey(settings, path);

  if (settings.data_source_mode !== 'starter') {
    let staleCached: AppSurahData | null = null;
    const cached = await getCachedContent<unknown>(cacheKey);
    if (cached?.data) {
      const normalized = normalizeSurahData(cached.data, surahNumber);
      const firstVerseArabic = normalized?.verses?.[0]
        ? (normalized.verses[0].arabic_uthmani ?? normalized.verses[0].arabic ?? normalized.verses[0].text_uthmani ?? '').trim()
        : '';
      if (normalized && normalized.verses.length > 0 && firstVerseArabic.length > 0) {
        return { data: normalized, source: 'cache' };
      }
      // Remember stale entry as offline fallback, but re-fetch from remote to restore missing arabic_uthmani/digests
      if (normalized && normalized.verses.length > 0) {
        staleCached = normalized;
      }
    }
    try {
      const remote = await fetchJsonFromRemote<unknown>(path, settings);
      const normalized = normalizeSurahData(remote.data, surahNumber);
      if (normalized && normalized.verses.length > 0) {
        // Store the raw JSON so future normalizer upgrades apply automatically without re-fetching
        await setCachedContent(cacheKey, remote.data, remote.sha256);
        return { data: normalized, source: 'remote' };
      }
      return {
        data: staleCached,
        source: 'remote',
        error: `Surah ${surahNumber} loaded from remote source, but no verses array was found in the JSON.`,
      };
    } catch (err) {
      if (staleCached) {
        return {
          data: staleCached,
          source: 'cache',
          error: err instanceof Error ? err.message : undefined,
        };
      }
      if (STARTER_SURAHS[surahNumber]) {
        return {
          data: STARTER_SURAHS[surahNumber],
          source: 'starter',
          error: err instanceof Error ? err.message : undefined,
        };
      }
      return {
        data: null,
        source: 'remote',
        error: err instanceof Error ? err.message : 'Unable to load surah.',
      };
    }
  }

  return {
    data: STARTER_SURAHS[surahNumber] || null,
    source: 'starter',
    error: STARTER_SURAHS[surahNumber]
      ? undefined
      : `Surah ${surahNumber} is not bundled in the Starter Preview. Connect your GitHub data repo in Settings.`,
  };
}

/**
 * Returns all currently cached Surahs for fast client-side global search
 * (never triggers any network requests).
 */
export async function loadAllCachedSurahs(settings: AppSettings): Promise<AppSurahData[]> {
  if (settings.data_source_mode === 'starter') {
    return Object.values(STARTER_SURAHS).sort((a, b) => a.surah_number - b.surah_number);
  }
  const prefix = `${getCacheNamespace(settings)}:output/app_surah/`;
  const rows = await getCachedEntriesByPrefix<unknown>(prefix);
  const results: AppSurahData[] = [];
  for (const row of rows) {
    if (row.key.endsWith('/index.json')) continue;
    const match = row.key.match(/(\d{3})\.json$/);
    const num = match ? Number(match[1]) : 0;
    if (!num) continue;
    const normalized = normalizeSurahData(row.data, num);
    if (normalized && normalized.verses.length > 0) {
      results.push(normalized);
    }
  }
  return results.sort((a, b) => a.surah_number - b.surah_number);
}

export async function loadRawTafsir(
  surahNumber: number,
  settings: AppSettings
): Promise<{ data: RawSurahStore | null; source: 'starter' | 'cache' | 'remote'; error?: string }> {
  const namespace = getCacheNamespace(settings);
  const cacheKey = getRawTafsirCacheKey(surahNumber, namespace);
  const path = `output/surah/${padSurah(surahNumber)}.json`;

  if (settings.data_source_mode !== 'starter') {
    const cached = await getCachedContent<unknown>(cacheKey);
    if (cached?.data) {
      const normalized = normalizeRawTafsirStore(cached.data, surahNumber);
      if (normalized && !normalized.is_starter_excerpt) {
        return { data: normalized, source: 'cache' };
      }
      // Purge any accidental starter entry cached under remote namespace
      await deleteCachedContentKey(cacheKey);
    }

    try {
      const remote = await fetchJsonFromRemote<unknown>(path, settings);
      const normalized = normalizeRawTafsirStore(remote.data, surahNumber);
      if (!normalized) {
        return {
          data: null,
          source: 'remote',
          error: `Received empty or unrecognized JSON format from ${path}.`,
        };
      }
      await setCachedContent(cacheKey, normalized, remote.sha256, !isFullOfflineArchiveActive(), remote.byteLength);
      return { data: normalized, source: 'remote' };
    } catch (err) {
      // NEVER silently fall back to Starter Preview when in GitHub or Proxy mode
      return {
        data: null,
        source: 'remote',
        error: err instanceof Error ? err.message : `Unable to fetch ${path}.`,
      };
    }
  }

  return {
    data: STARTER_RAW_TAFSIR[surahNumber] || null,
    source: 'starter',
  };
}

/**
 * Reads already-cached content directly from IndexedDB with ZERO network calls.
 * Used during startup hydration so cached Surahs and indexes render instantaneously.
 */
export async function readCachedContentSnapshot(
  settings: AppSettings,
  surahNumber: number
): Promise<{
  surahIndex: SurahIndexPayload | null;
  seerahIndex: SeerahIndexPayload | null;
  seerahTimeline: SeerahTimelinePayload | null;
  registry: RegistryPayload | null;
  surah: AppSurahData | null;
}> {
  if (settings.data_source_mode === 'starter') {
    return {
      surahIndex: STARTER_SURAH_INDEX,
      seerahIndex: STARTER_SEERAH_INDEX,
      seerahTimeline: STARTER_SEERAH_TIMELINE,
      registry: STARTER_REGISTRY,
      surah: STARTER_SURAHS[surahNumber] || null,
    };
  }

  const [idxEntry, seerahIdxEntry, seerahTlEntry, regEntry, surahEntry] = await Promise.all([
    getCachedContent<unknown>(nsCacheKey(settings, 'output/app_surah/index.json')),
    getCachedContent<unknown>(nsCacheKey(settings, 'seerah/seerah_index.json')),
    getCachedContent<unknown>(nsCacheKey(settings, 'seerah/seerah_timeline.json')),
    getCachedContent<unknown>(nsCacheKey(settings, 'resources/registry.json')),
    getCachedContent<unknown>(nsCacheKey(settings, `output/app_surah/${padSurah(surahNumber)}.json`)),
  ]);

  const surah = surahEntry?.data ? normalizeSurahData(surahEntry.data, surahNumber) : null;

  return {
    surahIndex: idxEntry?.data ? normalizeSurahIndex(idxEntry.data) : null,
    seerahIndex: seerahIdxEntry?.data ? normalizeSeerahIndex(seerahIdxEntry.data) : null,
    seerahTimeline: seerahTlEntry?.data ? normalizeSeerahTimeline(seerahTlEntry.data) : null,
    registry: regEntry?.data ? normalizeRegistry(regEntry.data) : null,
    surah: surah && surah.verses.length > 0 ? surah : null,
  };
}

export async function loadSeerahIndex(settings: AppSettings): Promise<{
  index: SeerahIndexPayload;
  source: 'starter' | 'cache' | 'remote';
}> {
  if (settings.data_source_mode !== 'starter') {
    const idxKey = nsCacheKey(settings, 'seerah/seerah_index.json');
    const cachedIdx = await getCachedContent<unknown>(idxKey);
    if (cachedIdx?.data) {
      return { index: normalizeSeerahIndex(cachedIdx.data), source: 'cache' };
    }
    try {
      const idxRes = await fetchJsonFromRemote<unknown>('seerah/seerah_index.json', settings);
      const index = normalizeSeerahIndex(idxRes.data);
      await setCachedContent(idxKey, index, idxRes.sha256);
      return { index, source: 'remote' };
    } catch {
      return { index: STARTER_SEERAH_INDEX, source: 'starter' };
    }
  }
  return { index: STARTER_SEERAH_INDEX, source: 'starter' };
}

export async function loadSeerahTimeline(settings: AppSettings): Promise<{
  timeline: SeerahTimelinePayload;
  source: 'starter' | 'cache' | 'remote';
  error?: string;
}> {
  if (settings.data_source_mode !== 'starter') {
    const tlKey = nsCacheKey(settings, 'seerah/seerah_timeline.json');
    const cachedTl = await getCachedContent<unknown>(tlKey);
    if (cachedTl?.data) {
      return { timeline: normalizeSeerahTimeline(cachedTl.data), source: 'cache' };
    }
    try {
      const tlRes = await fetchJsonFromRemote<unknown>('seerah/seerah_timeline.json', settings);
      const timeline = normalizeSeerahTimeline(tlRes.data);
      await setCachedContent(tlKey, timeline, tlRes.sha256);
      return { timeline, source: 'remote' };
    } catch (err) {
      return {
        timeline: STARTER_SEERAH_TIMELINE,
        source: 'starter',
        error: err instanceof Error ? err.message : 'Unable to fetch Seerah timeline.',
      };
    }
  }
  return { timeline: STARTER_SEERAH_TIMELINE, source: 'starter' };
}

export async function loadSeerahData(settings: AppSettings): Promise<{
  index: SeerahIndexPayload;
  timeline: SeerahTimelinePayload;
  source: 'starter' | 'cache' | 'remote';
}> {
  const [idxRes, tlRes] = await Promise.all([
    loadSeerahIndex(settings),
    loadSeerahTimeline(settings),
  ]);
  return {
    index: idxRes.index,
    timeline: tlRes.timeline,
    source:
      idxRes.source === 'remote' || tlRes.source === 'remote'
        ? 'remote'
        : idxRes.source === 'cache' || tlRes.source === 'cache'
        ? 'cache'
        : 'starter',
  };
}

export async function loadRegistry(settings: AppSettings): Promise<RegistryPayload> {
  if (settings.data_source_mode !== 'starter') {
    const cached = await getCachedContent<unknown>(nsCacheKey(settings, 'resources/registry.json'));
    if (cached?.data) return normalizeRegistry(cached.data);
  }
  return STARTER_REGISTRY;
}

// ---------------------------------------------------------------------------
// Releases, Update Check, Delta Sync & Full Offline Download
// ---------------------------------------------------------------------------

export async function fetchGitHubReleases(settings: AppSettings): Promise<GitHubReleaseInfo[]> {
  if (settings.data_source_mode === 'starter') {
    return [
      {
        tag_name: STARTER_DATA_VERSION,
        name: 'Starter Preview Bundle',
        published_at: '2026-01-15T00:00:00Z',
        body: 'Includes Surahs 001, 093, 096, and 108 plus 9 chronological Seerah anchor events.',
        kind: 'data',
      },
    ];
  }

  try {
    const owner = (settings.github_owner || '').trim() || DEFAULT_GITHUB_OWNER;
    const repo = (settings.github_repo || '').trim() || DEFAULT_GITHUB_REPO;
    const token = getLocalGitHubToken().trim();

    const headers: Record<string, string> = { Accept: 'application/vnd.github+json' };
    if (settings.data_source_mode === 'github' && token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const endpoint =
      settings.data_source_mode === 'proxy'
        ? `${normalizeProxyUrl(settings.proxy_url?.trim() || DEFAULT_PROXY_URL)}/releases`
        : `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases?per_page=20`;

    if (settings.data_source_mode === 'proxy' && settings.proxy_passcode?.trim()) {
      headers[PROXY_PASSCODE_HEADER] = settings.proxy_passcode.trim();
    }

    const res = await fetch(endpoint, { headers });
    if (!res.ok) {
      return [];
    }

    const raw = (await res.json()) as unknown;
    if (!Array.isArray(raw)) {
      return [];
    }

    return raw
      .filter(
        (r): r is Record<string, unknown> =>
          Boolean(
            r &&
              typeof r === 'object' &&
              typeof (r as Record<string, unknown>).tag_name === 'string' &&
              (r as Record<string, unknown>).draft !== true
          )
      )
      .map((r) => {
        const tag = String(r.tag_name);
        return {
          tag_name: tag,
          name: typeof r.name === 'string' && r.name ? r.name : tag,
          published_at: typeof r.published_at === 'string' ? r.published_at : '',
          body: typeof r.body === 'string' ? r.body : '',
          kind: tag.startsWith('data-') ? 'data' : tag.startsWith('app-') ? 'app' : 'other',
        };
      });
  } catch {
    return [];
  }
}

function detectAppPlatform(): AppUpdateInfo['platform'] {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('android')) return 'android';
  if (ua.includes('windows') || ua.includes('win32') || ua.includes('win64')) return 'windows';
  return 'other';
}

/**
 * Checks GitHub Releases (`APP_RELEASES_URL`) for a newer non-draft `app-v*` release
 * (SemVer > CURRENT_APP_VERSION). Gracefully ignores 404 or offline errors.
 */
export async function fetchAppUpdateInfo(): Promise<AppUpdateInfo | null> {
  if (!APP_RELEASES_URL.trim()) return null;
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? window.setTimeout(() => controller.abort(), 9000) : null;
    const res = await fetch(APP_RELEASES_URL, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller?.signal,
    }).finally(() => {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    });

    if (!res.ok) {
      throw new Error(`GitHub releases API error (${res.status} ${res.statusText})`);
    }

    const raw = (await res.json()) as unknown;
    if (!Array.isArray(raw)) return null;

    const releases = raw
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object' && typeof (r as Record<string, unknown>).tag_name === 'string'))
      .sort((a, b) => compareSemVer(String(b.tag_name || '0.0.0'), String(a.tag_name || '0.0.0')));

    const newest = releases[0];
    if (!newest) return null;

    const tagName = String(newest.tag_name).trim();
    const isNewer = compareSemVer(tagName, CURRENT_APP_VERSION) > 0 || /dev-latest/i.test(tagName);

    const rawAssets = Array.isArray(newest.assets) ? newest.assets : [];
    const assets = rawAssets.filter(
      (a): a is Record<string, unknown> =>
        Boolean(a && typeof a === 'object' && typeof (a as Record<string, unknown>).browser_download_url === 'string')
    );

    const findAsset = (extList: string[]) =>
      assets.find((a) => {
        const name = String(a.name ?? '').toLowerCase();
        return extList.some((ext) => name.endsWith(ext));
      });

    const apkAsset = findAsset(['.apk']);
    const winAsset = findAsset(['.exe']) || findAsset(['.msi']);

    const htmlUrl =
      typeof newest.html_url === 'string' && newest.html_url
        ? newest.html_url
        : 'https://github.com/irfanasifdipu09/bayan-app-v-final/releases';

    return {
      tag_name: tagName,
      version: extractSemVerString(tagName) || CURRENT_APP_VERSION,
      name: typeof newest.name === 'string' && newest.name ? newest.name : tagName,
      body: typeof newest.body === 'string' ? newest.body.trim() : '',
      published_at: typeof newest.published_at === 'string' ? newest.published_at : '',
      html_url: htmlUrl,
      download_url: apkAsset ? String(apkAsset.browser_download_url) : winAsset ? String(winAsset.browser_download_url) : htmlUrl,
      asset_name: apkAsset && typeof apkAsset.name === 'string' ? apkAsset.name : winAsset && typeof winAsset.name === 'string' ? winAsset.name : undefined,
      android_download_url: apkAsset ? String(apkAsset.browser_download_url) : undefined,
      windows_download_url: winAsset ? String(winAsset.browser_download_url) : undefined,
      android_asset_name: apkAsset && typeof apkAsset.name === 'string' ? apkAsset.name : undefined,
      windows_asset_name: winAsset && typeof winAsset.name === 'string' ? winAsset.name : undefined,
      android_asset_size: apkAsset && typeof apkAsset.size === 'number' ? apkAsset.size : undefined,
      windows_asset_size: winAsset && typeof winAsset.size === 'number' ? winAsset.size : undefined,
      platform: detectAppPlatform(),
      is_newer: isNewer,
    };
  } catch (err) {
    throw err instanceof Error ? err : new Error('Unable to reach GitHub releases.');
  }
}

export async function checkForUpdates(
  settings: AppSettings,
  currentDataVersion: string,
  forceTagRefresh = true
): Promise<UpdateCheckResult> {
  const checked_at = new Date().toISOString();

  if (settings.data_source_mode === 'starter') {
    return {
      checked_at,
      current_data_version: STARTER_DATA_VERSION,
      latest_data_version: STARTER_DATA_VERSION,
      changelog: STARTER_REGISTRY.changelog,
      changed_files: [],
      new_files: [],
      up_to_date: true,
      releases: [
        {
          tag_name: STARTER_DATA_VERSION,
          name: 'Built-in Starter Preview',
          published_at: '2026-01-15T00:00:00Z',
          body: 'Switch to GitHub Token or Private Proxy mode above to check live releases and download all 114 surahs.',
          kind: 'data',
        },
      ],
      registry: STARTER_REGISTRY,
      checksums: STARTER_CHECKSUMS,
      source_label: 'Built-in Starter Preview',
    };
  }

  if (!isRemoteConfigured(settings)) {
    return {
      checked_at,
      current_data_version: currentDataVersion,
      latest_data_version: currentDataVersion,
      changelog: '',
      changed_files: [],
      new_files: [],
      up_to_date: false,
      releases: [],
      source_label: settings.data_source_mode,
      error:
        'Connect a Proxy URL or Read-Only GitHub Token in Data Source above to check for updates and download all 114 surahs.',
    };
  }

  try {
    const [releases, resolvedTag] = await Promise.all([
      fetchGitHubReleases(settings),
      resolveEffectiveDataTag(settings, undefined, forceTagRefresh),
    ]);

    const [regOutcome, sumOutcome, cacheStats] = await Promise.all([
      fetchJsonFromRemote<unknown>('resources/registry.json', settings, resolvedTag)
        .then((r) => ({ ok: true as const, res: r }))
        .catch((err) => ({ ok: false as const, error: err instanceof Error ? err.message : 'Failed to load registry.json' })),
      fetchJsonFromRemote<unknown>('resources/checksums.json', settings, resolvedTag)
        .then((r) => ({ ok: true as const, res: r }))
        .catch((err) => ({ ok: false as const, error: err instanceof Error ? err.message : 'Failed to load checksums.json' })),
      getContentCacheStats(),
    ]);

    if (!regOutcome.ok && !sumOutcome.ok) {
      throw new Error(sumOutcome.error || regOutcome.error || 'Could not reach remote repository.');
    }

    const registry = regOutcome.ok ? normalizeRegistry(regOutcome.res.data) : STARTER_REGISTRY;
    const checksums = sumOutcome.ok
      ? normalizeChecksums(sumOutcome.res.data, registry.data_version || resolvedTag)
      : { data_version: registry.data_version || resolvedTag, generated_at: checked_at, files: {} };

    const changed_files: string[] = [];
    const new_files: string[] = [];
    const safeHashes = cacheStats?.hashes ?? {};

    const ns = getCacheNamespace(settings);
    for (const [filePath, remoteHash] of Object.entries(checksums.files ?? {})) {
      const rawSurahMatch = filePath.match(/^output\/surah\/(\d{3})\.json$/);
      const localHash =
        safeHashes[nsCacheKey(settings, filePath)] ||
        (rawSurahMatch ? safeHashes[getRawTafsirCacheKey(Number(rawSurahMatch[1]), ns)] : undefined);
      if (!localHash) {
        new_files.push(filePath);
      } else if (localHash !== remoteHash) {
        changed_files.push(filePath);
      }
    }

    const latestAppRelease = releases.find((r) => r.kind === 'app');

    return {
      checked_at,
      current_data_version: currentDataVersion,
      latest_data_version: registry.data_version || checksums.data_version || resolvedTag || currentDataVersion,
      latest_app_tag: latestAppRelease?.tag_name,
      resolved_data_tag: resolvedTag,
      changelog: registry.changelog || '',
      changed_files,
      new_files,
      up_to_date: sumOutcome.ok ? changed_files.length === 0 && new_files.length === 0 : false,
      releases,
      registry,
      checksums,
      source_label:
        settings.data_source_mode === 'proxy'
          ? 'Private Proxy Endpoint'
          : `${settings.github_owner || DEFAULT_GITHUB_OWNER}/${settings.github_repo || DEFAULT_GITHUB_REPO}`,
      error: !sumOutcome.ok
        ? `Checksums manifest unavailable (${sumOutcome.error}). You can still run Download All for Offline to fetch Surahs 1–114.`
        : undefined,
    };
  } catch (err) {
    return {
      checked_at,
      current_data_version: currentDataVersion,
      latest_data_version: currentDataVersion,
      changelog: '',
      changed_files: [],
      new_files: [],
      up_to_date: false,
      releases: [],
      source_label: settings.data_source_mode,
      error: err instanceof Error ? err.message : 'Update check failed.',
    };
  }
}

export async function runDeltaSync(
  settings: AppSettings,
  filesToFetch: string[],
  registry?: RegistryPayload,
  checksums?: ChecksumsPayload,
  onProgress?: (done: number, total: number, currentFile: string) => void
): Promise<{ syncedCount: number; failed: string[] }> {
  const uniqueFiles = Array.from(new Set(Array.isArray(filesToFetch) ? filesToFetch : []));
  const failed: string[] = [];
  let syncedCount = 0;

  if (registry) {
    await setCachedContent(nsCacheKey(settings, 'resources/registry.json'), registry);
  }
  if (checksums) {
    await setCachedContent(nsCacheKey(settings, 'resources/checksums.json'), checksums);
  }

  const checksumMap = checksums?.files ?? {};

  const ns = getCacheNamespace(settings);
  for (let i = 0; i < uniqueFiles.length; i++) {
    const filePath = uniqueFiles[i];
    onProgress?.(i, uniqueFiles.length, filePath);
    try {
      const res = await fetchJsonFromRemote<unknown>(filePath, settings);
      const expectedHash = checksumMap[filePath];
      const rawSurahMatch = filePath.match(/^output\/surah\/(\d{3})\.json$/);
      if (rawSurahMatch) {
        const surahNo = Number(rawSurahMatch[1]);
        const normalizedRaw = normalizeRawTafsirStore(res.data, surahNo);
        await setCachedContent(
          getRawTafsirCacheKey(surahNo, ns),
          normalizedRaw || res.data,
          expectedHash || res.sha256,
          !isFullOfflineArchiveActive(),
          res.byteLength
        );
      } else {
        await setCachedContent(
          nsCacheKey(settings, filePath),
          res.data,
          expectedHash || res.sha256,
          false,
          res.byteLength
        );
      }
      syncedCount++;
    } catch {
      failed.push(filePath);
    }
    onProgress?.(i + 1, uniqueFiles.length, filePath);
  }

  return { syncedCount, failed };
}

export async function downloadAllForOffline(
  settings: AppSettings,
  onProgress?: (done: number, total: number, currentFile: string) => void
): Promise<{ total: number; syncedCount: number; failed: string[]; dataVersion: string; message?: string }> {
  if (settings.data_source_mode === 'starter' || !isRemoteConfigured(settings)) {
    throw new Error(
      'Connect a Proxy URL or Read-Only GitHub Token in Data Source above to download all 114 surahs.'
    );
  }

  const failed: string[] = [];
  let syncedCount = 0;
  let dataVersion = await resolveEffectiveDataTag(settings);

  // Step 1: Fetch prerequisite indexes & manifests cleanly
  onProgress?.(0, 5, 'Fetching registry & index manifests…');

  const prereqResults = await Promise.allSettled([
    fetchJsonFromRemote<unknown>('resources/registry.json', settings),
    fetchJsonFromRemote<unknown>('output/app_surah/index.json', settings),
    fetchJsonFromRemote<unknown>('seerah/seerah_index.json', settings),
    fetchJsonFromRemote<unknown>('seerah/seerah_timeline.json', settings),
    fetchJsonFromRemote<unknown>('resources/checksums.json', settings),
  ]);

  let surahNumbersFromIndex: number[] = [];
  let checksumMap: Record<string, string> = {};
  let fatalAuthError: string | null = null;

  const [regRes, surahIdxRes, seerahIdxRes, seerahTlRes, checksumsRes] = prereqResults;

  // Surface 401/403 immediately if every prereq failed with auth error
  const firstRejection = prereqResults.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
  const allRejected = prereqResults.every((r) => r.status === 'rejected');
  if (allRejected && firstRejection) {
    throw new Error(
      firstRejection.reason instanceof Error
        ? firstRejection.reason.message
        : 'Unable to connect to remote repository.'
    );
  }

  if (regRes.status === 'fulfilled') {
    const normalized = normalizeRegistry(regRes.value.data);
    dataVersion = normalized.data_version || dataVersion;
    await setCachedContent(nsCacheKey(settings, 'resources/registry.json'), normalized, regRes.value.sha256);
    syncedCount++;
  } else {
    const msg = regRes.reason instanceof Error ? regRes.reason.message : '';
    if (msg.includes('401') || msg.includes('403')) fatalAuthError = msg;
    failed.push('resources/registry.json');
  }

  if (surahIdxRes.status === 'fulfilled') {
    const normalized = normalizeSurahIndex(surahIdxRes.value.data, dataVersion);
    dataVersion = normalized.data_version || dataVersion;
    surahNumbersFromIndex = normalized.surahs
      .map((s) => Number(s?.surah_number))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 114);
    await setCachedContent(nsCacheKey(settings, 'output/app_surah/index.json'), normalized, surahIdxRes.value.sha256);
    syncedCount++;
  } else {
    const msg = surahIdxRes.reason instanceof Error ? surahIdxRes.reason.message : '';
    if (msg.includes('401') || msg.includes('403')) fatalAuthError = msg;
    failed.push('output/app_surah/index.json');
  }

  if (fatalAuthError) {
    throw new Error(fatalAuthError);
  }

  if (seerahIdxRes.status === 'fulfilled') {
    const normalized = normalizeSeerahIndex(seerahIdxRes.value.data, dataVersion);
    await setCachedContent(nsCacheKey(settings, 'seerah/seerah_index.json'), normalized, seerahIdxRes.value.sha256);
    syncedCount++;
  } else {
    failed.push('seerah/seerah_index.json');
  }

  if (seerahTlRes.status === 'fulfilled') {
    const normalized = normalizeSeerahTimeline(seerahTlRes.value.data, dataVersion);
    await setCachedContent(nsCacheKey(settings, 'seerah/seerah_timeline.json'), normalized, seerahTlRes.value.sha256);
    syncedCount++;
  } else {
    failed.push('seerah/seerah_timeline.json');
  }

  if (checksumsRes.status === 'fulfilled') {
    const normalized = normalizeChecksums(checksumsRes.value.data, dataVersion);
    checksumMap = normalized.files ?? {};
    if (normalized.data_version) dataVersion = normalized.data_version;
    await setCachedContent(nsCacheKey(settings, 'resources/checksums.json'), normalized, checksumsRes.value.sha256);
    syncedCount++;
  }

  // Step 2: Determine Surah & remaining file list
  const checksumEntries = Object.keys(checksumMap ?? {});
  const prereqPaths = new Set([
    'resources/registry.json',
    'output/app_surah/index.json',
    'seerah/seerah_index.json',
    'seerah/seerah_timeline.json',
    'resources/checksums.json',
  ]);

  let filesToFetch: string[] = [];
  if (checksumEntries.length > 0) {
    filesToFetch = checksumEntries.filter(
      (p) => !prereqPaths.has(p) && p.endsWith('.json')
    );
  }

  // Fallback to Surahs 1..114 from index.json (or range 1..114) if checksums didn't provide them
  if (filesToFetch.length === 0) {
    const targetSurahs =
      surahNumbersFromIndex.length > 0
        ? surahNumbersFromIndex
        : Array.from({ length: 114 }, (_, idx) => idx + 1);
    filesToFetch = targetSurahs.map((n) => `output/app_surah/${padSurah(n)}.json`);
  }

  const totalSurahs = filesToFetch.filter((f) => /^output\/app_surah\/\d{3}\.json$/.test(f)).length || filesToFetch.length;
  let surahsDone = 0;

  for (let i = 0; i < filesToFetch.length; i++) {
    const filePath = filesToFetch[i];
    const isSurahFile = /^output\/app_surah\/\d{3}\.json$/.test(filePath);
    const label = isSurahFile
      ? `${surahsDone + 1} / ${totalSurahs} Surahs · ${filePath}`
      : `${i + 1} / ${filesToFetch.length} · ${filePath}`;

    onProgress?.(i, filesToFetch.length, label);

    try {
      const res = await fetchJsonFromRemote<unknown>(filePath, settings);
      const expectedHash = checksumMap[filePath];
      await setCachedContent(nsCacheKey(settings, filePath), res.data, expectedHash || res.sha256);
      syncedCount++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('401') || msg.includes('403')) {
        throw new Error(msg);
      }
      failed.push(filePath);
    }

    if (isSurahFile) surahsDone++;
    onProgress?.(i + 1, filesToFetch.length, label);
  }

  return {
    total: filesToFetch.length + 5,
    syncedCount,
    failed,
    dataVersion,
  };
}

export async function cacheQuickPack(
  settings: AppSettings,
  onProgress?: (done: number, total: number, currentFile: string) => void
): Promise<{ total: number; syncedCount: number; failed: string[]; dataVersion: string }> {
  if (settings.data_source_mode === 'starter' || !isRemoteConfigured(settings)) {
    throw new Error(
      'Connect a Proxy URL or Read-Only GitHub Token in Data Source above to cache the Quick Pack.'
    );
  }

  const tasks: { path: string; kind: 'index' | 'seerah_index' | 'seerah_timeline' | 'surah'; surahNum?: number }[] = [
    { path: 'output/app_surah/index.json', kind: 'index' },
    { path: 'seerah/seerah_index.json', kind: 'seerah_index' },
    { path: 'seerah/seerah_timeline.json', kind: 'seerah_timeline' },
    ...QUICK_PACK_SURAHS.map((num) => ({
      path: `output/app_surah/${padSurah(num)}.json`,
      kind: 'surah' as const,
      surahNum: num,
    })),
  ];

  const failed: string[] = [];
  let syncedCount = 0;
  let dataVersion = await resolveEffectiveDataTag(settings);

  for (let i = 0; i < tasks.length; i++) {
    const task = tasks[i];
    onProgress?.(i, tasks.length, task.path);
    try {
      const res = await fetchJsonFromRemote<unknown>(task.path, settings);
      let toCache: unknown = res.data;
      if (task.kind === 'index') {
        const normalized = normalizeSurahIndex(res.data, dataVersion);
        dataVersion = normalized.data_version || dataVersion;
        toCache = normalized;
      } else if (task.kind === 'seerah_index') {
        toCache = normalizeSeerahIndex(res.data, dataVersion);
      } else if (task.kind === 'seerah_timeline') {
        toCache = normalizeSeerahTimeline(res.data, dataVersion);
      } else if (task.kind === 'surah' && task.surahNum) {
        const normalized = normalizeSurahData(res.data, task.surahNum);
        if (normalized) toCache = normalized;
      }
      await setCachedContent(nsCacheKey(settings, task.path), toCache, res.sha256);
      syncedCount++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('401') || msg.includes('403')) {
        throw new Error(msg);
      }
      failed.push(task.path);
    }
    onProgress?.(i + 1, tasks.length, task.path);
  }

  return {
    total: tasks.length,
    syncedCount,
    failed,
    dataVersion,
  };
}

// ---------------------------------------------------------------------------
// Backup Export / Import & Pre-filled GitHub Issue Feedback URL
// ---------------------------------------------------------------------------

export function buildFlagIssueUrl(params: {
  owner?: string;
  repo?: string;
  kind: 'verse' | 'event';
  refId: string;
  dataVersion: string;
  titleSnippet?: string;
}): string {
  const owner = params.owner?.trim() || DEFAULT_GITHUB_OWNER;
  const repo = params.repo?.trim() || DEFAULT_GITHUB_REPO;
  const label = params.kind === 'verse' ? `Verse ${params.refId}` : `Seerah ${params.refId}`;
  const title = `[Content Note] ${label}${params.titleSnippet ? ` — ${params.titleSnippet}` : ''}`;
  const body = [
    `### Reference`,
    `- **${params.kind === 'verse' ? 'verse_key' : 'event_id'}**: \`${params.refId}\``,
    `- **data_version**: \`${params.dataVersion}\``,
    `- **app_version**: \`${CURRENT_APP_VERSION}\``,
    ``,
    `### Description of Typo or Note`,
    `Please describe what needs correction or clarification:`,
  ].join('\n');

  return `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}

export function triggerJsonBackupDownload(snapshot: UserStateSnapshot): void {
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `quran-seerah-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function validateBackupSnapshot(raw: unknown): UserStateSnapshot {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid backup file: expected a JSON object.');
  }
  const obj = raw as Partial<UserStateSnapshot>;
  if (!Array.isArray(obj.bookmarks) || !Array.isArray(obj.notes) || !obj.settings) {
    throw new Error('Backup file is missing required bookmarks, notes, or settings.');
  }
  return obj as UserStateSnapshot;
}

export function triggerCacheSnapshotDownload(snapshot: ContentCacheSnapshot): void {
  const blob = new Blob([JSON.stringify(snapshot)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `quran-seerah-cache-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function validateCacheSnapshot(raw: unknown): ContentCacheSnapshot {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid cache snapshot file: expected a JSON object.');
  }
  const obj = raw as Partial<ContentCacheSnapshot>;
  if (!Array.isArray(obj.entries)) {
    throw new Error('Cache snapshot is missing the entries array.');
  }
  return {
    version: 1,
    kind: 'content_cache_snapshot',
    exported_at: typeof obj.exported_at === 'string' ? obj.exported_at : new Date().toISOString(),
    entry_count: obj.entries.length,
    entries: obj.entries,
  };
}
