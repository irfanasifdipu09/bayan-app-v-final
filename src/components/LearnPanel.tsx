import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpenText,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flag,
  Languages,
  Lightbulb,
  ListChecks,
  Loader2,
  Pause,
  PenLine,
  Pin,
  Play,
  ScrollText,
  Share2,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  AppSurahData,
  AyahRecord,
  PersonalNote,
  RawTafsirEntry,
  SourceRef,
  TranslationMode,
  WordMorphology,
} from '../types/schema';
import {
  coerceShanENuzul,
  findMatchingWordSpotlight,
  getAyahTransliteration,
  getRelationMeta,
  getWordSpotlightRoot,
  getWordSpotlightText,
  resolveDigestForAyah,
} from '../utils/study';
import { buildFlagIssueUrl } from '../services/dataSource';
import {
  getCachedSurahBengaliMap,
  loadSurahBengaliMeanings,
  lookupWordBengaliMeaning,
  type SurahBengaliWordMap,
} from '../services/wordMeaningService';
import { SourceBadges } from './SourceBadge';
import { FloatingRightRail } from './FloatingRightRail';
import { WordPopover } from './WordPopover';
import { InlineTafsirArchive, TafsirFormattedBody } from './RawTafsirDrawer';

type LearnTab = 'reflections' | 'words' | 'nuances' | 'shan' | 'raw' | 'outline';

interface LearnPanelProps {
  surah: AppSurahData;
  displayNameEn: string;
  ayah: AyahRecord;
  totalVerses: number;
  settings: AppSettings;
  dataVersion: string;
  arabicFontClass: string;
  isBookmarked: boolean;
  folderColors?: string[];
  isPinned?: boolean;
  note?: PersonalNote;
  asbabRawEntry: RawTafsirEntry | null;
  audioPlaying: boolean;
  audioLoading: boolean;
  audioError: string | null;
  isModal?: boolean;
  onChangeAyah: (ayahNumber: number) => void;
  onChangeTranslationMode: (mode: TranslationMode) => void;
  onToggleTransliteration?: () => void;
  onToggleAudio: () => void;
  onToggleBookmark: () => void;
  onTogglePin?: () => void;
  onSaveNote: (content: string) => void;
  onJumpToSeerahEvent: (eventId: string) => void;
  onOpenRawTafsir: (initialSource?: SourceRef | null) => void;
  onCloseModal?: () => void;
}

