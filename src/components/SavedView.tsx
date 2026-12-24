import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  CheckSquare,
  Compass,
  Copy,
  Download,
  Edit3,
  FolderPlus,
  Layers,
  PenLine,
  Pin,
  PinOff,
  ScrollText,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  BookmarkFolder,
  BookmarkItem,
  LastReadState,
  PersonalNote,
} from '../types/schema';
import {
  compareBookmarksQuranOrder,
  exportFolderAsMarkdown,
  FOLDER_COLOR_SWATCHES,
  FOLDER_ICONS,
  getBookmarkFolderIds,
  parseVerseRefKey,
} from '../utils/bookmarkStore';
import { BookmarkPickerTarget, FolderIconGlyph } from './BookmarkFolderSheet';

interface SavedViewProps {
  bookmarks: BookmarkItem[];
  folders: BookmarkFolder[];
  notes: PersonalNote[];
  lastRead: LastReadState;
  onOpenVerse: (surahNumber: number, ayahNumber: number, mode?: 'card' | 'flow') => void;
  onOpenEvent: (eventId: string) => void;
  onOpenHadith: (collectionId: string) => void;
  onOpenBookmarkPicker: (target: BookmarkPickerTarget) => void;
  onRemoveBookmark: (id: string) => void;
  onRemoveNote: (id: string) => void;
  onUnpinLastRead: () => void;
  onCreateFolder: (
    name: string,
    color: string,
    icon: BookmarkFolder['icon']
  ) => BookmarkFolder;
  onUpdateFolder: (
    folderId: string,
    patch: Partial<Pick<BookmarkFolder, 'name' | 'color' | 'icon'>>
  ) => void;
  onDeleteFolder: (folderId: string) => void;
  onBulkMoveBookmarks: (bookmarkIds: string[], targetFolderIds: string[]) => void;
  onBulkRemoveBookmarks: (bookmarkIds: string[]) => void;
}

type SavedSubTab = 'folders' | 'all' | 'notes' | 'seerah' | 'hadith';
type SortMode = 'newest' | 'quran' | 'folder';

