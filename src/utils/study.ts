import type {
  AppSettings,
  AppSurahData,
  AyahRecord,
  ReadingStreak,
  SeerahRelationType,
  ShanENuzulValue,
  SourceRef,
  TafsirDigest,
} from '../types/schema';
import { DEFAULT_GITHUB_OWNER, DEFAULT_GITHUB_REPO } from '../data/starterIndex';
import { DEFAULT_PROXY_PASSCODE, DEFAULT_PROXY_URL } from '../config/dataConfig';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'paper',
  translation_mode: 'both',
  reading_languages: { ar: true, en: true, bn: true },
  hadith_languages: { ar: true, en: true, bn: true },
  prayer: {
    city: 'Dhaka',
    country: 'Bangladesh',
    use_gps: false,
    method: 1,
    school: 1,
    hijri_offset: 0,
  },
  arabic_font: 'amiri',
  arabic_size: 36,
  translation_size: 18,
  insights_size: 15,
  seerah_lang: 'en',
  quran_read_mode: 'card',
  reciter_id: 'Alafasy_128kbps',
  audio_auto_advance: true,
  show_transliteration: true,
  show_word_by_word: true,
  enabled_resources: ['core-quran-digests', 'raw-tafsir-store', 'seerah-timeline-yq'],
  custom_resources: [],
  pinned_release_tag: 'latest',
  data_source_mode: DEFAULT_PROXY_URL.trim() ? 'proxy' : 'starter',
  proxy_url: DEFAULT_PROXY_URL.trim(),
  proxy_passcode: DEFAULT_PROXY_PASSCODE.trim(),
  github_owner: DEFAULT_GITHUB_OWNER,
  github_repo: DEFAULT_GITHUB_REPO,
  auto_check_updates: true,
  auto_apply_delta_updates: true,
};

export interface ResolvedDigest {
  digest: Omit<TafsirDigest, 'shan_e_nuzul' | 'shan_e_nuzul_digest'> & {
    shan_e_nuzul: ShanENuzulValue | null;
  };
  ayahDigest?: TafsirDigest;
  groupDigest?: TafsirDigest;
  hasDistinctGroupDigest: boolean;
  fromGroupFallback: {
    headline: boolean;
    shan_e_nuzul: boolean;
    takeaway_bn: boolean;
    word_spotlights: boolean;
    arabic_nuances_explained: boolean;
    key_lessons: boolean;
  };
  shanSource?: 'ayah_digest' | 'group_digest' | 'section';
  groupRange?: string;
}

export function getDigestHeadline(d?: TafsirDigest | null): string {
  return (d?.headline || '').trim();
}

export function getWordSpotlightRoot(sp: { root?: string | null; root_ar?: string | null }): string {
  return (sp.root || sp.root_ar || '').trim();
}

export function getWordSpotlightText(sp: {
  why_it_matters?: string;
  insight?: string;
}): string {
  return (sp.why_it_matters || sp.insight || '').trim();
}

export function getAyahTransliteration(ayah: AyahRecord): string {
  const direct = (ayah.transliteration || ayah.text_transliteration || '').trim();
  if (direct) return direct;
  if (!Array.isArray(ayah.words) || ayah.words.length === 0) return '';
  return ayah.words
    .map((w) => (w?.transliteration || '').trim())
    .filter(Boolean)
    .join(' ');
}

const ARABIC_STRIP_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\s]/g;

export function findMatchingWordSpotlight<
  T extends { arabic?: string; transliteration?: string }
