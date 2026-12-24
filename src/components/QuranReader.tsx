import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronDown,
  Info,
  Loader2,
  Pause,
  Pin,
  Play,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  AppSurahData,
  AyahRecord,
  PersonalNote,
  PinnedLastRead,
  QuranReadMode,
  RawSurahStore,
  ReadingLanguageSet,
  ReciterId,
  SourceRef,
  SurahIndexItem,
  TranslationMode,
  WordMorphology,
} from '../types/schema';
import { RECITERS, getEveryAyahAudioUrl } from '../data/juzData';
import {
  findMatchingWordSpotlight,
  getAyahTransliteration,
  inferRevelationType,
  resolveDigestForAyah,
} from '../utils/study';
import { loadRawTafsir, resolveRawTafsirEntriesForAyah } from '../services/dataSource';
import { loadSurahBengaliMeanings } from '../services/wordMeaningService';
import { OrnamentDivider } from './OrnamentDivider';
import { SourceBadges } from './SourceBadge';
import { RawTafsirDrawer } from './RawTafsirDrawer';
import { LearnPanel } from './LearnPanel';
import { FloatingReadingToolbar } from './FloatingReadingToolbar';
import { WordPopover } from './WordPopover';
import {
  VerticalAyahScrubber,
  type VerticalAyahScrubberHandle,
} from './VerticalAyahScrubber';

interface ReturnToSeerahContext {
  eventId: string;
  title: string;
}

interface QuranReaderProps {
  surah: AppSurahData;
  indexEntry?: SurahIndexItem;
  ayahNumber: number;
  savedReadingAyah?: number;
  settings: AppSettings;
  dataVersion: string;
  isBookmarked: boolean;
  note?: PersonalNote;
  bookmarksByVerseKey?: Set<string>;
  folderColorsByVerseKey?: Map<string, string[]>;
  notesByVerseKey?: Record<string, PersonalNote>;
  pinnedLastRead?: PinnedLastRead | null;
  returnToSeerah?: ReturnToSeerahContext | null;
  onReturnToSeerah?: (ctx: ReturnToSeerahContext) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onChangeAyah: (ayahNumber: number) => void;
  onSaveReadingPosition?: (surahNumber: number, ayahNumber: number) => void;
  onOpenSurahDrawer: () => void;
  onChangeTranslationMode: (mode: TranslationMode) => void;
  onToggleBookmark: (verseKeyOverride?: string) => void;
  onTogglePinLastRead?: (meta: {
    surahNumber: number;
    ayahNumber: number;
    surahName?: string;
  }) => void;
  onSaveNote: (content: string, verseKeyOverride?: string) => void;
  onJumpToSeerahEvent: (eventId: string) => void;
}

function nonGenericSurahName(value?: string | null): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  if (/^surah\s+\d+$/i.test(trimmed)) return '';
  return trimmed;
}

function cleanConsensusNote(raw?: string | null): string {
  let text = (raw || '').trim();
  if (!text) return '';
  text = text
    .replace(/\(\s*(?:downloaded\s+)?metadata\s+sources?\b[^)]*\)/gi, '')
    .replace(/\(\s*sources?\s+in\s+downloaded\s+metadata\b[^)]*\)/gi, '')
    .replace(/\(\s*per\s+downloaded\s+metadata\b[^)]*\)/gi, '')
    .replace(/\(\s*both\s+metadata\s+sources?\b[^)]*\)/gi, '')
    .replace(/\(\s*all\s+metadata\s+sources?\b[^)]*\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/[\s—–-]+$/g, '')
    .trim();
  return text;
}

