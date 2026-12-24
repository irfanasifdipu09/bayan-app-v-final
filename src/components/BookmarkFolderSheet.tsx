import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Check,
  Compass,
  Flag,
  Folder,
  FolderPlus,
  Heart,
  Pin,
  ScrollText,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  BookmarkFolder,
  BookmarkItem,
  PersonalNote,
  PinnedLastRead,
} from '../types/schema';
import {
  FOLDER_COLOR_SWATCHES,
  FOLDER_ICONS,
  getBookmarkFolderIds,
} from '../utils/bookmarkStore';

export interface BookmarkPickerTarget {
  kind: 'verse' | 'event' | 'hadith';
  refId: string;
  title: string;
  subtitle: string;
  verseMeta?: {
    surahNumber: number;
    ayahNumber: number;
    surahName?: string;
  };
}

interface BookmarkFolderSheetProps {
  open: boolean;
  target: BookmarkPickerTarget | null;
  folders: BookmarkFolder[];
  existingBookmark?: BookmarkItem | null;
  existingNote?: PersonalNote | null;
  pinnedLastRead?: PinnedLastRead | null;
  onClose: () => void;
  onSave: (payload: {
    target: BookmarkPickerTarget;
    folderIds: string[];
    tags: string[];
    noteText: string;
  }) => void;
  onRemoveBookmark: (bookmarkId: string) => void;
  onCreateFolder: (
    name: string,
    color: string,
    icon: BookmarkFolder['icon']
  ) => BookmarkFolder;
  onTogglePinLastRead?: (meta: {
    surahNumber: number;
    ayahNumber: number;
    surahName?: string;
  }) => void;
}

export function FolderIconGlyph({
  icon,
  className = 'w-4 h-4',
  style,
}: {
  icon: BookmarkFolder['icon'];
  className?: string;
  style?: React.CSSProperties;
}) {
  switch (icon) {
    case 'star':
      return <Star className={className} style={style} />;
    case 'book':
      return <BookOpen className={className} style={style} />;
    case 'sparkles':
      return <Sparkles className={className} style={style} />;
    case 'compass':
      return <Compass className={className} style={style} />;
    case 'heart':
      return <Heart className={className} style={style} />;
    case 'flag':
      return <Flag className={className} style={style} />;
    case 'scroll':
      return <ScrollText className={className} style={style} />;
    default:
      return <Folder className={className} style={style} />;
  }
}