export const LearnPanel: React.FC<LearnPanelProps> = ({
  surah,
  displayNameEn,
  ayah,
  totalVerses,
  settings,
  dataVersion,
  arabicFontClass,
  isBookmarked,
  folderColors,
  isPinned,
  note,
  asbabRawEntry,
  audioPlaying,
  audioLoading,
  audioError,
  isModal = false,
  onChangeAyah,
  onChangeTranslationMode,
  onToggleTransliteration,
  onToggleAudio,
  onToggleBookmark,
  onTogglePin,
  onSaveNote,
  onJumpToSeerahEvent,
  onOpenRawTafsir,
  onCloseModal,
}) => {
  const [activeTab, setActiveTab] = useState<LearnTab>('reflections');
  const [rawInitialSource, setRawInitialSource] = useState<SourceRef | null>(null);
  const [digestScope, setDigestScope] = useState<'ayah' | 'group'>('ayah');
  const [noteOpen, setNoteOpen] = useState(false);
  const [draftNote, setDraftNote] = useState(note?.content || '');
  const [savedNoteToast, setSavedNoteToast] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [includeHeadlineInShare, setIncludeHeadlineInShare] = useState(true);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [swipeDir, setSwipeDir] = useState<'left' | 'right' | null>(null);

  // Floating anchored word popover state (zero layout shift!)
  const [popoverWord, setPopoverWord] = useState<WordMorphology | null>(null);
  const [popoverWordIndex, setPopoverWordIndex] = useState<number | undefined>(undefined);
  const [popoverAnchor, setPopoverAnchor] = useState<DOMRect | null>(null);
  const [surahBnMap, setSurahBnMap] = useState<SurahBengaliWordMap | null>(() =>
    getCachedSurahBengaliMap(surah.surah_number)
  );

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const shareRef = useRef<HTMLDivElement | null>(null);
  const contentPanelRef = useRef<HTMLDivElement | null>(null);

  const resolved = useMemo(() => resolveDigestForAyah(surah, ayah), [surah, ayah]);

  const activeDigest = useMemo(() => {
    if (digestScope === 'group' && resolved.groupDigest) {
      const gd = resolved.groupDigest;
      return {
        headline: gd.headline,
        headline_sources: gd.headline_sources,
        shan_e_nuzul: coerceShanENuzul(gd.shan_e_nuzul_digest ?? gd.shan_e_nuzul),
        takeaway_bn: gd.takeaway_bn ?? null,
        word_spotlights: gd.word_spotlights,
        arabic_nuances_explained: gd.arabic_nuances_explained,
        key_lessons: gd.key_lessons ?? null,
      };
    }
    return resolved.digest;
  }, [digestScope, resolved]);

  const classicalSectionInfo = useMemo(() => {
    const sec =
      ayah?.sections && typeof ayah.sections === 'object'
        ? (ayah.sections as Record<string, unknown>)
        : null;
    if (!sec) return { points: [] as string[], historical: '' };
    const ktl =
      sec.key_themes_and_lessons && typeof sec.key_themes_and_lessons === 'object'
        ? (sec.key_themes_and_lessons as Record<string, unknown>)
        : null;
    const rawPts = ktl && Array.isArray(ktl.points) ? ktl.points : [];
    const points = rawPts.map((p) => (typeof p === 'string' ? p.trim() : '')).filter(Boolean);
    const histRaw = sec.historical_context;
    const historical =
      typeof histRaw === 'string'
        ? histRaw.trim()
        : histRaw && typeof histRaw === 'object'
        ? String(
            (histRaw as Record<string, unknown>).summary ??
              (histRaw as Record<string, unknown>).text ??
              ''
          ).trim()
        : '';
    return { points, historical };
  }, [ayah?.sections]);

  const showTransliteration = settings.show_transliteration !== false;
  const showWordByWord = settings.show_word_by_word !== false;

  const validSeerahLinks = useMemo(
    () =>
      (Array.isArray(ayah?.seerah_links) ? ayah.seerah_links : []).filter((link) =>
        Boolean(link && link.event_id && link.title)
      ),
    [ayah?.seerah_links]
  );

  const matchedSpotlight = useMemo(
    () => findMatchingWordSpotlight(popoverWord, activeDigest.word_spotlights),
    [popoverWord, activeDigest.word_spotlights]
  );

  // Reset per-verse ephemeral UI when changing ayah (keep saved draft synced)
  useEffect(() => {
    setPopoverWord(null);
    setPopoverWordIndex(undefined);
    setPopoverAnchor(null);
    setDigestScope('ayah');
    setRawInitialSource(null);
    setNoteOpen(false);
    setShareOpen(false);
    setCopiedMsg(false);
  }, [ayah.verse_key]);

  // Prefetch Bengali word-by-word meanings for active Surah (cached offline permanently)
  useEffect(() => {
    let active = true;
    const syncMap = getCachedSurahBengaliMap(surah.surah_number);
    setSurahBnMap(syncMap);
    loadSurahBengaliMeanings(surah.surah_number)
      .then((map) => {
        if (active && map) setSurahBnMap(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [surah.surah_number]);

  useEffect(() => {
    setDraftNote(note?.content || '');
  }, [ayah.verse_key, note?.content]);

  const selectTabAndScroll = (tab: LearnTab, source?: SourceRef | null) => {
    setPopoverWord(null);
    setPopoverWordIndex(undefined);
    setPopoverAnchor(null);
    if (tab === 'raw') {
      setRawInitialSource(source || null);
    }
    setActiveTab(tab);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        contentPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  };

  // Dismiss share popover on outside click
  useEffect(() => {
    if (!shareOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setShareOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [shareOpen]);

  // Clear swipe animation class after transition
  useEffect(() => {
    if (!swipeDir) return;
    const t = setTimeout(() => setSwipeDir(null), 240);
    return () => clearTimeout(t);
  }, [swipeDir]);

  const goPrev = () => {
    if (ayah.ayah_number > 1) {
      setSwipeDir('left');
      onChangeAyah(ayah.ayah_number - 1);
    }
  };

  const goNext = () => {
    if (ayah.ayah_number < totalVerses) {
      setSwipeDir('right');
      onChangeAyah(ayah.ayah_number + 1);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.closest('[data-no-swipe="true"]') ||
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT')
    ) {
      touchStartX.current = null;
      touchStartY.current = null;
      return;
    }
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.45) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const buildShareText = (withHeadline: boolean) => {
    const arabic = (ayah.arabic_uthmani ?? ayah.arabic ?? ayah.text_uthmani ?? '').trim();
    const lines = [`${displayNameEn} (${ayah.verse_key})`, '', arabic];
    if (ayah.translation_en) lines.push('', ayah.translation_en);
    if (ayah.translation_bn) lines.push('', ayah.translation_bn);
    if (withHeadline && activeDigest.headline) {
      lines.push('', `Insight: ${activeDigest.headline}`);
    }
    return lines.join('\n');
  };

  const handleCopyShare = async () => {
    const text = buildShareText(includeHeadlineInShare);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedMsg(true);
    setTimeout(() => {
      setCopiedMsg(false);
      setShareOpen(false);
    }, 1500);
  };

  const handleNativeShare = async () => {
    const text = buildShareText(includeHeadlineInShare);
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `${displayNameEn} ${ayah.verse_key}`, text });
        setShareOpen(false);
        return;
      } catch {
        // user cancelled or unavailable
      }
    }
    await handleCopyShare();
  };

  const handleWordClick = (
    w: WordMorphology,
    wordIdx: number,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (popoverWord?.position === w.position) {
      setPopoverWord(null);
      setPopoverWordIndex(undefined);
      setPopoverAnchor(null);
      return;
    }
    setPopoverAnchor(e.currentTarget.getBoundingClientRect());
    setPopoverWordIndex(wordIdx);
    setPopoverWord(w);
  };

  const flagUrl = buildFlagIssueUrl({
    owner: settings.github_owner,
    repo: settings.github_repo,
    kind: 'verse',
    refId: ayah.verse_key,
    dataVersion,
    titleSnippet: displayNameEn,
  });

  const arabicText = ayah.arabic_uthmani ?? ayah.arabic ?? ayah.text_uthmani ?? '';
  const ayahTranslit = useMemo(() => getAyahTransliteration(ayah), [ayah]);
  const hasEn = settings.translation_mode === 'en' || settings.translation_mode === 'both';
  const hasBn = settings.translation_mode === 'bn' || settings.translation_mode === 'both';
  const reflectionsCount = [
    activeDigest.headline,
    activeDigest.takeaway_bn?.summary,
    activeDigest.key_lessons?.points?.length ? 'lessons' : '',
  ].filter(Boolean).length;
  const wordsCount =
    (Array.isArray(ayah.words) ? ayah.words.length : 0) +
    (Array.isArray(activeDigest.word_spotlights) ? activeDigest.word_spotlights.length : 0);
  const nuancesCount = Array.isArray(activeDigest.arabic_nuances_explained)
    ? activeDigest.arabic_nuances_explained.length
    : 0;
  const hasShan = Boolean(activeDigest.shan_e_nuzul?.summary || asbabRawEntry);
  const hasOutline =
    classicalSectionInfo.points.length > 0 || Boolean(classicalSectionInfo.historical);

  const selectorTabs: Array<{
    id: LearnTab | 'raw';
    label: string;
    hint: string;
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
    badge?: string;
    visible: boolean;
  }> = [
    {
      id: 'reflections',
      label: 'Reflections',
      hint: 'Theme, বাংলা & lessons',
      icon: Sparkles,
      badge: reflectionsCount > 0 ? String(reflectionsCount) : undefined,
      visible: true,
    },
    {
      id: 'words',
      label: 'Words & Roots',
      hint: 'Tap words for EN/BN grammar',
      icon: Languages,
      badge: wordsCount > 0 ? String(ayah.words?.length || activeDigest.word_spotlights?.length) : undefined,
      visible: showWordByWord && wordsCount > 0,
    },
    {
      id: 'nuances',
      label: 'Arabic Nuances',
      hint: 'Eloquence & rhetoric notes',
      icon: Lightbulb,
      badge: nuancesCount > 0 ? String(nuancesCount) : undefined,
      visible: nuancesCount > 0,
    },
    {
      id: 'shan',
      label: 'Shan-e-Nuzul',
      hint: hasShan ? 'Why this verse was revealed' : 'No specific report',
      icon: ScrollText,
      visible: true,
    },
    {
      id: 'raw',
      label: 'Original Tafsir',
      hint: '10-book verbatim archive',
      icon: BookOpenText,
      badge: '10 Books',
      visible: true,
    },
    {
      id: 'outline',
      label: 'Outline & Refs',
      hint: 'Ibn Kathir headings & history',
      icon: ListChecks,
      badge:
        classicalSectionInfo.points.length > 0
          ? String(classicalSectionInfo.points.length)
          : undefined,
      visible: hasOutline,
    },
  ];

  const visibleTabs = selectorTabs.filter((t) => t.visible);

  // If the current tab isn't available on the new ayah, smoothly return to Reflections
  useEffect(() => {
    if (
      activeTab !== 'reflections' &&
      activeTab !== 'shan' &&
      !visibleTabs.some((t) => t.id === activeTab)
    ) {
      setActiveTab('reflections');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ayah.verse_key, showWordByWord]);

  const animClass =
    swipeDir === 'right'
      ? 'animate-slide-right'
      : swipeDir === 'left'
      ? 'animate-slide-left'
      : 'animate-fade-in';

  const renderHeadingList = (compactMobile = false, onAfterSelect?: () => void) => (
    <div
      data-no-swipe="true"
      className={compactMobile ? 'grid grid-cols-2 gap-2' : 'flex flex-col'}
    >
      {visibleTabs.map((item) => {
        const Icon = item.icon;
        const isRaw = item.id === 'raw';
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              selectTabAndScroll(item.id, null);
              onAfterSelect?.();
            }}
            className={
              compactMobile
                ? 'flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer min-w-0'
                : 'group relative flex items-start gap-2.5 px-3.5 py-3 text-left transition-colors cursor-pointer border-l-2'
            }
            style={
              compactMobile
                ? {
                    backgroundColor: active
                      ? 'var(--accent-soft)'
                      : isRaw
                      ? 'var(--bg-surface)'
                      : 'var(--bg-elevated)',
                    borderColor: active
                      ? 'var(--accent)'
                      : isRaw
                      ? 'var(--border-strong)'
                      : 'var(--border-hairline)',
                  }
                : {
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    borderLeftColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                  }
            }
          >
            <Icon
              className="w-4 h-4 mt-0.5 shrink-0"
              style={{ color: active || isRaw ? 'var(--accent)' : 'var(--text-muted)' }}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className="text-xs font-semibold leading-snug"
                  style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                >
                  {item.label}
                </span>
                {item.badge && (
                  <span
                    className="text-[10px] font-medium tabular-nums px-1.5 py-0.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: active ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                      color: isRaw ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </div>
              {!compactMobile && (
                <p
                  className="text-[11px] leading-snug mt-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {item.hint}
                </p>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative md:px-14"
    >

      {/* Floating Auto-Collapsing Right-Side Headings Rail (1-click vertical dock + expandable labels) */}
      <FloatingRightRail
        ariaLabel="Ayah study headings"
        title={`On Ayah ${ayah.verse_key}`}
        meta={`${Math.max(1, visibleTabs.findIndex((t) => t.id === activeTab) + 1)}/${visibleTabs.length}`}
        quickItems={visibleTabs.map((item) => {
          const Icon = item.icon;
          return {
            id: item.id,
            label: item.badge ? `${item.label} (${item.badge})` : item.label,
            active: activeTab === item.id,
            short: <Icon className="w-4 h-4" />,
            onSelect: () => selectTabAndScroll(item.id, null),
          };
        })}
        insideModal={isModal}
      >
        {({ collapse }) => renderHeadingList(false, collapse)}
      </FloatingRightRail>

      {/* Main Centered Reading Column (uncluttered breathing room on both sides) */}
      <div className="max-w-3xl mx-auto">
        <div className="w-full space-y-5">
          {/* HERO: Focused Quran Ayah Card */}
          <article
            className={`rounded-2xl border px-5 sm:px-8 py-7 sm:py-9 shadow-[0_2px_20px_rgba(28,25,23,0.03)] transition-colors ${animClass}`}
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
          {/* Verse Top Strip: Ref + Translation Selector + Audio Listen */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 mb-7">
            <div className="flex items-center gap-2">
              <span
                className="text-xs font-semibold tabular-nums tracking-wide px-2.5 py-1 rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                {ayah.verse_key}
              </span>
              {isModal && onCloseModal && (
                <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  {displayNameEn}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div
                className="inline-flex items-center p-0.5 rounded-lg border"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
                role="group"
                aria-label="Learn translations"
              >
                {(
                  [
                    ['en', 'EN'],
                    ['bn', 'বাংলা'],
                    ['both', 'Both'],
                  ] as const
                ).map(([mode, label]) => {
                  const active = settings.translation_mode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onChangeTranslationMode(mode)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        mode === 'bn' ? 'font-bengali-ui' : ''
                      }`}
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

              {onToggleTransliteration && (
                <button
                  type="button"
                  onClick={onToggleTransliteration}
                  aria-pressed={showTransliteration}
                  title="Toggle transliteration under Arabic"
                  className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium italic transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: showTransliteration ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    borderColor: showTransliteration ? 'var(--accent)' : 'var(--border-hairline)',
                    color: showTransliteration ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  Translit
                </button>
              )}

              <button
                type="button"
                onClick={onToggleAudio}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: audioPlaying ? 'var(--accent)' : 'var(--bg-surface)',
                  borderColor: audioPlaying ? 'var(--accent)' : 'var(--border-hairline)',
                  color: audioPlaying ? 'var(--accent-contrast)' : 'var(--text-primary)',
                }}
                aria-label={audioPlaying ? 'Pause recitation' : 'Listen to ayah recitation'}
              >
                {audioLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : audioPlaying ? (
                  <Pause className="w-3.5 h-3.5" fill="currentColor" />
                ) : (
                  <Play className="w-3.5 h-3.5" fill="currentColor" />
                )}
                <span>{audioPlaying ? 'Playing' : 'Listen'}</span>
              </button>
            </div>
          </div>

          {audioError && (
            <p className="mb-4 text-xs text-center" style={{ color: 'var(--danger)' }}>
              {audioError}
            </p>
          )}

          {/* Large Crisp RTL Arabic Verse (every word directly clickable for its Word Card) */}
          <p
            dir="rtl"
            lang="ar"
            className={`${arabicFontClass} text-right sm:text-center leading-[2.15]`}
            style={{
              fontSize: `${settings.arabic_size}px`,
              color: 'var(--text-primary)',
            }}
          >
            {Array.isArray(ayah.words) && ayah.words.length > 0
              ? ayah.words.map((w, idx) => {
                  const isSelected =
                    popoverWord?.position === w.position && popoverWord?.arabic === w.arabic;
                  return (
                    <React.Fragment key={`${w.position}-${w.arabic}-${idx}`}>
                      <button
                        type="button"
                        data-word-tile="true"
                        data-no-swipe="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isSelected) {
                            setPopoverWord(null);
                            setPopoverWordIndex(undefined);
                            setPopoverAnchor(null);
                          } else {
                            setPopoverAnchor(e.currentTarget.getBoundingClientRect());
                            setPopoverWordIndex(idx + 1);
                            setPopoverWord(w);
                          }
                        }}
                        className="inline rounded-lg px-1 -mx-0.5 transition-colors cursor-pointer hover:bg-[var(--accent-soft)] focus-visible:outline-2"
                        style={{
                          backgroundColor: isSelected ? 'var(--accent-soft)' : undefined,
                          color: isSelected ? 'var(--accent)' : 'inherit',
                        }}
                        title={
                          (w.meaning_en || w.gloss_en || w.transliteration || '').trim() ||
                          'Tap for word breakdown'
                        }
                      >
                        {w.arabic}
                      </button>
                      {idx < ayah.words.length - 1 ? ' ' : ''}
                    </React.Fragment>
                  );
                })
              : arabicText || '—'}
          </p>

          {/* Verse Transliteration (directly beneath Arabic) */}
          {showTransliteration && ayahTranslit && (
            <p
              lang="en"
              className="mt-2.5 font-editorial italic text-right sm:text-center leading-[1.65]"
              style={{
                fontSize: `${Math.max(13, settings.translation_size - 2)}px`,
                color: 'var(--text-muted)',
              }}
            >
              {ayahTranslit}
            </p>
          )}

          {/* Translations */}
          <div className="mt-7 space-y-4">
            {hasEn && ayah.translation_en && (
              <p
                lang="en"
                className="font-editorial text-center leading-[1.78]"
                style={{
                  fontSize: `${settings.translation_size}px`,
                  color: 'var(--text-secondary)',
                }}
              >
                {ayah.translation_en}
              </p>
            )}
            {hasBn && ayah.translation_bn && (
              <p
                lang="bn"
                className={`font-bengali text-center leading-[1.88] ${
                  hasEn && ayah.translation_en ? 'pt-4 border-t' : ''
                }`}
                style={{
                  fontSize: `${Math.max(15, settings.translation_size - 1)}px`,
                  color: hasEn ? 'var(--text-secondary)' : 'var(--text-primary)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                {ayah.translation_bn}
              </p>
            )}
          </div>

          {/* Subtle Quick Jump to Word-by-Word Breakdown */}
          {showWordByWord && Array.isArray(ayah.words) && ayah.words.length > 0 && activeTab !== 'words' && (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => selectTabAndScroll('words')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium border transition-colors hover:opacity-85 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Languages className="w-3 h-3" style={{ color: 'var(--accent)' }} />
                <span>Word-by-word &amp; EN/বাংলা grammar</span>
              </button>
            </div>
          )}

          {/* Seerah Context Pills */}
          {validSeerahLinks.length > 0 && (
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
              {validSeerahLinks.map((link) => {
                const meta = getRelationMeta(link.relation_type);
                return (
                  <button
                    key={`${link.event_id}-${link.relation_type}`}
                    type="button"
                    onClick={() => onJumpToSeerahEvent(link.event_id)}
                    className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-opacity hover:opacity-85 cursor-pointer max-w-full text-left"
                    style={{
                      backgroundColor: meta.bgVar,
                      color: meta.colorVar,
                    }}
                    title={link.context_note || link.title}
                  >
                    <span className="font-semibold whitespace-nowrap shrink-0">{meta.label}</span>
                    <span aria-hidden="true" className="opacity-50">·</span>
                    <span className="truncate max-w-[200px] sm:max-w-xs">{link.title}</span>
                    {(link.era_label || link.date_approx) && (
                      <span className="text-[10.5px] opacity-80 whitespace-nowrap shrink-0">
                        ({[link.era_label, link.date_approx].filter(Boolean).join(' · ')})
                      </span>
                    )}
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Quiet Actions Bar (Prev / Next + Bookmark / Note / Share / Flag) */}
          <div
            className="mt-8 pt-4 border-t flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goPrev}
                disabled={ayah.ayah_number <= 1}
                className="min-h-[38px] px-3 inline-flex items-center gap-1 rounded-lg border text-xs font-medium transition-colors disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                aria-label="Previous verse"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Prev</span>
              </button>
              <span className="px-2 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {ayah.ayah_number} / {totalVerses}
              </span>
              <button
                type="button"
                onClick={goNext}
                disabled={ayah.ayah_number >= totalVerses}
                className="min-h-[38px] px-3 inline-flex items-center gap-1 rounded-lg border text-xs font-medium transition-colors disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                aria-label="Next verse"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="relative flex items-center gap-1">
              {folderColors && folderColors.length > 0 && (
                <span className="inline-flex items-center gap-1 mr-0.5" aria-hidden="true">
                  {folderColors.slice(0, 3).map((hex, idx) => (
                    <span
                      key={`${hex}-${idx}`}
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
              )}
              <button
                type="button"
                onClick={onToggleBookmark}
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer"
                style={{
                  color: isBookmarked ? 'var(--accent)' : 'var(--text-muted)',
                  backgroundColor: isBookmarked ? 'var(--accent-soft)' : 'transparent',
                }}
                aria-label={isBookmarked ? 'Manage bookmark folders' : 'Bookmark verse'}
                title={isBookmarked ? 'Bookmarked (manage folders)' : 'Bookmark to folder'}
              >
                <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
              </button>
              {onTogglePin && (
                <button
                  type="button"
                  onClick={onTogglePin}
                  className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer"
                  style={{
                    color: isPinned ? 'var(--accent)' : 'var(--text-muted)',
                    backgroundColor: isPinned ? 'var(--accent-soft)' : 'transparent',
                  }}
                  aria-label={isPinned ? 'Unpin Last Read' : 'Pin as Last Read'}
                  title={isPinned ? 'Pinned as Last Read' : 'Pin as Last Read'}
                >
                  <Pin className="w-4 h-4" fill={isPinned ? 'currentColor' : 'none'} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setNoteOpen((v) => !v)}
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer"
                style={{
                  color: note?.content || noteOpen ? 'var(--accent)' : 'var(--text-muted)',
                  backgroundColor: noteOpen ? 'var(--accent-soft)' : 'transparent',
                }}
                aria-label="Personal reflection note"
                title="Reflection note"
              >
                <PenLine className="w-4 h-4" />
              </button>
              <div ref={shareRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShareOpen((v) => !v)}
                  className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer"
                  style={{
                    color: shareOpen || copiedMsg ? 'var(--accent)' : 'var(--text-muted)',
                    backgroundColor: shareOpen ? 'var(--accent-soft)' : 'transparent',
                  }}
                  aria-label="Share or copy ayah"
                  title="Share / Copy"
                >
                  {copiedMsg ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                </button>
                {shareOpen && (
                  <div
                    className="absolute right-0 bottom-11 z-40 w-64 max-w-[calc(100vw-3rem)] rounded-xl border p-3.5 shadow-xl animate-fade-in space-y-2.5 text-left"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Share {ayah.verse_key}
                    </p>
                    {activeDigest.headline && (
                      <label className="flex items-start gap-2 text-[11px] cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                        <input
                          type="checkbox"
                          checked={includeHeadlineInShare}
                          onChange={(e) => setIncludeHeadlineInShare(e.target.checked)}
                          className="mt-0.5 accent-[var(--accent)]"
                        />
                        <span>Include 1-line Tafsir headline</span>
                      </label>
                    )}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleCopyShare}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                      >
                        {copiedMsg ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedMsg ? 'Copied' : 'Copy'}
                      </button>
                      {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                        <button
                          type="button"
                          onClick={handleNativeShare}
                          className="px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                          style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
                        >
                          Send
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <a
                href={flagUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg transition-colors opacity-65 hover:opacity-100"
                style={{ color: 'var(--text-muted)' }}
                aria-label="Flag typo on GitHub"
                title="Flag typo"
              >
                <Flag className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Inline Reflection Note Drawer */}
          {noteOpen && (
            <div
              className="mt-4 pt-4 border-t animate-fade-in"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <label
                htmlFor={`note-${ayah.verse_key}`}
                className="block text-xs font-medium mb-2"
                style={{ color: 'var(--text-secondary)' }}
              >
                Personal Reflection · {ayah.verse_key}
              </label>
              <textarea
                id={`note-${ayah.verse_key}`}
                rows={3}
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                placeholder="Write a quiet reflection or study note stored only on this device…"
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
                  onClick={() => setNoteOpen(false)}
                  className="px-3 py-1.5 text-xs rounded-lg cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSaveNote(draftNote);
                    setNoteOpen(false);
                    setSavedNoteToast(true);
                    window.setTimeout(() => setSavedNoteToast(false), 2200);
                  }}
                  className="px-4 py-1.5 text-xs font-medium rounded-lg cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  Save Reflection
                </button>
              </div>
            </div>
          )}

          {/* Always-visible Saved Personal Reflection Preview */}
          {!noteOpen && (note?.content || savedNoteToast) && (
            <div
              className="mt-4 pt-4 border-t animate-fade-in"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  <PenLine className="w-3 h-3" />
                  <span>Your Reflection</span>
                  {savedNoteToast && (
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
                      setNoteOpen(true);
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

          {/* Phone-only static wrapped heading grid (zero horizontal scroll, no clipping) */}
          <div className="md:hidden">
            {renderHeadingList(true)}
          </div>

          {/* Focused Active Tab Content Card (auto-scrolled into view on heading click) */}
          <div
            ref={contentPanelRef}
            className="scroll-mt-20 rounded-2xl border p-5 sm:p-6"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              fontSize: `${settings.insights_size}px`,
            }}
          >
            {/* Tab 1: Reflections (Headline + Bengali + Key Lessons + Ayah/Group Toggle) */}
            {activeTab === 'reflections' && (
              <div className="space-y-5">
                {resolved.hasDistinctGroupDigest && resolved.groupRange && (
                  <div
                    className="inline-flex items-center p-0.5 rounded-lg border text-[11px] font-medium"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                    role="group"
                    aria-label="Digest scope"
                  >
                    <button
                      type="button"
                      onClick={() => setDigestScope('ayah')}
                      className="px-2.5 py-1 rounded-md cursor-pointer transition-colors"
                      style={{
                        backgroundColor: digestScope === 'ayah' ? 'var(--bg-elevated)' : 'transparent',
                        color: digestScope === 'ayah' ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      Ayah View
                    </button>
                    <button
                      type="button"
                      onClick={() => setDigestScope('group')}
                      className="px-2.5 py-1 rounded-md cursor-pointer transition-colors tabular-nums"
                      style={{
                        backgroundColor: digestScope === 'group' ? 'var(--bg-elevated)' : 'transparent',
                        color: digestScope === 'group' ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      Passage ({resolved.groupRange})
                    </button>
                  </div>
                )}

                {activeDigest.headline && (
                  <div>
                    <p className="text-[11px] font-semibold tracking-wide mb-1.5" style={{ color: 'var(--accent)' }}>
                      Core Theme
                      {(digestScope === 'group' || resolved.fromGroupFallback.headline) &&
                      resolved.groupRange
                        ? ` · ${resolved.groupRange}`
                        : ''}
                    </p>
                    <p
                      className="font-editorial text-lg leading-snug"
                      style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
                    >
                      {activeDigest.headline}
                    </p>
                    {activeDigest.headline_sources && activeDigest.headline_sources.length > 0 && (
                      <div className="mt-2.5">
                        <SourceBadges
                          sources={activeDigest.headline_sources}
                          onOpenSource={(src) => selectTabAndScroll('raw', src)}
                        />
                      </div>
                    )}
                  </div>
                )}

                {activeDigest.takeaway_bn?.summary && (
                  <div
                    className={activeDigest.headline ? 'pt-4 border-t' : ''}
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <p className="text-[11px] font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                      Bengali Reflection · বাংলা সারসংক্ষেপ
                    </p>
                    <p lang="bn" className="font-bengali leading-[1.9]" style={{ color: 'var(--text-primary)' }}>
                      {activeDigest.takeaway_bn.summary}
                    </p>
                    {activeDigest.takeaway_bn.sources && activeDigest.takeaway_bn.sources.length > 0 && (
                      <div className="mt-2.5">
                        <SourceBadges
                          sources={activeDigest.takeaway_bn.sources}
                          onOpenSource={(src) => selectTabAndScroll('raw', src)}
                        />
                      </div>
                    )}
                  </div>
                )}

                {Array.isArray(activeDigest.key_lessons?.points) &&
                  activeDigest.key_lessons.points.length > 0 && (
                    <div
                      className={
                        activeDigest.headline || activeDigest.takeaway_bn?.summary
                          ? 'pt-4 border-t'
                          : ''
                      }
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <p className="text-[11px] font-semibold mb-2.5" style={{ color: 'var(--text-muted)' }}>
                        Key Lessons
                      </p>
                      <ul className="space-y-2.5">
                        {activeDigest.key_lessons.points.map((pt, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 font-editorial leading-[1.72]"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            <span
                              className="mt-2.5 w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: 'var(--accent)' }}
                              aria-hidden="true"
                            />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                      {activeDigest.key_lessons.sources &&
                        activeDigest.key_lessons.sources.length > 0 && (
                          <div className="mt-3">
                            <SourceBadges
                              sources={activeDigest.key_lessons.sources}
                              onOpenSource={(src) => selectTabAndScroll('raw', src)}
                            />
                          </div>
                        )}
                    </div>
                  )}

                {!activeDigest.headline &&
                  !activeDigest.takeaway_bn?.summary &&
                  !(activeDigest.key_lessons?.points?.length) && (
                    <div className="py-6 text-center space-y-3">
                      <p className="text-sm font-editorial" style={{ color: 'var(--text-secondary)' }}>
                        No reflections yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftNote(note?.content || '');
                          setNoteOpen(true);
                          requestAnimationFrame(() => {
                            const el = document.getElementById(`note-${ayah.verse_key}`);
                            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            el?.focus();
                          });
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                      >
                        <PenLine className="w-3.5 h-3.5" />
                        Reflect on this Ayah
                      </button>
                    </div>
                  )}
              </div>
            )}

            {/* Tab 2: Words & Roots (Non-jumpy floating popover!) */}
            {activeTab === 'words' && (
              <div className="space-y-5">
                {Array.isArray(ayah.words) && ayah.words.length > 0 && (
                  <div>
                    <p className="text-[11px] font-medium mb-3" style={{ color: 'var(--text-muted)' }}>
                      Tap any word for English &amp; বাংলা morphology breakdown
                    </p>
                    <div dir="rtl" lang="ar" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {ayah.words.map((w, wIdx) => {
                        const seqIndex = wIdx + 1;
                        const active = popoverWord?.position === w.position;
                        const meaning = (w.meaning_en || w.gloss_en || '').trim();
                        const bnMeaning = (
                          lookupWordBengaliMeaning(ayah.verse_key, w, seqIndex) ||
                          surahBnMap?.[ayah.verse_key]?.[seqIndex] ||
                          surahBnMap?.[ayah.verse_key]?.[w.position] ||
                          ''
                        ).trim();
                        const root = (w.root || w.root_ar || '').trim();
                        return (
                          <button
                            key={w.position}
                            type="button"
                            data-word-tile="true"
                            onClick={(e) => handleWordClick(w, seqIndex, e)}
                            className="flex flex-col items-center text-center px-2.5 py-2.5 rounded-xl border transition-colors cursor-pointer"
                            style={{
                              backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                              borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                            }}
                          >
                            <span
                              className={`${arabicFontClass} text-2xl leading-snug`}
                              style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                            >
                              {w.arabic}
                            </span>
                            {showTransliteration && w.transliteration && (
                              <span
                                dir="ltr"
                                className="text-[10.5px] italic mt-0.5 leading-tight"
                                style={{ color: 'var(--accent)' }}
                              >
                                {w.transliteration}
                              </span>
                            )}
                            {meaning && (
                              <span
                                dir="ltr"
                                className="text-[11.5px] font-medium mt-1 leading-snug"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                {meaning}
                              </span>
                            )}
                            {bnMeaning && (
                              <span
                                dir="ltr"
                                lang="bn"
                                className="text-[11px] font-bengali-ui font-medium mt-0.5 leading-snug"
                                style={{ color: 'var(--accent)' }}
                              >
                                {bnMeaning}
                              </span>
                            )}
                            {root && (
                              <span
                                dir="ltr"
                                className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px]"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  color: 'var(--text-muted)',
                                }}
                              >
                                <span dir="rtl" lang="ar" className="font-arabic-amiri text-xs leading-none">
                                  {root}
                                </span>
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeDigest.word_spotlights && activeDigest.word_spotlights.length > 0 && (
                  <div
                    className={ayah.words?.length ? 'pt-4 border-t space-y-3' : 'space-y-3'}
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <p className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                      Word Spotlights
                    </p>
                    {activeDigest.word_spotlights.map((sp, idx) => {
                      const spRoot = getWordSpotlightRoot(sp);
                      const spBody = getWordSpotlightText(sp);
                      return (
                        <div
                          key={`${sp.transliteration || sp.arabic}-${idx}`}
                          className="rounded-xl p-3.5"
                          style={{ backgroundColor: 'var(--bg-surface)' }}
                        >
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span
                              dir="rtl"
                              lang="ar"
                              className={`${arabicFontClass} text-xl`}
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {sp.arabic}
                            </span>
                            {sp.transliteration && (
                              <span className="text-xs italic font-medium" style={{ color: 'var(--accent)' }}>
                                {sp.transliteration}
                              </span>
                            )}
                            {spRoot && (
                              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                · Root{' '}
                                <span dir="rtl" lang="ar" className="font-arabic-amiri text-sm">
                                  {spRoot}
                                </span>
                              </span>
                            )}
                          </div>
                          {spBody && (
                            <p className="mt-1.5 font-editorial text-sm leading-[1.72]" style={{ color: 'var(--text-secondary)' }}>
                              {spBody}
                            </p>
                          )}
                          {sp.sources && sp.sources.length > 0 && (
                            <div className="mt-2">
                              <SourceBadges sources={sp.sources} onOpenSource={(src) => selectTabAndScroll('raw', src)} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Arabic Nuances */}
            {activeTab === 'nuances' && (
              <div className="space-y-4">
                {(activeDigest.arabic_nuances_explained ?? []).map((nuance, idx) => {
                  const isPlainStr = typeof nuance === 'string';
                  const topic = isPlainStr ? '' : (nuance.topic || '').trim();
                  const body = isPlainStr
                    ? String(nuance).trim()
                    : (nuance.point || nuance.explanation || '').trim();
                  const sources = isPlainStr ? [] : nuance.sources || [];
                  if (!topic && !body) return null;
                  return (
                    <div
                      key={`${topic || body.slice(0, 24)}-${idx}`}
                      className={idx > 0 ? 'pt-4 border-t' : ''}
                      style={idx > 0 ? { borderColor: 'var(--border-hairline)' } : undefined}
                    >
                      {topic && (
                        <h4 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {topic}
                        </h4>
                      )}
                      {body && (
                        <p
                          className={`${topic ? 'mt-1' : ''} font-editorial leading-[1.75]`}
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {body}
                        </p>
                      )}
                      {sources.length > 0 && (
                        <div className="mt-2.5">
                          <SourceBadges sources={sources} onOpenSource={(src) => selectTabAndScroll('raw', src)} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tab 4: Shan-e-Nuzul (renders FULL Asbab Al-Nuzul inline — no extra screen!) */}
            {activeTab === 'shan' && (
              <div className="space-y-6">
                {activeDigest.shan_e_nuzul?.summary && (
                  <div className="space-y-3">
                    <p className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                      Why It Was Revealed (Shan-e-Nuzul)
                      {(digestScope === 'group' || resolved.fromGroupFallback.shan_e_nuzul) &&
                      resolved.groupRange
                        ? ` · ${resolved.groupRange}`
                        : ''}
                    </p>
                    <p
                      className="leading-[1.8] font-editorial border-l-2 pl-4"
                      style={{ color: 'var(--text-primary)', borderColor: 'var(--accent)' }}
                    >
                      {activeDigest.shan_e_nuzul.summary}
                    </p>
                    {activeDigest.shan_e_nuzul.sources &&
                      activeDigest.shan_e_nuzul.sources.length > 0 && (
                        <div className="pt-1">
                          <SourceBadges
                            sources={activeDigest.shan_e_nuzul.sources}
                            onOpenSource={(src) => selectTabAndScroll('raw', src)}
                          />
                        </div>
                      )}
                  </div>
                )}

                {asbabRawEntry ? (
                  <div
                    className={activeDigest.shan_e_nuzul?.summary ? 'pt-5 border-t' : ''}
                    style={
                      activeDigest.shan_e_nuzul?.summary
                        ? { borderColor: 'var(--border-hairline)' }
                        : undefined
                    }
                  >
                    <TafsirFormattedBody entry={asbabRawEntry} verseKey={ayah.verse_key} />
                  </div>
                ) : !activeDigest.shan_e_nuzul?.summary ? (
                  <p className="py-4 text-sm italic text-center" style={{ color: 'var(--text-muted)' }}>
                    No specific Shan-e-Nuzul report is recorded for {ayah.verse_key}.
                  </p>
                ) : null}
              </div>
            )}

            {/* Tab 5: Original Tafsir (FULL 10-book archive inline — no extra overlay screen!) */}
            {activeTab === 'raw' && (
              <InlineTafsirArchive
                surahNumber={surah.surah_number}
                ayahNumber={ayah.ayah_number}
                rawExcerptRefs={ayah.raw_excerpt_refs}
                verseKey={ayah.verse_key}
                settings={settings}
                initialSource={rawInitialSource}
              />
            )}

            {/* Tab 6: Classical Outline & Historical Refs */}
            {activeTab === 'outline' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                    Ibn Kathir Outline &amp; Historical Refs
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      selectTabAndScroll('raw', {
                        name: 'Tafsir Ibn Kathir',
                        short_label: 'Ibn Kathir',
                        source_slug: 'en-tafisr-ibn-kathir',
                        language: 'en',
                      })
                    }
                    className="text-[11px] font-medium cursor-pointer hover:opacity-80"
                    style={{ color: 'var(--accent)' }}
                  >
                    Read Full Text Below →
                  </button>
                </div>
                {classicalSectionInfo.points.length > 0 && (
                  <ul className="space-y-2 text-xs sm:text-sm">
                    {classicalSectionInfo.points.map((pt, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <span
                          className="mt-2 w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--accent)' }}
                          aria-hidden="true"
                        />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {classicalSectionInfo.historical && (
                  <p className="font-editorial text-sm leading-relaxed pt-2" style={{ color: 'var(--text-muted)' }}>
                    {classicalSectionInfo.historical}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stable Floating Word Popover (rendered at portal-like fixed coordinates, zero layout shift) */}
      {popoverWord && (
        <WordPopover
          word={popoverWord}
          verseKey={ayah.verse_key}
          wordIndex={popoverWordIndex}
          anchorRect={popoverAnchor}
          arabicFontClass={arabicFontClass}
          showTransliteration={showTransliteration}
          matchedSpotlight={matchedSpotlight}
          onClose={() => {
            setPopoverWord(null);
            setPopoverWordIndex(undefined);
            setPopoverAnchor(null);
          }}
          onOpenSource={(src) => {
            setPopoverWord(null);
            setPopoverWordIndex(undefined);
            selectTabAndScroll('raw', src);
          }}
        />
      )}
    </div>
  );
};