>(
  word: { arabic?: string; transliteration?: string } | null | undefined,
  spotlights?: T[] | null
): T | null {
  if (!word || !Array.isArray(spotlights) || spotlights.length === 0) return null;
  const wordAr = (word.arabic || '').replace(ARABIC_STRIP_RE, '').trim();
  const wordLatin = (word.transliteration || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return (
    spotlights.find((sp) => {
      const spAr = (sp.arabic || '').replace(ARABIC_STRIP_RE, '').trim();
      const spLatin = (sp.transliteration || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      return (
        (wordAr && spAr && (wordAr === spAr || wordAr.includes(spAr) || spAr.includes(wordAr))) ||
        (wordLatin &&
          spLatin &&
          (wordLatin === spLatin || wordLatin.includes(spLatin) || spLatin.includes(wordLatin)))
      );
    }) || null
  );
}

/**
 * Derive authoritative Makkan/Madinan label from consensus/intro notes first,
 * falling back to raw metadata only when consensus notes do not state a period.
 * Prevents mislabeling chapters like Surah 9 (At-Tawbah, Madinan).
 */
export function inferRevelationType(
  consensusCandidates: Array<string | undefined | null>,
  rawMetadataType?: string | null
): 'Makkan' | 'Madinan' {
  for (const candidate of consensusCandidates) {
    const text = (candidate || '').trim().toLowerCase();
    if (!text) continue;

    // Find earliest explicit period label (Madinan/Medinan vs Makkan/Meccan)
    const madinIdx = text.search(/\b(?:madin\w*|medin\w*)\b/);
    const makkIdx = text.search(/\b(?:makk\w*|mecc\w*)\b/);

    if (madinIdx !== -1 && (makkIdx === -1 || madinIdx < makkIdx)) {
      return 'Madinan';
    }
    if (makkIdx !== -1 && (madinIdx === -1 || makkIdx < madinIdx)) {
      return 'Makkan';
    }
  }

  const raw = (rawMetadataType || '').toLowerCase();
  return raw.includes('madin') || raw.includes('medin') ? 'Madinan' : 'Makkan';
}

export function parseGroupRangeSpan(
  rangeStr: string | undefined,
  surahNumber: number,
  ayahNumber: number
): { matches: boolean; span: number } {
  if (!rangeStr || typeof rangeStr !== 'string') return { matches: false, span: Infinity };
  const cleaned = rangeStr.trim().replace(/[–—]/g, '-').replace(/\s+/g, '');

  // Format: "93:1-11" or "93:1-93:11" or "1:1"
  const fullRangeMatch = cleaned.match(/^(\d+):(\d+)(?:-(?:(\d+):)?(\d+))?$/);
  if (fullRangeMatch) {
    const startSurah = Number(fullRangeMatch[1]);
    const startAyah = Number(fullRangeMatch[2]);
    const endSurah = fullRangeMatch[3] ? Number(fullRangeMatch[3]) : startSurah;
    const endAyah = fullRangeMatch[4] ? Number(fullRangeMatch[4]) : startAyah;
    if (
      startSurah === surahNumber &&
      endSurah === surahNumber &&
      ayahNumber >= startAyah &&
      ayahNumber <= endAyah
    ) {
      return { matches: true, span: Math.max(0, endAyah - startAyah) };
    }
    return { matches: false, span: Infinity };
  }

  // Format: "1-3" or "5"
  const shortMatch = cleaned.match(/^(\d+)(?:-(\d+))?$/);
  if (shortMatch) {
    const startAyah = Number(shortMatch[1]);
    const endAyah = shortMatch[2] ? Number(shortMatch[2]) : startAyah;
    if (ayahNumber >= startAyah && ayahNumber <= endAyah) {
      return { matches: true, span: Math.max(0, endAyah - startAyah) };
    }
  }

  return { matches: false, span: Infinity };
}

function normalizeSourceRefs(raw: unknown): SourceRef[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): SourceRef | null => {
      if (typeof item === 'string' && item.trim()) {
        const label = item.trim();
        return { name: label, short_label: label };
      }
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const obj = item as Record<string, unknown>;
        const name = String(obj.name ?? obj.source_name ?? obj.short_label ?? obj.source_slug ?? '').trim();
        const shortLabel = String(obj.short_label ?? obj.label ?? name).trim();
        if (!name && !shortLabel) return null;
        return {
          name: name || shortLabel,
          short_label: shortLabel || name,
          work: typeof obj.work === 'string' ? obj.work : undefined,
          volume_or_note: typeof obj.volume_or_note === 'string' ? obj.volume_or_note : undefined,
          source_slug: typeof obj.source_slug === 'string' ? obj.source_slug : undefined,
          language: typeof obj.language === 'string' ? obj.language : undefined,
        };
      }
      return null;
    })
    .filter((s): s is SourceRef => Boolean(s));
}

export function coerceShanENuzul(val: unknown): ShanENuzulValue | null {
  if (val === null || val === undefined || val === false) return null;

  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const lower = trimmed.toLowerCase();
    if (lower === 'null' || lower === 'none' || lower === 'n/a') return null;
    return { summary: trimmed, sources: [] };
  }

  if (typeof val === 'object' && !Array.isArray(val)) {
    const obj = val as Record<string, unknown>;
    let summary = String(
      obj.summary ??
        obj.digest ??
        obj.text ??
        obj.content ??
        obj.narrative ??
        obj.description ??
        obj.occasion ??
        obj.context ??
        ''
    ).trim();

    if (!summary && Array.isArray(obj.points)) {
      summary = obj.points
        .map((p) => (typeof p === 'string' ? p.trim() : ''))
        .filter(Boolean)
        .join(' ');
    }

    if (!summary && Array.isArray(obj.reports)) {
      summary = obj.reports
        .map((r) => {
          if (typeof r === 'string') return r.trim();
          if (r && typeof r === 'object') {
            const ro = r as Record<string, unknown>;
            return String(ro.summary ?? ro.text ?? ro.content ?? '').trim();
          }
          return '';
        })
        .filter(Boolean)
        .join(' ');
    }

    if (!summary) return null;
    const sources = normalizeSourceRefs(obj.sources ?? obj.refs ?? obj.citations);
    return { summary, sources };
  }

  return null;
}

