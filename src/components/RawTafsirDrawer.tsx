import React, { useEffect, useMemo, useState } from 'react';
import { BookOpenText, ChevronDown, Loader2, RefreshCw, X } from 'lucide-react';
import type { AppSettings, RawSurahStore, RawTafsirEntry, SourceRef } from '../types/schema';
import { DEFAULT_GITHUB_OWNER, DEFAULT_GITHUB_REPO } from '../data/starterIndex';
import {
  loadRawTafsir,
  normalizeTafsirLanguage,
  resolveRawTafsirEntriesForAyah,
} from '../services/dataSource';

interface RawTafsirDrawerProps {
  open: boolean;
  onClose: () => void;
  surahNumber: number;
  ayahNumber: number;
  rawExcerptRefs?: string[];
  surahNameEn: string;
  verseKey: string;
  settings: AppSettings;
  initialSource?: SourceRef | null;
}

export interface InlineTafsirArchiveProps {
  surahNumber: number;
  ayahNumber: number;
  rawExcerptRefs?: string[];
  verseKey: string;
  settings: AppSettings;
  initialSource?: SourceRef | null;
}

const TIER_ORDER: Record<RawTafsirEntry['display_tier'], number> = {
  primary: 1,
  secondary: 2,
  reference: 3,
};

type FormattedBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'quote'; text: string }
  | { kind: 'isnad'; chain: string; body?: string };

const SENTENCE_ABBR_RE = /\b(?:Mr|Mrs|Ms|Dr|Prof|St|vs|v|al|No|p|pp|vol|ch|ed|etc|e\.g|i\.e|cf|lit|[A-Z])\.$/;
const VERSE_OR_QURAN_RE = /(\[\d{1,3}:\d{1,3}(?:[-–]\d{1,3})?\]|﴿[^﴾]+﴾)/g;
const HAS_ARABIC_SCRIPT_RE = /[\u0600-\u06FF]/;