export const QuranReader: React.FC<QuranReaderProps> = ({
  surah,
  indexEntry,
  ayahNumber,
  savedReadingAyah,
  settings,
  dataVersion,
  isBookmarked,
  note,
  bookmarksByVerseKey,
  folderColorsByVerseKey,
  notesByVerseKey,
  pinnedLastRead,
  returnToSeerah,
  onReturnToSeerah,
  onUpdateSettings,
  onChangeAyah,
  onSaveReadingPosition,
  onOpenSurahDrawer,
  onChangeTranslationMode,
  onToggleBookmark,
  onTogglePinLastRead,
  onSaveNote,
  onJumpToSeerahEvent,
}) => {
  const [introOpen, setIntroOpen] = useState(false);
  const [rawOpen, setRawOpen] = useState(false);
  const [rawTargetSource, setRawTargetSource] = useState<SourceRef | null>(null);
  const [rawStoreForSurah, setRawStoreForSurah] = useState<RawSurahStore | null>(null);

  // Reading -> Learn modal popup state (preserves Reading mount & scroll position!)
  const [learnModalAyahNum, setLearnModalAyahNum] = useState<number | null>(null);

  // Reading inline Arabic word popover state (shows Word Card without switching to Word-by-Word view)
  const [readingPopover, setReadingPopover] = useState<{
    ayah: AyahRecord;
    word: WordMorphology;
    wordIndex: number;
    anchorRect: DOMRect | null;
  } | null>(null);

  // Track visible ayah in Reading mode with rAF-throttled passive scroll listener
  const [visibleReadingAyah, setVisibleReadingAyah] = useState<number>(
    savedReadingAyah || ayahNumber || 1
  );
  const visibleReadingAyahRef = useRef<number>(savedReadingAyah || ayahNumber || 1);
  const restoredForSurahRef = useRef<string>('');
  const readingListRef = useRef<HTMLDivElement | null>(null);
  const scrubberHandleRef = useRef<VerticalAyahScrubberHandle | null>(null);
  const isScrubbingRef = useRef(false);
  const scrubLockUntilRef = useRef(0);
  const scrubScrollRafRef = useRef<number | null>(null);
  const verseRefs = useRef<Map<number, HTMLElement>>(new Map());
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Audio playback state (EveryAyah CDN streaming)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [playerVisible, setPlayerVisible] = useState(false);
  const [playingVerseNum, setPlayingVerseNum] = useState<number>(ayahNumber);

  const readMode: QuranReadMode = settings.quran_read_mode || 'card';
  const reciterId: ReciterId = settings.reciter_id || 'Alafasy_128kbps';
  const autoAdvance = settings.audio_auto_advance !== false;
  const arabicFontClass =
    settings.arabic_font === 'scheherazade' ? 'font-arabic-scheherazade' : 'font-arabic-amiri';

  const readingLanguages: ReadingLanguageSet = useMemo(
    () => settings.reading_languages || { ar: true, en: true, bn: true },
    [settings.reading_languages]
  );
  const showTransliteration = settings.show_transliteration !== false;

  // Reset Overview collapsed, modal & popover when switching Surahs
  useEffect(() => {
    setIntroOpen(false);
    setLearnModalAyahNum(null);
    setReadingPopover(null);
    restoredForSurahRef.current = '';
  }, [surah.surah_number]);

  // Prefetch Bengali word-by-word meanings for this Surah (cached offline permanently)
  useEffect(() => {
    loadSurahBengaliMeanings(surah.surah_number).catch(() => {});
  }, [surah.surah_number]);

  // Close Learn or Overview modal on Escape and lock background body scroll cleanly while open
  useEffect(() => {
    if (learnModalAyahNum === null && !introOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !rawOpen) {
        if (introOpen) setIntroOpen(false);
        else setLearnModalAyahNum(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [learnModalAyahNum, introOpen, rawOpen]);

  const verses = useMemo(
    () => (Array.isArray(surah?.verses) ? surah.verses : []),
    [surah]
  );

  const totalVerses = Math.max(surah?.ayah_count || 0, verses.length);

  // Authoritative Surah header resolution + consensus-first revelation type fix (Surah 9 -> Madinan!)
  const displayNameEn = useMemo(
    () =>
      nonGenericSurahName(surah.surah_metadata?.name_en) ||
      nonGenericSurahName(surah.name_en) ||
      nonGenericSurahName(indexEntry?.name_en) ||
      `Surah ${surah.surah_number}`,
    [surah.surah_metadata?.name_en, surah.name_en, surah.surah_number, indexEntry?.name_en]
  );

  const displayNameTranslation = useMemo(
    () =>
      (
        surah.surah_metadata?.name_en_translation ||
        surah.name_en_translation ||
        indexEntry?.name_en_translation ||
        ''
      ).trim(),
    [
      surah.surah_metadata?.name_en_translation,
      surah.name_en_translation,
      indexEntry?.name_en_translation,
    ]
  );

  const displayNameAr = useMemo(
    () => (surah.surah_metadata?.name_ar || surah.name_ar || indexEntry?.name_ar || '').trim(),
    [surah.surah_metadata?.name_ar, surah.name_ar, indexEntry?.name_ar]
  );

  const displayRevelationType = useMemo(
    () =>
      inferRevelationType(
        [
          surah.surah_intro?.revelation_type_consensus,
          surah.revelation_consensus_note,
          surah.surah_intro_digest?.revelation_note,
          surah.surah_intro_digest?.summary,
          indexEntry?.revelation_consensus_note,
        ],
        surah.surah_metadata?.revelation_type || surah.revelation_type || indexEntry?.revelation_type
      ),
    [surah, indexEntry]
  );

  const displayAyahCount = surah.ayah_count || indexEntry?.ayah_count || verses.length;

  const overviewData = useMemo(() => {
    const rawConsensus =
      surah.surah_intro?.revelation_type_consensus || surah.revelation_consensus_note || '';
    const cleanedConsensus = cleanConsensusNote(rawConsensus);
    const isRedundantConsensus =
      !cleanedConsensus ||
      cleanedConsensus.toLowerCase() === displayRevelationType.toLowerCase() ||
      (cleanedConsensus.toLowerCase() === 'meccan' &&
        displayRevelationType.toLowerCase() === 'makkan');

    const introSummary = (surah.surah_intro_digest?.summary || '').trim();
    const introHistorical = (surah.surah_intro_digest?.historical_context || '').trim();
    const introRevNote = cleanConsensusNote(surah.surah_intro_digest?.revelation_note || '');
    const hasDistinctRevNote =
      Boolean(introRevNote) &&
      introRevNote.toLowerCase() !== cleanedConsensus.toLowerCase() &&
      introRevNote.toLowerCase() !== displayRevelationType.toLowerCase() &&
      !(
        introRevNote.toLowerCase() === 'meccan' &&
        displayRevelationType.toLowerCase() === 'makkan'
      );
    const themes = Array.isArray(surah.surah_intro_digest?.themes)
      ? surah.surah_intro_digest.themes
      : [];
    const sources = Array.isArray(surah.surah_intro_digest?.sources)
      ? surah.surah_intro_digest.sources
      : [];
    const hasContent = Boolean(
      introSummary ||
        introHistorical ||
        !isRedundantConsensus ||
        hasDistinctRevNote ||
        themes.length > 0 ||
        sources.length > 0
    );

    return {
      hasContent,
      cleanedConsensus,
      isRedundantConsensus,
      introSummary,
      introHistorical,
      introRevNote,
      hasDistinctRevNote,
      themes,
      sources,
    };
  }, [surah, displayRevelationType]);

  const activeAyah = useMemo(
    () => verses.find((v) => v.ayah_number === ayahNumber) || verses[0],
    [verses, ayahNumber]
  );

  const modalAyah = useMemo(() => {
    if (learnModalAyahNum === null) return null;
    return verses.find((v) => v.ayah_number === learnModalAyahNum) || activeAyah;
  }, [learnModalAyahNum, verses, activeAyah]);

  const focusedAyahForRaw = modalAyah || activeAyah;

  // Quietly inspect the current surah's raw tafsir store (cached in IndexedDB LRU)
  useEffect(() => {
    let cancelled = false;
    loadRawTafsir(surah.surah_number, settings)
      .then((res) => {
        if (!cancelled) setRawStoreForSurah(res.data || null);
      })
      .catch(() => {
        if (!cancelled) setRawStoreForSurah(null);
      });
    return () => {
      cancelled = true;
    };
  }, [
    surah.surah_number,
    settings,
    settings.data_source_mode,
    settings.pinned_release_tag,
    settings.github_owner,
    settings.github_repo,
    settings.proxy_url,
  ]);

  const resolveAsbabFor = useCallback(
    (targetAyah?: typeof activeAyah) => {
      if (!targetAyah) return null;
      const effectiveStore: RawSurahStore | null =
        rawStoreForSurah ||
        (surah.raw_store
          ? {
              surah_number: surah.surah_number,
              entries_by_verse: {},
              raw_store: surah.raw_store,
            }
          : null);
      const entries = resolveRawTafsirEntriesForAyah(
        effectiveStore,
        surah.surah_number,
        targetAyah.ayah_number,
        targetAyah.raw_excerpt_refs
      );
      return (
        entries.find((e) => {
          const slug = (e.source_slug || '').toLowerCase();
          const name = (e.source_name || '').toLowerCase();
          return (
            slug.includes('wahidi') ||
            slug.includes('asbab') ||
            name.includes('asbab al-nuzul') ||
            name.includes('wahidi')
          );
        }) || null
      );
    },
    [rawStoreForSurah, surah.raw_store, surah.surah_number]
  );

  // Restore exact last-read ayah scroll position when entering Reading mode for a Surah
  useEffect(() => {
    if (readMode !== 'flow' || verses.length === 0) return;
    const key = `${surah.surah_number}`;
    if (restoredForSurahRef.current === key) return;
    restoredForSurahRef.current = key;

    const targetNum =
      savedReadingAyah && savedReadingAyah >= 1 && savedReadingAyah <= verses.length
        ? savedReadingAyah
        : ayahNumber > 1
        ? ayahNumber
        : 1;

    visibleReadingAyahRef.current = targetNum;
    setVisibleReadingAyah(targetNum);
    if (targetNum > 1) {
      requestAnimationFrame(() => {
        const el = verseRefs.current.get(targetNum);
        if (el) {
          const rect = el.getBoundingClientRect();
          const targetTop = Math.max(0, window.scrollY + rect.top - window.innerHeight * 0.3);
          window.scrollTo({ top: targetTop, behavior: 'auto' });
        }
      });
    }
  }, [readMode, surah.surah_number, savedReadingAyah, ayahNumber, verses.length]);

  // Smooth 60fps scroll tracking: updates left scrubber thumb imperatively (0 React re-renders per frame)
  // and updates active ayah state only when the reader actually crosses into another verse.
  useEffect(() => {
    if (readMode !== 'flow' || verses.length === 0) return;

    let rafId: number | null = null;
    const ANCHOR_FRACTION = 0.3;

    const syncFromScroll = () => {
      rafId = null;
      if (isScrubbingRef.current || performance.now() < scrubLockUntilRef.current) {
        return;
      }

      const listEl = readingListRef.current;
      let progress = 0;
      if (listEl) {
        const listRect = listEl.getBoundingClientRect();
        const listTop = window.scrollY + listRect.top;
        const maxScroll = Math.max(
          1,
          listTop + listEl.offsetHeight - window.innerHeight * 0.7
        );
        const startScroll = Math.max(0, listTop - window.innerHeight * ANCHOR_FRACTION);
        const span = Math.max(1, maxScroll - startScroll);
        progress = Math.min(1, Math.max(0, (window.scrollY - startScroll) / span));
      }

      // Find the verse crossing (or closest to) the 30% reading line
      const anchorY = window.innerHeight * ANCHOR_FRACTION;
      let bestAyah = visibleReadingAyahRef.current;
      let bestDist = Infinity;

      for (const [num, el] of verseRefs.current.entries()) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= anchorY && rect.bottom >= anchorY) {
          bestAyah = num;
          bestDist = 0;
          break;
        }
        const dist = Math.min(Math.abs(rect.top - anchorY), Math.abs(rect.bottom - anchorY));
        if (dist < bestDist) {
          bestDist = dist;
          bestAyah = num;
        }
      }

      scrubberHandleRef.current?.setProgress(progress, bestAyah);

      if (bestAyah !== visibleReadingAyahRef.current) {
        visibleReadingAyahRef.current = bestAyah;
        setVisibleReadingAyah(bestAyah);
        if (onSaveReadingPosition) {
          if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
          saveTimerRef.current = setTimeout(() => {
            onSaveReadingPosition(surah.surah_number, bestAyah);
          }, 350);
        }
      }
    };

    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(syncFromScroll);
    };

    // Initial sync on mount/switch
    scheduleSync();
    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync, { passive: true });

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (scrubScrollRafRef.current !== null) cancelAnimationFrame(scrubScrollRafRef.current);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      window.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
    };
  }, [readMode, surah.surah_number, verses.length, onSaveReadingPosition]);

  // Sync audio playback URL
  const activeAudioUrl = useMemo(() => {
    const num = learnModalAyahNum ?? (playerVisible ? playingVerseNum : ayahNumber);
    return getEveryAyahAudioUrl(reciterId, surah.surah_number, num);
  }, [reciterId, surah.surah_number, learnModalAyahNum, playerVisible, playingVerseNum, ayahNumber]);

  const handleToggleAudioFor = useCallback(
    (targetAyahNum: number) => {
      const el = audioRef.current;
      if (!el) return;
      if (audioPlaying && playingVerseNum === targetAyahNum) {
        el.pause();
        setAudioPlaying(false);
        return;
      }
      setPlayingVerseNum(targetAyahNum);
      setPlayerVisible(true);
      setAudioError(null);
      setAudioLoading(true);
      const nextUrl = getEveryAyahAudioUrl(reciterId, surah.surah_number, targetAyahNum);
      if (el.src !== nextUrl) {
        el.src = nextUrl;
      }
      el.play()
        .then(() => {
          setAudioPlaying(true);
          setAudioLoading(false);
        })
        .catch(() => {
          setAudioPlaying(false);
          setAudioLoading(false);
          setAudioError('Audio unavailable right now. Check connection or try another reciter.');
        });
    },
    [audioPlaying, playingVerseNum, reciterId, surah.surah_number]
  );

  // If reciter changes while audio is playing, swap stream smoothly
  useEffect(() => {
    if (!playerVisible || !audioPlaying) return;
    const el = audioRef.current;
    if (!el) return;
    const nextUrl = getEveryAyahAudioUrl(reciterId, surah.surah_number, playingVerseNum);
    if (el.src === nextUrl) return;
    setAudioLoading(true);
    setAudioError(null);
    el.src = nextUrl;
    el.play()
      .then(() => {
        setAudioPlaying(true);
        setAudioLoading(false);
      })
      .catch(() => {
        setAudioPlaying(false);
        setAudioLoading(false);
      });
  }, [reciterId, playerVisible, audioPlaying, surah.surah_number, playingVerseNum]);

  const handleAudioEnded = () => {
    if (autoAdvance && playingVerseNum < totalVerses) {
      const nextNum = playingVerseNum + 1;
      setPlayingVerseNum(nextNum);
      if (learnModalAyahNum !== null) {
        setLearnModalAyahNum(nextNum);
      } else if (readMode === 'card') {
        onChangeAyah(nextNum);
      }
      const el = audioRef.current;
      if (el) {
        el.src = getEveryAyahAudioUrl(reciterId, surah.surah_number, nextNum);
        el.play().catch(() => setAudioPlaying(false));
      }
    } else {
      setAudioPlaying(false);
    }
  };

  // Stop audio on Surah change
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setAudioPlaying(false);
    setAudioLoading(false);
    setAudioError(null);
  }, [surah.surah_number]);

  // Keyboard ← / → inside Learn (standalone or modal)
  useEffect(() => {
    if (rawOpen) return;
    const isLearnActive = learnModalAyahNum !== null || readMode === 'card';
    if (!isLearnActive) return;

    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        if (learnModalAyahNum !== null) {
          setLearnModalAyahNum((n) => (n !== null && n < totalVerses ? n + 1 : n));
        } else if (ayahNumber < totalVerses) {
          onChangeAyah(ayahNumber + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        if (learnModalAyahNum !== null) {
          setLearnModalAyahNum((n) => (n !== null && n > 1 ? n - 1 : n));
        } else if (ayahNumber > 1) {
          onChangeAyah(ayahNumber - 1);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rawOpen, learnModalAyahNum, readMode, ayahNumber, totalVerses, onChangeAyah]);

  const handleOpenRawForSource = useCallback((src?: SourceRef | null) => {
    setRawTargetSource(src || null);
    setRawOpen(true);
  }, []);

  const handleScrubStateChange = useCallback((scrubbing: boolean) => {
    isScrubbingRef.current = scrubbing;
    if (!scrubbing) {
      scrubLockUntilRef.current = performance.now() + 280;
    }
  }, []);

  const handleScrubReadingAyah = useCallback(
    (targetAyah: number) => {
      scrubLockUntilRef.current = performance.now() + 280;
      visibleReadingAyahRef.current = targetAyah;
      setVisibleReadingAyah(targetAyah);

      if (scrubScrollRafRef.current !== null) {
        cancelAnimationFrame(scrubScrollRafRef.current);
      }
      scrubScrollRafRef.current = requestAnimationFrame(() => {
        scrubScrollRafRef.current = null;
        const el = verseRefs.current.get(targetAyah);
        if (el) {
          const rect = el.getBoundingClientRect();
          const targetTop = Math.max(0, window.scrollY + rect.top - window.innerHeight * 0.3);
          window.scrollTo({ top: targetTop, behavior: 'auto' });
        }
      });

      if (onSaveReadingPosition) {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          onSaveReadingPosition(surah.surah_number, targetAyah);
        }, 250);
      }
    },
    [onSaveReadingPosition, surah.surah_number]
  );

  if (!activeAyah) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center">
        <p className="font-editorial text-xl" style={{ color: 'var(--text-primary)' }}>
          No verses found in this chapter.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`${
        readMode === 'card'
          ? 'max-w-6xl px-4 sm:px-6 md:pr-16 xl:px-6'
          : 'max-w-3xl pl-7 pr-4 sm:px-8 md:px-10'
      } mx-auto pt-3 sm:pt-4 transition-all ${
        playerVisible ? 'pb-44 md:pb-32' : 'pb-28 md:pb-20'
      }`}
    >
      {/* Hidden HTML5 audio element streaming directly from EveryAyah */}
      <audio
        ref={audioRef}
        src={activeAudioUrl}
        preload="none"
        onEnded={handleAudioEnded}
        onPause={() => setAudioPlaying(false)}
        onPlay={() => {
          setAudioPlaying(true);
          setAudioLoading(false);
        }}
        onWaiting={() => setAudioLoading(true)}
        onCanPlay={() => setAudioLoading(false)}
        onError={() => {
          setAudioPlaying(false);
          setAudioLoading(false);
          if (playerVisible) {
            setAudioError('Could not stream audio for this verse.');
          }
        }}
      />

      {/* Return to Seerah Deep-Link Pill */}
      {returnToSeerah && onReturnToSeerah && (
        <div className="mb-3 flex justify-center sm:justify-start">
          <button
            type="button"
            onClick={() => onReturnToSeerah(returnToSeerah)}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium transition-opacity hover:opacity-85 cursor-pointer max-w-full"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Back to Seerah: {returnToSeerah.title}</span>
          </button>
        </div>
      )}

      {/* Compact Side-by-Side Surah Header (keeps ayahs front and center in both Learn & Reading) */}
      <header className="flex items-center justify-between gap-3 py-0.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            {displayNameAr && (
              <h1
                dir="rtl"
                lang="ar"
                className={`${arabicFontClass} text-xl sm:text-2xl leading-tight shrink-0`}
                style={{ color: 'var(--text-primary)' }}
              >
                {displayNameAr}
              </h1>
            )}
            <p
              className="font-editorial text-sm sm:text-base font-medium leading-tight truncate"
              style={{ color: 'var(--text-primary)' }}
            >
              {displayNameEn}
              {displayNameTranslation && (
                <span
                  className="font-normal italic text-xs sm:text-sm"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {' '}
                  · {displayNameTranslation}
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenSurahDrawer}
            className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium tracking-wide transition-opacity hover:opacity-75 cursor-pointer max-w-full"
            style={{ color: 'var(--accent)' }}
            title="Switch Surah"
          >
            <BookOpen className="w-3 h-3 shrink-0" />
            <span className="tabular-nums">Surah {surah.surah_number}</span>
            <span aria-hidden="true">·</span>
            <span>{displayRevelationType}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{displayAyahCount} verses</span>
            <ChevronDown className="w-3 h-3 shrink-0" />
          </button>
        </div>

        {overviewData.hasContent && (
          <button
            type="button"
            onClick={() => setIntroOpen(true)}
            className="shrink-0 inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
              color: 'var(--accent)',
            }}
            aria-haspopup="dialog"
            aria-expanded={introOpen}
            title="Open Surah Overview & Revelation Context"
          >
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">
              <span className="sm:hidden">Overview</span>
              <span className="hidden sm:inline">Surah Overview</span>
            </span>
          </button>
        )}
      </header>

      <OrnamentDivider className="my-2.5" />

      {/* Renamed Mode Toggle: Learn (was Study Card) | Reading (was Surah Flow) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
        <div
          className="inline-flex items-center gap-0.5 p-1 rounded-lg border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
          role="group"
          aria-label="Study mode"
        >
          {(
            [
              ['card', 'Learn'],
              ['flow', 'Reading'],
            ] as const
          ).map(([mode, label]) => {
            const active = readMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateSettings({ quran_read_mode: mode })}
                className="px-4 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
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

        {readMode === 'flow' && (
          <p className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
            Reading {surah.surah_number}:{visibleReadingAyah} · Tap any ayah to Learn
          </p>
        )}
      </div>

      {/* Bismillah Header */}
      {surah.bismillah_header !== false && surah.surah_number !== 1 && surah.surah_number !== 9 && (
        <p
          dir="rtl"
          lang="ar"
          className={`${arabicFontClass} text-center text-xl sm:text-2xl mb-3 opacity-90`}
          style={{ color: 'var(--text-primary)' }}
        >
          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
        </p>
      )}

      {/* MODE: READING (continuous mushaf-like flow with floating multi-select language toolbar) */}
      {readMode === 'flow' ? (
        <>
          <div
            ref={readingListRef}
            className="rounded-2xl border divide-y animate-fade-in"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {verses.map((v) => {
              const vArabic = v.arabic_uthmani ?? v.arabic ?? v.text_uthmani ?? '';
              const vTranslit = showTransliteration ? getAyahTransliteration(v) : '';
              const hasLinks = Array.isArray(v.seerah_links) && v.seerah_links.length > 0;
              const isPlayingThis = audioPlaying && playingVerseNum === v.ayah_number;
              const isLastSaved = visibleReadingAyah === v.ayah_number;

              return (
                <div
                  key={v.verse_key}
                  ref={(el) => {
                    if (el) verseRefs.current.set(v.ayah_number, el);
                    else verseRefs.current.delete(v.ayah_number);
                  }}
                  data-ayah={v.ayah_number}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setReadingPopover(null);
                    setLearnModalAyahNum(v.ayah_number);
                    onSaveReadingPosition?.(surah.surah_number, v.ayah_number);
                  }}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setReadingPopover(null);
                      setLearnModalAyahNum(v.ayah_number);
                      onSaveReadingPosition?.(surah.surah_number, v.ayah_number);
                    }
                  }}
                  className="w-full text-left px-5 sm:px-8 py-6 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02] cursor-pointer block focus-visible:outline-2"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    backgroundColor: isPlayingThis
                      ? 'color-mix(in srgb, var(--accent-soft) 65%, transparent)'
                      : 'transparent',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-xs font-semibold tabular-nums px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: isLastSaved ? 'var(--accent-soft)' : 'var(--bg-surface)',
                          color: isLastSaved ? 'var(--accent)' : 'var(--text-muted)',
                        }}
                      >
                        {v.verse_key}
                      </span>
                      {(folderColorsByVerseKey?.get(v.verse_key) || []).length > 0 && (
                        <span className="inline-flex items-center gap-1" aria-hidden="true">
                          {(folderColorsByVerseKey?.get(v.verse_key) || [])
                            .slice(0, 3)
                            .map((hex, i) => (
                              <span
                                key={`${hex}-${i}`}
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                      {hasLinks && (
                        <span style={{ color: 'var(--accent)' }}>Seerah-linked</span>
                      )}
                      {onTogglePinLastRead && (() => {
                        const isRowPinned =
                          pinnedLastRead?.surah_number === surah.surah_number &&
                          pinnedLastRead?.ayah_number === v.ayah_number;
                        return (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onTogglePinLastRead({
                                surahNumber: surah.surah_number,
                                ayahNumber: v.ayah_number,
                                surahName: displayNameEn,
                              });
                            }}
                            className="p-1.5 rounded-lg transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                            style={{
                              color: isRowPinned ? 'var(--accent)' : 'var(--text-muted)',
                              backgroundColor: isRowPinned ? 'var(--accent-soft)' : 'transparent',
                            }}
                            aria-label={isRowPinned ? 'Unpin Last Read' : 'Pin as Last Read'}
                            title={isRowPinned ? 'Pinned as Last Read' : 'Pin as Last Read'}
                          >
                            <Pin className="w-3.5 h-3.5" fill={isRowPinned ? 'currentColor' : 'none'} />
                          </button>
                        );
                      })()}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleBookmark(v.verse_key);
                        }}
                        className="p-1.5 rounded-lg transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                        style={{
                          color: bookmarksByVerseKey?.has(v.verse_key)
                            ? 'var(--accent)'
                            : 'var(--text-muted)',
                          backgroundColor: bookmarksByVerseKey?.has(v.verse_key)
                            ? 'var(--accent-soft)'
                            : 'transparent',
                        }}
                        aria-label="Bookmark verse to folders"
                        title="Bookmark & organize folders"
                      >
                        <Bookmark
                          className="w-3.5 h-3.5"
                          fill={bookmarksByVerseKey?.has(v.verse_key) ? 'currentColor' : 'none'}
                        />
                      </button>
                      <span>Learn →</span>
                    </div>
                  </div>

                  {readingLanguages.ar && (
                    <p
                      dir="rtl"
                      lang="ar"
                      className={`${arabicFontClass} text-right leading-[2.1]`}
                      style={{
                        fontSize: `${Math.max(24, settings.arabic_size - 4)}px`,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {Array.isArray(v.words) && v.words.length > 0
                        ? v.words.map((w, idx) => {
                            const isSelected =
                              readingPopover?.ayah.verse_key === v.verse_key &&
                              readingPopover.word.position === w.position &&
                              readingPopover.word.arabic === w.arabic;
                            return (
                              <React.Fragment key={`${v.verse_key}-${w.position}-${idx}`}>
                                <button
                                  type="button"
                                  data-word-tile="true"
                                  data-no-swipe="true"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (isSelected) {
                                      setReadingPopover(null);
                                    } else {
                                      setReadingPopover({
                                        ayah: v,
                                        word: w,
                                        wordIndex: idx + 1,
                                        anchorRect: e.currentTarget.getBoundingClientRect(),
                                      });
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
                                {idx < v.words.length - 1 ? ' ' : ''}
                              </React.Fragment>
                            );
                          })
                        : vArabic}
                    </p>
                  )}

                  {showTransliteration && vTranslit && (
                    <p
                      lang="en"
                      className={`font-editorial italic text-right leading-[1.6] ${
                        readingLanguages.ar ? 'mt-2' : ''
                      }`}
                      style={{
                        fontSize: `${Math.max(13, settings.translation_size - 3)}px`,
                        color: 'var(--text-muted)',
                      }}
                    >
                      {vTranslit}
                    </p>
                  )}

                  {readingLanguages.en && v.translation_en && (
                    <p
                      lang="en"
                      className={`font-editorial leading-[1.75] ${
                        readingLanguages.ar || (showTransliteration && vTranslit) ? 'mt-3.5' : ''
                      }`}
                      style={{
                        fontSize: `${Math.max(14, settings.translation_size - 1)}px`,
                        color: readingLanguages.ar ? 'var(--text-secondary)' : 'var(--text-primary)',
                      }}
                    >
                      {v.translation_en}
                    </p>
                  )}

                  {readingLanguages.bn && v.translation_bn && (
                    <p
                      lang="bn"
                      className={`font-bengali leading-[1.85] ${
                        readingLanguages.ar || readingLanguages.en ? 'mt-2.5' : ''
                      }`}
                      style={{
                        fontSize: `${Math.max(14, settings.translation_size - 2)}px`,
                        color:
                          readingLanguages.ar || readingLanguages.en
                            ? 'var(--text-muted)'
                            : 'var(--text-primary)',
                      }}
                    >
                      {v.translation_bn}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Left-Edge Vertical Ayah Scrubber in Reading Mode (hidden while Learn modal owns the scrubber) */}
          {learnModalAyahNum === null && (
            <VerticalAyahScrubber
              ref={scrubberHandleRef}
              surahNumber={surah.surah_number}
              ayahNumber={visibleReadingAyah}
              totalVerses={totalVerses}
              continuous
              onScrubStateChange={handleScrubStateChange}
              onChangeAyah={handleScrubReadingAyah}
            />
          )}

          {/* Floating Bottom-Right Multi-Select Language Toolbar */}
          <FloatingReadingToolbar
            languages={readingLanguages}
            onChangeLanguages={(next) => onUpdateSettings({ reading_languages: next })}
            showTransliteration={showTransliteration}
            onToggleTransliteration={() =>
              onUpdateSettings({ show_transliteration: !showTransliteration })
            }
            audioVisible={playerVisible}
          />
        </>
      ) : (
        /* MODE: LEARN (Two-column Hero Ayah + Right-Side Headline Selector Cards) */
        <LearnPanel
          surah={surah}
          displayNameEn={displayNameEn}
          ayah={activeAyah}
          totalVerses={totalVerses}
          settings={settings}
          dataVersion={dataVersion}
          arabicFontClass={arabicFontClass}
          isBookmarked={isBookmarked}
          folderColors={folderColorsByVerseKey?.get(activeAyah.verse_key)}
          isPinned={
            pinnedLastRead?.surah_number === surah.surah_number &&
            pinnedLastRead?.ayah_number === activeAyah.ayah_number
          }
          note={note}
          asbabRawEntry={resolveAsbabFor(activeAyah)}
          audioPlaying={audioPlaying && playingVerseNum === activeAyah.ayah_number}
          audioLoading={audioLoading && playingVerseNum === activeAyah.ayah_number}
          audioError={playingVerseNum === activeAyah.ayah_number ? audioError : null}
          onChangeAyah={onChangeAyah}
          onChangeTranslationMode={onChangeTranslationMode}
          onToggleTransliteration={() =>
            onUpdateSettings({ show_transliteration: !showTransliteration })
          }
          onToggleAudio={() => handleToggleAudioFor(activeAyah.ayah_number)}
          onToggleBookmark={() => onToggleBookmark(activeAyah.verse_key)}
          onTogglePin={
            onTogglePinLastRead
              ? () =>
                  onTogglePinLastRead({
                    surahNumber: surah.surah_number,
                    ayahNumber: activeAyah.ayah_number,
                    surahName: displayNameEn,
                  })
              : undefined
          }
          onSaveNote={(content) => onSaveNote(content, activeAyah.verse_key)}
          onJumpToSeerahEvent={onJumpToSeerahEvent}
          onOpenRawTafsir={handleOpenRawForSource}
        />
      )}

      {/* READING -> LEARN MODAL POPUP (Reading stays mounted underneath with preserved scroll!) */}
      {modalAyah && learnModalAyahNum !== null && (
        <div
          className="fixed inset-0 z-40 flex flex-col animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={`Learn ${modalAyah.verse_key}`}
          style={{ backgroundColor: 'var(--bg-canvas)' }}
        >
          {/* Compact Modal Top Bar */}
          <div
            className="shrink-0 border-b backdrop-blur-md pt-safe"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 92%, transparent)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="h-14 px-4 sm:px-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="text-xs font-semibold tabular-nums px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  Learn
                </span>
                <span className="font-editorial text-sm sm:text-base font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                  {displayNameEn} · {modalAyah.verse_key}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLearnModalAyahNum(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer shrink-0 hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <X className="w-3.5 h-3.5" />
                <span>Back to Reading</span>
              </button>
            </div>
          </div>

          {/* Scrollable Learn Body */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 md:pr-16 xl:px-6 py-5 sm:py-6 pb-[calc(env(safe-area-inset-bottom,0px)+6rem)]">
            <div className="max-w-6xl mx-auto">
              <LearnPanel
                surah={surah}
                displayNameEn={displayNameEn}
                ayah={modalAyah}
                totalVerses={totalVerses}
                settings={settings}
                dataVersion={dataVersion}
                arabicFontClass={arabicFontClass}
                isBookmarked={
                  bookmarksByVerseKey
                    ? bookmarksByVerseKey.has(modalAyah.verse_key)
                    : modalAyah.ayah_number === ayahNumber
                    ? isBookmarked
                    : false
                }
                folderColors={folderColorsByVerseKey?.get(modalAyah.verse_key)}
                isPinned={
                  pinnedLastRead?.surah_number === surah.surah_number &&
                  pinnedLastRead?.ayah_number === modalAyah.ayah_number
                }
                note={
                  notesByVerseKey
                    ? notesByVerseKey[modalAyah.verse_key]
                    : modalAyah.ayah_number === ayahNumber
                    ? note
                    : undefined
                }
                asbabRawEntry={resolveAsbabFor(modalAyah)}
                audioPlaying={audioPlaying && playingVerseNum === modalAyah.ayah_number}
                audioLoading={audioLoading && playingVerseNum === modalAyah.ayah_number}
                audioError={playingVerseNum === modalAyah.ayah_number ? audioError : null}
                isModal
                onChangeAyah={(num) => {
                  setLearnModalAyahNum(num);
                  onSaveReadingPosition?.(surah.surah_number, num);
                }}
                onChangeTranslationMode={onChangeTranslationMode}
                onToggleTransliteration={() =>
                  onUpdateSettings({ show_transliteration: !showTransliteration })
                }
                onToggleAudio={() => handleToggleAudioFor(modalAyah.ayah_number)}
                onToggleBookmark={() => onToggleBookmark(modalAyah.verse_key)}
                onTogglePin={
                  onTogglePinLastRead
                    ? () =>
                        onTogglePinLastRead({
                          surahNumber: surah.surah_number,
                          ayahNumber: modalAyah.ayah_number,
                          surahName: displayNameEn,
                        })
                    : undefined
                }
                onSaveNote={(content) => onSaveNote(content, modalAyah.verse_key)}
                onJumpToSeerahEvent={(eventId) => {
                  setLearnModalAyahNum(null);
                  onJumpToSeerahEvent(eventId);
                }}
                onOpenRawTafsir={handleOpenRawForSource}
                onCloseModal={() => setLearnModalAyahNum(null)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Sleek Bottom Audio Mini-Player Bar */}
      {playerVisible && (
        <div
          className="fixed left-3 right-3 bottom-[calc(env(safe-area-inset-bottom,0px)+4rem)] md:bottom-[calc(env(safe-area-inset-bottom,0px)+1rem)] z-40 max-w-2xl mx-auto rounded-2xl border px-4 py-3 shadow-xl backdrop-blur-md animate-slide-up"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 95%, transparent)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => handleToggleAudioFor(playingVerseNum)}
                className="w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                aria-label={audioPlaying ? 'Pause' : 'Play'}
              >
                {audioLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : audioPlaying ? (
                  <Pause className="w-4 h-4" fill="currentColor" />
                ) : (
                  <Play className="w-4 h-4 ml-0.5" fill="currentColor" />
                )}
              </button>
              <div className="min-w-0">
                <p
                  className="text-xs font-semibold truncate flex items-center gap-1.5"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Volume2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span>
                    {displayNameEn} · {surah.surah_number}:{playingVerseNum}
                  </span>
                </p>
                {audioError ? (
                  <p className="text-[10px] truncate" style={{ color: 'var(--danger)' }}>
                    {audioError}
                  </p>
                ) : (
                  <p className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                    {RECITERS.find((r) => r.id === reciterId)?.shortName || 'Alafasy'}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={reciterId}
                onChange={(e) => onUpdateSettings({ reciter_id: e.target.value as ReciterId })}
                className="hidden sm:block rounded-md border px-2 py-1 text-[11px] bg-transparent cursor-pointer"
                style={{
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
                aria-label="Choose reciter"
              >
                {RECITERS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.shortName}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => onUpdateSettings({ audio_auto_advance: !autoAdvance })}
                className="px-2 py-1 rounded-md border text-[10px] font-medium whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: autoAdvance ? 'var(--accent-soft)' : 'transparent',
                  borderColor: autoAdvance ? 'var(--accent)' : 'var(--border-hairline)',
                  color: autoAdvance ? 'var(--accent)' : 'var(--text-muted)',
                }}
                title="Auto-advance to next verse when recitation finishes"
              >
                Auto
              </button>

              <button
                type="button"
                onClick={() => {
                  audioRef.current?.pause();
                  setAudioPlaying(false);
                  setPlayerVisible(false);
                }}
                className="p-1.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
                aria-label="Close audio player"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Original Verbatim Tafsir Drawer (10-book archive) */}
      <RawTafsirDrawer
        open={rawOpen}
        onClose={() => {
          setRawOpen(false);
          setRawTargetSource(null);
        }}
        surahNumber={surah.surah_number}
        ayahNumber={focusedAyahForRaw.ayah_number}
        rawExcerptRefs={focusedAyahForRaw.raw_excerpt_refs}
        surahNameEn={displayNameEn}
        verseKey={focusedAyahForRaw.verse_key}
        settings={settings}
        initialSource={rawTargetSource}
      />

      {/* Reading Inline Arabic Word Card Popover (zero view switch!) */}
      {readingPopover && learnModalAyahNum === null && (
        <WordPopover
          word={readingPopover.word}
          verseKey={readingPopover.ayah.verse_key}
          wordIndex={readingPopover.wordIndex}
          anchorRect={readingPopover.anchorRect}
          arabicFontClass={arabicFontClass}
          showTransliteration={showTransliteration}
          matchedSpotlight={findMatchingWordSpotlight(
            readingPopover.word,
            resolveDigestForAyah(surah, readingPopover.ayah).digest.word_spotlights
          )}
          onClose={() => setReadingPopover(null)}
          onOpenSource={(src) => {
            onChangeAyah(readingPopover.ayah.ayah_number);
            setReadingPopover(null);
            handleOpenRawForSource(src);
          }}
        />
      )}

      {/* Surah Overview & Revelation Context Pop-up Modal */}
      {introOpen &&
        overviewData.hasContent &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={`${displayNameEn} Overview`}
          >
            <div
              className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
              onClick={() => setIntroOpen(false)}
            />
            <div
              className="relative z-10 w-full max-w-2xl max-h-[85dvh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden animate-fade-in"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div
                className="px-5 py-4 border-b flex items-start justify-between gap-4 shrink-0"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    {displayNameAr && (
                      <span
                        dir="rtl"
                        lang="ar"
                        className={`${arabicFontClass} text-2xl leading-tight`}
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {displayNameAr}
                      </span>
                    )}
                    <h2
                      className="font-editorial text-lg sm:text-xl font-semibold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {displayNameEn}
                      {displayNameTranslation && (
                        <span className="font-normal italic" style={{ color: 'var(--text-muted)' }}>
                          {' '}
                          · {displayNameTranslation}
                        </span>
                      )}
                    </h2>
                  </div>
                  <p className="text-xs mt-1 tabular-nums" style={{ color: 'var(--accent)' }}>
                    Surah {surah.surah_number} · {displayRevelationType} · {displayAyahCount} verses · Overview &amp; Revelation Context
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIntroOpen(false)}
                  className="p-1.5 rounded-lg opacity-75 hover:opacity-100 cursor-pointer shrink-0"
                  style={{ color: 'var(--text-muted)', backgroundColor: 'var(--bg-surface)' }}
                  aria-label="Close Surah overview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4">
                {overviewData.introSummary && (
                  <p
                    className="font-editorial text-sm sm:text-[15px] leading-[1.8]"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {overviewData.introSummary}
                  </p>
                )}

                {!overviewData.isRedundantConsensus && (
                  <div
                    className="rounded-xl p-3.5 border-l-2"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--accent)',
                    }}
                  >
                    <span
                      className="block text-[10px] font-semibold uppercase tracking-wider mb-1"
                      style={{ color: 'var(--accent)' }}
                    >
                      Revelation Context
                    </span>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {overviewData.cleanedConsensus}
                    </p>
                  </div>
                )}

                {overviewData.introHistorical && (
                  <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {overviewData.introHistorical}
                  </p>
                )}

                {overviewData.hasDistinctRevNote && (
                  <p className="text-xs italic leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    {overviewData.introRevNote}
                  </p>
                )}

                {(overviewData.themes.length > 0 || overviewData.sources.length > 0) && (
                  <div
                    className="pt-3 border-t flex flex-wrap items-center justify-between gap-3"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {overviewData.themes.join(' · ')}
                    </span>
                    {overviewData.sources.length > 0 && (
                      <SourceBadges
                        sources={overviewData.sources}
                        onOpenSource={(src) => {
                          setIntroOpen(false);
                          handleOpenRawForSource(src);
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
