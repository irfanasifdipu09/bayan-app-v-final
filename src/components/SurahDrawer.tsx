import React, { useMemo, useState, useEffect } from 'react';
import { ArrowRight, BookOpen, Clock, Link2, Search, X } from 'lucide-react';
import type {
  AppSurahData,
  LastReadState,
  SeerahEvent,
  SurahIndexItem,
} from '../types/schema';
import { JUZ_STARTS } from '../data/juzData';

interface SurahDrawerProps {
  open: boolean;
  onClose: () => void;
  surahs: SurahIndexItem[];
  cachedSurahs: AppSurahData[];
  seerahEvents: SeerahEvent[];
  currentSurahNumber: number;
  lastRead: LastReadState;
  dataSourceMode: 'starter' | 'proxy' | 'github';
  onSelectSurah: (surahNumber: number) => void;
  onJumpToVerse: (surahNumber: number, ayahNumber: number) => void;
  onJumpToSeerahEvent: (eventId: string) => void;
}

type DrawerTab = 'surahs' | 'juz' | 'search';

export const SurahDrawer: React.FC<SurahDrawerProps> = ({
  open,
  onClose,
  surahs,
  cachedSurahs,
  seerahEvents,
  currentSurahNumber,
  lastRead,
  dataSourceMode,
  onSelectSurah,
  onJumpToVerse,
  onJumpToSeerahEvent,
}) => {
  const [tab, setTab] = useState<DrawerTab>('surahs');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'Makkan' | 'Madinan' | 'seerah'>('all');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const surahNameByNum = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of surahs) {
      map.set(s.surah_number, s.name_en);
    }
    return map;
  }, [surahs]);

  const filteredSurahs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return surahs.filter((s) => {
      if (filter === 'Makkan' && s.revelation_type !== 'Makkan') return false;
      if (filter === 'Madinan' && s.revelation_type !== 'Madinan') return false;
      if (filter === 'seerah' && !s.has_seerah_links) return false;
      if (!q) return true;
      return (
        String(s.surah_number ?? '').includes(q) ||
        (s.name_en ?? '').toLowerCase().includes(q) ||
        (s.name_en_translation ?? '').toLowerCase().includes(q) ||
        (s.name_ar ?? '').includes(query.trim())
      );
    });
  }, [surahs, query, filter]);

  // Fast client-side Global Search across cached Surahs (EN/BN/AR), Surah names, and all Seerah events
  const globalResults = useMemo(() => {
    const rawQ = query.trim();
    const q = rawQ.toLowerCase();
    if (tab !== 'search' || q.length < 2) {
      return { surahMatches: [], verseMatches: [], seerahMatches: [] };
    }

    const surahMatches = surahs
      .filter(
        (s) =>
          String(s.surah_number).includes(q) ||
          (s.name_en || '').toLowerCase().includes(q) ||
          (s.name_en_translation || '').toLowerCase().includes(q) ||
          (s.name_ar || '').includes(rawQ)
      )
      .slice(0, 8);

    const verseMatches: Array<{
      surahNumber: number;
      ayahNumber: number;
      verseKey: string;
      surahName: string;
      arabic: string;
      snippet: string;
      isBn: boolean;
    }> = [];

    outer: for (const surah of cachedSurahs) {
      for (const v of surah.verses || []) {
        const ar = v.arabic_uthmani ?? v.arabic ?? v.text_uthmani ?? '';
        const en = v.translation_en || '';
        const bn = v.translation_bn || '';
        const hitEn = en.toLowerCase().includes(q);
        const hitBn = bn.includes(rawQ);
        const hitAr = ar.includes(rawQ);
        const hitKey = v.verse_key.toLowerCase() === q;
        if (hitEn || hitBn || hitAr || hitKey) {
          verseMatches.push({
            surahNumber: surah.surah_number,
            ayahNumber: v.ayah_number,
            verseKey: v.verse_key,
            surahName: surah.name_en,
            arabic: ar,
            snippet: hitBn && !hitEn ? bn : en || bn,
            isBn: hitBn && !hitEn,
          });
          if (verseMatches.length >= 25) break outer;
        }
      }
    }

    const seerahMatches = seerahEvents
      .filter(
        (ev) =>
          (ev.title || '').toLowerCase().includes(q) ||
          (ev.location || '').toLowerCase().includes(q) ||
          (ev.summary_en || '').toLowerCase().includes(q) ||
          (ev.summary_bn || '').includes(rawQ) ||
          (ev.key_people || []).some((p) => p.toLowerCase().includes(q)) ||
          (ev.linked_verses || []).some((lv) => lv.verse_key.toLowerCase().includes(q))
      )
      .slice(0, 20);

    return { surahMatches, verseMatches, seerahMatches };
  }, [tab, query, surahs, cachedSurahs, seerahEvents]);

  if (!open) return null;

  const lastSurahName = surahNameByNum.get(lastRead.surah_number) || `Surah ${lastRead.surah_number}`;

  return (
    <div className="fixed inset-0 z-50 flex justify-start" role="dialog" aria-modal="true" aria-label="Study Navigation">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />
      <aside
        className="relative z-10 flex h-full w-full max-w-md flex-col border-r shadow-2xl animate-slide-left pb-safe"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 pt-[calc(env(safe-area-inset-top,0px)+1rem)] border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <h2 className="font-editorial text-xl font-medium" style={{ color: 'var(--text-primary)' }}>
              Navigate Library
            </h2>
            <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {dataSourceMode === 'starter'
                ? `${surahs.length} starter chapters · ${cachedSurahs.length} cached locally`
                : `${surahs.length} chapters · ${cachedSurahs.length} cached for search`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
            aria-label="Close navigation drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Continue Reading Quick-Resume Card */}
        <div
          className="px-5 py-3.5 border-b space-y-2"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
            Continue Reading
          </p>
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => {
                onJumpToVerse(lastRead.surah_number, lastRead.ayah_number);
                onClose();
              }}
              className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-opacity hover:opacity-85 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span className="text-xs font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                  {lastSurahName} · <span className="tabular-nums">{lastRead.surah_number}:{lastRead.ayah_number}</span>
                </span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
            </button>

            {lastRead.last_seerah_event_id && lastRead.last_seerah_event_title && (
              <button
                type="button"
                onClick={() => {
                  onJumpToSeerahEvent(lastRead.last_seerah_event_id!);
                  onClose();
                }}
                className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-opacity hover:opacity-85 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span className="text-xs font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                    {lastRead.last_seerah_event_title}
                  </span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
              </button>
            )}
          </div>
        </div>

        {/* Drawer Tabs: Surahs | Juz (1–30) | Search */}
        <div className="px-5 pt-3.5 pb-3 space-y-3 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
          <div
            className="flex items-center gap-1 p-1 rounded-lg"
            style={{ backgroundColor: 'var(--bg-surface)' }}
            role="tablist"
          >
            {(
              [
                ['surahs', 'Surahs'],
                ['juz', 'Juz (1–30)'],
                ['search', 'Search'],
              ] as const
            ).map(([key, label]) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(key)}
                  className="flex-1 py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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

          {tab !== 'juz' && (
            <div className="relative">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  tab === 'search'
                    ? 'Search ayahs (EN/BN/AR), surahs & Seerah…'
                    : 'Filter by name, number, or meaning'
                }
                className="w-full rounded-lg border pl-9 pr-3 py-2 text-sm bg-transparent outline-none transition-colors"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--text-primary)',
                }}
                autoFocus
              />
            </div>
          )}

          {tab === 'surahs' && (
            <div
              className="flex items-center gap-1 p-1 rounded-lg"
              style={{ backgroundColor: 'var(--bg-surface)' }}
            >
              {(
                [
                  ['all', 'All'],
                  ['Makkan', 'Makkan'],
                  ['Madinan', 'Madinan'],
                  ['seerah', 'Seerah-Linked'],
                ] as const
              ).map(([key, label]) => {
                const active = filter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className="flex-1 py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
          )}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto px-3 pt-3 pb-24 md:pb-6">
          {tab === 'surahs' && (
            filteredSurahs.length === 0 ? (
              <div className="py-12 text-center px-6">
                <p className="font-editorial text-base" style={{ color: 'var(--text-secondary)' }}>
                  No chapters match &ldquo;{query}&rdquo;
                </p>
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                {filteredSurahs.map((s, idx) => {
                  const displayNumber = s.surah_number ?? idx + 1;
                  const isCurrent = displayNumber === currentSurahNumber;
                  return (
                    <button
                      key={`${displayNumber}-${s.name_en ?? 'surah'}-${idx}`}
                      type="button"
                      onClick={() => {
                        onSelectSurah(displayNumber);
                        onClose();
                      }}
                      className="w-full flex items-center justify-between gap-4 px-3 py-3.5 rounded-lg text-left transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isCurrent ? 'var(--accent-soft)' : 'transparent',
                      }}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className="w-8 h-8 rounded-full border flex items-center justify-center text-xs font-medium tabular-nums shrink-0"
                          style={{
                            borderColor: isCurrent ? 'var(--accent)' : 'var(--border-hairline)',
                            color: isCurrent ? 'var(--accent)' : 'var(--text-secondary)',
                          }}
                        >
                          {displayNumber}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="text-sm font-semibold truncate"
                              style={{ color: isCurrent ? 'var(--accent)' : 'var(--text-primary)' }}
                            >
                              {s.name_en}
                            </span>
                            <span
                              className="text-xs truncate"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {s.name_en_translation}
                            </span>
                          </div>
                          <div
                            className="flex items-center gap-2 mt-0.5 text-[11px] tabular-nums"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <span>{s.revelation_type}</span>
                            <span aria-hidden="true">·</span>
                            <span>{s.ayah_count} verses</span>
                            {s.has_seerah_links && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className="inline-flex items-center gap-1 font-medium"
                                  style={{ color: 'var(--accent)' }}
                                >
                                  <Link2 className="w-3 h-3" />
                                  Seerah
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        dir="rtl"
                        lang="ar"
                        className="font-arabic-amiri text-xl shrink-0"
                        style={{ color: isCurrent ? 'var(--accent)' : 'var(--text-primary)' }}
                      >
                        {s.name_ar}
                      </span>
                    </button>
                  );
                })}
              </div>
            )
          )}

          {tab === 'juz' && (
            <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
              {JUZ_STARTS.map((j) => {
                const startSurahName = surahNameByNum.get(j.surah) || `Surah ${j.surah}`;
                return (
                  <button
                    key={j.juz}
                    type="button"
                    onClick={() => {
                      onJumpToVerse(j.surah, j.ayah);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between gap-4 px-3 py-3 rounded-lg text-left transition-colors cursor-pointer hover:opacity-85"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-full border flex items-center justify-center text-xs font-medium tabular-nums shrink-0"
                        style={{
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--accent)',
                        }}
                      >
                        {j.juz}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                          Juz {j.juz} · {j.name_en}
                        </p>
                        <p className="text-[11px] tabular-nums mt-0.5" style={{ color: 'var(--text-muted)' }}>
                          Starts at {startSurahName} ({j.surah}:{j.ayah})
                        </p>
                      </div>
                    </div>
                    <span
                      dir="rtl"
                      lang="ar"
                      className="font-arabic-amiri text-lg shrink-0"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {j.name_ar}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'search' && (
            <div className="space-y-5 px-2">
              {query.trim().length < 2 ? (
                <div className="py-10 text-center">
                  <p className="font-editorial text-base" style={{ color: 'var(--text-secondary)' }}>
                    Search across your local library
                  </p>
                  <p className="text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Type at least 2 characters to search Surah names, {cachedSurahs.length} cached chapter translations &amp; Arabic text, and {seerahEvents.length} Seerah events.
                  </p>
                </div>
              ) : (
                globalResults.surahMatches.length === 0 &&
                globalResults.verseMatches.length === 0 &&
                globalResults.seerahMatches.length === 0 ? (
                  <div className="py-12 text-center">
                    <p className="font-editorial text-base" style={{ color: 'var(--text-secondary)' }}>
                      No matches found for &ldquo;{query.trim()}&rdquo;
                    </p>
                  </div>
                ) : (
                  <>
                    {globalResults.surahMatches.length > 0 && (
                      <section>
                        <h3 className="text-[11px] font-semibold mb-2 px-1" style={{ color: 'var(--accent)' }}>
                          Surahs ({globalResults.surahMatches.length})
                        </h3>
                        <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                          {globalResults.surahMatches.map((s) => (
                            <button
                              key={`sr-${s.surah_number}`}
                              type="button"
                              onClick={() => {
                                onSelectSurah(s.surah_number);
                                onClose();
                              }}
                              className="w-full py-2.5 px-2 flex items-center justify-between gap-2 text-left rounded-lg hover:opacity-85 cursor-pointer"
                            >
                              <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                                {s.surah_number}. {s.name_en} — <span className="font-normal" style={{ color: 'var(--text-muted)' }}>{s.name_en_translation}</span>
                              </span>
                              <span dir="rtl" lang="ar" className="font-arabic-amiri text-base" style={{ color: 'var(--text-primary)' }}>
                                {s.name_ar}
                              </span>
                            </button>
                          ))}
                        </div>
                      </section>
                    )}

                    {globalResults.verseMatches.length > 0 && (
                      <section>
                        <h3 className="text-[11px] font-semibold mb-2 px-1" style={{ color: 'var(--accent)' }}>
                          Cached Verses ({globalResults.verseMatches.length})
                        </h3>
                        <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                          {globalResults.verseMatches.map((m) => (
                            <button
                              key={`vm-${m.verseKey}`}
                              type="button"
                              onClick={() => {
                                onJumpToVerse(m.surahNumber, m.ayahNumber);
                                onClose();
                              }}
                              className="w-full py-3 px-2 text-left rounded-lg hover:opacity-85 cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>
                                  {m.surahName} · {m.verseKey}
                                </span>
                              </div>
                              <p
                                dir="rtl"
                                lang="ar"
                                className="font-arabic-amiri text-base line-clamp-1"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                {m.arabic}
                              </p>
                              <p
                                lang={m.isBn ? 'bn' : 'en'}
                                className={`text-xs mt-1 line-clamp-2 ${m.isBn ? 'font-bengali' : 'font-editorial'}`}
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                {m.snippet}
                              </p>
                            </button>
                          ))}
                        </div>
                      </section>
                    )}

                    {globalResults.seerahMatches.length > 0 && (
                      <section>
                        <h3 className="text-[11px] font-semibold mb-2 px-1" style={{ color: 'var(--accent)' }}>
                          Seerah Events ({globalResults.seerahMatches.length})
                        </h3>
                        <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                          {globalResults.seerahMatches.map((ev) => (
                            <button
                              key={`se-${ev.event_id}`}
                              type="button"
                              onClick={() => {
                                onJumpToSeerahEvent(ev.event_id);
                                onClose();
                              }}
                              className="w-full py-2.5 px-2 text-left rounded-lg hover:opacity-85 cursor-pointer"
                            >
                              <p className="text-[10px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                                {ev.era_label || ev.era}
                                {ev.date_hijri_approx ? ` · ${ev.date_hijri_approx}` : ''}
                              </p>
                              <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                                {ev.title}
                              </p>
                            </button>
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                )
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
