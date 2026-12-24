import { BookmarkFolder, BookmarkItem, PersonalNote } from '../types/schema';

export const FOLDER_COLOR_SWATCHES: Array<{ id: string; hex: string; label: string }> = [
  { id: 'emerald', hex: '#1E6B52', label: 'Emerald' },
  { id: 'gold', hex: '#B98427', label: 'Amber Gold' },
  { id: 'indigo', hex: '#3B5998', label: 'Midnight Blue' },
  { id: 'terracotta', hex: '#A94B3A', label: 'Terracotta' },
  { id: 'plum', hex: '#6F467A', label: 'Mulberry' },
  { id: 'sage', hex: '#58724B', label: 'Olive Sage' },
  { id: 'teal', hex: '#1F6E78', label: 'Red Sea Teal' },
  { id: 'slate', hex: '#525B66', label: 'Ink Slate' },
];

export const FOLDER_ICONS: BookmarkFolder['icon'][] = [
  'star',
  'book',
  'sparkles',
  'compass',
  'heart',
  'flag',
  'scroll',
  'folder',
];

const SEEDED_TIMESTAMP = '2025-01-01T00:00:00.000Z';

export const DEFAULT_BOOKMARK_FOLDERS: BookmarkFolder[] = [
  {
    id: 'favorites',
    name: 'Favorites',
    color: '#B98427',
    icon: 'star',
    is_default: true,
    created_at: SEEDED_TIMESTAMP,
  },
  {
    id: 'memorization',
    name: 'Memorization',
    color: '#1E6B52',
    icon: 'book',
    is_default: true,
    created_at: SEEDED_TIMESTAMP,
  },
  {
    id: 'reflections',
    name: 'Reflections',
    color: '#3B5998',
    icon: 'sparkles',
    is_default: true,
    created_at: SEEDED_TIMESTAMP,
  },
  {
    id: 'jumuah_daily',
    name: "Jumu'ah / Daily",
    color: '#58724B',
    icon: 'flag',
    is_default: true,
    created_at: SEEDED_TIMESTAMP,
  },
  {
    id: 'seerah_ties',
    name: 'Seerah Ties',
    color: '#A94B3A',
    icon: 'compass',
    is_default: true,
    created_at: SEEDED_TIMESTAMP,
  },
];

export function normalizeBookmarkFolders(raw: unknown): BookmarkFolder[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [...DEFAULT_BOOKMARK_FOLDERS];
  }
  const seen = new Set<string>();
  const cleaned: BookmarkFolder[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<BookmarkFolder>;
    if (!obj.id || !obj.name) continue;
    if (seen.has(obj.id)) continue;
    seen.add(obj.id);
    cleaned.push({
      id: String(obj.id),
      name: String(obj.name).trim() || 'Folder',
      color: obj.color || '#1E6B52',
      icon: FOLDER_ICONS.includes(obj.icon as BookmarkFolder['icon'])
        ? (obj.icon as BookmarkFolder['icon'])
        : 'folder',
      is_default: Boolean(obj.is_default),
      created_at: obj.created_at || new Date().toISOString(),
    });
  }
  return cleaned.length > 0 ? cleaned : [...DEFAULT_BOOKMARK_FOLDERS];
}

export function normalizeBookmarksWithFolders(
  bookmarks: BookmarkItem[],
  folders: BookmarkFolder[]
): BookmarkItem[] {
  const validFolderIds = new Set(folders.map((f) => f.id));
  const fallbackFolderId = validFolderIds.has('favorites')
    ? 'favorites'
    : folders[0]?.id || 'favorites';

  return bookmarks.map((bm) => {
    const rawIds = Array.isArray(bm.folder_ids) ? bm.folder_ids : [];
    const filteredIds = rawIds.filter((fid) => validFolderIds.has(fid));
    const defaultForKind =
      bm.kind === 'event' && validFolderIds.has('seerah_ties')
        ? 'seerah_ties'
        : fallbackFolderId;

    return {
      ...bm,
      folder_ids: filteredIds.length > 0 ? Array.from(new Set(filteredIds)) : [defaultForKind],
      tags: Array.isArray(bm.tags)
        ? Array.from(new Set(bm.tags.map((t) => t.trim()).filter(Boolean)))
        : [],
    };
  });
}

export function getBookmarkFolderIds(bm: BookmarkItem): string[] {
  if (Array.isArray(bm.folder_ids) && bm.folder_ids.length > 0) {
    return bm.folder_ids;
  }
  return [bm.kind === 'event' ? 'seerah_ties' : 'favorites'];
}

export function parseVerseRefKey(refId: string): { surah: number; ayah: number } | null {
  const parts = refId.split(':');
  if (parts.length !== 2) return null;
  const surah = Number(parts[0]);
  const ayah = Number(parts[1]);
  if (!Number.isFinite(surah) || !Number.isFinite(ayah)) return null;
  return { surah, ayah };
}

export function compareBookmarksQuranOrder(a: BookmarkItem, b: BookmarkItem): number {
  const kindOrder: Record<BookmarkItem['kind'], number> = { verse: 0, event: 1, hadith: 2 };
  if (a.kind !== b.kind) return kindOrder[a.kind] - kindOrder[b.kind];
  if (a.kind === 'verse' && b.kind === 'verse') {
    const pa = parseVerseRefKey(a.ref_id);
    const pb = parseVerseRefKey(b.ref_id);
    if (pa && pb) {
      if (pa.surah !== pb.surah) return pa.surah - pb.surah;
      return pa.ayah - pb.ayah;
    }
  }
  return a.ref_id.localeCompare(b.ref_id, undefined, { numeric: true });
}

export function exportFolderAsMarkdown(
  folder: BookmarkFolder,
  items: BookmarkItem[],
  notesMap: Map<string, PersonalNote>
): string {
  const sorted = [...items].sort(compareBookmarksQuranOrder);
  const dateStr = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const lines: string[] = [
    `# ${folder.name}`,
    `Exported from Bayan · ${sorted.length} saved item${sorted.length === 1 ? '' : 's'} · ${dateStr}`,
    '',
    '---',
    '',
  ];

  sorted.forEach((item, index) => {
    const kindLabel =
      item.kind === 'verse' ? 'Quran' : item.kind === 'event' ? 'Seerah' : 'Hadith';
    lines.push(`## ${index + 1}. ${item.title} (${kindLabel} · ${item.ref_id})`);
    if (item.subtitle) {
      lines.push('');
      lines.push(`> ${item.subtitle}`);
    }
    if (Array.isArray(item.tags) && item.tags.length > 0) {
      lines.push('');
      lines.push(`**Tags:** ${item.tags.map((t) => `#${t}`).join(' ')}`);
    }
    const noteKey = `${item.kind}:${item.ref_id}`;
    const note = notesMap.get(noteKey);
    if (note?.content?.trim()) {
      lines.push('');
      lines.push(`**Personal Reflection:**`);
      lines.push(note.content.trim());
    }
    lines.push('');
  });

  return lines.join('\n').trim() + '\n';
}

export function createNewFolderObject(
  name: string,
  color?: string,
  icon?: BookmarkFolder['icon']
): BookmarkFolder {
  const trimmed = name.trim() || 'Untitled Collection';
  const slug = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  const uniqueSuffix = Math.random().toString(36).slice(2, 6);
  return {
    id: `${slug || 'folder'}_${uniqueSuffix}`,
    name: trimmed,
    color: color || FOLDER_COLOR_SWATCHES[0].hex,
    icon: icon || 'folder',
    is_default: false,
    created_at: new Date().toISOString(),
  };
}
