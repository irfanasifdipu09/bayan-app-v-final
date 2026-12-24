import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, X } from 'lucide-react';
import type { SourceRef, WordMorphology, WordSpotlight } from '../types/schema';
import { parseTahlilGrammarNote } from '../utils/tahlilParser';
import { getWordSpotlightText } from '../utils/study';
import {
  loadVerseBengaliMeanings,
  lookupWordBengaliMeaning,
} from '../services/wordMeaningService';
import { SourceBadges } from './SourceBadge';

interface WordPopoverProps {
  word: WordMorphology;
  verseKey?: string;
  wordIndex?: number;
  anchorRect: DOMRect | null;
  arabicFontClass: string;
  showTransliteration: boolean;
  matchedSpotlight: WordSpotlight | null;
  onClose: () => void;
  onOpenSource: (src: SourceRef) => void;
}

const VIEWPORT_MARGIN = 12;
const GAP = 10;
const POPOVER_MAX_WIDTH = 336;

/**
 * Portal-rendered floating word popover positioned directly beside the tapped word
 * (left/right on desktop/tablet, smoothly above/below on narrow screens).
 * Uses zero layout-shift positioning with instant coordinate measurement before paint
 * so tapping between words never flies or snaps awkwardly across the screen.
 */
export const WordPopover: React.FC<WordPopoverProps> = ({
  word,
  verseKey,
  wordIndex,
  anchorRect,
  arabicFontClass,
  showTransliteration,
  matchedSpotlight,
  onClose,
  onOpenSource,
}) => {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [rawOpen, setRawOpen] = useState(false);
  const [measured, setMeasured] = useState(false);
  const [bnMeaning, setBnMeaning] = useState<string>(() =>
    lookupWordBengaliMeaning(verseKey, word, wordIndex)
  );
  const [bnLoading, setBnLoading] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: -9999,
    left: -9999,
    width: POPOVER_MAX_WIDTH,
  });

  useEffect(() => {
    setRawOpen(false);
  }, [word.position, word.arabic]);

  useEffect(() => {
    const syncBn = lookupWordBengaliMeaning(verseKey, word, wordIndex);
    setBnMeaning(syncBn);
    if (syncBn || !verseKey) {
      setBnLoading(false);
      return;
    }

    let cancelled = false;
    setBnLoading(true);
    loadVerseBengaliMeanings(verseKey)
      .then((verseMap) => {
        if (cancelled || !verseMap) return;
        const resolved =
          (typeof wordIndex === 'number' && verseMap[wordIndex]) ||
          (typeof word.position === 'number' && verseMap[word.position]) ||
          '';
        if (resolved) setBnMeaning(resolved);
      })
      .finally(() => {
        if (!cancelled) setBnLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [verseKey, word, wordIndex]);

  const parsed = useMemo(
    () => parseTahlilGrammarNote(word.grammar_note || word.morphology || ''),
    [word.grammar_note, word.morphology]
  );

  const root = (word.root || word.root_ar || parsed.rootAr || '').trim();
  const meaning = (word.meaning_en || word.gloss_en || '').trim();

  // Compute clamped viewport coordinates synchronously BEFORE paint (no flying transitions)
  useLayoutEffect(() => {
    const compute = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(POPOVER_MAX_WIDTH, vw - VIEWPORT_MARGIN * 2);
      const el = popoverRef.current;
      const popHeight = Math.min(el?.offsetHeight || 240, vh * 0.72);

      if (!anchorRect) {
        setCoords({
          width,
          left: Math.max(VIEWPORT_MARGIN, (vw - width) / 2),
          top: Math.max(VIEWPORT_MARGIN, (vh - popHeight) / 2),
        });
        setMeasured(true);
        return;
      }

      const spaceLeft = anchorRect.left - VIEWPORT_MARGIN - GAP;
      const spaceRight = vw - anchorRect.right - VIEWPORT_MARGIN - GAP;
      const spaceAbove = anchorRect.top - VIEWPORT_MARGIN - GAP;
      const spaceBelow = vh - anchorRect.bottom - VIEWPORT_MARGIN - GAP;

      let left: number;
      let top: number;

      // Prefer placing directly BESIDE the word on wide screens (desktop/tablet)
      if (vw >= 640 && (spaceLeft >= width || spaceRight >= width)) {
        if (spaceLeft >= width) {
          left = anchorRect.left - width - GAP;
        } else {
          left = anchorRect.right + GAP;
        }
        // Align vertically near the word center, clamped safely in viewport
        const anchorMidY = anchorRect.top + anchorRect.height / 2;
        top = Math.min(
          Math.max(VIEWPORT_MARGIN, anchorMidY - popHeight / 2),
          vh - popHeight - VIEWPORT_MARGIN
        );
      } else {
        // Narrow phone fallback: center horizontally and sit right above or below the word
        const centerX = anchorRect.left + anchorRect.width / 2;
        left = Math.min(
          Math.max(VIEWPORT_MARGIN, centerX - width / 2),
          vw - width - VIEWPORT_MARGIN
        );
        if (spaceAbove >= popHeight || spaceAbove >= spaceBelow) {
          top = Math.max(VIEWPORT_MARGIN, anchorRect.top - popHeight - GAP);
        } else {
          top = Math.min(vh - popHeight - VIEWPORT_MARGIN, anchorRect.bottom + GAP);
        }
      }

      setCoords({ top, left, width });
      setMeasured(true);
    };

    compute();
    window.addEventListener('resize', compute);
    return () => window.removeEventListener('resize', compute);
  }, [anchorRect, word.position, word.arabic, rawOpen, matchedSpotlight, bnMeaning, bnLoading]);

  // Dismiss on Escape, outside click, or scroll (so it never floats detached from its word)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (target.closest('[data-word-tile="true"]')) return;
      onClose();
    };
    const onScroll = (e: Event) => {
      // Allow scrolling inside the popover itself
      if (popoverRef.current && e.target instanceof Node && popoverRef.current.contains(e.target)) {
        return;
      }
      onClose();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('scroll', onScroll, { capture: true });
    };
  }, [onClose]);

  const content = (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={`Word breakdown for ${word.arabic}`}
      className="fixed z-[60] rounded-2xl border p-4 shadow-2xl max-h-[72vh] overflow-y-auto"
      style={{
        top: `${coords.top}px`,
        left: `${coords.left}px`,
        width: `${coords.width}px`,
        opacity: measured ? 1 : 0,
        visibility: measured ? 'visible' : 'hidden',
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-strong)',
      }}
    >
      {/* Subtle cross-fade keyed by word — no flying top/left transitions */}
      <div key={`${word.position}-${word.arabic}`} className="animate-fade-in">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <span
                dir="rtl"
                lang="ar"
                className={`${arabicFontClass} text-3xl leading-none`}
                style={{ color: 'var(--text-primary)' }}
              >
                {word.arabic}
              </span>
              {showTransliteration && word.transliteration && (
                <span className="text-xs font-medium italic" style={{ color: 'var(--accent)' }}>
                  {word.transliteration}
                </span>
              )}
            </div>
            {(meaning || bnMeaning || bnLoading) && (
              <div className="mt-2 space-y-1">
                {meaning && (
                  <p className="text-sm font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {meaning}
                  </p>
                )}
                {bnMeaning ? (
                  <p
                    lang="bn"
                    className="text-sm font-bengali font-medium leading-snug"
                    style={{ color: 'var(--accent)' }}
                  >
                    {bnMeaning}
                  </p>
                ) : bnLoading ? (
                  <p lang="bn" className="text-[11px] font-bengali-ui" style={{ color: 'var(--text-muted)' }}>
                    বাংলা অর্থ লোড হচ্ছে…
                  </p>
                ) : null}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Close word popover"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Root */}
        <div
          className="mt-3 pt-2.5 border-t text-xs flex items-center gap-2 flex-wrap"
          style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
        >
          <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            Root
          </span>
          {root ? (
            <span
              dir="rtl"
              lang="ar"
              className="font-arabic-amiri text-base px-2 py-0.5 rounded-md leading-none"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--accent)' }}
            >
              {root}
            </span>
          ) : (
            <span style={{ color: 'var(--text-muted)' }}>Particle / Pronoun</span>
          )}
        </div>

        {/* English Morphology Breakdown */}
        {parsed.enTags.length > 0 && (
          <div className="mt-3">
            <p
              className="text-[10.5px] font-semibold uppercase tracking-wider mb-1.5"
              style={{ color: 'var(--text-muted)' }}
            >
              English Breakdown
            </p>
            <div className="flex flex-wrap gap-1.5">
              {parsed.enTags.map((tag, i) => (
                <span
                  key={i}
                  className="px-2 py-0.5 rounded-md text-[11px] font-medium"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Bengali Morphology Breakdown */}
        {parsed.bnTags.length > 0 && (
          <div className="mt-2.5">
            <p
              className="text-[10.5px] font-semibold uppercase tracking-wider mb-1.5"
              style={{ color: 'var(--text-muted)' }}
            >
              বাংলা বিশ্লেষণ
            </p>
            <div className="flex flex-wrap gap-1.5" lang="bn">
              {parsed.bnTags.map((tag, i) => (
                <span
                  key={i}
                  className="px-2 py-0.5 rounded-md text-[11px] font-bengali-ui font-medium"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Collapsible Original Arabic Tahlil Note */}
        {parsed.isArabic && parsed.rawArabic && (
          <div className="mt-3 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <button
              type="button"
              onClick={() => setRawOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-[11px] font-medium cursor-pointer hover:opacity-80"
              style={{ color: 'var(--text-muted)' }}
              aria-expanded={rawOpen}
            >
              <span>Original Arabic note</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  rawOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {rawOpen && (
              <p
                dir="rtl"
                lang="ar"
                className={`${arabicFontClass} mt-1.5 text-sm leading-[1.9] text-right`}
                style={{ color: 'var(--text-secondary)' }}
              >
                {parsed.rawArabic}
              </p>
            )}
          </div>
        )}

        {/* Matched Lexical Spotlight */}
        {matchedSpotlight && (
          <div className="mt-3 pt-2.5 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <p
              className="text-[10.5px] font-semibold uppercase tracking-wider mb-1"
              style={{ color: 'var(--accent)' }}
            >
              Lexical Spotlight
            </p>
            <p
              className="font-editorial text-xs leading-relaxed"
              style={{ color: 'var(--text-primary)' }}
            >
              {getWordSpotlightText(matchedSpotlight)}
            </p>
            {matchedSpotlight.sources && matchedSpotlight.sources.length > 0 && (
              <div className="mt-2">
                <SourceBadges sources={matchedSpotlight.sources} onOpenSource={onOpenSource} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(content, document.body);
};