export const BookmarkFolderSheet: React.FC<BookmarkFolderSheetProps> = ({
  open,
  target,
  folders,
  existingBookmark,
  existingNote,
  pinnedLastRead,
  onClose,
  onSave,
  onRemoveBookmark,
  onCreateFolder,
  onTogglePinLastRead,
}) => {
  const [selectedFolderIds, setSelectedFolderIds] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [noteText, setNoteText] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLOR_SWATCHES[0].hex);
  const [newFolderIcon, setNewFolderIcon] = useState<BookmarkFolder['icon']>('folder');

  useEffect(() => {
    if (!open || !target) return;
    if (existingBookmark) {
      setSelectedFolderIds(getBookmarkFolderIds(existingBookmark));
      setTags(Array.isArray(existingBookmark.tags) ? existingBookmark.tags : []);
    } else {
      const defaultId =
        target.kind === 'event' && folders.some((f) => f.id === 'seerah_ties')
          ? 'seerah_ties'
          : folders.some((f) => f.id === 'favorites')
          ? 'favorites'
          : folders[0]?.id || 'favorites';
      setSelectedFolderIds([defaultId]);
      setTags([]);
    }
    setNoteText(existingNote?.content || '');
    setTagDraft('');
    setCreatingFolder(false);
    setNewFolderName('');
  }, [open, target, existingBookmark, existingNote, folders]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !target) return null;

  const isPinned =
    target.kind === 'verse' &&
    Boolean(target.verseMeta) &&
    pinnedLastRead?.surah_number === target.verseMeta?.surahNumber &&
    pinnedLastRead?.ayah_number === target.verseMeta?.ayahNumber;

  const toggleFolder = (folderId: string) => {
    setSelectedFolderIds((prev) =>
      prev.includes(folderId) ? prev.filter((id) => id !== folderId) : [...prev, folderId]
    );
  };

  const commitDraftTag = () => {
    const cleaned = tagDraft
      .split(',')
      .map((s) => s.trim().replace(/^#/, ''))
      .filter(Boolean);
    if (cleaned.length > 0) {
      setTags((prev) => Array.from(new Set([...prev, ...cleaned])));
    }
    setTagDraft('');
  };

  const handleCreateInlineFolder = () => {
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    const created = onCreateFolder(trimmed, newFolderColor, newFolderIcon);
    setSelectedFolderIds((prev) => Array.from(new Set([...prev, created.id])));
    setNewFolderName('');
    setCreatingFolder(false);
  };

  const handleSave = () => {
    const extraTags = tagDraft
      .split(',')
      .map((s) => s.trim().replace(/^#/, ''))
      .filter(Boolean);
    const mergedTags = Array.from(new Set([...tags, ...extraTags]));
    const folderIdsToSave =
      selectedFolderIds.length > 0
        ? selectedFolderIds
        : [folders[0]?.id || 'favorites'];

    onSave({
      target,
      folderIds: folderIdsToSave,
      tags: mergedTags,
      noteText,
    });
    onClose();
  };

  const bookmarkId = `${target.kind}:${target.refId}`;

  return createPortal(
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Save to Bookmark Folders"
    >
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div
        className="relative z-10 w-full sm:max-w-lg max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border shadow-2xl overflow-hidden animate-slide-up sm:animate-fade-in pb-safe"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Sheet Header */}
        <div
          className="px-5 py-4 border-b flex items-start justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="min-w-0">
            <p
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--accent)' }}
            >
              {existingBookmark ? 'Organize Bookmark' : 'Save Bookmark'}
            </p>
            <h2
              className="font-editorial text-lg font-medium truncate mt-0.5"
              style={{ color: 'var(--text-primary)' }}
            >
              {target.title}
            </h2>
            {target.subtitle && (
              <p className="text-xs truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {target.subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 shrink-0"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Close bookmark sheet"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Dedicated Pin as Last Read Marker (Quran Verses) */}
          {target.kind === 'verse' && target.verseMeta && onTogglePinLastRead && (
            <button
              type="button"
              onClick={() => onTogglePinLastRead(target.verseMeta!)}
              className="w-full rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
              style={{
                backgroundColor: isPinned ? 'var(--accent-soft)' : 'var(--bg-surface)',
                borderColor: isPinned ? 'var(--accent)' : 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Pin
                  className="w-4 h-4 shrink-0"
                  style={{ color: isPinned ? 'var(--accent)' : 'var(--text-secondary)' }}
                  fill={isPinned ? 'currentColor' : 'none'}
                />
                <div className="min-w-0">
                  <p
                    className="text-xs font-semibold"
                    style={{ color: isPinned ? 'var(--accent)' : 'var(--text-primary)' }}
                  >
                    {isPinned ? 'Pinned as Last Read' : 'Pin as Last Read'}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                    Dedicated marker shown at the top of Home &amp; Saved
                  </p>
                </div>
              </div>
              <span
                className="text-[11px] font-medium shrink-0"
                style={{ color: isPinned ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                {isPinned ? 'Pinned' : 'Pin'}
              </span>
            </button>
          )}

          {/* Multi-Folder Selection */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-xs font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                Folders (Select one or more)
              </span>
              <button
                type="button"
                onClick={() => setCreatingFolder((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>{creatingFolder ? 'Close' : 'New Folder +'}</span>
              </button>
            </div>

            {/* Inline New Folder Creator */}
            {creatingFolder && (
              <div
                className="rounded-xl border p-3.5 space-y-3 animate-fade-in"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCreateInlineFolder();
                    }
                  }}
                  placeholder="Folder name (e.g. Du'as in Quran)"
                  className="w-full rounded-lg border px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                  autoFocus
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Color Swatches */}
                  <div className="flex items-center gap-1.5">
                    {FOLDER_COLOR_SWATCHES.map((sw) => {
                      const active = newFolderColor === sw.hex;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => setNewFolderColor(sw.hex)}
                          className="w-6 h-6 rounded-full cursor-pointer flex items-center justify-center transition-transform"
                          style={{
                            backgroundColor: sw.hex,
                            transform: active ? 'scale(1.15)' : undefined,
                            boxShadow: active
                              ? '0 0 0 2px var(--bg-surface), 0 0 0 3.5px var(--text-primary)'
                              : undefined,
                          }}
                          aria-label={sw.label}
                          title={sw.label}
                        />
                      );
                    })}
                  </div>

                  {/* Icon Choices */}
                  <div className="flex items-center gap-1">
                    {FOLDER_ICONS.slice(0, 6).map((ic) => {
                      const active = newFolderIcon === ic;
                      return (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => setNewFolderIcon(ic)}
                          className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border"
                          style={{
                            backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                            borderColor: active ? 'var(--accent)' : 'transparent',
                            color: active ? 'var(--accent)' : 'var(--text-muted)',
                          }}
                          aria-label={`Icon ${ic}`}
                        >
                          <FolderIconGlyph icon={ic} className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!newFolderName.trim()}
                    onClick={handleCreateInlineFolder}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-45"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    Create &amp; Select
                  </button>
                </div>
              </div>
            )}

            {/* Folder Checkboxes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {folders.map((folder) => {
                const checked = selectedFolderIds.includes(folder.id);
                return (
                  <button
                    key={folder.id}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleFolder(folder.id)}
                    className="min-h-[42px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                    style={{
                      backgroundColor: checked ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                      borderColor: checked ? 'var(--accent)' : 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: folder.color }}
                      />
                      <FolderIconGlyph
                        icon={folder.icon}
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: checked ? 'var(--accent)' : folder.color }}
                      />
                      <span
                        className="text-xs font-medium truncate"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {folder.name}
                      </span>
                    </div>
                    <span
                      className="w-4 h-4 rounded flex items-center justify-center shrink-0 border"
                      style={{
                        backgroundColor: checked ? 'var(--accent)' : 'transparent',
                        borderColor: checked ? 'var(--accent)' : 'var(--border-strong)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      {checked && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tags */}
          <div className="space-y-2">
            <label
              htmlFor="bookmark-tags-input"
              className="block text-xs font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              Tags <span className="font-normal text-[11px]" style={{ color: 'var(--text-muted)' }}>(optional · press Enter or comma)</span>
            </label>
            <div className="flex gap-2">
              <input
                id="bookmark-tags-input"
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    commitDraftTag();
                  }
                }}
                placeholder="e.g. dua, patience, tawhid"
                className="flex-1 rounded-lg border px-3 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
              {tagDraft.trim() && (
                <button
                  type="button"
                  onClick={commitDraftTag}
                  className="px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Add
                </button>
              )}
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] cursor-pointer hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-secondary)',
                    }}
                    title="Remove tag"
                  >
                    <span>#{tag}</span>
                    <X className="w-3 h-3 opacity-60" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Inline Personal Note */}
          <div className="space-y-2">
            <label
              htmlFor="bookmark-note-textarea"
              className="block text-xs font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              Personal Reflection Note
            </label>
            <textarea
              id="bookmark-note-textarea"
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Write a personal reflection or takeaway (saved privately in user_state)…"
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed resize-y outline-none"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
        </div>

        {/* Sheet Footer */}
        <div
          className="px-5 py-3.5 border-t flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
        >
          {existingBookmark ? (
            <button
              type="button"
              onClick={() => {
                onRemoveBookmark(bookmarkId);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer hover:opacity-85"
              style={{ color: 'var(--danger)' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              Save Bookmark
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
