import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Loader2,
  PenLine,
  RefreshCw,
  ScrollText,
  Search,
} from 'lucide-react';
import type {
  AppSettings,
  HadithCollectionSummary,
  HadithMergedItem,
  HadithSectionItem,
  PersonalNote,
  ReadingLanguageSet,
} from '../types/schema';
import {
  getGradingTone,
  loadHadithCatalog,
  loadHadithEditionSection,
  loadHadithFullEdition,
  mergeHadithEditions,
  resolveCollectionSections,
} from '../services/hadithService';
import { OrnamentDivider } from './OrnamentDivider';
import { recordLiveHadithSessionState } from '../services/sessionRestore';

interface HadithViewProps {
  settings: AppSettings;
  bookmarkedIds: Set<string>;
  folderColorsByRefId?: Map<string, string[]>;
  notesByRefId: Record<string, PersonalNote>;
  initialCollectionId?: string | null;
  initialSectionNo?: string | null;
  onClearInitialTarget?: () => void;
  onUpdateLanguages: (next: ReadingLanguageSet) => void;
  onToggleBookmark: (payload: {
    refId: string;
    title: string;
    subtitle: string;
  }) => void;
  onSaveNote: (refId: string, content: string) => void;
}

export const HadithView: React.FC<HadithViewProps> = ({
  settings,
  bookmarkedIds,
  folderColorsByRefId,
  notesByRefId,
  initialCollectionId,
  initialSectionNo,
  onClearInitialTarget,
  onUpdateLanguages,
  onToggleBookmark,
  onSaveNote,
}) => {
  const [collections, setCollections] = useState<HadithCollectionSummary[]>([]);
  const [infoMap, setInfoMap] = useState<Record<string, unknown>>({});
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogFromCache, setCatalogFromCache] = useState(false);

  const [activeCollection, setActiveCollection] = useState<HadithCollectionSummary | null>(null);
  const [sectionSearch, setSectionSearch] = useState('');
  const [activeSection, setActiveSection] = useState<HadithSectionItem | null>(null);

  const [hadiths, setHadiths] = useState<HadithMergedItem[]>([]);
  const [hadithsLoading, setHadithsLoading] = useState(false);
  const [hadithsError, setHadithsError] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [openNoteRefId, setOpenNoteRefId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');
  const [savedToastRefId, setSavedToastRefId] = useState<string | null>(null);

  useEffect(() => {
    recordLiveHadithSessionState({
      hadithCollection: activeCollection?.id ?? null,
      hadithSection: activeSection?.number ?? null,
    });
  }, [activeCollection, activeSection]);

  const arabicFontClass =
    settings.arabic_font === 'scheherazade' ? 'font-arabic-scheherazade' : 'font-arabic-amiri';

  const languages: ReadingLanguageSet = useMemo(
    () => settings.hadith_languages || { ar: true, en: true, bn: true },
    [settings.hadith_languages]
  );

  const fetchCatalog = useCallback(async (force = false) => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const res = await loadHadithCatalog(force);
      setCollections(res.collections);
      setInfoMap(res.info as Record<string, unknown>);
      setCatalogFromCache(res.fromCache);
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : 'Unable to load Hadith collections.'
      );
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCatalog(false);
  }, [fetchCatalog]);

  const sections = useMemo<HadithSectionItem[]>(() => {
    if (!activeCollection) return [];
    return resolveCollectionSections(
      activeCollection,
      infoMap as Parameters<typeof resolveCollectionSections>[1]
    );
  }, [activeCollection, infoMap]);

  const filteredSections = useMemo(() => {
    const q = sectionSearch.trim().toLowerCase();
    if (!q) return sections;
    return sections.filter(
      (s) => s.title.toLowerCase().includes(q) || s.number.includes(q)
    );
  }, [sections, sectionSearch]);

  const openSectionReader = useCallback(
    async (
      col: HadithCollectionSummary,
      sec: HadithSectionItem | null,
      forceRefresh = false
    ) => {
      setActiveCollection(col);
      setActiveSection(sec || { number: 'all', title: col.title });
      setHadithsLoading(true);
      setHadithsError(null);
      setHadiths([]);
      setOpenNoteRefId(null);
      window.scrollTo({ top: 0, behavior: 'auto' });

      try {
        const useFull = !sec || sec.number === 'all';
        const [ar, en, bn] = await Promise.all([
          col.arabicEdition
            ? (useFull
                ? loadHadithFullEdition(col.arabicEdition.name, forceRefresh)
                : loadHadithEditionSection(col.arabicEdition.name, sec.number, forceRefresh)
              ).catch(() => null)
            : Promise.resolve(null),
          col.englishEdition
            ? (useFull
                ? loadHadithFullEdition(col.englishEdition.name, forceRefresh)
                : loadHadithEditionSection(col.englishEdition.name, sec.number, forceRefresh)
              ).catch(() => null)
            : Promise.resolve(null),
          col.bengaliEdition
            ? (useFull
                ? loadHadithFullEdition(col.bengaliEdition.name, forceRefresh)
                : loadHadithEditionSection(col.bengaliEdition.name, sec.number, forceRefresh)
              ).catch(() => null)
            : Promise.resolve(null),
        ]);

        const merged = mergeHadithEditions(ar, en, bn);
        if (merged.length === 0) {
          throw new Error('No narrations found for this book. Try refreshing or checking your connection.');
        }
        setHadiths(merged);
      } catch (err) {
        setHadithsError(err instanceof Error ? err.message : 'Failed to load this chapter.');
      } finally {
        setHadithsLoading(false);
      }
    },
    []
  );

  // Support deep-links from Home ("Moment of the Day") or Saved bookmarks/notes
  useEffect(() => {
    if (!initialCollectionId || collections.length === 0) return;
    const match = collections.find((c) => c.id === initialCollectionId);
    if (!match) return;
    const colSections = resolveCollectionSections(
      match,
      infoMap as Parameters<typeof resolveCollectionSections>[1]
    );
    setActiveCollection(match);
    setSectionSearch('');
    if (initialSectionNo) {
      if (initialSectionNo === 'all') {
        openSectionReader(match, null);
      } else {
        const secMatch = colSections.find((s) => s.number === initialSectionNo) || {
          number: initialSectionNo,
          title: `Book ${initialSectionNo}`,
        };
        openSectionReader(match, secMatch);
      }
    } else if (colSections.length <= 1) {
      openSectionReader(match, colSections[0] || null);
    } else {
      setActiveSection(null);
    }
    onClearInitialTarget?.();
  }, [initialCollectionId, initialSectionNo, collections, infoMap, openSectionReader, onClearInitialTarget]);

  const handleSelectCollection = (col: HadithCollectionSummary) => {
    setActiveCollection(col);
    setSectionSearch('');
    setHadithsError(null);
    const colSections = resolveCollectionSections(
      col,
      infoMap as Parameters<typeof resolveCollectionSections>[1]
    );
    // Short anthologies (like Nawawi 40 / Qudsi 40) open directly into their Hadiths
    if (colSections.length <= 1) {
      openSectionReader(col, colSections[0] || null);
    } else {
      setActiveSection(null);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const toggleLanguage = (key: keyof ReadingLanguageSet) => {
    const next = { ...languages, [key]: !languages[key] };
    if (!next.ar && !next.en && !next.bn) return;
    onUpdateLanguages(next);
  };

  const handleCopyHadith = (item: HadithMergedItem) => {
    if (!activeCollection) return;
    const parts = [
      `${activeCollection.title} — Hadith #${item.hadithnumber}`,
      languages.ar && item.arabicText ? item.arabicText : '',
      languages.en && item.englishText ? item.englishText : '',
      languages.bn && item.bengaliText ? item.bengaliText : '',
    ].filter(Boolean);
    navigator.clipboard?.writeText(parts.join('\n\n')).catch(() => {});
    setCopiedId(item.hadithnumber);
    window.setTimeout(() => setCopiedId((prev) => (prev === item.hadithnumber ? null : prev)), 1800);
  };

  const activeSectionIdx = useMemo(() => {
    if (!activeSection || sections.length === 0) return -1;
    return sections.findIndex((s) => s.number === activeSection.number);
  }, [activeSection, sections]);

  // -------------------------------------------------------------------------
  // LOADING / ERROR STATE (Catalog)
  // -------------------------------------------------------------------------
  if (catalogLoading && collections.length === 0) {
    return (
      <div className="py-32 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent)' }} />
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          Loading authentic Hadith catalog…
        </p>
      </div>
    );
  }

  if (catalogError && collections.length === 0) {
    return (
      <div className="max-w-md mx-auto px-6 py-28 text-center space-y-4">
        <AlertCircle className="w-7 h-7 mx-auto" style={{ color: 'var(--danger)' }} />
        <h1 className="font-editorial text-2xl" style={{ color: 'var(--text-primary)' }}>
          Could not reach Hadith archive
        </h1>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {catalogError}
        </p>
        <button
          type="button"
          onClick={() => fetchCatalog(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // LEVEL 3: SECTION HADITH READER
  // -------------------------------------------------------------------------
  if (activeCollection && activeSection) {
    const prevSec = activeSectionIdx > 0 ? sections[activeSectionIdx - 1] : null;
    const nextSec =
      activeSectionIdx >= 0 && activeSectionIdx < sections.length - 1
        ? sections[activeSectionIdx + 1]
        : null;

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-28 md:pb-20 animate-fade-in">
        {/* Top Back + Language Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <button
            type="button"
            onClick={() => {
              if (sections.length > 1) {
                setActiveSection(null);
              } else {
                setActiveSection(null);
                setActiveCollection(null);
              }
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer hover:opacity-80"
            style={{ color: 'var(--accent)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{sections.length > 1 ? `Books · ${activeCollection.title}` : 'All Collections'}</span>
          </button>

          <div
            className="inline-flex items-center gap-0.5 p-0.5 rounded-lg border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
            role="group"
            aria-label="Hadith display languages"
          >
            {activeCollection.arabicEdition && (
              <button
                type="button"
                onClick={() => toggleLanguage('ar')}
                aria-pressed={languages.ar}
                className="px-2.5 py-1 rounded-md text-xs font-arabic-amiri cursor-pointer transition-colors"
                style={{
                  backgroundColor: languages.ar ? 'var(--bg-elevated)' : 'transparent',
                  color: languages.ar ? 'var(--accent)' : 'var(--text-muted)',
                }}
              >
                عربي
              </button>
            )}
            {activeCollection.englishEdition && (
              <button
                type="button"
                onClick={() => toggleLanguage('en')}
                aria-pressed={languages.en}
                className="px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: languages.en ? 'var(--bg-elevated)' : 'transparent',
                  color: languages.en ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                EN
              </button>
            )}
            {activeCollection.bengaliEdition && (
              <button
                type="button"
                onClick={() => toggleLanguage('bn')}
                aria-pressed={languages.bn}
                className="px-2.5 py-1 rounded-md text-[11px] font-bengali-ui font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: languages.bn ? 'var(--bg-elevated)' : 'transparent',
                  color: languages.bn ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                বাংলা
              </button>
            )}
          </div>
        </div>

        {/* Chapter Header */}
        <header className="text-center mb-7">
          <p className="text-xs font-medium tracking-wide" style={{ color: 'var(--accent)' }}>
            {activeCollection.title}
            {activeSection.number !== 'all' ? ` · Book ${activeSection.number}` : ''}
          </p>
          <h1
            className="font-editorial text-2xl sm:text-3xl font-medium mt-1.5 leading-snug"
            style={{ color: 'var(--text-primary)' }}
          >
            {activeSection.title}
          </h1>
          {hadiths.length > 0 && (
            <p className="mt-1.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {hadiths.length} narration{hadiths.length === 1 ? '' : 's'}
              {!activeCollection.bengaliEdition ? ' · বাংলা unavailable for this edition' : ''}
            </p>
          )}
        </header>

        {hadithsLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent)' }} />
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Loading narrations…
            </p>
          </div>
        ) : hadithsError ? (
          <div
            className="rounded-2xl border p-8 text-center space-y-3"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              Could not load this chapter
            </p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {hadithsError}
            </p>
            <button
              type="button"
              onClick={() => openSectionReader(activeCollection, activeSection, true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {hadiths.map((item) => {
              const refId = `${activeCollection.id}:${activeSection.number}:${item.hadithnumber}`;
              const isBookmarked = bookmarkedIds.has(refId);
              const note = notesByRefId[refId];
              const isNoteOpen = openNoteRefId === refId;
              const grade = item.grades[0]?.grade;
              const gradeTone = grade ? getGradingTone(grade) : null;
              const showSavedBadge = savedToastRefId === refId;

              return (
                <article
                  key={refId}
                  className="rounded-2xl border p-5 sm:p-7 transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  {/* Hadith Header Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-xs font-semibold tabular-nums px-2.5 py-0.5 rounded-full"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent)',
                        }}
                      >
                        Hadith #{item.hadithnumber}
                      </span>
                      {grade && gradeTone && (
                        <span
                          className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                          style={{ backgroundColor: gradeTone.bg, color: gradeTone.fg }}
                          title={item.grades[0]?.name || 'Scholarly grading'}
                        >
                          {grade}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {(folderColorsByRefId?.get(refId) || []).length > 0 && (
                        <span className="inline-flex items-center gap-1 mr-1" aria-hidden="true">
                          {(folderColorsByRefId?.get(refId) || []).slice(0, 3).map((hex, i) => (
                            <span
                              key={`${hex}-${i}`}
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onToggleBookmark({
                            refId,
                            title: `${activeCollection.title} · #${item.hadithnumber}`,
                            subtitle:
                              item.englishText.slice(0, 140) ||
                              item.arabicText.slice(0, 100),
                          })
                        }
                        className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg cursor-pointer"
                        style={{
                          color: isBookmarked ? 'var(--accent)' : 'var(--text-muted)',
                          backgroundColor: isBookmarked ? 'var(--accent-soft)' : 'transparent',
                        }}
                        aria-label={isBookmarked ? 'Manage bookmark folders' : 'Bookmark Hadith'}
                        title={isBookmarked ? 'Bookmarked (manage folders)' : 'Bookmark to folder'}
                      >
                        <Bookmark
                          className="w-4 h-4"
                          fill={isBookmarked ? 'currentColor' : 'none'}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (isNoteOpen) {
                            setOpenNoteRefId(null);
                          } else {
                            setDraftNote(note?.content || '');
                            setOpenNoteRefId(refId);
                          }
                        }}
                        className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg cursor-pointer"
                        style={{
                          color: note?.content || isNoteOpen ? 'var(--accent)' : 'var(--text-muted)',
                          backgroundColor: isNoteOpen ? 'var(--accent-soft)' : 'transparent',
                        }}
                        aria-label="Personal note"
                        title="Add or edit reflection"
                      >
                        <PenLine className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyHadith(item)}
                        className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg cursor-pointer"
                        style={{
                          color:
                            copiedId === item.hadithnumber
                              ? 'var(--accent)'
                              : 'var(--text-muted)',
                        }}
                        aria-label="Copy Hadith"
                        title={copiedId === item.hadithnumber ? 'Copied' : 'Copy Hadith'}
                      >
                        {copiedId === item.hadithnumber ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Arabic Text */}
                  {languages.ar && item.arabicText && (
                    <p
                      dir="rtl"
                      lang="ar"
                      className={`${arabicFontClass} text-right leading-[2.15]`}
                      style={{
                        fontSize: `${Math.max(22, settings.arabic_size - 6)}px`,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {item.arabicText}
                    </p>
                  )}

                  {/* English Translation */}
                  {languages.en && item.englishText && (
                    <p
                      lang="en"
                      className={`font-editorial leading-[1.82] ${
                        languages.ar && item.arabicText
                          ? 'mt-5 pt-4 border-t'
                          : ''
                      }`}
                      style={{
                        fontSize: `${Math.max(15, settings.translation_size - 1)}px`,
                        color: 'var(--text-secondary)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {item.englishText}
                    </p>
                  )}

                  {/* Bengali Translation */}
                  {languages.bn && item.bengaliText && (
                    <p
                      lang="bn"
                      className={`font-bengali leading-[1.9] ${
                        (languages.ar && item.arabicText) || (languages.en && item.englishText)
                          ? 'mt-4 pt-4 border-t'
                          : ''
                      }`}
                      style={{
                        fontSize: `${Math.max(14, settings.translation_size - 2)}px`,
                        color: 'var(--text-secondary)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {item.bengaliText}
                    </p>
                  )}

                  {/* Inline Note Editor */}
                  {isNoteOpen && (
                    <div
                      className="mt-5 pt-4 border-t animate-fade-in"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <textarea
                        rows={3}
                        value={draftNote}
                        onChange={(e) => setDraftNote(e.target.value)}
                        placeholder="Write a personal reflection on this Hadith (saved privately on this device)…"
                        className="w-full rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed resize-none focus:outline-none"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <div className="mt-2.5 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setOpenNoteRefId(null)}
                          className="px-3 py-1.5 text-xs rounded-lg cursor-pointer"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSaveNote(refId, draftNote);
                            setOpenNoteRefId(null);
                            setSavedToastRefId(refId);
                            window.setTimeout(() => setSavedToastRefId(null), 2200);
                          }}
                          className="px-4 py-1.5 text-xs font-medium rounded-lg cursor-pointer"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-contrast)',
                          }}
                        >
                          Save Reflection
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Always-visible saved reflection preview */}
                  {!isNoteOpen && (note?.content || showSavedBadge) && (
                    <div
                      className="mt-4 pt-3.5 border-t"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
                          style={{ color: 'var(--accent)' }}
                        >
                          <PenLine className="w-3 h-3" />
                          <span>Your Reflection</span>
                          {showSavedBadge && (
                            <span
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px]"
                              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                            >
                              <Check className="w-2.5 h-2.5" />
                              Saved
                            </span>
                          )}
                        </span>
                        {note?.content && (
                          <button
                            type="button"
                            onClick={() => {
                              setDraftNote(note.content);
                              setOpenNoteRefId(refId);
                            }}
                            className="text-[11px] font-medium cursor-pointer hover:opacity-80"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            Edit
                          </button>
                        )}
                      </div>
                      {note?.content && (
                        <p
                          className="font-editorial text-sm leading-relaxed whitespace-pre-wrap rounded-xl px-3.5 py-2.5 border-l-2"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--accent)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          {note.content}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Prev / Next Book Navigation */}
        {(prevSec || nextSec) && (
          <div className="mt-8 flex items-stretch gap-3">
            {prevSec ? (
              <button
                type="button"
                onClick={() => openSectionReader(activeCollection, prevSec)}
                className="flex-1 flex items-center gap-2.5 px-4 py-3.5 rounded-xl border text-left cursor-pointer hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <ChevronLeft className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <div className="min-w-0">
                  <p className="text-[10.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Previous Book
                  </p>
                  <p className="font-editorial text-sm truncate" style={{ color: 'var(--text-primary)' }}>
                    {prevSec.title}
                  </p>
                </div>
              </button>
            ) : (
              <div className="flex-1 hidden sm:block" />
            )}
            {nextSec ? (
              <button
                type="button"
                onClick={() => openSectionReader(activeCollection, nextSec)}
                className="flex-1 flex items-center justify-end gap-2.5 px-4 py-3.5 rounded-xl border text-right cursor-pointer hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <div className="min-w-0">
                  <p className="text-[10.5px] font-semibold" style={{ color: 'var(--accent)' }}>
                    Next Book
                  </p>
                  <p className="font-editorial text-sm truncate" style={{ color: 'var(--text-primary)' }}>
                    {nextSec.title}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              </button>
            ) : (
              <div className="flex-1 hidden sm:block" />
            )}
          </div>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // LEVEL 2: BOOKS / CATEGORIES LIST
  // -------------------------------------------------------------------------
  if (activeCollection) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-28 md:pb-20 animate-fade-in">
        <button
          type="button"
          onClick={() => {
            setActiveCollection(null);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer hover:opacity-80 mb-5"
          style={{ color: 'var(--accent)' }}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All Collections</span>
        </button>

        <header className="text-center">
          <p
            dir="rtl"
            lang="ar"
            className={`${arabicFontClass} text-3xl sm:text-4xl leading-normal`}
            style={{ color: 'var(--accent)' }}
          >
            {activeCollection.titleAr}
          </p>
          <h1
            className="font-editorial text-2xl sm:text-3xl font-medium mt-1"
            style={{ color: 'var(--text-primary)' }}
          >
            {activeCollection.title}
          </h1>
          <p className="text-xs sm:text-sm mt-1.5" style={{ color: 'var(--text-muted)' }}>
            {activeCollection.author}
          </p>
          <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px]">
            {activeCollection.arabicEdition && (
              <span
                className="px-2 py-0.5 rounded-full font-medium"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                Arabic
              </span>
            )}
            {activeCollection.englishEdition && (
              <span
                className="px-2 py-0.5 rounded-full font-medium"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
              >
                English
              </span>
            )}
            {activeCollection.bengaliEdition && (
              <span
                className="px-2 py-0.5 rounded-full font-medium font-bengali-ui"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
              >
                বাংলা
              </span>
            )}
          </div>
        </header>

        <OrnamentDivider className="my-6" />

        {/* Filter Chapters */}
        {sections.length > 5 && (
          <div className="relative mb-5">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={sectionSearch}
              onChange={(e) => setSectionSearch(e.target.value)}
              placeholder={`Search books in ${activeCollection.title}…`}
              className="w-full rounded-xl border pl-10 pr-4 py-2.5 text-sm focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
        )}

        {filteredSections.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <p className="font-editorial text-base" style={{ color: 'var(--text-secondary)' }}>
              {sections.length === 0
                ? 'Open the full collection to browse all narrations.'
                : 'No books match your search.'}
            </p>
            {sections.length === 0 && (
              <button
                type="button"
                onClick={() => openSectionReader(activeCollection, null)}
                className="px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                Open Full Collection
              </button>
            )}
          </div>
        ) : (
          <div
            className="rounded-2xl border divide-y overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {filteredSections.map((sec) => (
              <button
                key={sec.number}
                type="button"
                onClick={() => openSectionReader(activeCollection, sec)}
                className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02] cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold tabular-nums shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--accent)',
                    }}
                  >
                    {sec.number}
                  </span>
                  <div className="min-w-0">
                    <p
                      className="font-editorial text-base font-medium truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {sec.title}
                    </p>
                    {sec.firstHadith !== undefined && sec.lastHadith !== undefined && (
                      <p className="text-[11px] tabular-nums mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        Hadith {sec.firstHadith}–{sec.lastHadith}
                        {sec.count ? ` · ${sec.count}` : ''}
                      </p>
                    )}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // LEVEL 1: COLLECTIONS GRID
  // -------------------------------------------------------------------------
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-20 animate-fade-in">
      <header className="text-center">
        <p
          className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide"
          style={{ color: 'var(--accent)' }}
        >
          <ScrollText className="w-3.5 h-3.5" />
          Authentic Prophetic Traditions
        </p>
        <h1
          className="font-editorial text-3xl sm:text-4xl mt-2 font-medium"
          style={{ color: 'var(--text-primary)' }}
        >
          Hadith Library
        </h1>
        <p className="mt-2 text-sm max-w-lg mx-auto" style={{ color: 'var(--text-secondary)' }}>
          Browse major classical collections with Arabic, English, and Bengali translations—cached lazily for offline study.
        </p>
        <div className="mt-3 flex items-center justify-center gap-3 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <span>{catalogFromCache ? 'Catalog cached offline' : 'Live via hadith-api'}</span>
          <button
            type="button"
            onClick={() => fetchCatalog(true)}
            className="inline-flex items-center gap-1 hover:opacity-80 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${catalogLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      <OrnamentDivider className="my-7" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {collections.map((col) => {
          const secCount = resolveCollectionSections(
            col,
            infoMap as Parameters<typeof resolveCollectionSections>[1]
          ).length;
          const langs = [
            col.arabicEdition ? 'AR' : '',
            col.englishEdition ? 'EN' : '',
            col.bengaliEdition ? 'বাংলা' : '',
          ].filter(Boolean);

          return (
            <button
              key={col.id}
              type="button"
              onClick={() => handleSelectCollection(col)}
              className="group rounded-2xl border p-5 text-left flex flex-col justify-between gap-4 transition-colors hover:border-[var(--accent)] cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div>
                <p
                  dir="rtl"
                  lang="ar"
                  className={`${arabicFontClass} text-2xl leading-normal text-right`}
                  style={{ color: 'var(--accent)' }}
                >
                  {col.titleAr}
                </p>
                <h2
                  className="font-editorial text-lg font-medium mt-2 leading-snug group-hover:text-[var(--accent)] transition-colors"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {col.title}
                </h2>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {col.author}
                </p>
                <p className="text-xs mt-2.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {col.description}
                </p>
              </div>

              <div
                className="pt-3 border-t flex items-center justify-between gap-2 text-[11px]"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
              >
                <span className="font-medium tracking-wide">{langs.join(' · ') || 'Text'}</span>
                <span className="tabular-nums">
                  {secCount > 1 ? `${secCount} books` : 'Full collection'} →
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
