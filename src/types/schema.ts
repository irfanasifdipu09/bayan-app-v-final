export type ThemeMode = 'paper' | 'sepia' | 'night';
export type TranslationMode = 'en' | 'bn' | 'both';
export type SeerahSummaryMode = 'en' | 'bn' | 'both';
export type QuranReadMode = 'card' | 'flow';
export type ReciterId =
  | 'Alafasy_128kbps'
  | 'Husary_128kbps'
  | 'Abdul_Basit_Murattal_128kbps';
export type ArabicFontFamily = 'amiri' | 'scheherazade';
export type SeerahRelationType =
  | 'revealed_here'
  | 'references_event'
  | 'background'
  | 'discussed_in_seerah';
export type DataSourceMode = 'starter' | 'proxy' | 'github';

export interface SourceRef {
  name: string;
  short_label: string;
  work?: string;
  volume_or_note?: string;
  source_slug?: string;
  language?: string;
}

export interface WordMorphology {
  position: number;
  arabic: string;
  transliteration: string;
  gloss_en: string;
  meaning_en?: string;
  gloss_bn?: string;
  meaning_bn?: string;
  root_ar?: string | null;
  root?: string | null;
  morphology: string;
  grammar_note?: string;
}

export interface SeerahLinkRef {
  event_id: string;
  title: string;
  era_label: string;
  relation_type: SeerahRelationType;
  date_approx?: string;
  context_note?: string;
}

export interface WordSpotlight {
  arabic: string;
  transliteration: string;
  root_ar?: string | null;
  root?: string | null;
  insight?: string;
  why_it_matters?: string;
  sources: SourceRef[];
}

export interface ArabicNuance {
  topic?: string;
  explanation?: string;
  point?: string;
  sources: SourceRef[];
}

export interface ShanENuzulValue {
  summary: string;
  sources: SourceRef[];
}

export interface TafsirDigest {
  headline?: string;
  headline_sources?: SourceRef[];
  shan_e_nuzul?: ShanENuzulValue | string | null;
  shan_e_nuzul_digest?: ShanENuzulValue | string | null;
  takeaway_bn?: {
    summary: string;
    sources: SourceRef[];
  } | null;
  word_spotlights?: WordSpotlight[];
  arabic_nuances_explained?: ArabicNuance[];
  key_lessons?: {
    points: string[];
    sources: SourceRef[];
  } | null;
}

export interface AyahRecord {
  ayah_number: number;
  verse_key: string;
  arabic_uthmani?: string;
  arabic?: string;
  text_uthmani: string;
  transliteration?: string;
  text_transliteration?: string;
  translation_en: string;
  translation_bn: string;
  tafseer_group_range?: string;
  raw_excerpt_refs?: string[];
  sections?: Record<string, unknown>;
  words: WordMorphology[];
  seerah_links: SeerahLinkRef[];
}

export interface SurahIndexItem {
  surah_number: number;
  name_ar: string;
  name_en: string;
  name_en_translation: string;
  revelation_type: 'Makkan' | 'Madinan';
  revelation_consensus_note: string;
  ayah_count: number;
  has_seerah_links: boolean;
  seerah_link_count: number;
  is_bundled_in_starter?: boolean;
}

export interface SurahIndexPayload {
  schema_version: string;
  data_version: string;
  generated_at: string;
  total_surahs: number;
  surahs: SurahIndexItem[];
}

export interface SurahIntroDigest {
  summary: string;
  themes: string[];
  historical_context: string;
  revelation_note: string;
  sources: SourceRef[];
}

export interface AppSurahData {
  surah_number: number;
  name_ar: string;
  name_en: string;
  name_en_translation: string;
  revelation_type: 'Makkan' | 'Madinan';
  revelation_consensus_note: string;
  ayah_count: number;
  bismillah_header?: boolean;
  surah_metadata?: {
    name_ar?: string;
    name_en?: string;
    name_en_translation?: string;
    revelation_type?: string;
    ayah_count?: number;
    [key: string]: unknown;
  };
  surah_intro?: {
    revelation_type_consensus?: string;
    [key: string]: unknown;
  };
  surah_intro_digest: SurahIntroDigest;
  verses: AyahRecord[];
  ayah_digests: Record<string, TafsirDigest>;
  group_digests: Record<string, TafsirDigest>;
  raw_store?: Record<string, unknown>;
}

export interface RawTafsirEntry {
  id: string;
  source_slug?: string;
  source_name: string;
  short_label: string;
  language: 'en' | 'bn' | 'ar';
  display_tier: 'primary' | 'secondary' | 'reference';
  attribution: string;
  text: string;
  note?: string;
  group_range?: string;
}