function splitIntoSentences(text: string, language: 'en' | 'bn' | 'ar'): string[] {
  if (language === 'bn') {
    return text
      .split(/(?<=।)\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (language === 'ar') {
    return text
      .split(/(?<=[.؟!])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const parts = text.split(/(?<=\.)\s+/);
  const sentences: string[] = [];
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (
      sentences.length > 0 &&
      SENTENCE_ABBR_RE.test(sentences[sentences.length - 1])
    ) {
      sentences[sentences.length - 1] = `${sentences[sentences.length - 1]} ${trimmed}`;
    } else {
      sentences.push(trimmed);
    }
  }
  return sentences;
}

function splitLongParagraph(text: string, language: 'en' | 'bn' | 'ar'): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  if (cleaned.length <= 450) return [cleaned];

  const hasSeparator = language === 'bn' ? cleaned.includes('। ') : cleaned.includes('. ');
  if (!hasSeparator) return [cleaned];

  const sentences = splitIntoSentences(cleaned, language);
  if (sentences.length <= 3) return [cleaned];

  const chunks: string[] = [];
  for (let i = 0; i < sentences.length; i += 3) {
    chunks.push(sentences.slice(i, i + 3).join(' '));
  }
  return chunks;
}

function tryExtractIsnad(paragraph: string): { chain: string; body?: string } | null {
  if (!paragraph.includes('>') || paragraph.startsWith('>')) return null;

  const colonIdx = paragraph.indexOf(':');
  if (colonIdx > 12 && colonIdx < 520) {
    const beforeColon = paragraph.slice(0, colonIdx);
    const arrowCount = (beforeColon.match(/>/g) || []).length;
    if (arrowCount >= 1) {
      const chain = beforeColon.trim();
      const body = paragraph.slice(colonIdx + 1).trim();
      return { chain, body: body || undefined };
    }
  }

  const totalArrows = (paragraph.match(/>/g) || []).length;
  if (totalArrows >= 2 && paragraph.length < 380) {
    return { chain: paragraph.trim() };
  }

  return null;
}

export function formatTafsirParagraphs(rawText: string, language: 'en' | 'bn' | 'ar'): FormattedBlock[] {
  const normalized = (rawText || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const sections = normalized
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);

  const blocks: FormattedBlock[] = [];

  for (const section of sections) {
    const lines = section
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    for (const line of lines) {
      if (line.startsWith('>')) {
        const cleaned = line.replace(/^>+\s*/, '').trim();
        if (cleaned) {
          blocks.push({ kind: 'quote', text: cleaned });
        }
        continue;
      }

      const isnad = tryExtractIsnad(line);
      if (isnad) {
        blocks.push({ kind: 'isnad', chain: isnad.chain });
        if (isnad.body) {
          for (const chunk of splitLongParagraph(isnad.body, language)) {
            blocks.push({ kind: 'paragraph', text: chunk });
          }
        }
        continue;
      }

      for (const chunk of splitLongParagraph(line, language)) {
        blocks.push({ kind: 'paragraph', text: chunk });
      }
    }
  }

  return blocks;
}

function renderRichTafsirText(text: string): React.ReactNode {
  const segments = text.split(VERSE_OR_QURAN_RE);
  if (segments.length === 1) return text;
  return segments.map((seg, i) => {
    if (!seg) return null;
    if (/^\[\d{1,3}:\d{1,3}(?:[-–]\d{1,3})?\]$/.test(seg)) {
      return (
        <span
          key={i}
          className="font-medium tabular-nums"
          style={{ color: 'var(--accent)' }}
        >
          {seg}
        </span>
      );
    }
    if (seg.startsWith('﴿') && seg.endsWith('﴾')) {
      const isArabic = HAS_ARABIC_SCRIPT_RE.test(seg);
      return (
        <span
          key={i}
          dir={isArabic ? 'rtl' : undefined}
          className={isArabic ? 'font-arabic-amiri text-[1.12em] font-normal px-0.5' : 'font-medium'}
          style={{ color: 'var(--accent)' }}
        >
          {seg}
        </span>
      );
    }
    return <React.Fragment key={i}>{seg}</React.Fragment>;
  });
}

const IsnadBlock: React.FC<{ chain: string; isRtl: boolean }> = ({ chain, isRtl }) => {
  const [expanded, setExpanded] = useState(false);
  const firstNarrator = chain.split('>')[0]?.trim() || '';
  const stepCount = (chain.match(/>/g) || []).length + 1;

  return (
    <div
      className={`rounded-lg border px-3 py-2 text-xs ${isRtl ? 'text-right' : 'text-left'}`}
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-surface) 60%, transparent)',
        borderColor: 'var(--border-hairline)',
        color: 'var(--text-muted)',
      }}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer hover:opacity-80 transition-opacity"
        aria-expanded={expanded}
      >
        <span className="truncate font-sans text-[11px]">
          <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
            Chain of Narration
          </span>
          {!expanded && firstNarrator && (
            <span className="opacity-75">
              {' '}· {firstNarrator} ({stepCount} narrators)
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      {expanded && (
        <p className="mt-1.5 text-[11.5px] leading-relaxed font-sans" style={{ color: 'var(--text-muted)' }}>
          {chain.split('>').map((part, idx, arr) => (
            <React.Fragment key={idx}>
              <span>{part.trim()}</span>
              {idx < arr.length - 1 && (
                <span className="mx-1.5 opacity-60" aria-hidden="true">
                  →
                </span>
              )}
            </React.Fragment>
          ))}
        </p>
      )}
    </div>
  );
};

function shortBookLabel(entry: RawTafsirEntry): string {
  const raw = (entry.short_label || entry.source_name || '').trim();
  return raw.replace(/^Tafsir\s+/i, '').trim() || raw;
}

function matchesSourceRef(entry: RawTafsirEntry, src: SourceRef): boolean {
  const tokens = [src.source_slug, src.short_label, src.name, src.work]
    .filter((t): t is string => Boolean(t && t.trim()))
    .map((t) => t.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF\u0980-\u09FF]+/g, ''));

  const haystack = [entry.source_slug, entry.short_label, entry.source_name, entry.attribution]
    .filter((t): t is string => Boolean(t && t.trim()))
    .map((t) => t.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF\u0980-\u09FF]+/g, ''))
    .join(' ');

  return tokens.some((tok) => tok.length >= 3 && haystack.includes(tok));
}

