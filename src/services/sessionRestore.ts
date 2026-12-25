import { getUserState, setUserState } from './db';
import type { SeerahMapSnapshot } from '../utils/seerahGeo';

export type RestorableTab = 'home' | 'quran' | 'seerah' | 'hadith' | 'saved' | 'settings';
export type RestorableQuranMode = 'reading' | 'learn';
export type RestorableSeerahView = 'map' | 'episode' | 'timeline';

export interface UpdateSessionSnapshot {
  savedAt: number;
  savedByUpdateRestart: true;
  updatedToVersion: string;
  activeTab: RestorableTab;
  quranMode: RestorableQuranMode;
  currentSurah: number;
  currentAyah: number;
  readingScrollTop: number;
  seerahView: RestorableSeerahView;
  seerahMapCamera: SeerahMapSnapshot | null;
  activeSeerahEpisode: number | null;
  activeSeerahEventId: string | null;
  hadithCollection: string | null;
  hadithSection: string | null;
  hadithScrollTop: number;
}

const SESSION_LS_KEY = 'bayan_update_session_snapshot_v1';
const SESSION_IDB_KEY = 'update_session_snapshot';
const RESTORE_MAX_AGE_MS = 5 * 60 * 1000; // 5 minutes

// Lightweight in-memory live trackers so App can grab exact positions on Restart Now
// without triggering React re-renders or storage writes during scrolling/panning.
let liveSeerahState: {
  seerahView: RestorableSeerahView;
  seerahMapCamera: SeerahMapSnapshot | null;
  activeSeerahEpisode: number | null;
  activeSeerahEventId: string | null;
} = {
  seerahView: 'map',
  seerahMapCamera: null,
  activeSeerahEpisode: null,
  activeSeerahEventId: null,
};

let liveHadithState: {
  hadithCollection: string | null;
  hadithSection: string | null;
} = {
  hadithCollection: null,
  hadithSection: null,
};

let pendingRestoreForSeerah: {
  seerahView: RestorableSeerahView;
  seerahMapCamera: SeerahMapSnapshot | null;
  activeSeerahEpisode: number | null;
  activeSeerahEventId: string | null;
} | null = null;

export function recordLiveSeerahSessionState(next: Partial<typeof liveSeerahState>): void {
  liveSeerahState = { ...liveSeerahState, ...next };
}

export function readLiveSeerahSessionState() {
  return { ...liveSeerahState };
}

export function recordLiveHadithSessionState(next: Partial<typeof liveHadithState>): void {
  liveHadithState = { ...liveHadithState, ...next };
}

export function readLiveHadithSessionState() {
  return { ...liveHadithState };
}

export function setPendingSeerahRestore(
  data: {
    seerahView: RestorableSeerahView;
    seerahMapCamera: SeerahMapSnapshot | null;
    activeSeerahEpisode: number | null;
    activeSeerahEventId: string | null;
  } | null
): void {
  pendingRestoreForSeerah = data;
}

export function consumePendingSeerahRestore() {
  const data = pendingRestoreForSeerah;
  pendingRestoreForSeerah = null;
  return data;
}

export function mapQuranModeToSession(mode?: string | null): RestorableQuranMode {
  return mode === 'flow' || mode === 'reading' ? 'reading' : 'learn';
}

export function mapSessionSeerahViewToInternal(view: RestorableSeerahView): 'map' | 'reader' | 'index' {
  if (view === 'episode') return 'reader';
  if (view === 'timeline') return 'index';
  return 'map';
}

export function mapInternalSeerahViewToSession(view: 'map' | 'reader' | 'index'): RestorableSeerahView {
  if (view === 'reader') return 'episode';
  if (view === 'index') return 'timeline';
  return 'map';
}

/**
 * Flush a complete session snapshot synchronously to localStorage AND await IndexedDB commit
 * before triggering an OTA update restart.
 */
export async function saveSessionBeforeRestart(
  snapshot: Omit<UpdateSessionSnapshot, 'savedAt' | 'savedByUpdateRestart' | 'updatedToVersion'>,
  updatedToVersion: string
): Promise<UpdateSessionSnapshot> {
  const full: UpdateSessionSnapshot = {
    ...snapshot,
    savedAt: Date.now(),
    savedByUpdateRestart: true,
    updatedToVersion,
  };

  try {
    localStorage.setItem(SESSION_LS_KEY, JSON.stringify(full));
  } catch {
    // Non-fatal if localStorage is restricted
  }

  try {
    await setUserState<UpdateSessionSnapshot>(SESSION_IDB_KEY, full);
  } catch {
    // Non-fatal; localStorage copy already persisted synchronously
  }

  return full;
}

function clearStoredSessionSnapshot(): void {
  try {
    localStorage.removeItem(SESSION_LS_KEY);
  } catch {
    // ignore
  }
  setUserState<null>(SESSION_IDB_KEY, null).catch(() => {});
}

function isValidSnapshot(raw: unknown): raw is UpdateSessionSnapshot {
  if (!raw || typeof raw !== 'object') return false;
  const s = raw as Partial<UpdateSessionSnapshot>;
  if (s.savedByUpdateRestart !== true) return false;
  if (typeof s.savedAt !== 'number' || !Number.isFinite(s.savedAt)) return false;
  if (typeof s.updatedToVersion !== 'string') return false;
  return true;
}

/**
 * Reads and immediately clears the one-shot update session restore snapshot
 * if saved within the last 5 minutes.
 */
export async function consumePendingSessionRestore(): Promise<UpdateSessionSnapshot | null> {
  let candidate: unknown = null;

  try {
    const raw = localStorage.getItem(SESSION_LS_KEY);
    if (raw) {
      candidate = JSON.parse(raw);
    }
  } catch {
    // ignore
  }

  if (!isValidSnapshot(candidate)) {
    try {
      const fromIdb = await getUserState<UpdateSessionSnapshot | null>(SESSION_IDB_KEY);
      if (isValidSnapshot(fromIdb)) {
        candidate = fromIdb;
      }
    } catch {
      // ignore
    }
  }

  // Always clear one-shot flag whether valid or expired
  if (candidate !== null) {
    clearStoredSessionSnapshot();
  }

  if (!isValidSnapshot(candidate)) return null;

  const ageMs = Date.now() - candidate.savedAt;
  if (ageMs < 0 || ageMs > RESTORE_MAX_AGE_MS) {
    return null;
  }

  return candidate;
}