export interface RawSurahStore {
  surah_number: number;
  verse_range_note?: string;
  is_starter_excerpt?: boolean;
  entries_by_verse: Record<string, RawTafsirEntry[]>;
  raw_store?: Record<string, unknown>;
}

export interface SeerahEra {
  era_id: string;
  title: string;
  date_span: string;
  description: string;
  order_index: number;
}

export interface SeerahLinkedVerse {
  verse_key: string;
  verse_range?: string;
  surah_number: number;
  ayah_number: number;
  surah_name_en: string;
  relation_type: SeerahRelationType;
  note?: string;
  context_note?: string;
}

export interface SeerahSourceEpisode {
  episode?: number;
  number?: number;
  title?: string;
  source_url?: string;
  url?: string;
}

export interface SeerahEvent {
  event_id: string;
  era_id: string;
  era_label: string;
  era?: string;
  order_index: number;
  title: string;
  date_hijri_approx: string;
  date_ce_approx: string;
  location: string;
  summary_en: string;
  summary_bn: string;
  what_happened_points: string[];
  key_people: string[];
  scholarly_confidence_note: string;
  source_episodes: Array<number | SeerahSourceEpisode>;
  linked_verses: SeerahLinkedVerse[];
  linked_ayah_ranges?: string[];
}

export interface SeerahIndexPayload {
  schema_version: string;
  data_version: string;
  series_title: string;
  episode_range: string;
  total_events: number;
  revealed_here_count: number;
  eras: SeerahEra[];
}

export interface SeerahTimelinePayload {
  data_version: string;
  is_starter_preview?: boolean;
  events: SeerahEvent[];
}

export interface ResourcePack {
  id: string;
  name: string;
  description: string;
  type: 'tafsir' | 'seerah' | 'audio' | 'vocabulary' | 'hadith' | 'custom';
  language: string;
  size_mb: number;
  version: string;
  license: string;
  required?: boolean;
  default_enabled: boolean;
  base_path?: string;
  repo_or_url?: string;
  is_custom?: boolean;
}

export interface RegistryPayload {
  app_min_version: string;
  data_version: string;
  released_at: string;
  changelog: string;
  total_offline_mb: number;
  resources: ResourcePack[];
}

export interface ChecksumsPayload {
  data_version: string;
  generated_at: string;
  files: Record<string, string>; // path -> sha256 hex
}

export interface GitHubReleaseInfo {
  tag_name: string;
  name: string;
  published_at: string;
  body: string;
  kind: 'data' | 'app' | 'other';
}

export interface BookmarkFolder {
  id: string;
  name: string;
  color: string;
  icon: 'star' | 'book' | 'sparkles' | 'compass' | 'heart' | 'folder' | 'flag' | 'scroll';
  is_default?: boolean;
  created_at: string;
}

export interface BookmarkItem {
  id: string; // "verse:108:1" | "event:ev_001" | "hadith:bukhari:1:1"
  kind: 'verse' | 'event' | 'hadith';
  ref_id: string;
  title: string;
  subtitle: string;
  created_at: string;
  folder_ids?: string[];
  tags?: string[];
}

export interface PersonalNote {
  id: string; // "verse:108:1" | "event:ev_001" | "hadith:bukhari:1:1"
  kind: 'verse' | 'event' | 'hadith';
  ref_id: string;
  content: string;
  updated_at: string;
}

export interface ReadingStreak {
  current_days: number;
  longest_days: number;
  last_study_date: string | null; // YYYY-MM-DD
  studied_dates: string[];
  ayahs_read_today?: number;
  ayahs_read_date?: string; // YYYY-MM-DD
  today_verse_keys?: string[];
}

export interface ReadingLanguageSet {
  ar: boolean;
  en: boolean;
  bn: boolean;
}

export interface PrayerSettings {
  city: string;
  country: string;
  use_gps: boolean;
  latitude?: number;
  longitude?: number;
  method: number; // default 1 (University of Islamic Sciences, Karachi — Bangladesh accurate)
  school: 0 | 1; // default 1 (Hanafi Asr)
  hijri_offset: -1 | 0 | 1; // local moon-sighting adjustment
}

