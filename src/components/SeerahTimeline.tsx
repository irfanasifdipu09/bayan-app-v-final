import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Flag,
  Layers,
  ListTree,
  MapPin,
  PenLine,
  RefreshCw,
  Search,
  Share2,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  PersonalNote,
  SeerahEvent,
  SeerahIndexPayload,
  SeerahLinkedVerse,
  SeerahProgressState,
  SeerahRelationType,
  SeerahSourceEpisode,
  SeerahSummaryMode,
  SeerahTimelinePayload,
} from '../types/schema';
import { getRelationMeta } from '../utils/study';
import { buildFlagIssueUrl } from '../services/dataSource';
import { OrnamentDivider } from './OrnamentDivider';
import { SeerahJourneyMap } from './SeerahJourneyMap';
import type { SeerahMapSnapshot } from '../utils/seerahGeo';
import {
  consumePendingSeerahRestore,
  mapInternalSeerahViewToSession,
  mapSessionSeerahViewToInternal,
  recordLiveSeerahSessionState,
} from '../services/sessionRestore';

interface ReturnToAyahContext {
  surahNumber: number;
  ayahNumber: number;
  verseKey: string;
  surahName?: string;
}

interface SeerahTimelineProps {
  index: SeerahIndexPayload;
  timeline: SeerahTimelinePayload;
  settings: AppSettings;
  dataVersion: string;
  activeEventId: string | null;
  focusedEventId: string | null;
  returnToAyah: ReturnToAyahContext | null;
  bookmarkedEventIds: Set<string>;
  bookmarkFolderColorsByEventId?: Map<string, string[]>;
  notesByEventId: Record<string, PersonalNote>;
  seerahProgress: SeerahProgressState;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onClearFocusedEvent: () => void;
  onReturnToAyah: (ctx: ReturnToAyahContext) => void;
  onSelectEvent: (event: SeerahEvent) => void;
  onChangeSeerahLang: (lang: SeerahSummaryMode) => void;
  onToggleBookmark: (event: SeerahEvent) => void;
  onSaveNote: (event: SeerahEvent, content: string) => void;
  onToggleEpisodeComplete: (episodeNumber: number) => void;
  onToggleEventComplete: (eventId: string) => void;
  onJumpToVerse: (surahNumber: number, ayahNumber: number, fromEvent: SeerahEvent) => void;
}

interface EpisodeMeta {
  key: string;
  episodeNumber: number | null;
  title: string;
  eraLabel: string;
  sourceUrl: string | null;
  dateRange: string;
  events: SeerahEvent[];
  revealedCount: number;
}

const RELATION_GROUP_ORDER: SeerahRelationType[] = [
  'revealed_here',
  'references_event',
  'background',
  'discussed_in_seerah',
];

function extractStartAyah(verseKey: string, fallbackAyah: number): number {
  const match = String(verseKey || '').match(/^\d+:(\d+)/);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return fallbackAyah > 0 ? fallbackAyah : 1;
}