/**
 * Reusable book-like formatted renderer for any raw Tafsir / Asbab Al-Nuzul entry.
 */
export const TafsirFormattedBody: React.FC<{ entry: RawTafsirEntry; verseKey: string }> = ({
  entry,
  verseKey,
}) => {
  const formattedBlocks = useMemo(
    () => formatTafsirParagraphs(entry.text, entry.language),
    [entry]
  );

  return (
    <article className="animate-fade-in">
      <div
        className="pb-4 mb-5 border-b flex flex-wrap items-baseline justify-between gap-2"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h3 className="font-editorial text-xl font-medium" style={{ color: 'var(--text-primary)' }}>
            {entry.source_name}
          </h3>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            {entry.attribution}
            {entry.group_range && entry.group_range !== verseKey
              ? ` · Covers ${entry.group_range}`
              : ''}
          </p>
        </div>
        <span
          className="text-[11px] px-2 py-0.5 rounded-md font-medium"
          style={{
            backgroundColor: entry.display_tier === 'primary' ? 'var(--accent-soft)' : 'var(--bg-surface)',
            color: entry.display_tier === 'primary' ? 'var(--accent)' : 'var(--text-muted)',
          }}
        >
          {entry.display_tier === 'primary'
            ? 'Primary Edition'
            : entry.display_tier === 'secondary'
            ? 'Secondary Commentary'
            : 'Classical Reference'}
        </span>
      </div>

      <div
        dir={entry.language === 'ar' ? 'rtl' : 'ltr'}
        lang={entry.language}
        className={`max-w-[68ch] space-y-4 ${
          entry.language === 'ar'
            ? 'font-arabic-amiri text-[22px] leading-[2.15] text-right'
            : entry.language === 'bn'
            ? 'font-bengali text-[16px] leading-[1.9] text-left'
            : 'font-editorial text-[15.5px] leading-7 text-left'
        }`}
        style={{ color: 'var(--text-primary)' }}
      >
        {formattedBlocks.map((block, idx) => {
          if (block.kind === 'isnad') {
            return (
              <IsnadBlock
                key={idx}
                chain={block.chain}
                isRtl={entry.language === 'ar'}
              />
            );
          }
          if (block.kind === 'quote') {
            return (
              <blockquote
                key={idx}
                className={`text-[0.93em] italic py-2.5 rounded-r-md ${
                  entry.language === 'ar'
                    ? 'pr-4 pl-3 border-r-2 text-right'
                    : 'pl-4 pr-3 border-l-2 text-left'
                }`}
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-secondary)',
                  backgroundColor: 'color-mix(in srgb, var(--bg-surface) 55%, transparent)',
                }}
              >
                {renderRichTafsirText(block.text)}
              </blockquote>
            );
          }
          return (
            <p
              key={idx}
              className={entry.language === 'ar' ? 'leading-[2.15] text-right' : 'leading-7 text-left'}
            >
              {renderRichTafsirText(block.text)}
            </p>
          );
        })}
      </div>
    </article>
  );
};

/**
 * Full inline 10-book verbatim Tafsir archive (no extra overlay screen!).
 * Used directly inside the Learn bottom panel and reused by RawTafsirDrawer if needed.
 */