function digestHasContent(d?: TafsirDigest | null): boolean {
  if (!d) return false;
  return Boolean(
    d.headline ||
      coerceShanENuzul(d.shan_e_nuzul_digest ?? d.shan_e_nuzul) ||
      d.takeaway_bn?.summary ||
      (Array.isArray(d.word_spotlights) && d.word_spotlights.length > 0) ||
      (Array.isArray(d.arabic_nuances_explained) && d.arabic_nuances_explained.length > 0) ||
      (Array.isArray(d.key_lessons?.points) && d.key_lessons.points.length > 0)
  );
}

/**
 * Clean field-level fallback from `ayah_digests[verse_key]` to `group_digests[tafseer_group_range]`
 * (or any group range covering `(surah_number, ayah_number)`), plus `sections.shan_e_nuzul` fallback.
 */
export function resolveDigestForAyah(
  surah: AppSurahData,
  ayah?: AyahRecord
): ResolvedDigest {
  if (!ayah) {
    return {
      hasDistinctGroupDigest: false,
      digest: {
        shan_e_nuzul: null,
        takeaway_bn: null,
        key_lessons: null,
      },
      fromGroupFallback: {
        headline: false,
        shan_e_nuzul: false,
        takeaway_bn: false,
        word_spotlights: false,
        arabic_nuances_explained: false,
        key_lessons: false,
      },
    };
  }

  const surahNum = surah?.surah_number || Number((ayah.verse_key || '').split(':')[0]) || 0;
  const ayahNum = ayah.ayah_number;
  const ayahDigests = surah?.ayah_digests && typeof surah.ayah_digests === 'object' ? surah.ayah_digests : {};
  const groupDigests = surah?.group_digests && typeof surah.group_digests === 'object' ? surah.group_digests : {};

  // 1. Direct ayah digest lookup
  const ayahD =
    ayahDigests[ayah.verse_key] ??
    (surahNum > 0 ? ayahDigests[`${surahNum}:${ayahNum}`] : undefined);

  // 2. Group digest lookup: exact tafseer_group_range first, then scan all group_digests entries
  let groupRange = ayah.tafseer_group_range?.trim() || undefined;
  let groupD = groupRange ? groupDigests[groupRange] : undefined;

  if (!groupD && surahNum > 0) {
    let bestSpan = Infinity;
    for (const [rangeKey, candidate] of Object.entries(groupDigests ?? {})) {
      if (!candidate || typeof candidate !== 'object') continue;
      const check = parseGroupRangeSpan(rangeKey, surahNum, ayahNum);
      if (check.matches && check.span < bestSpan) {
        bestSpan = check.span;
        groupRange = rangeKey;
        groupD = candidate;
      }
    }
  }

  // Shan-e-Nuzul priority chain (explicit null never blocks fallback):
  // ayahD.shan_e_nuzul_digest ?? ayahD.shan_e_nuzul ?? groupD.shan_e_nuzul_digest ?? groupD.shan_e_nuzul ?? ayah.sections.shan_e_nuzul
  const shanFromAyah =
    coerceShanENuzul(ayahD?.shan_e_nuzul_digest) ?? coerceShanENuzul(ayahD?.shan_e_nuzul);
  const shanFromGroup =
    coerceShanENuzul(groupD?.shan_e_nuzul_digest) ?? coerceShanENuzul(groupD?.shan_e_nuzul);
  const shanFromSection =
    ayah.sections && typeof ayah.sections === 'object'
      ? coerceShanENuzul((ayah.sections as Record<string, unknown>).shan_e_nuzul)
      : null;

  const resolvedShan = shanFromAyah ?? shanFromGroup ?? shanFromSection ?? null;
  const shanSource: ResolvedDigest['shanSource'] = shanFromAyah
    ? 'ayah_digest'
    : shanFromGroup
    ? 'group_digest'
    : shanFromSection
    ? 'section'
    : undefined;

  const hasDirectHeadline = Boolean(ayahD?.headline);
  const hasDirectBn = Boolean(ayahD?.takeaway_bn?.summary);
  const hasDirectSpotlights = Boolean(ayahD?.word_spotlights && ayahD.word_spotlights.length > 0);
  const hasDirectNuances = Boolean(
    ayahD?.arabic_nuances_explained && ayahD.arabic_nuances_explained.length > 0
  );
  const hasDirectLessons = Boolean(ayahD?.key_lessons?.points && ayahD.key_lessons.points.length > 0);

  const hasDistinctGroupDigest = Boolean(
    digestHasContent(ayahD) &&
      digestHasContent(groupD) &&
      JSON.stringify({
        h: ayahD?.headline,
        s: shanFromAyah?.summary,
        b: ayahD?.takeaway_bn?.summary,
        n: ayahD?.arabic_nuances_explained?.length,
        w: ayahD?.word_spotlights?.length,
        l: ayahD?.key_lessons?.points?.length,
      }) !==
        JSON.stringify({
          h: groupD?.headline,
          s: shanFromGroup?.summary,
          b: groupD?.takeaway_bn?.summary,
          n: groupD?.arabic_nuances_explained?.length,
          w: groupD?.word_spotlights?.length,
          l: groupD?.key_lessons?.points?.length,
        })
  );

  return {
    groupRange,
    shanSource,
    ayahDigest: ayahD,
    groupDigest: groupD,
    hasDistinctGroupDigest,
    digest: {
      headline: hasDirectHeadline ? ayahD?.headline : groupD?.headline,
      headline_sources: hasDirectHeadline ? ayahD?.headline_sources : groupD?.headline_sources,
      shan_e_nuzul: resolvedShan,
      takeaway_bn: hasDirectBn ? ayahD?.takeaway_bn : groupD?.takeaway_bn ?? null,
      word_spotlights: hasDirectSpotlights ? ayahD?.word_spotlights : groupD?.word_spotlights,
      arabic_nuances_explained: hasDirectNuances
        ? ayahD?.arabic_nuances_explained
        : groupD?.arabic_nuances_explained,
      key_lessons: hasDirectLessons ? ayahD?.key_lessons : groupD?.key_lessons ?? null,
    },
    fromGroupFallback: {
      headline: !hasDirectHeadline && Boolean(groupD?.headline),
      shan_e_nuzul: !shanFromAyah && Boolean(shanFromGroup),
      takeaway_bn: !hasDirectBn && Boolean(groupD?.takeaway_bn?.summary),
      word_spotlights: !hasDirectSpotlights && Boolean(groupD?.word_spotlights?.length),
      arabic_nuances_explained:
        !hasDirectNuances && Boolean(groupD?.arabic_nuances_explained?.length),
      key_lessons: !hasDirectLessons && Boolean(groupD?.key_lessons?.points?.length),
    },
  };
}