function getSafeExternalUrl(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function parsePrimaryEpisode(ev: SeerahEvent): {
  number: number | null;
  title: string;
  url: string | null;
} {
  const list = Array.isArray(ev.source_episodes) ? ev.source_episodes : [];
  if (list.length === 0) return { number: null, title: '', url: null };
  const first = list[0];
  if (typeof first === 'number' && Number.isFinite(first)) {
    return { number: first, title: '', url: null };
  }
  if (typeof first === 'object' && first !== null) {
    const obj = first as SeerahSourceEpisode;
    const rawNum = obj.episode ?? obj.number;
    const num = typeof rawNum === 'number' && Number.isFinite(rawNum) ? rawNum : null;
    const title = (obj.title || '').trim();
    const url = getSafeExternalUrl(obj.source_url || obj.url);
    return { number: num, title, url };
  }
  return { number: null, title: '', url: null };
}

function buildDateSpan(events: SeerahEvent[]): string {
  let first = '';
  let last = '';
  for (const ev of events) {
    const d = (ev.date_hijri_approx || ev.date_ce_approx || '').trim();
    if (!d) continue;
    if (!first) first = d;
    last = d;
  }
  if (first && last && first !== last) return `${first} – ${last}`;
  return first || last;
}

function groupLinkedVerses(ev: SeerahEvent) {
  const groups = new Map<SeerahRelationType, SeerahLinkedVerse[]>();
  for (const rel of RELATION_GROUP_ORDER) groups.set(rel, []);

  const list = Array.isArray(ev.linked_verses) ? ev.linked_verses : [];
  for (const lv of list) {
    const bucket = groups.get(lv.relation_type) || groups.get('revealed_here')!;
    bucket.push(lv);
  }

  return RELATION_GROUP_ORDER.map((rel) => ({
    relation: rel,
    meta: getRelationMeta(rel),
    items: groups.get(rel) || [],
  })).filter((g) => g.items.length > 0);
}

interface SegmentCardProps {
  event: SeerahEvent;
  segmentNumber: number;
  totalSegments: number;
  revealed: boolean;
  highlighted: boolean;
  summaryMode: SeerahSummaryMode;
  settings: AppSettings;
  dataVersion: string;
  isBookmarked: boolean;
  folderColors?: string[];
  isCompleted: boolean;
  note?: PersonalNote;
  registerRef: (eventId: string, el: HTMLElement | null) => void;
  onToggleBookmark: (event: SeerahEvent) => void;
  onToggleComplete: (eventId: string) => void;
  onSaveNote: (event: SeerahEvent, content: string) => void;
  onJumpToVerse: (surahNumber: number, ayahNumber: number, fromEvent: SeerahEvent) => void;
  onFilterByPerson: (person: string) => void;
}

const SegmentCard: React.FC<SegmentCardProps> = ({
  event,
  segmentNumber,
  totalSegments,
  revealed,
  highlighted,
  summaryMode,
  settings,
  dataVersion,
  isBookmarked,
  folderColors,
  isCompleted,
  note,
  registerRef,
  onToggleBookmark,
  onToggleComplete,
  onSaveNote,
  onJumpToVerse,
  onFilterByPerson,
}) => {
  const [noteOpen, setNoteOpen] = useState(false);
  const [draftNote, setDraftNote] = useState(note?.content || '');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDraftNote(note?.content || '');
  }, [note?.content, event.event_id]);

  const groupedVerses = useMemo(() => groupLinkedVerses(event), [event]);

  const flagUrl = buildFlagIssueUrl({
    owner: settings.github_owner,
    repo: settings.github_repo,
    kind: 'event',
    refId: event.event_id,
    dataVersion,
    titleSnippet: event.title,
  });

  const handleShare = async () => {
    const parts = [
      event.title,
      [event.era_label || event.era, event.date_hijri_approx, event.date_ce_approx]
        .filter(Boolean)
        .join(' · '),
      event.location ? `Location: ${event.location}` : '',
      '',
      event.summary_en || '',
      event.summary_bn ? `\n${event.summary_bn}` : '',
    ];
    const linked = (event.linked_verses || []).map((v) => v.verse_key).join(', ');
    if (linked) parts.push(`\nLinked Quran Verses: ${linked}`);
    const text = parts.join('\n').trim();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        // Ignore clipboard errors
      }
      document.body.removeChild(ta);
    }
  };

  return (
    <section
      ref={(el) => registerRef(event.event_id, el)}
      data-event-id={event.event_id}
      data-segment-index={segmentNumber - 1}
      className={`scroll-mt-32 transition-all duration-500 ease-out ${
        revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
      }`}
    >
      {/* Segment Divider Marker */}
      <div className="flex items-center gap-3 mb-4">
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0"
          style={{
            backgroundColor: highlighted ? 'var(--accent)' : 'var(--bg-surface)',
            color: highlighted ? 'var(--accent-contrast)' : 'var(--text-muted)',
          }}
        >
          <span>
            {segmentNumber} of {totalSegments}
          </span>
        </span>
        <div
          className="h-px flex-1"
          style={{ backgroundColor: highlighted ? 'var(--accent)' : 'var(--border-hairline)' }}
          aria-hidden="true"
        />
        {event.date_hijri_approx && (
          <span
            className="text-[11px] font-medium tabular-nums shrink-0"
            style={{ color: 'var(--text-muted)' }}
          >
            {event.date_hijri_approx}
            {event.date_ce_approx ? ` · ${event.date_ce_approx}` : ''}
          </span>
        )}
      </div>

      {/* Segment Card */}
      <article
        className="rounded-2xl border px-5 py-6 sm:px-8 sm:py-7 transition-shadow duration-500"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: highlighted ? 'var(--accent)' : 'var(--border-hairline)',
          boxShadow: highlighted
            ? '0 0 0 3px color-mix(in srgb, var(--accent) 28%, transparent), 0 10px 30px rgba(0,0,0,0.08)'
            : 'none',
        }}
      >
        {/* Location & Era Metadata */}
        <div className="flex flex-wrap items-center gap-2 text-xs mb-3">
          {event.era_label && (
            <span
              className="px-2.5 py-0.5 rounded-md font-medium"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              {event.era_label}
            </span>
          )}
          {event.location && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
            >
              <MapPin className="w-3 h-3" style={{ color: 'var(--accent)' }} />
              {event.location}
            </span>
          )}
          {!event.date_hijri_approx && event.date_ce_approx && (
            <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {event.date_ce_approx}
            </span>
          )}
        </div>

        {/* Segment Title */}
        <h2
          className="font-editorial text-xl sm:text-2xl font-medium leading-snug"
          style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
        >
          {event.title}
        </h2>

        {/* Summaries */}
        <div className="mt-4 space-y-3.5">
          {(summaryMode === 'en' || summaryMode === 'both') && event.summary_en && (
            <p
              className="font-editorial text-[15.5px] sm:text-[16.5px] leading-[1.85]"
              style={{ color: 'var(--text-primary)' }}
            >
              {event.summary_en}
            </p>
          )}
          {(summaryMode === 'bn' || summaryMode === 'both') && event.summary_bn && (
            <p
              lang="bn"
              className="font-bengali text-[15px] sm:text-[16px] leading-[1.9]"
              style={{
                color: summaryMode === 'both' ? 'var(--text-secondary)' : 'var(--text-primary)',
              }}
            >
              {event.summary_bn}
            </p>
          )}
        </div>

        {/* What Happened Points */}
        {event.what_happened_points && event.what_happened_points.length > 0 && (
          <div className="mt-6 pt-4 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <h3 className="text-[11px] font-semibold tracking-wide mb-2.5" style={{ color: 'var(--accent)' }}>
              Key Moments
            </h3>
            <ul className="space-y-2">
              {event.what_happened_points.map((pt, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 font-editorial text-sm sm:text-[15px] leading-[1.75]"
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
          </div>
        )}

        {/* Clickable Key People */}
        {event.key_people && event.key_people.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold mr-1" style={{ color: 'var(--text-muted)' }}>
              Key People:
            </span>
            {event.key_people.map((person, idx) => (
              <button
                key={`${person}-${idx}`}
                type="button"
                onClick={() => onFilterByPerson(person)}
                className="px-2.5 py-1 rounded-full text-xs border transition-opacity hover:opacity-80 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
                title={`Search Seerah episodes involving ${person}`}
              >
                {person}
              </button>
            ))}
          </div>
        )}

        {/* Scholarly Confidence Note */}
        {event.scholarly_confidence_note && (
          <p
            className="mt-5 text-xs leading-relaxed italic rounded-xl p-3.5 border-l-2"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--accent)',
              color: 'var(--text-muted)',
            }}
          >
            <strong className="not-italic" style={{ color: 'var(--text-secondary)' }}>
              Scholarly Note:{' '}
            </strong>
            {event.scholarly_confidence_note}
          </p>
        )}

        {/* Additional Source Lectures (if event spans multiple lectures) */}
        {event.source_episodes && event.source_episodes.length > 1 && (
          <div className="mt-5 pt-3.5 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <p className="text-[11px] font-semibold mb-2" style={{ color: 'var(--text-muted)' }}>
              Related Lecture References
            </p>
            <div className="flex flex-wrap gap-2">
              {event.source_episodes.map((ep, idx) => {
                const isObj = typeof ep === 'object' && ep !== null;
                const num = isObj ? ep.episode ?? ep.number : ep;
                const title = isObj ? (ep.title || '').trim() : '';
                const safeUrl = isObj ? getSafeExternalUrl(ep.source_url || ep.url) : null;
                const label = num !== undefined ? `Ep ${num}` : 'Lecture';
                const fullLabel = title ? `${label}: ${title}` : label;

                if (safeUrl) {
                  return (
                    <a
                      key={`${label}-${idx}`}
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium hover:opacity-85 max-w-full"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--accent)',
                      }}
                    >
                      <span className="truncate">{fullLabel}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  );
                }

                return (
                  <span
                    key={`${label}-${idx}`}
                    className="inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-medium tabular-nums"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {fullLabel}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Linked Quran Verses (grouped by relation type, visible context_note) */}
        {groupedVerses.length > 0 && (
          <div className="mt-6 pt-4 border-t space-y-3.5" style={{ borderColor: 'var(--border-hairline)' }}>
            <h3 className="text-xs font-semibold tracking-wide" style={{ color: 'var(--text-primary)' }}>
              Linked Quran Verses
            </h3>
            {groupedVerses.map(({ relation, meta, items }) => (
              <div key={relation}>
                <p className="text-[11px] font-semibold mb-1.5" style={{ color: meta.colorVar }}>
                  {meta.label}
                </p>
                <div className="space-y-2">
                  {items.map((v) => {
                    const startAyah = extractStartAyah(v.verse_range || v.verse_key, v.ayah_number);
                    const contextNote = (v.context_note || v.note || '').trim();
                    return (
                      <div
                        key={`${event.event_id}-${relation}-${v.verse_range || v.verse_key}`}
                        className="flex flex-col sm:flex-row sm:items-center gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => onJumpToVerse(v.surah_number, startAyah, event)}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-opacity hover:opacity-85 cursor-pointer border shrink-0 self-start"
                          style={{
                            backgroundColor: meta.bgVar,
                            color: meta.colorVar,
                            borderColor: relation === 'revealed_here' ? meta.colorVar : 'transparent',
                          }}
                        >
                          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                          <span className="font-semibold tabular-nums">
                            {v.verse_range || v.verse_key}
                          </span>
                          {v.surah_name_en && <span className="opacity-85">{v.surah_name_en}</span>}
                        </button>
                        {contextNote && (
                          <p
                            className="text-xs leading-relaxed pl-1 sm:pl-2"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {contextNote}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Segment Actions Row */}
        <div
          className="mt-6 pt-4 border-t flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-2">
            <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
              Segment {segmentNumber} of {totalSegments}
            </span>
            <button
              type="button"
              onClick={() => onToggleComplete(event.event_id)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: isCompleted ? 'var(--accent-soft)' : 'var(--bg-surface)',
                borderColor: isCompleted ? 'var(--accent)' : 'var(--border-hairline)',
                color: isCompleted ? 'var(--accent)' : 'var(--text-secondary)',
              }}
              aria-pressed={isCompleted}
              title={isCompleted ? 'Completed — click to undo' : 'Mark segment completed'}
            >
              <Check className="w-3 h-3" />
              <span>{isCompleted ? 'Completed' : 'Mark Done'}</span>
            </button>
          </div>
          <div className="flex items-center gap-1">
            {folderColors && folderColors.length > 0 && (
              <span className="inline-flex items-center gap-1 mr-1" aria-hidden="true">
                {folderColors.slice(0, 3).map((hex, i) => (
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
              onClick={() => onToggleBookmark(event)}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer"
              style={{
                color: isBookmarked ? 'var(--accent)' : 'var(--text-muted)',
                backgroundColor: isBookmarked ? 'var(--accent-soft)' : 'transparent',
              }}
              aria-label={isBookmarked ? 'Manage bookmark folders' : 'Bookmark segment'}
              title={isBookmarked ? 'Manage folders' : 'Bookmark this moment'}
            >
              <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={() => setNoteOpen((v) => !v)}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer"
              style={{
                color: note?.content || noteOpen ? 'var(--accent)' : 'var(--text-muted)',
                backgroundColor: noteOpen ? 'var(--accent-soft)' : 'transparent',
              }}
              aria-label="Personal reflection note"
              title="Add or edit reflection note"
            >
              <PenLine className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer"
              style={{
                color: copied ? 'var(--accent)' : 'var(--text-muted)',
                backgroundColor: copied ? 'var(--accent-soft)' : 'transparent',
              }}
              aria-label="Copy segment summary"
              title={copied ? 'Copied!' : 'Copy / Share moment'}
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
            </button>
            <a
              href={flagUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] inline-flex items-center px-2 rounded-lg opacity-60 hover:opacity-100"
              style={{ color: 'var(--text-muted)' }}
              title="Flag historical note on GitHub"
            >
              <Flag className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Inline Reflection Note Editor */}
        {noteOpen && (
          <div
            className="mt-4 pt-4 border-t animate-fade-in"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
              Personal Reflection · {event.title}
            </label>
            <textarea
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              rows={3}
              placeholder="Write a personal reflection on this moment (saved locally on your device)…"
              className="w-full rounded-lg border p-3 text-sm leading-relaxed outline-none resize-y"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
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
                  onSaveNote(event, draftNote);
                  setNoteOpen(false);
                }}
                className="px-4 py-1.5 text-xs font-medium rounded-lg cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                Save Note
              </button>
            </div>
          </div>
        )}
      </article>
    </section>
  );
};

export const SeerahTimeline: React.FC<SeerahTimelineProps> = ({
  index,
  timeline,
  settings,
  dataVersion,
  activeEventId,
  focusedEventId,
  returnToAyah,
  bookmarkedEventIds,
  bookmarkFolderColorsByEventId,
  notesByEventId,
  seerahProgress,
  loading = false,
  error,
  onRetry,
  onClearFocusedEvent,
  onReturnToAyah,
  onSelectEvent,
  onChangeSeerahLang,
  onToggleBookmark,
  onSaveNote,
  onToggleEpisodeComplete,
  onToggleEventComplete,
  onJumpToVerse,
}) => {
  const [pendingRestore] = useState(() => consumePendingSeerahRestore());
  const [seerahView, setSeerahView] = useState<'map' | 'reader' | 'index'>(() => {
    if (pendingRestore) return mapSessionSeerahViewToInternal(pendingRestore.seerahView);
    return focusedEventId ? 'reader' : 'map';
  });
  const [savedMapSnapshot, setSavedMapSnapshot] = useState<SeerahMapSnapshot | null>(
    () => pendingRestore?.seerahMapCamera ?? null
  );
  const [returnToMapSnapshot, setReturnToMapSnapshot] = useState<SeerahMapSnapshot | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerView, setDrawerView] = useState<'episodes' | 'eras'>('episodes');
  const [drawerFilter, setDrawerFilter] = useState<'all' | 'revealed'>('all');
  const [query, setQuery] = useState('');
  const [activeEpisodeIdx, setActiveEpisodeIdx] = useState<number>(0);
  const [activeSegmentIdx, setActiveSegmentIdx] = useState<number>(0);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());
  const [highlightedEventId, setHighlightedEventId] = useState<string | null>(null);
  const [pendingScrollEventId, setPendingScrollEventId] = useState<string | null>(null);
  const [mobileSegmentsOpen, setMobileSegmentsOpen] = useState(false);
  const [swipeAnim, setSwipeAnim] = useState<'none' | 'left' | 'right'>('none');

  const segmentRefs = useRef<Map<string, HTMLElement>>(new Map());
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const safeEvents = useMemo(
    () => (Array.isArray(timeline?.events) ? timeline.events : []),
    [timeline]
  );

  // Group events strictly by source_episodes[0] (zero duplication across episodes)
  const episodes = useMemo<EpisodeMeta[]>(() => {
    const map = new Map<
      string,
      {
        episodeNumber: number | null;
        title: string;
        sourceUrl: string | null;
        events: SeerahEvent[];
      }
    >();

    for (const ev of safeEvents) {
      const primary = parsePrimaryEpisode(ev);
      const key = primary.number !== null ? `ep-${primary.number}` : 'ep-additional';
      if (!map.has(key)) {
        map.set(key, {
          episodeNumber: primary.number,
          title: primary.title,
          sourceUrl: primary.url,
          events: [],
        });
      }
      const bucket = map.get(key)!;
      if (!bucket.title && primary.title) bucket.title = primary.title;
      if (!bucket.sourceUrl && primary.url) bucket.sourceUrl = primary.url;
      bucket.events.push(ev);
    }

    const list: EpisodeMeta[] = Array.from(map.entries()).map(([key, bucket]) => {
      const sortedEvents = [...bucket.events].sort(
        (a, b) => (a.order_index ?? 0) - (b.order_index ?? 0)
      );
      const eraLabel =
        sortedEvents.find((e) => (e.era_label || e.era || '').trim())?.era_label ||
        sortedEvents.find((e) => (e.era_label || e.era || '').trim())?.era ||
        'Prophetic Chronology';
      const revealedCount = sortedEvents.reduce((acc, ev) => {
        const count = (Array.isArray(ev.linked_verses) ? ev.linked_verses : []).filter(
          (v) => v.relation_type === 'revealed_here'
        ).length;
        return acc + count;
      }, 0);

      const fallbackTitle =
        sortedEvents.length === 1
          ? sortedEvents[0].title
          : `${sortedEvents[0]?.title || 'Lecture'}${
              sortedEvents.length > 1 ? ` & ${sortedEvents.length - 1} more` : ''
            }`;

      return {
        key,
        episodeNumber: bucket.episodeNumber,
        title:
          bucket.title ||
          (bucket.episodeNumber !== null ? fallbackTitle : 'Additional Chronological Events'),
        eraLabel,
        sourceUrl: bucket.sourceUrl,
        dateRange: buildDateSpan(sortedEvents),
        events: sortedEvents,
        revealedCount,
      };
    });

    list.sort((a, b) => {
      if (a.episodeNumber !== null && b.episodeNumber !== null) {
        return a.episodeNumber - b.episodeNumber;
      }
      if (a.episodeNumber !== null) return -1;
      if (b.episodeNumber !== null) return 1;
      return 0;
    });

    return list;
  }, [safeEvents]);

  // Quick lookup from event_id -> episode index
  const eventToEpisodeIdx = useMemo(() => {
    const m = new Map<string, number>();
    episodes.forEach((ep, epIdx) => {
      ep.events.forEach((ev) => m.set(ev.event_id, epIdx));
    });
    return m;
  }, [episodes]);

  // Initialize activeEpisodeIdx from activeEventId when episodes first load
  useEffect(() => {
    if (episodes.length === 0) return;
    if (focusedEventId && eventToEpisodeIdx.has(focusedEventId)) return;
    if (activeEventId && eventToEpisodeIdx.has(activeEventId)) {
      const idx = eventToEpisodeIdx.get(activeEventId)!;
      setActiveEpisodeIdx(idx);
    } else if (activeEpisodeIdx >= episodes.length) {
      setActiveEpisodeIdx(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [episodes.length]);

  const currentEpisode = episodes[activeEpisodeIdx] || null;

  // Keep live Seerah session state updated for silent update restart snapshot
  useEffect(() => {
    const activeEvent = currentEpisode?.events[activeSegmentIdx] || currentEpisode?.events[0] || null;
    recordLiveSeerahSessionState({
      seerahView: mapInternalSeerahViewToSession(seerahView),
      seerahMapCamera: savedMapSnapshot,
      activeSeerahEpisode: currentEpisode?.episodeNumber ?? null,
      activeSeerahEventId: activeEvent?.event_id ?? activeEventId ?? null,
    });
  }, [seerahView, savedMapSnapshot, currentEpisode, activeSegmentIdx, activeEventId]);

  // Reveal first segment immediately on episode switch so there's zero invisible flash
  useEffect(() => {
    if (!currentEpisode) return;
    setActiveSegmentIdx(0);
    setMobileSegmentsOpen(false);
    setRevealedIds((prev) => {
      const next = new Set(prev);
      const first = currentEpisode.events[0];
      if (first) next.add(first.event_id);
      if (pendingScrollEventId) next.add(pendingScrollEventId);
      return next;
    });
  }, [currentEpisode, pendingScrollEventId]);

  const jumpToSegment = useCallback(
    (ev: SeerahEvent, segIdx: number) => {
      if (!currentEpisode) return;
      setMobileSegmentsOpen(false);
      setActiveSegmentIdx(segIdx);
      setRevealedIds((prev) => {
        const next = new Set(prev);
        for (let i = 0; i <= segIdx; i++) {
          const item = currentEpisode.events[i];
          if (item) next.add(item.event_id);
        }
        return next;
      });
      onSelectEvent(ev);
      window.setTimeout(() => {
        const el = segmentRefs.current.get(ev.event_id);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        setHighlightedEventId(ev.event_id);
        if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = window.setTimeout(() => {
          setHighlightedEventId(null);
        }, 2000);
      }, 40);
    },
    [currentEpisode, onSelectEvent]
  );

  // Handle Quran -> Seerah deep link: switch to Reader view, switch episode, scroll smoothly to exact segment & highlight
  useEffect(() => {
    if (!focusedEventId || episodes.length === 0) return;
    setSeerahView('reader');
    const epIdx = eventToEpisodeIdx.get(focusedEventId);
    if (epIdx === undefined) {
      onClearFocusedEvent();
      return;
    }
    const targetEp = episodes[epIdx];
    const targetEv = targetEp.events.find((e) => e.event_id === focusedEventId);
    setActiveEpisodeIdx(epIdx);
    setPendingScrollEventId(focusedEventId);
    setRevealedIds((prev) => {
      const next = new Set(prev);
      // Reveal all segments up to target so layout stays calm and target is immediately visible
      for (const ev of targetEp.events) {
        next.add(ev.event_id);
        if (ev.event_id === focusedEventId) break;
      }
      return next;
    });
    if (targetEv) onSelectEvent(targetEv);
    onClearFocusedEvent();
  }, [focusedEventId, episodes, eventToEpisodeIdx, onSelectEvent, onClearFocusedEvent]);

  // Scroll to pending segment once rendered, and apply brief highlight pulse
  useEffect(() => {
    if (seerahView !== 'reader' || !pendingScrollEventId || !currentEpisode) return;
    const existsInCurrent = currentEpisode.events.some((e) => e.event_id === pendingScrollEventId);
    if (!existsInCurrent) return;

    const timer = window.setTimeout(() => {
      const el = segmentRefs.current.get(pendingScrollEventId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const segIdx = currentEpisode.events.findIndex((e) => e.event_id === pendingScrollEventId);
      if (segIdx >= 0) setActiveSegmentIdx(segIdx);

      setHighlightedEventId(pendingScrollEventId);
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedEventId(null);
      }, 2600);
      setPendingScrollEventId(null);
    }, 100);

    return () => window.clearTimeout(timer);
  }, [seerahView, pendingScrollEventId, currentEpisode]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const registerSegmentRef = useCallback((eventId: string, el: HTMLElement | null) => {
    if (el) {
      segmentRefs.current.set(eventId, el);
    } else {
      segmentRefs.current.delete(eventId);
    }
  }, []);

  // Scroll-reveal + active segment tracking via IntersectionObserver
  useEffect(() => {
    if (seerahView !== 'reader' || !currentEpisode || currentEpisode.events.length === 0) return;

    const revealObserver = new IntersectionObserver(
      (entries) => {
        let added = false;
        const toAdd: string[] = [];
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = (entry.target as HTMLElement).dataset.eventId;
            if (id) {
              toAdd.push(id);
              added = true;
            }
          }
        }
        if (added) {
          setRevealedIds((prev) => {
            let changed = false;
            const next = new Set(prev);
            for (const id of toAdd) {
              if (!next.has(id)) {
                next.add(id);
                changed = true;
              }
            }
            return changed ? next : prev;
          });
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.08 }
    );

    const activeObserver = new IntersectionObserver(
      (entries) => {
        let bestIdx = -1;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
            const idx = Number((entry.target as HTMLElement).dataset.segmentIndex);
            if (Number.isFinite(idx)) {
              bestRatio = entry.intersectionRatio;
              bestIdx = idx;
            }
          }
        }
        if (bestIdx >= 0) {
          setActiveSegmentIdx(bestIdx);
        }
      },
      { rootMargin: '-18% 0px -45% 0px', threshold: [0.05, 0.25, 0.5, 0.75] }
    );

    for (const ev of currentEpisode.events) {
      const el = segmentRefs.current.get(ev.event_id);
      if (el) {
        revealObserver.observe(el);
        activeObserver.observe(el);
      }
    }

    return () => {
      revealObserver.disconnect();
      activeObserver.disconnect();
    };
  }, [seerahView, currentEpisode]);

  const goToEpisode = useCallback(
    (idx: number, dir: 'left' | 'right' | 'none' = 'none') => {
      if (idx < 0 || idx >= episodes.length) return;
      const targetEp = episodes[idx];
      if (dir !== 'none') {
        setSwipeAnim(dir);
        window.setTimeout(() => setSwipeAnim('none'), 220);
      }
      setActiveEpisodeIdx(idx);
      setActiveSegmentIdx(0);
      if (targetEp.events[0]) {
        onSelectEvent(targetEp.events[0]);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [episodes, onSelectEvent]
  );

  // Keyboard ← / → moves between Episodes (strictly in Reader view so Map arrows control waypoints)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (seerahView !== 'reader' || drawerOpen || episodes.length === 0) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'ArrowRight' && activeEpisodeIdx < episodes.length - 1) {
        goToEpisode(activeEpisodeIdx + 1, 'right');
      } else if (e.key === 'ArrowLeft' && activeEpisodeIdx > 0) {
        goToEpisode(activeEpisodeIdx - 1, 'left');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [seerahView, drawerOpen, episodes.length, activeEpisodeIdx, goToEpisode]);

  // Escape closes drawer
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      if (dx < 0 && activeEpisodeIdx < episodes.length - 1) {
        goToEpisode(activeEpisodeIdx + 1, 'right');
      } else if (dx > 0 && activeEpisodeIdx > 0) {
        goToEpisode(activeEpisodeIdx - 1, 'left');
      }
    }
  };

  // Filtered episodes for Timeline Index drawer (supports search by title, person, location, ep #, verse)
  const filteredEpisodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rawQ = query.trim();

    return episodes
      .map((ep, epIdx) => {
        const matchingEvents = ep.events.filter((ev) => {
          const linked = Array.isArray(ev.linked_verses) ? ev.linked_verses : [];
          if (drawerFilter === 'revealed') {
            if (!linked.some((v) => v.relation_type === 'revealed_here')) return false;
          }
          if (!q) return true;
          const epMatch =
            ep.episodeNumber !== null &&
            (String(ep.episodeNumber) === q || `ep ${ep.episodeNumber}`.includes(q) || `episode ${ep.episodeNumber}`.includes(q));
          if (epMatch || ep.title.toLowerCase().includes(q)) return true;

          return (
            (ev.title || '').toLowerCase().includes(q) ||
            (ev.location || '').toLowerCase().includes(q) ||
            (ev.era_label || ev.era || '').toLowerCase().includes(q) ||
            (ev.summary_en || '').toLowerCase().includes(q) ||
            (ev.summary_bn || '').includes(rawQ) ||
            (ev.key_people || []).some((p) => p.toLowerCase().includes(q)) ||
            linked.some(
              (v) =>
                (v.verse_key || '').toLowerCase().includes(q) ||
                (v.surah_name_en || '').toLowerCase().includes(q)
            ) ||
            (ev.linked_ayah_ranges || []).some((r) => r.toLowerCase().includes(q))
          );
        });
        return { ep, epIdx, matchingEvents };
      })
      .filter((entry) => entry.matchingEvents.length > 0);
  }, [episodes, drawerFilter, query]);

  const filteredEras = useMemo(() => {
    const map = new Map<
      string,
      {
        label: string;
        episodes: typeof filteredEpisodes;
        eventCount: number;
      }
    >();
    const order: string[] = [];
    for (const item of filteredEpisodes) {
      const label = item.ep.eraLabel || 'Prophetic Chronology';
      if (!map.has(label)) {
        map.set(label, { label, episodes: [], eventCount: 0 });
        order.push(label);
      }
      const bucket = map.get(label)!;
      bucket.episodes.push(item);
      bucket.eventCount += item.matchingEvents.length;
    }
    return order.map((k) => map.get(k)!);
  }, [filteredEpisodes]);

  const isStarter = Boolean(timeline?.is_starter_preview);
  const summaryMode: SeerahSummaryMode = settings.seerah_lang || 'en';
  const totalEpisodes = episodes.length;
  const totalEvents = safeEvents.length;
  const totalSegments = currentEpisode?.events.length || 0;
  const progressPct =
    totalSegments > 0 ? Math.min(100, Math.round(((activeSegmentIdx + 1) / totalSegments) * 100)) : 0;

  const completedEpisodesSet = useMemo(
    () => new Set(seerahProgress?.completed_episodes || []),
    [seerahProgress]
  );
  const completedEventsSet = useMemo(
    () => new Set(seerahProgress?.completed_events || []),
    [seerahProgress]
  );

  const openEpisodeFromMap = useCallback(
    (eventId: string, snapshot: SeerahMapSnapshot) => {
      setSavedMapSnapshot(snapshot);
      setReturnToMapSnapshot(snapshot);
      const epIdx = eventToEpisodeIdx.get(eventId);
      setSeerahView('reader');
      if (epIdx !== undefined) {
        const targetEp = episodes[epIdx];
        setActiveEpisodeIdx(epIdx);
        setPendingScrollEventId(eventId);
        setRevealedIds((prev) => {
          const next = new Set(prev);
          for (const ev of targetEp.events) {
            next.add(ev.event_id);
            if (ev.event_id === eventId) break;
          }
          return next;
        });
        const targetEv = targetEp.events.find((e) => e.event_id === eventId);
        if (targetEv) onSelectEvent(targetEv);
      }
    },
    [eventToEpisodeIdx, episodes, onSelectEvent]
  );

  const handleReturnToMap = useCallback(() => {
    if (returnToMapSnapshot) {
      setSavedMapSnapshot(returnToMapSnapshot);
    }
    setReturnToMapSnapshot(null);
    setSeerahView('map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [returnToMapSnapshot]);

  const isCurrentEpisodeCompleted =
    currentEpisode?.episodeNumber !== null &&
    currentEpisode?.episodeNumber !== undefined &&
    completedEpisodesSet.has(String(currentEpisode.episodeNumber));

  const returnToAyahPill = returnToAyah ? (
    <button
      type="button"
      onClick={() => onReturnToAyah(returnToAyah)}
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium transition-opacity hover:opacity-85 cursor-pointer"
      style={{
        backgroundColor: 'var(--accent-soft)',
        borderColor: 'var(--accent)',
        color: 'var(--accent)',
      }}
    >
      <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
      <span>
        Back to Ayah {returnToAyah.verseKey}
        {returnToAyah.surahName ? ` (${returnToAyah.surahName})` : ''}
      </span>
    </button>
  ) : null;

  const viewSwitcherNode = (
    <div
      className="inline-flex items-center gap-0.5 p-0.5 rounded-xl border max-w-full overflow-x-auto no-scrollbar shrink-0"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
      role="tablist"
      aria-label="Seerah view mode"
    >
      {(
        [
          { id: 'map', label: 'Journey Map', shortLabel: 'Map', Icon: Compass },
          { id: 'reader', label: 'Episode Reader', shortLabel: 'Reader', Icon: Layers },
          { id: 'index', label: 'Timeline Index', shortLabel: 'Index', Icon: ListTree },
        ] as const
      ).map(({ id, label, shortLabel, Icon }) => {
        const active = seerahView === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              if (id === 'map') {
                setReturnToMapSnapshot(null);
              }
              setSeerahView(id);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
              color: active ? 'var(--accent)' : 'var(--text-muted)',
              boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
            }}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{label}</span>
            <span className="sm:hidden">{shortLabel}</span>
          </button>
        );
      })}
    </div>
  );

  const langToggleNode = (
    <div
      className="flex items-center gap-0.5 p-0.5 rounded-lg border shrink-0"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
      role="group"
      aria-label="Seerah summary language"
    >
      {(
        [
          ['en', 'EN'],
          ['bn', 'বাংলা'],
          ['both', 'Both'],
        ] as const
      ).map(([mode, label]) => {
        const active = summaryMode === mode;
        return (
          <button
            key={mode}
            type="button"
            onClick={() => onChangeSeerahLang(mode)}
            className="px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
  );

  const errorBannerNode = error ? (
    <div
      className="rounded-xl border p-4 flex flex-wrap items-start justify-between gap-3"
      style={{
        borderColor: 'var(--danger)',
        backgroundColor: 'var(--bg-elevated)',
      }}
      role="alert"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--danger)' }} />
        <div className="text-xs leading-relaxed">
          <p className="font-semibold" style={{ color: 'var(--danger)' }}>
            Could not load full Seerah timeline (seerah/seerah_timeline.json)
          </p>
          <p className="mt-1" style={{ color: 'var(--text-secondary)' }}>
            {error}
          </p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer shrink-0"
          style={{
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
            backgroundColor: 'var(--bg-canvas)',
          }}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      )}
    </div>
  ) : null;

  return (
    <div
      className={
        seerahView === 'map'
          ? 'w-full'
          : 'seerah-reader-wrap max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 pt-4 pb-28 lg:pb-20'
      }
    >
      {/* VIEW 1: FULL-BLEED RESPONSIVE ARABIA JOURNEY MAP (DEFAULT) */}
      {seerahView === 'map' ? (
        <>
          {errorBannerNode && <div className="p-3 sm:p-4">{errorBannerNode}</div>}
          <SeerahJourneyMap
            events={safeEvents}
            seerahIndex={index}
            seerahProgress={seerahProgress}
            theme={settings.theme}
            loading={loading}
            initialSnapshot={savedMapSnapshot}
            viewSwitcher={viewSwitcherNode}
            langToggle={langToggleNode}
            returnToAyahPill={returnToAyahPill}
            onSnapshotChange={setSavedMapSnapshot}
            onOpenEpisodeReader={openEpisodeFromMap}
            onToggleEpisodeComplete={onToggleEpisodeComplete}
            onToggleEventComplete={onToggleEventComplete}
            onJumpToVerse={(surah, ayah) => {
              const firstEv = safeEvents[0];
              if (firstEv) {
                onJumpToVerse(surah, ayah, firstEv);
              }
            }}
          />
        </>
      ) : (
        <>
          {/* Return to Ayah Deep-Link Pill */}
          {returnToAyahPill && (
            <div className="mb-3.5 flex items-center justify-center sm:justify-start">
              {returnToAyahPill}
            </div>
          )}

          {/* Top Navigation Switcher: [ Journey Map | Episode Reader | Timeline Index ] + Language Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4 lg:mb-6">
            {viewSwitcherNode}

            <div className="flex items-center gap-2 ml-auto">
              {seerahView === 'reader' && (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-opacity hover:opacity-85 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--accent)',
                  }}
                >
                  <ListTree className="w-3.5 h-3.5" />
                  <span className="tabular-nums">
                    {totalEpisodes} {isStarter ? 'Starter' : 'Ep'}
                  </span>
                </button>
              )}

              {langToggleNode}
            </div>
          </div>

          {errorBannerNode && <div className="mb-5">{errorBannerNode}</div>}
        </>
      )}

      {/* VIEW 3: INLINE TIMELINE INDEX */}
      {seerahView === 'index' && (
        <div className="max-w-3xl mx-auto space-y-5 animate-fade-in">
          <div
            className="rounded-2xl border p-4 sm:p-5 space-y-3"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="font-editorial text-xl font-medium" style={{ color: 'var(--text-primary)' }}>
                  Chronological Timeline Index
                </h1>
                <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {totalEpisodes} Episodes · {totalEvents} Events ·{' '}
                  {seerahProgress.completed_episodes.length} Episodes Completed
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDrawerFilter((prev) => (prev === 'all' ? 'revealed' : 'all'))
                }
                className="px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor:
                    drawerFilter === 'revealed' ? 'var(--link-revealed-bg)' : 'var(--bg-canvas)',
                  borderColor:
                    drawerFilter === 'revealed' ? 'var(--link-revealed)' : 'var(--border-hairline)',
                  color:
                    drawerFilter === 'revealed' ? 'var(--link-revealed)' : 'var(--text-secondary)',
                }}
              >
                Direct Revelations Only
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search episode #, title, location, person, or verse (96:1)"
                  className="w-full rounded-lg border pl-9 pr-8 py-2 text-sm outline-none"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    backgroundColor: 'var(--bg-canvas)',
                    color: 'var(--text-primary)',
                  }}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div
                className="inline-flex items-center gap-1 p-1 rounded-lg shrink-0"
                style={{ backgroundColor: 'var(--bg-surface)' }}
              >
                <button
                  type="button"
                  onClick={() => setDrawerView('episodes')}
                  className="py-1 px-3 rounded-md text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor: drawerView === 'episodes' ? 'var(--bg-elevated)' : 'transparent',
                    color: drawerView === 'episodes' ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  By Episode
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerView('eras')}
                  className="py-1 px-3 rounded-md text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor: drawerView === 'eras' ? 'var(--bg-elevated)' : 'transparent',
                    color: drawerView === 'eras' ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  By Era
                </button>
              </div>
            </div>
          </div>

          {filteredEpisodes.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-editorial text-base" style={{ color: 'var(--text-secondary)' }}>
                No episodes match this filter.
              </p>
            </div>
          ) : drawerView === 'episodes' ? (
            <div
              className="rounded-2xl border divide-y overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {filteredEpisodes.map(({ ep, epIdx, matchingEvents }) => {
                const isEpDone =
                  ep.episodeNumber !== null &&
                  completedEpisodesSet.has(String(ep.episodeNumber));
                return (
                  <div
                    key={ep.key}
                    className="p-4 flex items-start justify-between gap-3"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveEpisodeIdx(epIdx);
                        setSeerahView('reader');
                        if (query.trim() && matchingEvents.length === 1) {
                          setPendingScrollEventId(matchingEvents[0].event_id);
                        } else {
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }
                        if (matchingEvents[0]) onSelectEvent(matchingEvents[0]);
                      }}
                      className="flex-1 text-left cursor-pointer min-w-0"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
                        <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                          {ep.episodeNumber !== null ? `Episode ${ep.episodeNumber}` : 'Extra'}
                        </span>
                        <span style={{ color: 'var(--text-muted)' }}>· {ep.eraLabel}</span>
                        {ep.revealedCount > 0 && (
                          <span style={{ color: 'var(--link-revealed)' }}>
                            · {ep.revealedCount} revealed
                          </span>
                        )}
                      </div>
                      <p
                        className="font-editorial text-base font-medium mt-1 leading-snug"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {ep.title}
                      </p>
                    </button>
                    {ep.episodeNumber !== null && (
                      <button
                        type="button"
                        onClick={() => onToggleEpisodeComplete(ep.episodeNumber!)}
                        className="shrink-0 min-h-[34px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        style={{
                          backgroundColor: isEpDone ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                          borderColor: isEpDone ? 'var(--accent)' : 'var(--border-hairline)',
                          color: isEpDone ? 'var(--accent)' : 'var(--text-muted)',
                        }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isEpDone ? 'Completed' : 'Done'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredEras.map((era) => (
                <section
                  key={era.label}
                  className="rounded-2xl border p-4 sm:p-5 space-y-2.5"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
                    <h2 className="font-editorial text-base font-medium" style={{ color: 'var(--text-primary)' }}>
                      {era.label}
                    </h2>
                    <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {era.episodes.length} ep · {era.eventCount} seg
                    </span>
                  </div>
                  <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                    {era.episodes.map(({ ep, epIdx, matchingEvents }) => {
                      const isEpDone =
                        ep.episodeNumber !== null &&
                        completedEpisodesSet.has(String(ep.episodeNumber));
                      return (
                        <div key={ep.key} className="py-2.5 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveEpisodeIdx(epIdx);
                              setSeerahView('reader');
                              if (matchingEvents[0]) onSelectEvent(matchingEvents[0]);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="flex-1 text-left cursor-pointer min-w-0"
                          >
                            <p className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>
                              {ep.episodeNumber !== null ? `Ep ${ep.episodeNumber}` : 'Extra'} · {ep.events.length} seg
                            </p>
                            <p className="font-editorial text-sm font-medium mt-0.5 truncate" style={{ color: 'var(--text-primary)' }}>
                              {ep.title}
                            </p>
                          </button>
                          {ep.episodeNumber !== null && (
                            <button
                              type="button"
                              onClick={() => onToggleEpisodeComplete(ep.episodeNumber!)}
                              className="shrink-0 px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                              style={{
                                backgroundColor: isEpDone ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                                borderColor: isEpDone ? 'var(--accent)' : 'var(--border-hairline)',
                                color: isEpDone ? 'var(--accent)' : 'var(--text-muted)',
                              }}
                            >
                              <Check className="w-3 h-3" />
                              <span>{isEpDone ? 'Done' : 'Mark'}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: EPISODE READER (Mobile unified sticky bar | Desktop 2-col editorial rail) */}
      {seerahView === 'reader' && (!currentEpisode ? (
        <div className="py-20 text-center">
          <p className="font-editorial text-lg" style={{ color: 'var(--text-secondary)' }}>
            No Seerah episodes loaded yet.
          </p>
        </div>
      ) : (
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className={`w-full lg:flex lg:items-start lg:gap-8 xl:gap-10 ${
            swipeAnim === 'right'
              ? 'animate-slide-right'
              : swipeAnim === 'left'
              ? 'animate-slide-left'
              : ''
          }`}
        >
          {/* WINDOWS DESKTOP LEFT STICKY OUTLINE RAIL */}
          <aside
            className="hidden lg:flex flex-col w-[260px] xl:w-[300px] shrink-0 sticky top-[calc(env(safe-area-inset-top,0px)+4.5rem)] max-h-[calc(100dvh-5.5rem-env(safe-area-inset-top,0px))] rounded-2xl border overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
            aria-label="Episode outline navigation"
          >
            {returnToMapSnapshot && (
              <div
                className="p-3 border-b shrink-0"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <button
                  type="button"
                  onClick={handleReturnToMap}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-opacity hover:opacity-85 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent)',
                  }}
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Back to Map at {returnToMapSnapshot.locationLabel}</span>
                </button>
              </div>
            )}

            <div
              className="p-4 border-b space-y-2.5 shrink-0"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>
                  {currentEpisode.episodeNumber !== null
                    ? `Episode ${currentEpisode.episodeNumber}`
                    : 'Additional'}
                </span>
                <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {activeEpisodeIdx + 1}/{totalEpisodes}
                </span>
              </div>
              <p
                className="font-editorial text-sm font-medium leading-snug line-clamp-2"
                style={{ color: 'var(--text-primary)' }}
              >
                {currentEpisode.title}
              </p>
              {currentEpisode.episodeNumber !== null && (
                <button
                  type="button"
                  onClick={() => onToggleEpisodeComplete(currentEpisode.episodeNumber!)}
                  className="w-full px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: isCurrentEpisodeCompleted
                      ? 'var(--accent-soft)'
                      : 'var(--bg-canvas)',
                    borderColor: isCurrentEpisodeCompleted
                      ? 'var(--accent)'
                      : 'var(--border-hairline)',
                    color: isCurrentEpisodeCompleted ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isCurrentEpisodeCompleted ? 'Episode Completed' : 'Mark Completed'}</span>
                </button>
              )}
              <div
                className="h-1 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg-muted)' }}
                aria-hidden="true"
              >
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent)' }}
                />
              </div>
            </div>

            {/* Scrollable Clickable Segments List */}
            <nav className="flex-1 min-h-0 overflow-y-auto py-1" aria-label="Episode segments">
              {currentEpisode.events.map((ev, idx) => {
                const isActive = idx === activeSegmentIdx;
                const hasReveal = (ev.linked_verses || []).some(
                  (v) => v.relation_type === 'revealed_here'
                );
                return (
                  <button
                    key={ev.event_id}
                    type="button"
                    onClick={() => jumpToSegment(ev, idx)}
                    className="w-full flex items-start gap-2.5 px-4 py-2.5 text-left transition-colors cursor-pointer border-l-2"
                    style={{
                      backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                      borderLeftColor: isActive ? 'var(--accent)' : 'transparent',
                    }}
                  >
                    <span
                      className="mt-0.5 text-[11px] font-semibold tabular-nums shrink-0 w-4"
                      style={{ color: isActive ? 'var(--accent)' : 'var(--text-muted)' }}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className="text-xs leading-snug line-clamp-2 font-medium"
                        style={{ color: isActive ? 'var(--accent)' : 'var(--text-primary)' }}
                      >
                        {ev.title}
                      </p>
                      {(ev.date_hijri_approx || hasReveal) && (
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10px]">
                          {ev.date_hijri_approx && (
                            <span
                              className="tabular-nums truncate"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {ev.date_hijri_approx}
                            </span>
                          )}
                          {hasReveal && (
                            <span
                              className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: 'var(--link-revealed)' }}
                              title="Direct Quran revelation"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </nav>

            {/* Quick Prev / Next Episode Jump */}
            <div
              className="p-2.5 border-t grid grid-cols-2 gap-2 shrink-0"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <button
                type="button"
                onClick={() => goToEpisode(activeEpisodeIdx - 1, 'left')}
                disabled={activeEpisodeIdx <= 0}
                className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev Ep</span>
              </button>
              <button
                type="button"
                onClick={() => goToEpisode(activeEpisodeIdx + 1, 'right')}
                disabled={activeEpisodeIdx >= totalEpisodes - 1}
                className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <span>Next Ep</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </aside>

          {/* MAIN READING COLUMN */}
          <div className="flex-1 min-w-0 max-w-3xl mx-auto w-full">
            {/* UNIFIED COMPACT STICKY BAR (Mobile Portrait, Tablet & Mobile Landscape) */}
            <div
              className="lg:hidden seerah-reader-topbar sticky top-[calc(env(safe-area-inset-top,0px)+3.5rem)] z-20 -mx-4 sm:mx-0 px-3 sm:px-3 py-2 mb-3.5 border-y sm:border sm:rounded-xl backdrop-blur-md"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 95%, transparent)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {returnToMapSnapshot && (
                    <button
                      type="button"
                      onClick={handleReturnToMap}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium shrink-0 cursor-pointer transition-opacity hover:opacity-85"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--accent)',
                        color: 'var(--accent)',
                      }}
                    >
                      <ArrowLeft className="w-3 h-3 shrink-0" />
                      <span className="hidden sm:inline">
                        Back to Map at {returnToMapSnapshot.locationLabel}
                      </span>
                      <span className="sm:hidden">Map</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setMobileSegmentsOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium tabular-nums cursor-pointer min-w-0"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: mobileSegmentsOpen ? 'var(--accent)' : 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                    aria-expanded={mobileSegmentsOpen}
                  >
                    <span className="shrink-0">
                      Ep {currentEpisode.episodeNumber ?? '—'}/{totalEpisodes}
                    </span>
                    <span aria-hidden="true" className="opacity-35">·</span>
                    <span className="shrink-0" style={{ color: 'var(--text-muted)' }}>
                      {Math.min(activeSegmentIdx + 1, totalSegments)}/{totalSegments}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => goToEpisode(activeEpisodeIdx - 1, 'left')}
                    disabled={activeEpisodeIdx <= 0}
                    className="px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-0.5 disabled:opacity-30 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                    aria-label="Previous episode"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Prev</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => goToEpisode(activeEpisodeIdx + 1, 'right')}
                    disabled={activeEpisodeIdx >= totalEpisodes - 1}
                    className="px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-0.5 disabled:opacity-30 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                    aria-label="Next episode"
                  >
                    <span className="hidden sm:inline">Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Expandable segment list dropdown */}
              {mobileSegmentsOpen && totalSegments > 0 && (
                <div
                  className="mt-2 pt-2 border-t max-h-56 overflow-y-auto space-y-0.5 animate-fade-in"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  {currentEpisode.events.map((ev, idx) => {
                    const isActive = idx === activeSegmentIdx;
                    const hasReveal = (ev.linked_verses || []).some(
                      (v) => v.relation_type === 'revealed_here'
                    );
                    return (
                      <button
                        key={ev.event_id}
                        type="button"
                        onClick={() => jumpToSegment(ev, idx)}
                        className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer"
                        style={{
                          backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                        }}
                      >
                        <span
                          className="mt-0.5 text-[11px] font-semibold tabular-nums shrink-0 w-4"
                          style={{ color: isActive ? 'var(--accent)' : 'var(--text-muted)' }}
                        >
                          {idx + 1}
                        </span>
                        <span
                          className="text-xs leading-snug flex-1"
                          style={{ color: isActive ? 'var(--accent)' : 'var(--text-primary)' }}
                        >
                          {ev.title}
                        </span>
                        {hasReveal && (
                          <span
                            className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: 'var(--link-revealed)' }}
                            title="Direct Quran revelation"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Episode Header Card */}
            <header
              className="rounded-2xl border px-5 py-5 sm:px-8 sm:py-7 text-center"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                <span
                  className="px-2.5 py-0.5 rounded-full font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  {currentEpisode.episodeNumber !== null
                    ? `Episode ${currentEpisode.episodeNumber}`
                    : 'Additional'}
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-full font-medium"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  {currentEpisode.eraLabel}
                </span>
                <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {totalSegments} {totalSegments === 1 ? 'Segment' : 'Segments'}
                </span>
              </div>

              <h1
                className="font-editorial text-xl sm:text-3xl font-medium mt-3 leading-snug"
                style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
              >
                {currentEpisode.title}
              </h1>

              <div
                className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                {currentEpisode.dateRange && (
                  <span className="tabular-nums">{currentEpisode.dateRange}</span>
                )}
                {currentEpisode.sourceUrl && (
                  <a
                    href={currentEpisode.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium hover:opacity-80"
                    style={{ color: 'var(--accent)' }}
                  >
                    <span>Source Lecture</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {isStarter && (
                  <span className="italic">
                    Starter Preview · connect GitHub for all {index?.total_events || 310} events
                  </span>
                )}
              </div>

              {/* Prev / Scrubber / Next Episode Controls */}
              <div
                className="mt-4 pt-4 border-t flex flex-wrap items-center justify-between gap-3"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <button
                  type="button"
                  onClick={() => goToEpisode(activeEpisodeIdx - 1, 'left')}
                  disabled={activeEpisodeIdx <= 0}
                  className="min-h-[36px] px-3 inline-flex items-center gap-1 rounded-lg border text-xs font-medium disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                  style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  aria-label="Previous episode"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev Ep</span>
                </button>

                <div className="flex-1 min-w-[120px] max-w-[260px] flex items-center gap-2.5">
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, totalEpisodes - 1)}
                    value={activeEpisodeIdx}
                    onChange={(e) => goToEpisode(Number(e.target.value))}
                    className="study-slider w-full"
                    aria-label="Scrub through Seerah episodes"
                  />
                  <span
                    className="text-[11px] tabular-nums shrink-0"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {activeEpisodeIdx + 1}/{totalEpisodes}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => goToEpisode(activeEpisodeIdx + 1, 'right')}
                  disabled={activeEpisodeIdx >= totalEpisodes - 1}
                  className="min-h-[36px] px-3 inline-flex items-center gap-1 rounded-lg border text-xs font-medium disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                  style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  aria-label="Next episode"
                >
                  <span>Next Ep</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </header>

          {/* Scroll-Reveal Chronological Segments */}
          <div className="mt-4 space-y-8">
            {currentEpisode.events.map((ev, idx) => (
              <SegmentCard
                key={ev.event_id}
                event={ev}
                segmentNumber={idx + 1}
                totalSegments={totalSegments}
                revealed={revealedIds.has(ev.event_id) || idx === 0}
                highlighted={highlightedEventId === ev.event_id}
                summaryMode={summaryMode}
                settings={settings}
                dataVersion={dataVersion}
                isBookmarked={bookmarkedEventIds.has(ev.event_id)}
                folderColors={bookmarkFolderColorsByEventId?.get(ev.event_id)}
                isCompleted={
                  completedEventsSet.has(ev.event_id) || isCurrentEpisodeCompleted
                }
                note={notesByEventId[ev.event_id]}
                registerRef={registerSegmentRef}
                onToggleBookmark={onToggleBookmark}
                onToggleComplete={onToggleEventComplete}
                onSaveNote={onSaveNote}
                onJumpToVerse={onJumpToVerse}
                onFilterByPerson={(person) => {
                  setDrawerFilter('all');
                  setQuery(person);
                  setDrawerOpen(true);
                }}
              />
            ))}
          </div>

          <OrnamentDivider className="my-8" />

          {/* Calm Episode Discovery Completion Bar */}
          {currentEpisode.episodeNumber !== null && (
            <div
              className="mb-6 rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
              style={{
                backgroundColor: isCurrentEpisodeCompleted
                  ? 'var(--accent-soft)'
                  : 'var(--bg-elevated)',
                borderColor: isCurrentEpisodeCompleted
                  ? 'var(--accent)'
                  : 'var(--border-hairline)',
              }}
            >
              <div>
                <p
                  className="text-xs font-semibold flex items-center gap-1.5"
                  style={{
                    color: isCurrentEpisodeCompleted ? 'var(--accent)' : 'var(--text-primary)',
                  }}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isCurrentEpisodeCompleted
                      ? `Episode ${currentEpisode.episodeNumber} Illuminated on Journey Map`
                      : `Finished studying Episode ${currentEpisode.episodeNumber}?`}
                  </span>
                </p>
                <p className="text-[11.5px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {isCurrentEpisodeCompleted
                    ? 'Progress saved privately on this device. Every episode remains open anytime.'
                    : 'Illuminate this milestone on your Seerah Journey Map.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleEpisodeComplete(currentEpisode.episodeNumber!)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: isCurrentEpisodeCompleted
                    ? 'var(--bg-elevated)'
                    : 'var(--accent)',
                  color: isCurrentEpisodeCompleted
                    ? 'var(--accent)'
                    : 'var(--accent-contrast)',
                  border: isCurrentEpisodeCompleted ? '1px solid var(--accent)' : 'none',
                }}
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {isCurrentEpisodeCompleted ? 'Completed' : 'Mark Episode Completed'}
                </span>
              </button>
            </div>
          )}

          {/* Bottom Episode Transition Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {activeEpisodeIdx > 0 ? (
              <button
                type="button"
                onClick={() => goToEpisode(activeEpisodeIdx - 1, 'left')}
                className="flex-1 flex items-center gap-3 px-4 py-3.5 rounded-xl border text-left transition-colors hover:opacity-85 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <ChevronLeft className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    Previous Episode
                  </p>
                  <p className="font-editorial text-sm truncate" style={{ color: 'var(--text-primary)' }}>
                    {episodes[activeEpisodeIdx - 1].episodeNumber !== null
                      ? `Ep ${episodes[activeEpisodeIdx - 1].episodeNumber} · `
                      : ''}
                    {episodes[activeEpisodeIdx - 1].title}
                  </p>
                </div>
              </button>
            ) : (
              <div className="flex-1 hidden sm:block" />
            )}

            {activeEpisodeIdx < totalEpisodes - 1 ? (
              <button
                type="button"
                onClick={() => goToEpisode(activeEpisodeIdx + 1, 'right')}
                className="flex-1 flex items-center justify-end gap-3 px-4 py-3.5 rounded-xl border text-right transition-colors hover:opacity-85 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>
                    Next Episode
                  </p>
                  <p className="font-editorial text-sm truncate" style={{ color: 'var(--text-primary)' }}>
                    {episodes[activeEpisodeIdx + 1].episodeNumber !== null
                      ? `Ep ${episodes[activeEpisodeIdx + 1].episodeNumber} · `
                      : ''}
                    {episodes[activeEpisodeIdx + 1].title}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              </button>
            ) : (
              <div className="flex-1 hidden sm:block" />
            )}
          </div>
          </div>
        </div>
      ))}

      {/* Timeline Index Drawer (Browse by Episode 1–101 or Era + Instant Search) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Seerah Episodes & Timeline Index"
        >
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l shadow-2xl animate-slide-right"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div
              className="flex items-center justify-between px-5 py-4 pt-[calc(env(safe-area-inset-top,0px)+1rem)] border-b"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div>
                <h2 className="font-editorial text-xl font-medium" style={{ color: 'var(--text-primary)' }}>
                  Seerah Episodes
                </h2>
                <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {totalEpisodes} episodes · {totalEvents} segments
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
                aria-label="Close episodes index"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 pt-4 pb-3 space-y-3 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
              <div className="relative">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search episode #, title, person, or verse (96:1)"
                  className="w-full rounded-lg border pl-9 pr-8 py-2 text-sm outline-none"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--text-primary)',
                  }}
                  autoFocus
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Browse by Episode vs Era */}
              <div className="flex items-center gap-2">
                <div
                  className="flex-1 flex items-center gap-1 p-1 rounded-lg"
                  style={{ backgroundColor: 'var(--bg-surface)' }}
                >
                  <button
                    type="button"
                    onClick={() => setDrawerView('episodes')}
                    className="flex-1 py-1 px-2 rounded-md text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: drawerView === 'episodes' ? 'var(--bg-elevated)' : 'transparent',
                      color: drawerView === 'episodes' ? 'var(--text-primary)' : 'var(--text-muted)',
                      boxShadow: drawerView === 'episodes' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                    }}
                  >
                    By Episode
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerView('eras')}
                    className="flex-1 py-1 px-2 rounded-md text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: drawerView === 'eras' ? 'var(--bg-elevated)' : 'transparent',
                      color: drawerView === 'eras' ? 'var(--text-primary)' : 'var(--text-muted)',
                      boxShadow: drawerView === 'eras' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                    }}
                  >
                    By Era
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setDrawerFilter((prev) => (prev === 'all' ? 'revealed' : 'all'))
                  }
                  className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  style={{
                    backgroundColor:
                      drawerFilter === 'revealed' ? 'var(--link-revealed-bg)' : 'var(--bg-elevated)',
                    borderColor:
                      drawerFilter === 'revealed' ? 'var(--link-revealed)' : 'var(--border-hairline)',
                    color:
                      drawerFilter === 'revealed' ? 'var(--link-revealed)' : 'var(--text-secondary)',
                  }}
                >
                  Direct Rev.
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pt-3 pb-24 md:pb-6 space-y-4">
              {filteredEpisodes.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="font-editorial text-base" style={{ color: 'var(--text-secondary)' }}>
                    No episodes match this search.
                  </p>
                </div>
              ) : drawerView === 'episodes' ? (
                <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                  {filteredEpisodes.map(({ ep, epIdx, matchingEvents }) => {
                    const isActiveEp = epIdx === activeEpisodeIdx;
                    return (
                      <div key={ep.key} className="py-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveEpisodeIdx(epIdx);
                            setDrawerOpen(false);
                            if (query.trim() && matchingEvents.length === 1) {
                              setPendingScrollEventId(matchingEvents[0].event_id);
                            } else {
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }
                            if (matchingEvents[0]) onSelectEvent(matchingEvents[0]);
                          }}
                          className="w-full px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer"
                          style={{
                            backgroundColor: isActiveEp ? 'var(--accent-soft)' : 'transparent',
                          }}
                        >
                          <div className="flex items-center gap-2 text-[10px] tabular-nums mb-1">
                            <span
                              className="font-semibold"
                              style={{ color: isActiveEp ? 'var(--accent)' : 'var(--text-muted)' }}
                            >
                              {ep.episodeNumber !== null ? `EP ${ep.episodeNumber}` : 'EXTRA'}
                            </span>
                            <span className="truncate" style={{ color: 'var(--text-muted)' }}>
                              {ep.eraLabel}
                            </span>
                            <span
                              className="ml-auto shrink-0 px-1.5 py-0.5 rounded"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              {ep.events.length} seg
                            </span>
                            {ep.revealedCount > 0 && (
                              <span
                                className="shrink-0 px-1.5 py-0.5 rounded font-medium"
                                style={{
                                  backgroundColor: 'var(--link-revealed-bg)',
                                  color: 'var(--link-revealed)',
                                }}
                              >
                                {ep.revealedCount} rev
                              </span>
                            )}
                          </div>
                          <p
                            className="font-editorial text-sm font-medium leading-snug"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {ep.title}
                          </p>
                        </button>

                        {/* Show matched segment shortcuts when searching */}
                        {query.trim() && matchingEvents.length > 0 && (
                          <div className="mt-1.5 pl-4 space-y-1">
                            {matchingEvents.map((ev) => (
                              <button
                                key={ev.event_id}
                                type="button"
                                onClick={() => {
                                  setActiveEpisodeIdx(epIdx);
                                  setPendingScrollEventId(ev.event_id);
                                  setDrawerOpen(false);
                                  onSelectEvent(ev);
                                }}
                                className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:opacity-80 cursor-pointer truncate"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                ↳ {ev.title}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                filteredEras.map((era) => (
                  <section key={era.label}>
                    <div
                      className="sticky top-0 z-10 py-2 mb-2 border-b flex items-center justify-between gap-2"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      <h3
                        className="text-xs font-semibold truncate"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {era.label}
                      </h3>
                      <span
                        className="text-[10px] tabular-nums px-2 py-0.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {era.episodes.length} ep · {era.eventCount} seg
                      </span>
                    </div>
                    <div className="space-y-1">
                      {era.episodes.map(({ ep, epIdx, matchingEvents }) => {
                        const isActiveEp = epIdx === activeEpisodeIdx;
                        return (
                          <button
                            key={ep.key}
                            type="button"
                            onClick={() => {
                              setActiveEpisodeIdx(epIdx);
                              setDrawerOpen(false);
                              if (query.trim() && matchingEvents.length === 1) {
                                setPendingScrollEventId(matchingEvents[0].event_id);
                              } else {
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }
                              if (matchingEvents[0]) onSelectEvent(matchingEvents[0]);
                            }}
                            className="w-full px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer"
                            style={{
                              backgroundColor: isActiveEp ? 'var(--accent-soft)' : 'transparent',
                            }}
                          >
                            <div className="flex items-center gap-2 text-[10px] tabular-nums">
                              <span
                                className="font-semibold"
                                style={{ color: isActiveEp ? 'var(--accent)' : 'var(--text-muted)' }}
                              >
                                {ep.episodeNumber !== null ? `Ep ${ep.episodeNumber}` : 'Extra'}
                              </span>
                              <span className="ml-auto" style={{ color: 'var(--text-muted)' }}>
                                {ep.events.length} seg
                              </span>
                            </div>
                            <p
                              className="font-editorial text-sm mt-0.5 leading-snug"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {ep.title}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
