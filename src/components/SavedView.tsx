import React, { useState } from 'react';
import { ArrowRight, Bookmark, Flame, PenLine, Trash2 } from 'lucide-react';
import type { BookmarkItem, LastReadState, PersonalNote, ReadingStreak } from '../types/schema';
import { OrnamentDivider } from './OrnamentDivider';

interface SavedViewProps {
  bookmarks: BookmarkItem[];
  notes: PersonalNote[];
  streak: ReadingStreak;
  lastRead: LastReadState;
  onJumpToVerse: (surahNumber: number, ayahNumber: number) => void;
  onJumpToEvent: (eventId: string) => void;
  onJumpToHadith?: (collectionId: string, sectionNo: string) => void;
  onRemoveBookmark: (id: string) => void;
  onDeleteNote: (id: string) => void;
}

export const SavedView: React.FC<SavedViewProps> = ({
  bookmarks,
  notes,
  streak,
  lastRead,
  onJumpToVerse,
  onJumpToEvent,
  onJumpToHadith,
  onRemoveBookmark,
  onDeleteNote,
}) => {
  const [tab, setTab] = useState<'bookmarks' | 'notes'>('bookmarks');

  const handleOpenRef = (kind: 'verse' | 'event' | 'hadith', refId: string) => {
    if (kind === 'verse') {
      const [s, a] = refId.split(':').map(Number);
      if (s && a) onJumpToVerse(s, a);
    } else if (kind === 'hadith') {
      const [collectionId, sectionNo] = refId.split(':');
      if (collectionId && onJumpToHadith) {
        onJumpToHadith(collectionId, sectionNo || 'all');
      }
    } else {
      onJumpToEvent(refId);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-20">
      <header className="text-center">
        <p className="text-xs font-medium tracking-wide" style={{ color: 'var(--accent)' }}>
          Private Local Study Store
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl mt-2 font-medium" style={{ color: 'var(--text-primary)' }}>
          Saved &amp; Reflections
        </h1>
        <p className="mt-2 text-sm max-w-lg mx-auto" style={{ color: 'var(--text-secondary)' }}>
          Stored separately from content caches — never wiped during updates or offline syncs.
        </p>
      </header>

      <OrnamentDivider className="my-7" />

      {/* Quiet Study Summary Strip */}
      <div
        className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x rounded-xl border mb-8"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="p-5 text-center" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="inline-flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
            <Flame className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            Streak
          </div>
          <p className="font-editorial text-2xl mt-1 tabular-nums" style={{ color: 'var(--text-primary)' }}>
            {streak.current_days}d
          </p>
          <p className="text-[11px] tabular-nums mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Best: {streak.longest_days}d
          </p>
        </div>

        <div className="p-5 text-center" style={{ borderColor: 'var(--border-hairline)' }}>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Ayahs Today</p>
          <p className="font-editorial text-2xl mt-1 tabular-nums" style={{ color: 'var(--accent)' }}>
            {streak.ayahs_read_today || 0}
          </p>
          <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Studied today
          </p>
        </div>

        <button
          type="button"
          onClick={() => onJumpToVerse(lastRead.surah_number, lastRead.ayah_number)}
          className="p-5 text-center transition-opacity hover:opacity-80 cursor-pointer"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Last Read</p>
          <p className="font-editorial text-2xl mt-1 tabular-nums" style={{ color: 'var(--accent)' }}>
            {lastRead.surah_number}:{lastRead.ayah_number}
          </p>
          <p className="text-[11px] mt-0.5 inline-flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
            Resume <ArrowRight className="w-3 h-3" />
          </p>
        </button>

        <div className="p-5 text-center" style={{ borderColor: 'var(--border-hairline)' }}>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Saved Items</p>
          <p className="font-editorial text-2xl mt-1 tabular-nums" style={{ color: 'var(--text-primary)' }}>
            {bookmarks.length + notes.length}
          </p>
          <p className="text-[11px] mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {bookmarks.length} saved · {notes.length} notes
          </p>
        </div>
      </div>

      {/* Tab Switch */}
      <div
        className="flex items-center gap-1 p-1 rounded-lg max-w-xs mx-auto mb-7"
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <button
          type="button"
          onClick={() => setTab('bookmarks')}
          className="flex-1 py-2 px-3 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          style={{
            backgroundColor: tab === 'bookmarks' ? 'var(--bg-elevated)' : 'transparent',
            color: tab === 'bookmarks' ? 'var(--text-primary)' : 'var(--text-muted)',
          }}
        >
          <Bookmark className="w-3.5 h-3.5" />
          Bookmarks ({bookmarks.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('notes')}
          className="flex-1 py-2 px-3 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          style={{
            backgroundColor: tab === 'notes' ? 'var(--bg-elevated)' : 'transparent',
            color: tab === 'notes' ? 'var(--text-primary)' : 'var(--text-muted)',
          }}
        >
          <PenLine className="w-3.5 h-3.5" />
          Notes ({notes.length})
        </button>
      </div>

      {tab === 'bookmarks' ? (
        bookmarks.length === 0 ? (
          <div className="py-14 text-center">
            <p className="font-editorial text-lg" style={{ color: 'var(--text-secondary)' }}>
              No bookmarks yet.
            </p>
            <p className="mt-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              Tap the bookmark icon on any Quran verse or Seerah event to keep it here.
            </p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
            {bookmarks.map((b) => (
              <div key={b.id} className="py-4 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => handleOpenRef(b.kind, b.ref_id)}
                  className="text-left flex-1 min-w-0 group cursor-pointer"
                >
                  <p className="text-[11px] font-medium" style={{ color: 'var(--accent)' }}>
                    {b.kind === 'verse'
                      ? `Quran · ${b.ref_id}`
                      : b.kind === 'hadith'
                      ? 'Hadith'
                      : 'Seerah Event'}
                  </p>
                  <p
                    className="font-editorial text-base mt-0.5 truncate group-hover:underline"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {b.title}
                  </p>
                  <p className="text-xs truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {b.subtitle}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveBookmark(b.id)}
                  className="p-2 rounded-lg opacity-60 hover:opacity-100 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="Remove bookmark"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )
      ) : notes.length === 0 ? (
        <div className="py-14 text-center">
          <p className="font-editorial text-lg" style={{ color: 'var(--text-secondary)' }}>
            No personal reflections saved yet.
          </p>
          <p className="mt-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
            Use the pen button beneath any verse or Seerah event to record private notes.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {notes.map((n) => (
            <article
              key={n.id}
              className="rounded-xl border p-5"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleOpenRef(n.kind, n.ref_id)}
                  className="text-xs font-semibold hover:underline cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  {n.kind === 'verse'
                    ? `Verse ${n.ref_id}`
                    : n.kind === 'hadith'
                    ? `Hadith · ${n.ref_id.replace(/:/g, ' #').replace(' #', ' · Book ')}`
                    : `Seerah Event · ${n.ref_id}`}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNote(n.id)}
                  className="p-1 opacity-60 hover:opacity-100 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="Delete note"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="mt-2.5 font-editorial text-sm leading-[1.8] whitespace-pre-wrap" style={{ color: 'var(--text-primary)' }}>
                {n.content}
              </p>
              <p className="mt-2 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                Updated {new Date(n.updated_at).toLocaleDateString()}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