export function getRelationMeta(relation: SeerahRelationType): {
  label: string;
  colorVar: string;
  bgVar: string;
} {
  switch (relation) {
    case 'revealed_here':
      return {
        label: 'Revealed Here',
        colorVar: 'var(--link-revealed)',
        bgVar: 'var(--link-revealed-bg)',
      };
    case 'references_event':
      return {
        label: 'References Event',
        colorVar: 'var(--link-ref)',
        bgVar: 'var(--link-ref-bg)',
      };
    case 'background':
      return {
        label: 'Background',
        colorVar: 'var(--link-discussed)',
        bgVar: 'var(--link-discussed-bg)',
      };
    case 'discussed_in_seerah':
      return {
        label: 'Discussed',
        colorVar: 'var(--link-discussed)',
        bgVar: 'var(--link-discussed-bg)',
      };
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function updateReadingStreak(prev: ReadingStreak): ReadingStreak {
  const today = getTodayKey();
  if (prev.last_study_date === today) {
    return prev;
  }

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = yesterdayDate.toISOString().slice(0, 10);

  const nextCurrent = prev.last_study_date === yesterday ? prev.current_days + 1 : 1;
  const studiedSet = new Set(prev.studied_dates || []);
  studiedSet.add(today);
  const studied_dates = Array.from(studiedSet).slice(-90);

  return {
    ...prev,
    current_days: nextCurrent,
    longest_days: Math.max(prev.longest_days, nextCurrent),
    last_study_date: today,
    studied_dates,
    ayahs_read_today: prev.ayahs_read_date === today ? prev.ayahs_read_today || 0 : 0,
    ayahs_read_date: today,
    today_verse_keys: prev.ayahs_read_date === today ? prev.today_verse_keys || [] : [],
  };
}

export function recordAyahRead(prev: ReadingStreak, verseKey: string): ReadingStreak {
  const today = getTodayKey();
  const base = prev.ayahs_read_date === today ? prev : updateReadingStreak(prev);
  const existingKeys = Array.isArray(base.today_verse_keys) ? base.today_verse_keys : [];
  if (existingKeys.includes(verseKey) && base.ayahs_read_date === today) {
    return base;
  }
  const nextKeys = existingKeys.includes(verseKey) ? existingKeys : [...existingKeys, verseKey];
  return {
    ...base,
    ayahs_read_date: today,
    today_verse_keys: nextKeys,
    ayahs_read_today: nextKeys.length,
  };
}