export const InlineTafsirArchive: React.FC<InlineTafsirArchiveProps> = ({
  surahNumber,
  ayahNumber,
  rawExcerptRefs,
  verseKey,
  settings,
  initialSource,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [store, setStore] = useState<RawSurahStore | null>(null);
  const [sourceOrigin, setSourceOrigin] = useState<'starter' | 'cache' | 'remote'>('starter');
  const [tab, setTab] = useState<'en' | 'bn' | 'ar'>('en');
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const isStarterMode = settings.data_source_mode === 'starter';
  const owner = (settings.github_owner || '').trim() || DEFAULT_GITHUB_OWNER;
  const repo = (settings.github_repo || '').trim() || DEFAULT_GITHUB_REPO;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    loadRawTafsir(surahNumber, settings)
      .then((res) => {
        if (cancelled) return;
        setStore(res.data);
        setSourceOrigin(res.source);
        setError(res.error || null);
      })
      .catch((err) => {
        if (cancelled) return;
        setStore(null);
        setError(err instanceof Error ? err.message : 'Failed to load original tafsir.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    surahNumber,
    reloadTick,
    settings,
    settings.data_source_mode,
    settings.pinned_release_tag,
    settings.github_owner,
    settings.github_repo,
    settings.proxy_url,
  ]);

  const allEntriesForAyah = useMemo(
    () => resolveRawTafsirEntriesForAyah(store, surahNumber, ayahNumber, rawExcerptRefs),
    [store, surahNumber, ayahNumber, rawExcerptRefs]
  );

  const countByLang = useMemo(() => {
    const counts = { en: 0, bn: 0, ar: 0 };
    for (const entry of allEntriesForAyah) {
      const norm = normalizeTafsirLanguage(entry.language);
      if (norm === 'en' || norm === 'bn' || norm === 'ar') {
        counts[norm]++;
      }
    }
    return counts;
  }, [allEntriesForAyah]);

  // Honor clicked source badge automatically
  useEffect(() => {
    if (!initialSource || allEntriesForAyah.length === 0) return;
    const matched = allEntriesForAyah.find((entry) => matchesSourceRef(entry, initialSource));
    if (matched) {
      const lang = normalizeTafsirLanguage(matched.language);
      if (lang === 'en' || lang === 'bn' || lang === 'ar') {
        setTab(lang);
      }
      setSelectedBookId(matched.id);
    }
  }, [initialSource, allEntriesForAyah]);

  const entriesForTab = useMemo(
    () =>
      allEntriesForAyah
        .filter((entry) => normalizeTafsirLanguage(entry.language) === tab)
        .sort((a, b) => {
          const tierDiff = (TIER_ORDER[a.display_tier] ?? 2) - (TIER_ORDER[b.display_tier] ?? 2);
          if (tierDiff !== 0) return tierDiff;
          return a.source_name.localeCompare(b.source_name);
        }),
    [allEntriesForAyah, tab]
  );

  const activeEntry = useMemo(() => {
    if (entriesForTab.length === 0) return null;
    if (selectedBookId) {
      const found = entriesForTab.find((e) => e.id === selectedBookId);
      if (found) return found;
    }
    return entriesForTab.find((e) => e.display_tier === 'primary') || entriesForTab[0];
  }, [entriesForTab, selectedBookId]);

  const sourceCaption = isStarterMode
    ? store?.verse_range_note ||
      'Starter Preview excerpt. Connect your GitHub repository or Proxy URL in Settings for full verbatim editions.'
    : sourceOrigin === 'cache'
    ? `Served offline from ${settings.data_source_mode === 'proxy' ? 'Proxy' : `${owner}/${repo}`} LRU tafsir cache.`
    : `Fetched live from ${settings.data_source_mode === 'proxy' ? 'Proxy' : `${owner}/${repo}`} and saved in LRU cache.`;

  return (
    <div className="space-y-5">
      {/* Inline Header + Language Tabs + Wrapped Book Pills (no extra screen!) */}
      <div className="space-y-3 pb-4 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
            <BookOpenText className="w-3.5 h-3.5" />
            <span>Original Tafsir Archive · {verseKey}</span>
          </div>
          {!isStarterMode && (
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium hover:opacity-80 cursor-pointer disabled:opacity-40"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
                backgroundColor: 'var(--bg-canvas)',
              }}
              title="Reload from repository"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Reload</span>
            </button>
          )}
        </div>

        <div
          className="flex items-center gap-1 p-1 rounded-lg"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        >
          {(
            [
              ['en', `English (${countByLang.en})`],
              ['bn', `Bengali (${countByLang.bn})`],
              ['ar', `Arabic (${countByLang.ar})`],
            ] as const
          ).map(([lang, label]) => {
            const active = tab === lang;
            return (
              <button
                key={lang}
                type="button"
                onClick={() => {
                  setTab(lang);
                  setSelectedBookId(null);
                }}
                className="flex-1 py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap truncate cursor-pointer tabular-nums"
                style={{
                  backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        {entriesForTab.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {entriesForTab.map((entry) => {
              const isSelected = activeEntry?.id === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedBookId(entry.id)}
                  className="px-3 py-1.5 rounded-full border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
                  style={{
                    backgroundColor: isSelected ? 'var(--accent)' : 'var(--bg-canvas)',
                    borderColor: isSelected ? 'var(--accent)' : 'var(--border-hairline)',
                    color: isSelected ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                  }}
                >
                  {shortBookLabel(entry)}
                  {entry.display_tier === 'primary' && !isSelected && (
                    <span className="ml-1 opacity-60">•</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          <span>{sourceCaption}</span>
          {allEntriesForAyah.length > 0 && (
            <span className="font-medium tabular-nums shrink-0" style={{ color: 'var(--accent)' }}>
              {allEntriesForAyah.length} {allEntriesForAyah.length === 1 ? 'edition' : 'editions'} loaded
            </span>
          )}
        </div>
      </div>

      {/* Selected Book Content */}
      {loading ? (
        <div className="py-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent)' }} />
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Loading verbatim commentary for {verseKey}…
          </p>
        </div>
      ) : error ? (
        <div
          className="rounded-lg border p-4 space-y-2.5 text-sm"
          style={{
            borderColor: 'var(--danger)',
            backgroundColor: 'var(--bg-canvas)',
            color: 'var(--danger)',
          }}
          role="alert"
        >
          <p className="font-medium text-xs">
            Failed to load output/surah/{String(surahNumber).padStart(3, '0')}.json
          </p>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {error}
          </p>
          {!isStarterMode && (
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
                backgroundColor: 'var(--bg-elevated)',
              }}
            >
              <RefreshCw className="w-3 h-3" />
              Retry
            </button>
          )}
        </div>
      ) : !activeEntry ? (
        <div className="py-10 text-center max-w-sm mx-auto">
          <p className="font-editorial text-lg" style={{ color: 'var(--text-primary)' }}>
            No {tab === 'en' ? 'English' : tab === 'bn' ? 'Bengali' : 'Arabic'} verbatim entry stored for {verseKey}
          </p>
          <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {isStarterMode
              ? 'In Starter Preview mode, selected anchor verses include full excerpt samples. Switch to your connected GitHub data source in Settings to inspect the entire raw store.'
              : `No matching ${tab === 'en' ? 'English' : tab === 'bn' ? 'Bengali' : 'Arabic'} commentary was found in output/surah/${String(surahNumber).padStart(3, '0')}.json (${settings.data_source_mode === 'proxy' ? 'Proxy' : `${owner}/${repo}`}) for verse ${verseKey}.`}
          </p>
        </div>
      ) : (
        <TafsirFormattedBody entry={activeEntry} verseKey={verseKey} />
      )}
    </div>
  );
};

export const RawTafsirDrawer: React.FC<RawTafsirDrawerProps> = ({
  open,
  onClose,
  surahNumber,
  ayahNumber,
  rawExcerptRefs,
  surahNameEn,
  verseKey,
  settings,
  initialSource,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Original Verbatim Tafsir"
    >
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <aside
        className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l shadow-2xl animate-slide-right"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div
          className="flex items-center justify-between px-6 py-4 pt-[calc(env(safe-area-inset-top,0px)+1rem)] border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--accent)' }}>
              <BookOpenText className="w-3.5 h-3.5" />
              <span>Original Tafsir Archive</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{verseKey}</span>
            </div>
            <h2 className="font-editorial text-xl font-medium mt-0.5" style={{ color: 'var(--text-primary)' }}>
              {surahNameEn}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
            aria-label="Close tafsir drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pt-6 pb-[calc(env(safe-area-inset-bottom,0px)+6rem)] md:pb-[calc(env(safe-area-inset-bottom,0px)+2rem)]">
          <InlineTafsirArchive
            surahNumber={surahNumber}
            ayahNumber={ayahNumber}
            rawExcerptRefs={rawExcerptRefs}
            verseKey={verseKey}
            settings={settings}
            initialSource={initialSource}
          />
        </div>
      </aside>
    </div>
  );
};