export const SavedView: React.FC<SavedViewProps> = ({
  bookmarks,
  folders,
  notes,
  lastRead,
  onOpenVerse,
  onOpenEvent,
  onOpenHadith,
  onOpenBookmarkPicker,
  onRemoveBookmark,
  onRemoveNote,
  onUnpinLastRead,
  onCreateFolder,
  onUpdateFolder,
  onDeleteFolder,
  onBulkMoveBookmarks,
  onBulkRemoveBookmarks,
}) => {
  const [subTab, setSubTab] = useState<SavedSubTab>('folders');
  const [activeFolderId, setActiveFolderId] = useState<string>(
    folders[0]?.id || 'favorites'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [withNotesOnly, setWithNotesOnly] = useState(false);

  // Create / Edit folder modal state
  const [showFolderForm, setShowFolderForm] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [folderNameDraft, setFolderNameDraft] = useState('');
  const [folderColorDraft, setFolderColorDraft] = useState(FOLDER_COLOR_SWATCHES[0].hex);
  const [folderIconDraft, setFolderIconDraft] = useState<BookmarkFolder['icon']>('folder');

  // Multi-select bulk actions inside folders/lists
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkMoveTargetId, setBulkMoveTargetId] = useState<string>(
    folders[0]?.id || 'favorites'
  );

  // Markdown export toast/modal state
  const [exportedFeedback, setExportedFeedback] = useState<string | null>(null);

  const folderMap = useMemo(() => {
    const map = new Map<string, BookmarkFolder>();
    for (const f of folders) map.set(f.id, f);
    return map;
  }, [folders]);

  const notesMap = useMemo(() => {
    const map = new Map<string, PersonalNote>();
    for (const n of notes) map.set(n.id, n);
    return map;
  }, [notes]);

  const folderCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of folders) counts.set(f.id, 0);
    for (const bm of bookmarks) {
      for (const fid of getBookmarkFolderIds(bm)) {
        counts.set(fid, (counts.get(fid) || 0) + 1);
      }
    }
    return counts;
  }, [bookmarks, folders]);

  const resolvedActiveFolder =
    folderMap.get(activeFolderId) || folders[0] || null;

  const seerahCount = useMemo(
    () => bookmarks.filter((b) => b.kind === 'event').length,
    [bookmarks]
  );
  const hadithCount = useMemo(
    () => bookmarks.filter((b) => b.kind === 'hadith').length,
    [bookmarks]
  );

  const filteredBookmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    let base = [...bookmarks];

    if (subTab === 'folders' && resolvedActiveFolder) {
      base = base.filter((bm) =>
        getBookmarkFolderIds(bm).includes(resolvedActiveFolder.id)
      );
    } else if (subTab === 'seerah') {
      base = base.filter((bm) => bm.kind === 'event');
    } else if (subTab === 'hadith') {
      base = base.filter((bm) => bm.kind === 'hadith');
    }

    if (withNotesOnly) {
      base = base.filter((bm) => Boolean(notesMap.get(bm.id)?.content?.trim()));
    }

    if (q) {
      base = base.filter((bm) => {
        const noteContent = (notesMap.get(bm.id)?.content || '').toLowerCase();
        const folderNames = getBookmarkFolderIds(bm)
          .map((fid) => folderMap.get(fid)?.name || '')
          .join(' ')
          .toLowerCase();
        const tagsStr = (bm.tags || []).join(' ').toLowerCase();

        return (
          bm.title.toLowerCase().includes(q) ||
          bm.subtitle.toLowerCase().includes(q) ||
          bm.ref_id.toLowerCase().includes(q) ||
          noteContent.includes(q) ||
          folderNames.includes(q) ||
          tagsStr.includes(q)
        );
      });
    }

    base.sort((a, b) => {
      if (sortMode === 'quran') {
        return compareBookmarksQuranOrder(a, b);
      }
      if (sortMode === 'folder') {
        const fa = folderMap.get(getBookmarkFolderIds(a)[0])?.name || 'Z';
        const fb = folderMap.get(getBookmarkFolderIds(b)[0])?.name || 'Z';
        const cmp = fa.localeCompare(fb);
        if (cmp !== 0) return cmp;
        return compareBookmarksQuranOrder(a, b);
      }
      // newest
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    return base;
  }, [
    bookmarks,
    subTab,
    resolvedActiveFolder,
    withNotesOnly,
    notesMap,
    searchQuery,
    folderMap,
    sortMode,
  ]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? notes.filter(
          (n) =>
            n.content.toLowerCase().includes(q) ||
            n.ref_id.toLowerCase().includes(q)
        )
      : notes;
    return [...list].sort(
      (a, b) =>
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    );
  }, [notes, searchQuery]);

  const openItem = (kind: 'verse' | 'event' | 'hadith', refId: string, mode?: 'card' | 'flow') => {
    if (kind === 'verse') {
      const parsed = parseVerseRefKey(refId);
      if (parsed) onOpenVerse(parsed.surah, parsed.ayah, mode);
    } else if (kind === 'event') {
      onOpenEvent(refId);
    } else {
      const colId = refId.split(':')[0];
      if (colId) onOpenHadith(colId);
    }
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const startCreateFolder = () => {
    setEditingFolderId(null);
    setFolderNameDraft('');
    setFolderColorDraft(FOLDER_COLOR_SWATCHES[0].hex);
    setFolderIconDraft('folder');
    setShowFolderForm(true);
  };

  const startEditFolder = (folder: BookmarkFolder) => {
    setEditingFolderId(folder.id);
    setFolderNameDraft(folder.name);
    setFolderColorDraft(folder.color);
    setFolderIconDraft(folder.icon);
    setShowFolderForm(true);
  };

  const handleSaveFolderForm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = folderNameDraft.trim();
    if (!trimmed) return;
    if (editingFolderId) {
      onUpdateFolder(editingFolderId, {
        name: trimmed,
        color: folderColorDraft,
        icon: folderIconDraft,
      });
    } else {
      const created = onCreateFolder(trimmed, folderColorDraft, folderIconDraft);
      setActiveFolderId(created.id);
    }
    setShowFolderForm(false);
    setEditingFolderId(null);
    setFolderNameDraft('');
  };

  const handleExportFolder = async (
    folder: BookmarkFolder,
    mode: 'copy' | 'download'
  ) => {
    const items = bookmarks.filter((bm) =>
      getBookmarkFolderIds(bm).includes(folder.id)
    );
    const md = exportFolderAsMarkdown(folder, items, notesMap);
    if (mode === 'copy') {
      try {
        await navigator.clipboard.writeText(md);
        setExportedFeedback(`Copied "${folder.name}" (${items.length} items) to clipboard.`);
      } catch {
        setExportedFeedback(`Prepared export for "${folder.name}" — try Download .md.`);
      }
    } else {
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = folder.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      a.href = url;
      a.download = `bayan-${slug || 'bookmarks'}.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setExportedFeedback(`Downloaded bayans-${slug || 'bookmarks'}.md`);
    }
    window.setTimeout(() => setExportedFeedback(null), 3200);
  };

  const pinned = lastRead.pinned;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-20 space-y-6 animate-fade-in">
      {/* Header + Summary Metrics */}
      <header className="space-y-3">
        <div>
          <h1
            className="font-editorial text-2xl sm:text-3xl font-medium"
            style={{ color: 'var(--text-primary)' }}
          >
            Saved Study Library
          </h1>
          <p
            className="mt-1 text-xs sm:text-sm tabular-nums"
            style={{ color: 'var(--text-muted)' }}
          >
            <strong style={{ color: 'var(--text-primary)' }}>{bookmarks.length}</strong> Bookmarks
            {' · '}
            <strong style={{ color: 'var(--text-primary)' }}>{folders.length}</strong> Folders
            {' · '}
            <strong style={{ color: 'var(--text-primary)' }}>{notes.length}</strong> Notes
            {pinned ? (
              <>
                {' · '}
                <strong style={{ color: 'var(--accent)' }}>
                  Pinned {pinned.surah_number}:{pinned.ayah_number}
                </strong>
              </>
            ) : null}
          </p>
        </div>

        {/* Dedicated Pinned Last Read Card */}
        {pinned && (
          <div
            className="rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
            }}
          >
            <div className="min-w-0 space-y-1">
              <p
                className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5"
                style={{ color: 'var(--accent)' }}
              >
                <Pin className="w-3.5 h-3.5" fill="currentColor" />
                <span>Pinned Last Read</span>
              </p>
              <p
                className="font-editorial text-lg font-medium truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {pinned.surah_name || `Surah ${pinned.surah_number}`} · Ayah{' '}
                {pinned.surah_number}:{pinned.ayah_number}
              </p>
              {pinned.note && (
                <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                  {pinned.note}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenVerse(pinned.surah_number, pinned.ayah_number, 'flow')}
                className="px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                <span>Open Reading</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onOpenVerse(pinned.surah_number, pinned.ayah_number, 'card')}
                className="px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                Learn
              </button>
              <button
                type="button"
                onClick={onUnpinLastRead}
                className="p-2 rounded-xl border cursor-pointer hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-muted)',
                }}
                aria-label="Unpin Last Read"
                title="Unpin Last Read"
              >
                <PinOff className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Sub-Tabs Navigation */}
      <div
        className="flex items-center gap-1 p-1 rounded-xl border overflow-x-auto"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
        role="tablist"
        aria-label="Saved library categories"
      >
        {(
          [
            ['folders', `Folders (${folders.length})`],
            ['all', `All Bookmarks (${bookmarks.length})`],
            ['notes', `Notes (${notes.length})`],
            ['seerah', `Seerah (${seerahCount})`],
            ['hadith', `Hadith (${hadithCount})`],
          ] as const
        ).map(([id, label]) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSubTab(id);
                setSelectMode(false);
                setSelectedIds(new Set());
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                color: active ? 'var(--accent)' : 'var(--text-muted)',
                boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Search, Sort & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              subTab === 'notes'
                ? 'Search reflections and verse references…'
                : 'Search verse, title, folder, #tag, or reflection…'
            }
            className="w-full rounded-xl border pl-9 pr-8 py-2 text-xs sm:text-sm outline-none"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {subTab !== 'notes' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort bookmarks"
              className="rounded-xl border px-3 py-2 text-xs outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="newest">Sort: Newest</option>
              <option value="quran">Sort: Quran Order (1:1 → 114:6)</option>
              <option value="folder">Sort: Folder Name</option>
            </select>

            <button
              type="button"
              onClick={() => setWithNotesOnly((v) => !v)}
              aria-pressed={withNotesOnly}
              className="px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: withNotesOnly ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                borderColor: withNotesOnly ? 'var(--accent)' : 'var(--border-hairline)',
                color: withNotesOnly ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>With Notes Only</span>
            </button>
          </div>
        )}
      </div>

      {/* FOLDERS WORKSPACE */}
      {subTab === 'folders' && (
        <section className="space-y-4">
          {/* Folder Cards Grid + Create Button */}
          <div className="flex items-center justify-between gap-2">
            <h2
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Your Collections
            </h2>
            <button
              type="button"
              onClick={startCreateFolder}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>New Folder</span>
            </button>
          </div>

          {/* Create / Edit Folder Form */}
          {showFolderForm && (
            <form
              onSubmit={handleSaveFolderForm}
              className="rounded-2xl border p-4 sm:p-5 space-y-3.5 animate-fade-in"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {editingFolderId ? 'Edit Folder' : 'Create Bookmark Folder'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowFolderForm(false)}
                  className="p-1 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                required
                value={folderNameDraft}
                onChange={(e) => setFolderNameDraft(e.target.value)}
                placeholder="Folder name (e.g. Du'as, Khutbah Prep)"
                className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
                autoFocus
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {FOLDER_COLOR_SWATCHES.map((sw) => {
                    const active = folderColorDraft === sw.hex;
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        onClick={() => setFolderColorDraft(sw.hex)}
                        className="w-6 h-6 rounded-full cursor-pointer"
                        style={{
                          backgroundColor: sw.hex,
                          boxShadow: active
                            ? '0 0 0 2px var(--bg-elevated), 0 0 0 3.5px var(--text-primary)'
                            : undefined,
                        }}
                        aria-label={sw.label}
                      />
                    );
                  })}
                </div>

                <div className="flex items-center gap-1">
                  {FOLDER_ICONS.map((ic) => {
                    const active = folderIconDraft === ic;
                    return (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => setFolderIconDraft(ic)}
                        className="w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                          color: active ? 'var(--accent)' : 'var(--text-muted)',
                        }}
                      >
                        <FolderIconGlyph icon={ic} className="w-4 h-4" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFolderForm(false)}
                  className="px-3 py-1.5 text-xs cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  {editingFolderId ? 'Save Changes' : 'Create Folder'}
                </button>
              </div>
            </form>
          )}

          {/* Horizontal/Grid Folder Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {folders.map((folder) => {
              const isActive = resolvedActiveFolder?.id === folder.id;
              const count = folderCounts.get(folder.id) || 0;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => {
                    setActiveFolderId(folder.id);
                    setSelectMode(false);
                    setSelectedIds(new Set());
                  }}
                  className="rounded-xl border p-3 text-left transition-colors cursor-pointer flex flex-col justify-between gap-2"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    borderColor: isActive ? 'var(--accent)' : 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        color: folder.color,
                      }}
                    >
                      <FolderIconGlyph icon={folder.icon} className="w-4 h-4" />
                    </span>
                    <span
                      className="text-xs font-semibold tabular-nums"
                      style={{ color: isActive ? 'var(--accent)' : 'var(--text-muted)' }}
                    >
                      {count}
                    </span>
                  </div>
                  <p
                    className="text-xs font-semibold truncate"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {folder.name}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active Folder Header Toolbar (Export, Rename, Multi-select) */}
          {resolvedActiveFolder && (
            <div
              className="rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: resolvedActiveFolder.color }}
                />
                <h3
                  className="font-editorial text-base font-medium truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {resolvedActiveFolder.name}
                </h3>
                <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  ({filteredBookmarks.length})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleExportFolder(resolvedActiveFolder, 'copy')}
                  className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }}
                  title="Copy formatted Markdown text"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy Markdown</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportFolder(resolvedActiveFolder, 'download')}
                  className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }}
                  title="Download Markdown file"
                >
                  <Download className="w-3 h-3" />
                  <span>Export .md</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectMode((v) => !v);
                    setSelectedIds(new Set());
                  }}
                  className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    backgroundColor: selectMode ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                    borderColor: selectMode ? 'var(--accent)' : 'var(--border-hairline)',
                    color: selectMode ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <CheckSquare className="w-3 h-3" />
                  <span>{selectMode ? 'Done Selecting' : 'Select'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => startEditFolder(resolvedActiveFolder)}
                  className="p-1.5 rounded-lg border cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-muted)',
                  }}
                  aria-label="Rename or recolor folder"
                  title="Edit folder"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                {!resolvedActiveFolder.is_default && folders.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteFolder(resolvedActiveFolder.id);
                      const fallback = folders.find((f) => f.id !== resolvedActiveFolder.id);
                      if (fallback) setActiveFolderId(fallback.id);
                    }}
                    className="p-1.5 rounded-lg border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--danger)',
                    }}
                    aria-label="Delete folder"
                    title="Delete custom folder"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {exportedFeedback && (
            <p
              className="text-xs px-1 flex items-center gap-1.5"
              style={{ color: 'var(--accent)' }}
              role="status"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{exportedFeedback}</span>
            </p>
          )}
        </section>
      )}

      {/* Bulk Action Bar (when Select Mode is active) */}
      {subTab !== 'notes' && selectMode && (
        <div
          className="rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 animate-fade-in"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
          }}
        >
          <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>
            {selectedIds.size} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkMoveTargetId}
              onChange={(e) => setBulkMoveTargetId(e.target.value)}
              className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  Move to: {f.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={() => {
                onBulkMoveBookmarks(Array.from(selectedIds), [bulkMoveTargetId]);
                setSelectedIds(new Set());
                setSelectMode(false);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-45"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              Move
            </button>
            <button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={() => {
                onBulkRemoveBookmarks(Array.from(selectedIds));
                setSelectedIds(new Set());
                setSelectMode(false);
              }}
              className="px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-45"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--danger)',
                color: 'var(--danger)',
              }}
            >
              Remove
            </button>
          </div>
        </div>
      )}

      {/* BOOKMARKS LIST (Folders / All / Seerah / Hadith) */}
      {subTab !== 'notes' && (
        <section className="space-y-2.5">
          {filteredBookmarks.length === 0 ? (
            <div
              className="rounded-2xl border p-8 text-center space-y-2"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <Bookmark className="w-6 h-6 mx-auto opacity-55" style={{ color: 'var(--text-muted)' }} />
              <p className="font-editorial text-base" style={{ color: 'var(--text-secondary)' }}>
                {bookmarks.length === 0
                  ? 'No bookmarks saved yet.'
                  : 'No bookmarks match this folder or search filter.'}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Tap the bookmark icon on any Quran ayah, Seerah moment, or Hadith to organize it into folders.
              </p>
            </div>
          ) : (
            filteredBookmarks.map((bm) => {
              const fids = getBookmarkFolderIds(bm);
              const linkedNote = notesMap.get(bm.id);
              const isSelected = selectedIds.has(bm.id);
              const parsedVerse =
                bm.kind === 'verse' ? parseVerseRefKey(bm.ref_id) : null;

              const openTarget = () =>
                onOpenBookmarkPicker({
                  kind: bm.kind,
                  refId: bm.ref_id,
                  title: bm.title,
                  subtitle: bm.subtitle,
                  verseMeta: parsedVerse
                    ? {
                        surahNumber: parsedVerse.surah,
                        ayahNumber: parsedVerse.ayah,
                        surahName: bm.title.split('·')[0]?.trim(),
                      }
                    : undefined,
                });

              return (
                <article
                  key={bm.id}
                  className="rounded-2xl border p-4 sm:p-5 transition-colors space-y-2.5"
                  style={{
                    backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    borderColor: isSelected ? 'var(--accent)' : 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {selectMode && (
                        <button
                          type="button"
                          onClick={() => toggleSelected(bm.id)}
                          className="mt-1 cursor-pointer shrink-0"
                          style={{ color: isSelected ? 'var(--accent)' : 'var(--text-muted)' }}
                          aria-label={isSelected ? 'Deselect item' : 'Select item'}
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openItem(bm.kind, bm.ref_id)}
                        className="text-left min-w-0 flex-1 cursor-pointer group"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className="inline-flex items-center gap-1 font-semibold"
                            style={{ color: 'var(--accent)' }}
                          >
                            {bm.kind === 'verse' ? (
                              <Bookmark className="w-3 h-3" />
                            ) : bm.kind === 'event' ? (
                              <Compass className="w-3 h-3" />
                            ) : (
                              <ScrollText className="w-3 h-3" />
                            )}
                            <span>
                              {bm.kind === 'verse'
                                ? `Quran ${bm.ref_id}`
                                : bm.kind === 'event'
                                ? 'Seerah'
                                : 'Hadith'}
                            </span>
                          </span>

                          {/* Colored Folder Dots + Names */}
                          {fids.map((fid) => {
                            const f = folderMap.get(fid);
                            if (!f) return null;
                            return (
                              <span
                                key={fid}
                                className="inline-flex items-center gap-1"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: f.color }}
                                />
                                <span>{f.name}</span>
                              </span>
                            );
                          })}
                        </div>

                        <p
                          className="font-editorial text-base font-medium mt-1 group-hover:underline"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {bm.title}
                        </p>
                        {bm.subtitle && (
                          <p
                            className="text-xs mt-1 line-clamp-2 leading-relaxed"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {bm.subtitle}
                          </p>
                        )}
                      </button>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={openTarget}
                        className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-secondary)',
                        }}
                        title="Organize folders, tags & reflection note"
                      >
                        <Layers className="w-3 h-3" />
                        <span className="hidden sm:inline">Folders</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveBookmark(bm.id)}
                        className="p-1.5 rounded-lg opacity-65 hover:opacity-100 cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label="Remove bookmark"
                        title="Remove bookmark"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Tags & Inline Reflection Preview */}
                  {(bm.tags && bm.tags.length > 0) || linkedNote?.content ? (
                    <div
                      className="pt-2.5 border-t space-y-2"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      {bm.tags && bm.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {bm.tags.map((t) => (
                            <span
                              key={t}
                              className="text-[11px] font-medium"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}
                      {linkedNote?.content && (
                        <p
                          className="font-editorial text-xs sm:text-sm leading-relaxed whitespace-pre-wrap rounded-xl px-3 py-2"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          {linkedNote.content}
                        </p>
                      )}
                    </div>
                  ) : null}
                </article>
              );
            })
          )}
        </section>
      )}

      {/* NOTES TAB */}
      {subTab === 'notes' && (
        <section className="space-y-3">
          {filteredNotes.length === 0 ? (
            <div
              className="rounded-2xl border p-8 text-center space-y-2"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <PenLine className="w-6 h-6 mx-auto opacity-55" style={{ color: 'var(--text-muted)' }} />
              <p className="font-editorial text-base" style={{ color: 'var(--text-secondary)' }}>
                No personal reflections yet.
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Add reflections from any Quran ayah, Bookmark sheet, Seerah event, or Hadith.
              </p>
            </div>
          ) : (
            filteredNotes.map((note) => (
              <div
                key={note.id}
                className="rounded-2xl border p-4 sm:p-5 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openItem(note.kind, note.ref_id)}
                    className="text-xs font-semibold hover:underline cursor-pointer flex items-center gap-1.5"
                    style={{ color: 'var(--accent)' }}
                  >
                    <span>
                      {note.kind === 'verse'
                        ? `Quran ${note.ref_id}`
                        : note.kind === 'hadith'
                        ? `Hadith ${note.ref_id}`
                        : `Seerah ${note.ref_id}`}
                    </span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveNote(note.id)}
                    className="p-1.5 opacity-65 hover:opacity-100 cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Delete note"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p
                  className="font-editorial text-sm leading-relaxed whitespace-pre-wrap"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {note.content}
                </p>
              </div>
            ))
          )}
        </section>
      )}
    </div>
  );
};