export interface PrayerTimingsMap {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

export interface PrayerHijriDate {
  date: string; // DD-MM-YYYY
  day: string;
  month: { number: number; en: string; ar: string };
  year: string;
  weekday?: { en: string; ar: string };
}

export interface PrayerDayRecord {
  gregorianDate: string; // DD-MM-YYYY
  gregorianDay: number;
  gregorianMonth: number;
  gregorianYear: number;
  gregorianReadable: string;
  weekdayEn: string;
  hijri: PrayerHijriDate;
  timings: PrayerTimingsMap;
  timezone?: string;
}

export interface PrayerMonthCache {
  cacheKey: string;
  year: number;
  month: number;
  label: string;
  fetchedAt: number;
  days: PrayerDayRecord[];
}

export interface HadithEditionInfo {
  name: string;
  book: string;
  language: string;
  direction?: 'ltr' | 'rtl';
  author?: string;
  link?: string;
  linkmin?: string;
  has_sections?: boolean;
}

export interface HadithCollectionSummary {
  id: string;
  title: string;
  titleAr: string;
  author: string;
  description: string;
  arabicEdition: HadithEditionInfo | null;
  englishEdition: HadithEditionInfo | null;
  bengaliEdition: HadithEditionInfo | null;
  allEditions: HadithEditionInfo[];
}

export interface HadithSectionItem {
  number: string;
  title: string;
  firstHadith?: number;
  lastHadith?: number;
  count?: number;
}

export interface HadithGrade {
  name?: string;
  grade: string;
}

export interface HadithEntry {
  hadithnumber: number;
  arabicnumber?: number | string;
  text: string;
  grades?: HadithGrade[];
  reference?: { book?: number; hadith?: number };
}

export interface HadithSectionPayload {
  metadata?: {
    name?: string;
    section?: Record<string, string>;
    section_detail?: Record<
      string,
      {
        hadithnumber_first?: number;
        hadithnumber_last?: number;
        arabicnumber_first?: number | string;
        arabicnumber_last?: number | string;
      }
    >;
  };
  hadiths: HadithEntry[];
}

export interface HadithMergedItem {
  hadithnumber: number;
  arabicnumber?: number | string;
  arabicText: string;
  englishText: string;
  bengaliText: string;
  grades: HadithGrade[];
  bookNumber?: number;
  inBookNumber?: number;
}

export interface PinnedLastRead {
  surah_number: number;
  ayah_number: number;
  surah_name?: string;
  note?: string;
  pinned_at: string;
}

export interface LastReadState {
  surah_number: number;
  ayah_number: number;
  updated_at: string;
  last_seerah_event_id?: string;
  last_seerah_event_title?: string;
  reading_positions?: Record<string, number>;
  pinned?: PinnedLastRead | null;
}

export interface SeerahProgressState {
  completed_episodes: string[];
  completed_events: string[];
  updated_at: string;
}

export interface AppSettings {
  theme: ThemeMode;
  translation_mode: TranslationMode;
  reading_languages?: ReadingLanguageSet;
  hadith_languages?: ReadingLanguageSet;
  prayer?: PrayerSettings;
  arabic_font: ArabicFontFamily;
  arabic_size: number;
  translation_size: number;
  insights_size: number;
  seerah_lang: SeerahSummaryMode;
  quran_read_mode?: QuranReadMode;
  reciter_id?: ReciterId;
  audio_auto_advance?: boolean;
  show_transliteration?: boolean;
  show_word_by_word?: boolean;
  enabled_resources: string[];
  custom_resources: ResourcePack[];
  pinned_release_tag: string; // "latest" or specific tag
  data_source_mode: DataSourceMode;
  proxy_url: string;
  proxy_passcode: string;
  github_owner: string;
  github_repo: string;
  auto_check_updates?: boolean;
  auto_apply_delta_updates?: boolean;
}

export interface AppUpdateInfo {
  tag_name: string;
  version: string;
  name: string;
  body: string;
  published_at: string;
  html_url: string;
  download_url: string;
  asset_name?: string;
  android_download_url?: string;
  windows_download_url?: string;
  android_asset_name?: string;
  windows_asset_name?: string;
  android_asset_size?: number;
  windows_asset_size?: number;
  platform: 'android' | 'windows' | 'other';
  is_newer?: boolean;
}

export interface UserStateSnapshot {
  version: 1;
  exported_at: string;
  bookmarks: BookmarkItem[];
  bookmark_folders?: BookmarkFolder[];
  notes: PersonalNote[];
  last_read: LastReadState;
  streak: ReadingStreak;
  seerah_progress?: SeerahProgressState;
  settings: AppSettings;
}

export interface ContentCacheEntrySnapshot {
  key: string;
  data: unknown;
  hash?: string;
  updated_at?: number;
  last_accessed_at?: number;
  size_bytes?: number;
}

export interface ContentCacheSnapshot {
  version: 1;
  kind: 'content_cache_snapshot';
  exported_at: string;
  entry_count: number;
  entries: ContentCacheEntrySnapshot[];
}

export interface UpdateCheckResult {
  checked_at: string;
  current_data_version: string;
  latest_data_version: string;
  latest_app_tag?: string;
  resolved_data_tag?: string;
  changelog: string;
  changed_files: string[];
  new_files: string[];
  up_to_date: boolean;
  releases: GitHubReleaseInfo[];
  registry?: RegistryPayload;
  checksums?: ChecksumsPayload;
  source_label: string;
  error?: string;
}
