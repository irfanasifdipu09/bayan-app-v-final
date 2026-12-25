import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Clock, Bookmark, Settings, Menu, Loader2, Home, ScrollText, Download, ExternalLink, X, Check, RefreshCw } from 'lucide-react';
import type {
  AppSettings,
  AppSurahData,
  AppUpdateInfo,
  BookmarkFolder,
  BookmarkItem,
  LastReadState,
  PersonalNote,
  PrayerSettings,
  QuranReadMode,
  ReadingLanguageSet,
  ReadingStreak,
  RegistryPayload,
  SeerahEvent,
  SeerahIndexPayload,
  SeerahProgressState,
  SeerahTimelinePayload,
  SurahIndexPayload,
  TranslationMode,
  UserStateSnapshot,
} from './types/schema';
import {
  STARTER_DATA_VERSION,
  STARTER_REGISTRY,
  STARTER_SEERAH_INDEX,
  STARTER_SURAH_INDEX,
} from './data/starterIndex';
import { STARTER_SEERAH_TIMELINE } from './data/starterSeerah';
import { STARTER_SURAHS } from './data/starterSurahs';
import {
  checkForUpdates,
  fetchAppUpdateInfo,
  getCacheNamespace,
  loadAllCachedSurahs,
  loadRegistry,
  loadSeerahIndex,
  loadSeerahTimeline,
  loadSurah,
  loadSurahIndex,
  markAutoUpdateChecked,
  purgeStarterCache,
  readCachedContentSnapshot,
  readPersistedSourceConfig,
  runDeltaSync,
  shouldRunAutoUpdateCheck,
  writePersistedSourceConfig,
} from './services/dataSource';
import { notifyOtaAppReady, checkForOtaUpdate, downloadAndPrepareOtaUpdate, applyAndRestart, type OtaUpdateInfo } from './services/otaUpdater';
import { getUserState, setUserState } from './services/db';
import { DEFAULT_SETTINGS, recordAyahRead, updateReadingStreak } from './utils/study';
import { DEFAULT_PRAYER_SETTINGS } from './services/prayerService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './components/HomeView';
import { QuranReader } from './components/QuranReader';
import { SurahDrawer } from './components/SurahDrawer';
import { SeerahTimeline } from './components/SeerahTimeline';
import { HadithView } from './components/HadithView';
import { SavedView } from './components/SavedView';
import { SettingsView } from './components/SettingsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { DisplayPopover } from './components/DisplayPopover';

import { BookmarkFolderSheet, BookmarkPickerTarget } from './components/BookmarkFolderSheet';
import {
  createNewFolderObject,
  DEFAULT_BOOKMARK_FOLDERS,
  getBookmarkFolderIds,
  normalizeBookmarkFolders,
  normalizeBookmarksWithFolders,
} from './utils/bookmarkStore';

import { DEFAULT_PROXY_PASSCODE, DEFAULT_PROXY_URL, CURRENT_APP_VERSION } from './config/dataConfig';

function getInitialSettings(): AppSettings {
  const persisted = readPersistedSourceConfig();
  const hasDefaultProxy = Boolean(DEFAULT_PROXY_URL.trim());
  return {
    ...DEFAULT_SETTINGS,
    ...(hasDefaultProxy
      ? {
          data_source_mode: 'proxy' as const,
          proxy_url: DEFAULT_PROXY_URL.trim(),
          proxy_passcode: DEFAULT_PROXY_PASSCODE.trim(),
        }
      : {}),
    ...(persisted.data_source_mode !== undefined ? { data_source_mode: persisted.data_source_mode } : {}),
    ...(persisted.proxy_url !== undefined ? { proxy_url: persisted.proxy_url } : {}),
    ...(persisted.proxy_passcode !== undefined ? { proxy_passcode: persisted.proxy_passcode } : {}),
    ...(persisted.pinned_release_tag !== undefined ? { pinned_release_tag: persisted.pinned_release_tag } : {}),
    ...(persisted.github_owner !== undefined ? { github_owner: persisted.github_owner } : {}),
    ...(persisted.github_repo !== undefined ? { github_repo: persisted.github_repo } : {}),
  };
}

type ActiveView = 'home' | 'quran' | 'seerah' | 'hadith' | 'saved' | 'settings';

const INITIAL_STREAK: ReadingStreak = {
  current_days: 0,
  longest_days: 0,
  last_study_date: null,
  studied_dates: [],
};

const INITIAL_LAST_READ: LastReadState = {
  surah_number: 108,
  ayah_number: 1,
  updated_at: new Date().toISOString(),
};

function StudyApp() {
  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState<ActiveView>('home');
  const [settingsInitialTab, setSettingsInitialTab] = useState<'reading' | 'source' | 'updates' | 'resources' | 'backup'>('reading');
  const [surahDrawerOpen, setSurahDrawerOpen] = useState(false);
  const [hadithTarget, setHadithTarget] = useState<{
    collectionId: string;
    sectionNo?: string | null;
  } | null>(null);

  // Store 1: user_state (never wiped on content updates)
  const [settings, setSettings] = useState<AppSettings>(() => getInitialSettings());
  const [bookmarkFolders, setBookmarkFolders] = useState<BookmarkFolder[]>(DEFAULT_BOOKMARK_FOLDERS);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [notes, setNotes] = useState<PersonalNote[]>([]);
  const [streak, setStreak] = useState<ReadingStreak>(INITIAL_STREAK);
  const [lastRead, setLastRead] = useState<LastReadState>(INITIAL_LAST_READ);
  const [seerahProgress, setSeerahProgress] = useState<SeerahProgressState>({
    completed_episodes: [],
    completed_events: [],
    updated_at: new Date().toISOString(),
  });
  const [pickerTarget, setPickerTarget] = useState<BookmarkPickerTarget | null>(null);

  // Active reading position
  const [surahNumber, setSurahNumber] = useState<number>(108);
  const [ayahNumber, setAyahNumber] = useState<number>(1);
  const [activeSeerahEventId, setActiveSeerahEventId] = useState<string | null>(null);
  const [focusedEventId, setFocusedEventId] = useState<string | null>(null);
  const [returnToAyah, setReturnToAyah] = useState<{
    surahNumber: number;
    ayahNumber: number;
    verseKey: string;
    surahName?: string;
  } | null>(null);
  const [returnToSeerah, setReturnToSeerah] = useState<{
    eventId: string;
    title: string;
  } | null>(null);
  const [cachedSurahs, setCachedSurahs] = useState<AppSurahData[]>([]);

  // Loaded content (from content_cache / remote / starter)
  const [surahIndex, setSurahIndex] = useState<SurahIndexPayload>(STARTER_SURAH_INDEX);
  const [currentSurah, setCurrentSurah] = useState<AppSurahData | null>(() => {
    const initial = getInitialSettings();
    return initial.data_source_mode === 'starter' ? STARTER_SURAHS[108] : null;
  });
  const [surahLoading, setSurahLoading] = useState(false);
  const [surahError, setSurahError] = useState<string | null>(null);

  const [seerahIndex, setSeerahIndex] = useState<SeerahIndexPayload>(STARTER_SEERAH_INDEX);
  const [seerahTimeline, setSeerahTimeline] = useState<SeerahTimelinePayload>(STARTER_SEERAH_TIMELINE);
  const [seerahTimelineLoading, setSeerahTimelineLoading] = useState(false);
  const [seerahTimelineError, setSeerahTimelineError] = useState<string | null>(null);
  const [seerahTimelineNs, setSeerahTimelineNs] = useState<string>('');
  const [registry, setRegistry] = useState<RegistryPayload>(STARTER_REGISTRY);
  const [dataVersion, setDataVersion] = useState<string>(STARTER_DATA_VERSION);

  // Auto-update banner & silent delta sync toast
  const [appUpdate, setAppUpdate] = useState<AppUpdateInfo | null>(null);
  const [otaUpdateReady, setOtaUpdateReady] = useState<OtaUpdateInfo | null>(null);
  const [pendingOtaBundle, setPendingOtaBundle] = useState<unknown | null>(null);
  const [otaInstalling, setOtaInstalling] = useState(false);
  const [dismissedAppUpdateTag, setDismissedAppUpdateTag] = useState<string | null>(() => {
    try {
      return localStorage.getItem('qs_dismissed_app_update_v1');
    } catch {
      return null;
    }
  });
  const [updateToast, setUpdateToast] = useState<string | null>(null);
  const autoCheckAttemptedRef = useRef(false);

  // Hydrate persisted source config + user_state + content_cache strictly BEFORE first network fetch
  useEffect(() => {
    let active = true;
    async function hydrate() {
      const persistedSource = readPersistedSourceConfig();
      const [
        savedSettings,
        savedFolders,
        savedBookmarks,
        savedNotes,
        savedStreak,
        savedLastRead,
        savedSeerahProgress,
      ] = await Promise.all([
        getUserState<AppSettings>('settings'),
        getUserState<BookmarkFolder[]>('bookmark_folders'),
        getUserState<BookmarkItem[]>('bookmarks'),
        getUserState<PersonalNote[]>('notes'),
        getUserState<ReadingStreak>('streak'),
        getUserState<LastReadState>('last_read'),
        getUserState<SeerahProgressState>('seerah_progress'),
      ]);

      if (!active) return;

      // Reconcile localStorage source config with IndexedDB user_state (localStorage wins if IDB was reset)
      const hasDefaultProxy = Boolean(DEFAULT_PROXY_URL.trim());
      const mergedSettings: AppSettings = {
        ...DEFAULT_SETTINGS,
        ...(hasDefaultProxy
          ? {
              data_source_mode: 'proxy' as const,
              proxy_url: DEFAULT_PROXY_URL.trim(),
              proxy_passcode: DEFAULT_PROXY_PASSCODE.trim(),
            }
          : {}),
        ...(savedSettings || {}),
        ...(persistedSource.data_source_mode !== undefined
          ? { data_source_mode: persistedSource.data_source_mode }
          : {}),
        ...(persistedSource.proxy_url !== undefined ? { proxy_url: persistedSource.proxy_url } : {}),
        ...(persistedSource.proxy_passcode !== undefined
          ? { proxy_passcode: persistedSource.proxy_passcode }
          : {}),
        ...(persistedSource.pinned_release_tag !== undefined
          ? { pinned_release_tag: persistedSource.pinned_release_tag }
          : {}),
        ...(persistedSource.github_owner !== undefined ? { github_owner: persistedSource.github_owner } : {}),
        ...(persistedSource.github_repo !== undefined ? { github_repo: persistedSource.github_repo } : {}),
      };

      writePersistedSourceConfig(mergedSettings);
      setUserState('settings', mergedSettings).catch(() => {});
      setSettings(mergedSettings);

      // Hydrate & seed Bookmark Folders
      let rawFolders: unknown = savedFolders;
      if (!Array.isArray(rawFolders) || rawFolders.length === 0) {
        try {
          const lsFolders = localStorage.getItem('qs_user_bookmark_folders');
          if (lsFolders) rawFolders = JSON.parse(lsFolders);
        } catch {
          // ignore
        }
      }
      const resolvedFolders = normalizeBookmarkFolders(rawFolders);
      setBookmarkFolders(resolvedFolders);
      setUserState('bookmark_folders', resolvedFolders).catch(() => {});

      let rawBookmarks: BookmarkItem[] = [];
      if (Array.isArray(savedBookmarks)) {
        rawBookmarks = savedBookmarks;
      } else {
        try {
          const raw = localStorage.getItem('qs_user_bookmarks');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) rawBookmarks = parsed;
          }
        } catch {
          // ignore
        }
      }
      const normalizedBookmarks = normalizeBookmarksWithFolders(rawBookmarks, resolvedFolders);
      setBookmarks(normalizedBookmarks);

      if (Array.isArray(savedNotes)) {
        setNotes(savedNotes);
      } else {
        try {
          const raw = localStorage.getItem('qs_user_notes');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) setNotes(parsed);
          }
        } catch {
          // ignore
        }
      }

      if (
        savedSeerahProgress &&
        Array.isArray(savedSeerahProgress.completed_episodes) &&
        Array.isArray(savedSeerahProgress.completed_events)
      ) {
        setSeerahProgress(savedSeerahProgress);
      } else {
        try {
          const rawProg = localStorage.getItem('qs_user_seerah_progress');
          if (rawProg) {
            const parsed = JSON.parse(rawProg) as Partial<SeerahProgressState>;
            setSeerahProgress({
              completed_episodes: Array.isArray(parsed.completed_episodes)
                ? parsed.completed_episodes
                : [],
              completed_events: Array.isArray(parsed.completed_events)
                ? parsed.completed_events
                : [],
              updated_at: parsed.updated_at || new Date().toISOString(),
            });
          }
        } catch {
          // ignore
        }
      }

      const nextStreak = updateReadingStreak(savedStreak || INITIAL_STREAK);
      setStreak(nextStreak);
      setUserState('streak', nextStreak).catch(() => {});

      const initSurah = savedLastRead?.surah_number || 108;
      const initAyah = savedLastRead?.ayah_number || 1;
      if (savedLastRead?.surah_number && savedLastRead?.ayah_number) {
        setLastRead(savedLastRead);
        setSurahNumber(initSurah);
        setAyahNumber(initAyah);
      }
      if (savedLastRead?.last_seerah_event_id) {
        setActiveSeerahEventId(savedLastRead.last_seerah_event_id);
      }

      // Immediately hydrate already-cached indexes & Surah from IndexedDB with zero network wait
      const cachedSnap = await readCachedContentSnapshot(mergedSettings, initSurah);
      if (!active) return;

      if (cachedSnap.surahIndex) {
        setSurahIndex(cachedSnap.surahIndex);
        setDataVersion(cachedSnap.surahIndex.data_version || STARTER_DATA_VERSION);
      }
      if (cachedSnap.seerahIndex) {
        setSeerahIndex(cachedSnap.seerahIndex);
      }
      if (cachedSnap.seerahTimeline) {
        setSeerahTimeline(cachedSnap.seerahTimeline);
        setSeerahTimelineNs(getCacheNamespace(mergedSettings));
      }
      if (cachedSnap.registry) {
        setRegistry(cachedSnap.registry);
      }
      if (cachedSnap.surah) {
        setCurrentSurah(cachedSnap.surah);
      } else if (mergedSettings.data_source_mode === 'starter') {
        setCurrentSurah(STARTER_SURAHS[initSurah] || STARTER_SURAHS[108]);
      }

      setHydrated(true);
    }
    hydrate();
    return () => {
      active = false;
    };
  }, []);

  // Sync theme attribute, Tailwind dark class, and meta theme-color
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    if (settings.theme === 'night') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        'content',
        settings.theme === 'night'
          ? '#111315'
          : settings.theme === 'sepia'
          ? '#F2E9D8'
          : '#FAF7F0'
      );
    }
  }, [settings.theme]);

  // Lazy On-Demand default: ONLY fetch small index files on source switch (49 KB + 99 KB).
  // Individual Surahs, raw tafsirs, and seerah_timeline.json load strictly on demand when opened.
  const refreshContent = useCallback(
    async (explicitVersion?: string) => {
      const [idxRes, seerahIdxRes, reg] = await Promise.all([
        loadSurahIndex(settings),
        loadSeerahIndex(settings),
        loadRegistry(settings),
      ]);
      setSurahIndex(idxRes.payload);
      setSeerahIndex(seerahIdxRes.index);
      setRegistry(reg);
      setDataVersion(explicitVersion || idxRes.payload.data_version || STARTER_DATA_VERSION);

      // Re-check cached timeline for active namespace without forcing a remote fetch unless already on Seerah tab
      const activeNs = getCacheNamespace(settings);
      if (view === 'seerah') {
        setSeerahTimelineLoading(true);
        setSeerahTimelineError(null);
        try {
          const tlRes = await loadSeerahTimeline(settings);
          setSeerahTimeline(tlRes.timeline);
          setSeerahTimelineError(tlRes.error || null);
          setSeerahTimelineNs(activeNs);
        } finally {
          setSeerahTimelineLoading(false);
        }
      } else {
        setSeerahTimelineNs((prev) => (prev === activeNs ? prev : ''));
        setSeerahTimelineError(null);
      }

      if (view === 'quran') {
        const sRes = await loadSurah(surahNumber, settings);
        setCurrentSurah(sRes.data);
        setSurahError(sRes.error || null);
      }
    },
    [settings, surahNumber, view]
  );

  useEffect(() => {
    if (!hydrated) return;
    refreshContent().catch(() => {});
    // Re-run ONLY when source mode, repo, proxy, or pinned tag changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    hydrated,
    settings.data_source_mode,
    settings.pinned_release_tag,
    settings.github_owner,
    settings.github_repo,
    settings.proxy_url,
  ]);

  // Notify Capacitor that current app version is successfully booted on startup
  useEffect(() => {
    notifyOtaAppReady();
  }, []);

  // Launch auto-update engine (throttled once every 6 hours, never touches user_state)
  useEffect(() => {
    if (!hydrated) return;
    if (autoCheckAttemptedRef.current) return;
    if (settings.auto_check_updates === false) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (!shouldRunAutoUpdateCheck()) {
      autoCheckAttemptedRef.current = true;
      return;
    }

    autoCheckAttemptedRef.current = true;
    markAutoUpdateChecked();

    let cancelled = false;
    (async () => {
      try {
        const [appRes, otaRes, dataRes] = await Promise.allSettled([
          fetchAppUpdateInfo(),
          checkForOtaUpdate(CURRENT_APP_VERSION),
          settings.data_source_mode !== 'starter'
            ? checkForUpdates(settings, dataVersion, true)
            : Promise.resolve(null),
        ]);

        if (cancelled) return;

        if (appRes.status === 'fulfilled' && appRes.value && appRes.value.is_newer !== false) {
          setAppUpdate(appRes.value);
        }
        if (otaRes.status === 'fulfilled' && otaRes.value && otaRes.value.available) {
          // If Android bundle, auto-download silently in background ready for instant restart
          if (otaRes.value.platform === 'android' && otaRes.value.assetType === 'bundle') {
            downloadAndPrepareOtaUpdate(otaRes.value).then((bundle) => {
              if (!cancelled && bundle) {
                setPendingOtaBundle(bundle);
                setOtaUpdateReady(otaRes.value);
              }
            }).catch(() => {});
          } else {
            setOtaUpdateReady(otaRes.value);
          }
        }

        if (
          settings.auto_apply_delta_updates !== false &&
          dataRes.status === 'fulfilled' &&
          dataRes.value &&
          !dataRes.value.error &&
          dataRes.value.changed_files.length > 0
        ) {
          const outcome = await runDeltaSync(
            settings,
            dataRes.value.changed_files,
            dataRes.value.registry,
            dataRes.value.checksums
          );
          if (cancelled) return;
          if (outcome.syncedCount > 0) {
            await refreshContent(dataRes.value.latest_data_version);
            if (!cancelled) {
              setUpdateToast(
                `Updated ${outcome.syncedCount} study file${outcome.syncedCount === 1 ? '' : 's'} to ${dataRes.value.latest_data_version}`
              );
            }
          }
        }
      } catch {
        // Silent background check never blocks launch
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, settings.auto_check_updates]);

  useEffect(() => {
    if (!updateToast) return;
    const timer = window.setTimeout(() => setUpdateToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [updateToast]);

  // Load selected Surah strictly on demand when viewing Quran or changing Surah
  useEffect(() => {
    if (!hydrated || view !== 'quran') return;
    let cancelled = false;
    setSurahLoading(true);
    setSurahError(null);

    loadSurah(surahNumber, settings)
      .then((res) => {
        if (cancelled) return;
        setCurrentSurah(res.data);
        setSurahError(res.error || null);
      })
      .finally(() => {
        if (!cancelled) setSurahLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, view, surahNumber, settings]);

  // Lazy-load seerah_timeline.json ONLY when the user opens the Seerah view
  useEffect(() => {
    if (!hydrated || view !== 'seerah') return;
    const activeNs = getCacheNamespace(settings);
    if (seerahTimelineNs === activeNs) return;

    let cancelled = false;
    setSeerahTimelineLoading(true);
    setSeerahTimelineError(null);
    loadSeerahTimeline(settings)
      .then((res) => {
        if (cancelled) return;
        setSeerahTimeline(res.timeline);
        setSeerahTimelineError(res.error || null);
        setSeerahTimelineNs(activeNs);
      })
      .finally(() => {
        if (!cancelled) setSeerahTimelineLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, view, settings, seerahTimelineNs]);

  const handleRetrySeerahTimeline = useCallback(() => {
    setSeerahTimelineError(null);
    setSeerahTimelineNs('');
  }, []);

  const handleClearFocusedEvent = useCallback(() => {
    setFocusedEventId(null);
  }, []);

  // Load cached Surahs from IndexedDB (zero network calls) for instant global search
  useEffect(() => {
    if (!hydrated) return;
    if (!surahDrawerOpen && settings.data_source_mode !== 'starter') return;
    let cancelled = false;
    loadAllCachedSurahs(settings)
      .then((list) => {
        if (!cancelled) setCachedSurahs(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    hydrated,
    surahDrawerOpen,
    settings.data_source_mode,
    settings.pinned_release_tag,
    settings.github_owner,
    settings.github_repo,
    settings.proxy_url,
  ]);

  // Track daily unique ayahs read in user_state streak
  useEffect(() => {
    if (!hydrated || view !== 'quran') return;
    const verseKey = `${surahNumber}:${ayahNumber}`;
    setStreak((prev) => {
      const next = recordAyahRead(prev, verseKey);
      if (next === prev) return prev;
      setUserState('streak', next).catch(() => {});
      return next;
    });
  }, [hydrated, view, surahNumber, ayahNumber]);

  // Persist last read position (preserving last Seerah event metadata)
  useEffect(() => {
    if (!hydrated) return;
    setLastRead((prev) => {
      if (prev.surah_number === surahNumber && prev.ayah_number === ayahNumber) {
        return prev;
      }
      const next: LastReadState = {
        ...prev,
        surah_number: surahNumber,
        ayah_number: ayahNumber,
        updated_at: new Date().toISOString(),
      };
      setUserState('last_read', next).catch(() => {});
      return next;
    });
  }, [hydrated, surahNumber, ayahNumber]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    const sourceChanged =
      patch.data_source_mode !== undefined ||
      patch.pinned_release_tag !== undefined ||
      patch.github_owner !== undefined ||
      patch.github_repo !== undefined ||
      patch.proxy_url !== undefined;

    if (sourceChanged) {
      // Strictly clears only Starter Preview / legacy entries from content_cache; user_state is never touched.
      purgeStarterCache().catch(() => {});
    }

    setSettings((prev) => {
      const next = { ...prev, ...patch };
      writePersistedSourceConfig(next);
      setUserState('settings', next).catch(() => {});
      return next;
    });
  }, []);

  const handleSelectSurah = useCallback((num: number) => {
    setReturnToSeerah(null);
    setSurahNumber(num);
    setAyahNumber(1);
    setView('quran');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleJumpToVerse = useCallback((num: number, ayah: number) => {
    setReturnToSeerah(null);
    setSurahNumber(num);
    setAyahNumber(ayah);
    setView('quran');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleJumpToVerseFromSeerah = useCallback(
    (num: number, ayah: number, fromEvent: SeerahEvent) => {
      setReturnToSeerah({ eventId: fromEvent.event_id, title: fromEvent.title });
      setReturnToAyah(null);
      setSurahNumber(num);
      setAyahNumber(ayah);
      setView('quran');
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    []
  );

  const handleJumpToSeerahFromAyah = useCallback(
    (eventId: string) => {
      setReturnToAyah({
        surahNumber,
        ayahNumber,
        verseKey: `${surahNumber}:${ayahNumber}`,
        surahName: currentSurah?.name_en,
      });
      setReturnToSeerah(null);
      setActiveSeerahEventId(eventId);
      setFocusedEventId(eventId);
      setView('seerah');
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [surahNumber, ayahNumber, currentSurah?.name_en]
  );

  const handleJumpToSeerahEvent = useCallback((eventId: string) => {
    setReturnToAyah(null);
    setReturnToSeerah(null);
    setActiveSeerahEventId(eventId);
    setFocusedEventId(eventId);
    setView('seerah');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleReturnToAyah = useCallback(
    (ctx: { surahNumber: number; ayahNumber: number; verseKey: string; surahName?: string }) => {
      setReturnToAyah(null);
      setSurahNumber(ctx.surahNumber);
      setAyahNumber(ctx.ayahNumber);
      setView('quran');
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    []
  );

  const handleReturnToSeerah = useCallback((ctx: { eventId: string; title: string }) => {
    setReturnToSeerah(null);
    setActiveSeerahEventId(ctx.eventId);
    setFocusedEventId(ctx.eventId);
    setView('seerah');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSelectSeerahEvent = useCallback((event: SeerahEvent) => {
    setActiveSeerahEventId(event.event_id);
    setLastRead((prev) => {
      if (
        prev.last_seerah_event_id === event.event_id &&
        prev.last_seerah_event_title === event.title
      ) {
        return prev;
      }
      const next: LastReadState = {
        ...prev,
        last_seerah_event_id: event.event_id,
        last_seerah_event_title: event.title,
        updated_at: new Date().toISOString(),
      };
      setUserState('last_read', next).catch(() => {});
      return next;
    });
  }, []);

  const handleSaveReadingPosition = useCallback((num: number, ayah: number) => {
    const key = String(num);
    setLastRead((prev) => {
      if (prev.reading_positions?.[key] === ayah) return prev;
      const next: LastReadState = {
        ...prev,
        reading_positions: {
          ...(prev.reading_positions || {}),
          [key]: ayah,
        },
        updated_at: new Date().toISOString(),
      };
      setUserState('last_read', next).catch(() => {});
      return next;
    });
  }, []);

  const persistBookmarks = useCallback((next: BookmarkItem[]) => {
    setBookmarks(next);
    setUserState('bookmarks', next).catch(() => {});
    try {
      localStorage.setItem('qs_user_bookmarks', JSON.stringify(next));
    } catch {
      // ignore quota
    }
  }, []);

  const persistNotes = useCallback((next: PersonalNote[]) => {
    setNotes(next);
    setUserState('notes', next).catch(() => {});
    try {
      localStorage.setItem('qs_user_notes', JSON.stringify(next));
    } catch {
      // ignore quota
    }
  }, []);

  const persistBookmarkFolders = useCallback((next: BookmarkFolder[]) => {
    setBookmarkFolders(next);
    setUserState('bookmark_folders', next).catch(() => {});
    try {
      localStorage.setItem('qs_user_bookmark_folders', JSON.stringify(next));
    } catch {
      // ignore quota
    }
  }, []);

  const handleToggleSeerahEpisodeComplete = useCallback(
    (episodeNumber: number) => {
      const key = String(episodeNumber);
      setSeerahProgress((prev) => {
        const exists = prev.completed_episodes.includes(key);
        const completed_episodes = exists
          ? prev.completed_episodes.filter((x) => x !== key)
          : [...prev.completed_episodes, key];
        const next: SeerahProgressState = {
          ...prev,
          completed_episodes,
          updated_at: new Date().toISOString(),
        };
        setUserState('seerah_progress', next).catch(() => {});
        try {
          localStorage.setItem('qs_user_seerah_progress', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  const handleToggleSeerahEventComplete = useCallback((eventId: string) => {
    setSeerahProgress((prev) => {
      const exists = prev.completed_events.includes(eventId);
      const completed_events = exists
        ? prev.completed_events.filter((x) => x !== eventId)
        : [...prev.completed_events, eventId];
      const next: SeerahProgressState = {
        ...prev,
        completed_events,
        updated_at: new Date().toISOString(),
      };
      setUserState('seerah_progress', next).catch(() => {});
      try {
        localStorage.setItem('qs_user_seerah_progress', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleCreateFolder = useCallback(
    (name: string, color: string, icon: BookmarkFolder['icon']): BookmarkFolder => {
      const created = createNewFolderObject(name, color, icon);
      persistBookmarkFolders([...bookmarkFolders, created]);
      return created;
    },
    [bookmarkFolders, persistBookmarkFolders]
  );

  const handleUpdateFolder = useCallback(
    (folderId: string, patch: Partial<Pick<BookmarkFolder, 'name' | 'color' | 'icon'>>) => {
      const next = bookmarkFolders.map((f) => (f.id === folderId ? { ...f, ...patch } : f));
      persistBookmarkFolders(next);
    },
    [bookmarkFolders, persistBookmarkFolders]
  );

  const handleDeleteFolder = useCallback(
    (folderId: string) => {
      const remaining = bookmarkFolders.filter((f) => f.id !== folderId);
      if (remaining.length === 0) return;
      const fallbackId = remaining[0].id;
      persistBookmarkFolders(remaining);
      const updatedBookmarks = bookmarks.map((bm) => {
        const fids = getBookmarkFolderIds(bm).filter((id) => id !== folderId);
        return {
          ...bm,
          folder_ids: fids.length > 0 ? fids : [fallbackId],
        };
      });
      persistBookmarks(updatedBookmarks);
    },
    [bookmarkFolders, bookmarks, persistBookmarkFolders, persistBookmarks]
  );

  const handleTogglePinLastRead = useCallback(
    (meta: { surahNumber: number; ayahNumber: number; surahName?: string }) => {
      setLastRead((prev) => {
        const alreadyPinned =
          prev.pinned?.surah_number === meta.surahNumber &&
          prev.pinned?.ayah_number === meta.ayahNumber;
        const next: LastReadState = {
          ...prev,
          pinned: alreadyPinned
            ? null
            : {
                surah_number: meta.surahNumber,
                ayah_number: meta.ayahNumber,
                surah_name: meta.surahName,
                pinned_at: new Date().toISOString(),
              },
          updated_at: new Date().toISOString(),
        };
        setUserState('last_read', next).catch(() => {});
        return next;
      });
    },
    []
  );

  const handleUnpinLastRead = useCallback(() => {
    setLastRead((prev) => {
      if (!prev.pinned) return prev;
      const next: LastReadState = {
        ...prev,
        pinned: null,
        updated_at: new Date().toISOString(),
      };
      setUserState('last_read', next).catch(() => {});
      return next;
    });
  }, []);

  const handleOpenVerseBookmarkPicker = useCallback(
    (verseKeyOverride?: string) => {
      if (!currentSurah) return;
      const verseList = Array.isArray(currentSurah.verses) ? currentSurah.verses : [];
      const targetKey = verseKeyOverride || `${currentSurah.surah_number}:${ayahNumber}`;
      const verse =
        verseList.find((v) => v.verse_key === targetKey) ||
        verseList.find((v) => v.ayah_number === ayahNumber);
      if (!verse) return;
      const displayTitle = `${currentSurah.name_en} · ${verse.verse_key}`;
      setPickerTarget({
        kind: 'verse',
        refId: verse.verse_key,
        title: displayTitle,
        subtitle: verse.translation_en || verse.translation_bn || '',
        verseMeta: {
          surahNumber: currentSurah.surah_number,
          ayahNumber: verse.ayah_number,
          surahName: currentSurah.name_en,
        },
      });
    },
    [currentSurah, ayahNumber]
  );

  const handleOpenEventBookmarkPicker = useCallback((event: SeerahEvent) => {
    setPickerTarget({
      kind: 'event',
      refId: event.event_id,
      title: event.title,
      subtitle: `${event.date_hijri_approx || ''} ${event.era_label ? `· ${event.era_label}` : ''}`.trim(),
    });
  }, []);

  const handleSaveBookmarkFromPicker = useCallback(
    ({
      target,
      folderIds,
      tags,
      noteText,
    }: {
      target: BookmarkPickerTarget;
      folderIds: string[];
      tags: string[];
      noteText: string;
    }) => {
      const id = `${target.kind}:${target.refId}`;
      const existing = bookmarks.find((b) => b.id === id);
      const nextBookmark: BookmarkItem = existing
        ? {
            ...existing,
            folder_ids: folderIds,
            tags,
          }
        : {
            id,
            kind: target.kind,
            ref_id: target.refId,
            title: target.title,
            subtitle: target.subtitle,
            created_at: new Date().toISOString(),
            folder_ids: folderIds,
            tags,
          };

      const nextBookmarks = existing
        ? bookmarks.map((b) => (b.id === id ? nextBookmark : b))
        : [nextBookmark, ...bookmarks];
      persistBookmarks(nextBookmarks);

      const trimmedNote = noteText.trim();
      const restNotes = notes.filter((n) => n.id !== id);
      const nextNotes = trimmedNote
        ? [
            {
              id,
              kind: target.kind,
              ref_id: target.refId,
              content: trimmedNote,
              updated_at: new Date().toISOString(),
            },
            ...restNotes,
          ]
        : restNotes;
      persistNotes(nextNotes);
    },
    [bookmarks, notes, persistBookmarks, persistNotes]
  );

  const handleBulkMoveBookmarks = useCallback(
    (bookmarkIds: string[], targetFolderIds: string[]) => {
      if (bookmarkIds.length === 0 || targetFolderIds.length === 0) return;
      const targetSet = new Set(bookmarkIds);
      const next = bookmarks.map((bm) =>
        targetSet.has(bm.id) ? { ...bm, folder_ids: [...targetFolderIds] } : bm
      );
      persistBookmarks(next);
    },
    [bookmarks, persistBookmarks]
  );

  const handleBulkRemoveBookmarks = useCallback(
    (bookmarkIds: string[]) => {
      if (bookmarkIds.length === 0) return;
      const targetSet = new Set(bookmarkIds);
      persistBookmarks(bookmarks.filter((bm) => !targetSet.has(bm.id)));
    },
    [bookmarks, persistBookmarks]
  );

  const handleRemoveBookmark = useCallback(
    (id: string) => {
      persistBookmarks(bookmarks.filter((b) => b.id !== id));
    },
    [bookmarks, persistBookmarks]
  );

  const handleSaveVerseNote = useCallback(
    (content: string, verseKeyOverride?: string) => {
      if (!currentSurah) return;
      const verseList = Array.isArray(currentSurah.verses) ? currentSurah.verses : [];
      const targetKey = verseKeyOverride || `${currentSurah.surah_number}:${ayahNumber}`;
      const verse =
        verseList.find((v) => v.verse_key === targetKey) ||
        verseList.find((v) => v.ayah_number === ayahNumber);
      if (!verse) return;
      const id = `verse:${verse.verse_key}`;
      const trimmed = content.trim();
      const rest = notes.filter((n) => n.id !== id);
      const next = trimmed
        ? [
            {
              id,
              kind: 'verse' as const,
              ref_id: verse.verse_key,
              content: trimmed,
              updated_at: new Date().toISOString(),
            },
            ...rest,
          ]
        : rest;
      persistNotes(next);
    },
    [currentSurah, ayahNumber, notes, persistNotes]
  );

  const handleSaveEventNote = useCallback(
    (event: SeerahEvent, content: string) => {
      const id = `event:${event.event_id}`;
      const trimmed = content.trim();
      const rest = notes.filter((n) => n.id !== id);
      const next = trimmed
        ? [
            {
              id,
              kind: 'event' as const,
              ref_id: event.event_id,
              content: trimmed,
              updated_at: new Date().toISOString(),
            },
            ...rest,
          ]
        : rest;
      persistNotes(next);
    },
    [notes, persistNotes]
  );

  const handleDeleteNote = useCallback(
    (id: string) => {
      persistNotes(notes.filter((n) => n.id !== id));
    },
    [notes, persistNotes]
  );

  const handleUpdatePrayerSettings = useCallback(
    (patch: Partial<PrayerSettings>) => {
      setSettings((prev) => {
        const next: AppSettings = {
          ...prev,
          prayer: {
            ...DEFAULT_PRAYER_SETTINGS,
            ...(prev.prayer || {}),
            ...patch,
          },
        };
        setUserState('settings', next).catch(() => {});
        return next;
      });
    },
    []
  );

  const handleOpenQuranFromHome = useCallback(
    (num: number, ayah: number, mode: QuranReadMode) => {
      setReturnToSeerah(null);
      setSurahNumber(num);
      setAyahNumber(ayah);
      handleUpdateSettings({ quran_read_mode: mode });
      setView('quran');
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [handleUpdateSettings]
  );

  const handleOpenSeerahFromHome = useCallback((eventId?: string | null) => {
    setReturnToAyah(null);
    if (eventId) {
      setActiveSeerahEventId(eventId);
      setFocusedEventId(eventId);
    }
    setView('seerah');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleOpenHadith = useCallback((collectionId?: string, sectionNo?: string | null) => {
    if (collectionId) {
      setHadithTarget({ collectionId, sectionNo: sectionNo ?? null });
    }
    setView('hadith');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleOpenHadithBookmarkPicker = useCallback(
    (payload: { refId: string; title: string; subtitle: string }) => {
      setPickerTarget({
        kind: 'hadith',
        refId: payload.refId,
        title: payload.title,
        subtitle: payload.subtitle,
      });
    },
    []
  );

  const handleSaveHadithNote = useCallback(
    (refId: string, content: string) => {
      const id = `hadith:${refId}`;
      const trimmed = content.trim();
      const rest = notes.filter((n) => n.id !== id);
      const next = trimmed
        ? [
            {
              id,
              kind: 'hadith' as const,
              ref_id: refId,
              content: trimmed,
              updated_at: new Date().toISOString(),
            },
            ...rest,
          ]
        : rest;
      persistNotes(next);
    },
    [notes, persistNotes]
  );

  const handleImportBackup = useCallback(async (snapshot: UserStateSnapshot) => {
    const importedFolders = normalizeBookmarkFolders(snapshot.bookmark_folders);
    const importedBookmarks = normalizeBookmarksWithFolders(
      snapshot.bookmarks || [],
      importedFolders
    );
    const importedSeerahProg: SeerahProgressState = snapshot.seerah_progress || {
      completed_episodes: [],
      completed_events: [],
      updated_at: new Date().toISOString(),
    };

    setBookmarkFolders(importedFolders);
    setBookmarks(importedBookmarks);
    setNotes(snapshot.notes || []);
    setSeerahProgress(importedSeerahProg);
    if (snapshot.streak) setStreak(snapshot.streak);
    if (snapshot.last_read) {
      setLastRead(snapshot.last_read);
      setSurahNumber(snapshot.last_read.surah_number);
      setAyahNumber(snapshot.last_read.ayah_number);
      if (snapshot.last_read.last_seerah_event_id) {
        setActiveSeerahEventId(snapshot.last_read.last_seerah_event_id);
      }
    }
    const mergedSettings = { ...DEFAULT_SETTINGS, ...snapshot.settings };
    writePersistedSourceConfig(mergedSettings);
    setSettings(mergedSettings);

    await Promise.all([
      setUserState('bookmark_folders', importedFolders),
      setUserState('bookmarks', importedBookmarks),
      setUserState('notes', snapshot.notes || []),
      setUserState('seerah_progress', importedSeerahProg),
      setUserState('streak', snapshot.streak || INITIAL_STREAK),
      setUserState('last_read', snapshot.last_read || INITIAL_LAST_READ),
      setUserState('settings', mergedSettings),
    ]);
  }, []);

  const folderColorMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const f of bookmarkFolders) m.set(f.id, f.color);
    return m;
  }, [bookmarkFolders]);

  const folderColorsByVerseKey = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const bm of bookmarks) {
      if (bm.kind !== 'verse') continue;
      const colors = getBookmarkFolderIds(bm)
        .map((fid) => folderColorMap.get(fid))
        .filter((c): c is string => Boolean(c));
      if (colors.length > 0) map.set(bm.ref_id, colors);
    }
    return map;
  }, [bookmarks, folderColorMap]);

  const folderColorsByEventId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const bm of bookmarks) {
      if (bm.kind !== 'event') continue;
      const colors = getBookmarkFolderIds(bm)
        .map((fid) => folderColorMap.get(fid))
        .filter((c): c is string => Boolean(c));
      if (colors.length > 0) map.set(bm.ref_id, colors);
    }
    return map;
  }, [bookmarks, folderColorMap]);

  const folderColorsByHadithRefId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const bm of bookmarks) {
      if (bm.kind !== 'hadith') continue;
      const colors = getBookmarkFolderIds(bm)
        .map((fid) => folderColorMap.get(fid))
        .filter((c): c is string => Boolean(c));
      if (colors.length > 0) map.set(bm.ref_id, colors);
    }
    return map;
  }, [bookmarks, folderColorMap]);

  const currentVerseKey = `${surahNumber}:${ayahNumber}`;
  const isCurrentVerseBookmarked = useMemo(
    () => bookmarks.some((b) => b.id === `verse:${currentVerseKey}`),
    [bookmarks, currentVerseKey]
  );
  const currentVerseNote = useMemo(
    () => notes.find((n) => n.id === `verse:${currentVerseKey}`),
    [notes, currentVerseKey]
  );
  const bookmarksByVerseKey = useMemo(
    () => new Set(bookmarks.filter((b) => b.kind === 'verse').map((b) => b.ref_id)),
    [bookmarks]
  );
  const notesByVerseKey = useMemo(() => {
    const map: Record<string, PersonalNote> = {};
    for (const n of notes) {
      if (n.kind === 'verse') map[n.ref_id] = n;
    }
    return map;
  }, [notes]);
  const bookmarkedEventIds = useMemo(
    () => new Set(bookmarks.filter((b) => b.kind === 'event').map((b) => b.ref_id)),
    [bookmarks]
  );
  const notesByEventId = useMemo(() => {
    const map: Record<string, PersonalNote> = {};
    for (const n of notes) {
      if (n.kind === 'event') map[n.ref_id] = n;
    }
    return map;
  }, [notes]);

  const bookmarkedHadithIds = useMemo(
    () => new Set(bookmarks.filter((b) => b.kind === 'hadith').map((b) => b.ref_id)),
    [bookmarks]
  );
  const notesByHadithRefId = useMemo(() => {
    const map: Record<string, PersonalNote> = {};
    for (const n of notes) {
      if (n.kind === 'hadith') map[n.ref_id] = n;
    }
    return map;
  }, [notes]);

  const userStateSnapshot: UserStateSnapshot = useMemo(
    () => ({
      version: 1,
      exported_at: new Date().toISOString(),
      bookmarks,
      bookmark_folders: bookmarkFolders,
      notes,
      last_read: lastRead,
      streak,
      seerah_progress: seerahProgress,
      settings,
    }),
    [bookmarks, bookmarkFolders, notes, lastRead, streak, seerahProgress, settings]
  );

  const navItems: { id: ActiveView; label: string; icon: typeof BookOpen }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'quran', label: 'Quran', icon: BookOpen },
    { id: 'seerah', label: 'Seerah', icon: Clock },
    { id: 'hadith', label: 'Hadith', icon: ScrollText },
    { id: 'saved', label: 'Saved', icon: Bookmark },
  ];

  if (!hydrated) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-3"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
      >
        <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent)' }} />
        <p className="font-editorial text-sm" style={{ color: 'var(--text-muted)' }}>
          Restoring study library…
        </p>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Top Bar Contract: [Brand Wordmark] — [4 clean nav links] — [1 primary action] */}
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-md transition-colors pt-safe pl-safe pr-safe"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 94%, transparent)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="app-header-row max-w-6xl mx-auto h-14 px-3 sm:px-6 flex items-center justify-between gap-2 md:gap-4 lg:gap-6">
          {/* Zone 1: Bayan Logo + Wordmark */}
          <button
            type="button"
            onClick={() => {
              setView('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <img
              src="./bayan-logo.png"
              alt="Bayan"
              className="w-9 h-9 rounded-xl object-cover shadow-sm border border-emerald-950/20 ring-1 ring-amber-500/30 shrink-0"
            />
            <span className="flex items-baseline gap-2">
              <span className="font-editorial text-xl font-semibold tracking-tight leading-none">
                Bayan
              </span>
              <span
                className="hidden xl:inline text-[11px] font-medium tracking-wide"
                style={{ color: 'var(--text-muted)' }}
              >
                Al-Quran &amp; Seerah Study
              </span>
            </span>
          </button>

          {/* Zone 2: 5 concise single-line text nav links (Desktop & Tablet) */}
          <nav className="hidden md:flex items-center gap-3.5 lg:gap-6" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setView(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-[13px] lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer"
                  style={{
                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                    borderColor: active ? 'var(--accent)' : 'transparent',
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Display settings + Settings button + Surahs trigger */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <DisplayPopover settings={settings} onUpdateSettings={handleUpdateSettings} />
            <button
              type="button"
              onClick={() => {
                setView('settings');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center justify-center p-2 rounded-lg border transition-colors cursor-pointer"
              style={{
                backgroundColor: view === 'settings' ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                borderColor: view === 'settings' ? 'var(--accent)' : 'var(--border-hairline)',
                color: view === 'settings' ? 'var(--accent)' : 'var(--text-secondary)',
              }}
              aria-label="Settings"
              title="Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSurahDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-2.5 lg:px-3.5 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
              aria-label="Open Surahs drawer"
              title="Surahs"
            >
              <Menu className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Surahs</span>
            </button>
          </div>
        </div>
      </header>

      {/* OTA Update Ready · Restart Now Banner */}
      {otaUpdateReady && (
        <div
          className="border-b px-4 sm:px-6 py-2.5 animate-fade-in"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border-hairline)',
          }}
          role="region"
          aria-label="OTA update ready"
        >
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                  Update v{otaUpdateReady.version} Ready · Restart Now
                </span>
                {otaUpdateReady.notes && (
                  <span
                    className="text-xs truncate max-w-xl"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {otaUpdateReady.notes.replace(/\s+/g, ' ').trim()}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  setOtaInstalling(true);
                  try {
                    let bundle = pendingOtaBundle;
                    if (!bundle && otaUpdateReady.platform === 'android' && otaUpdateReady.assetType === 'bundle') {
                      bundle = await downloadAndPrepareOtaUpdate(otaUpdateReady);
                    } else if (otaUpdateReady.tauriUpdateHandle) {
                      await downloadAndPrepareOtaUpdate(otaUpdateReady);
                    }
                    await applyAndRestart(bundle);
                  } catch {
                    setOtaInstalling(false);
                  }
                }}
                disabled={otaInstalling}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer hover:opacity-90 disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {otaInstalling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>{otaInstalling ? 'Installing & Restarting…' : 'Restart Now'}</span>
              </button>
              <button
                type="button"
                onClick={() => setOtaUpdateReady(null)}
                className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
                aria-label="Dismiss OTA banner"
                title="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sleek App Release Update Banner */}
      {appUpdate && appUpdate.is_newer !== false && appUpdate.tag_name !== dismissedAppUpdateTag && (
        <div
          className="border-b px-4 sm:px-6 py-2.5 animate-fade-in"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border-hairline)',
          }}
          role="region"
          aria-label="App update available"
        >
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                  Bayan v{appUpdate.version} Available
                </span>
                {appUpdate.body && (
                  <span
                    className="text-xs truncate max-w-xl"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {appUpdate.body.replace(/\s+/g, ' ').trim()}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={appUpdate.download_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Update</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </a>
              <button
                type="button"
                onClick={() => {
                  setDismissedAppUpdateTag(appUpdate.tag_name);
                  try {
                    localStorage.setItem('qs_dismissed_app_update_v1', appUpdate.tag_name);
                  } catch {
                    // ignore
                  }
                }}
                className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
                aria-label="Dismiss app update banner"
                title="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Canvas */}
      <main className="flex-1">
        {view === 'home' && (
          <HomeView
            settings={settings}
            lastRead={lastRead}
            surahIndex={surahIndex}
            currentSurah={currentSurah}
            seerahTimeline={seerahTimeline}
            onUpdatePrayerSettings={handleUpdatePrayerSettings}
            onOpenQuran={handleOpenQuranFromHome}
            onOpenSeerah={handleOpenSeerahFromHome}
            onOpenHadith={(collectionId) => handleOpenHadith(collectionId)}
            onOpenSettings={(tab) => {
              setSettingsInitialTab(tab || 'reading');
              setView('settings');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {view === 'quran' && (
          <>
            {surahLoading && !currentSurah ? (
              <div className="py-32 flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent)' }} />
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  Opening chapter…
                </p>
              </div>
            ) : currentSurah ? (
              <QuranReader
                surah={currentSurah}
                indexEntry={
                  Array.isArray(surahIndex?.surahs)
                    ? surahIndex.surahs.find((s) => s.surah_number === currentSurah.surah_number)
                    : undefined
                }
                ayahNumber={Math.min(
                  Math.max(1, ayahNumber),
                  Math.max(1, currentSurah.ayah_count || currentSurah.verses?.length || 1)
                )}
                savedReadingAyah={lastRead.reading_positions?.[String(currentSurah.surah_number)]}
                settings={settings}
                dataVersion={dataVersion}
                isBookmarked={isCurrentVerseBookmarked}
                note={currentVerseNote}
                bookmarksByVerseKey={bookmarksByVerseKey}
                folderColorsByVerseKey={folderColorsByVerseKey}
                notesByVerseKey={notesByVerseKey}
                pinnedLastRead={lastRead.pinned}
                returnToSeerah={returnToSeerah}
                onReturnToSeerah={handleReturnToSeerah}
                onUpdateSettings={handleUpdateSettings}
                onChangeAyah={setAyahNumber}
                onSaveReadingPosition={handleSaveReadingPosition}
                onOpenSurahDrawer={() => setSurahDrawerOpen(true)}
                onChangeTranslationMode={(mode: TranslationMode) =>
                  handleUpdateSettings({ translation_mode: mode })
                }
                onToggleBookmark={handleOpenVerseBookmarkPicker}
                onTogglePinLastRead={handleTogglePinLastRead}
                onSaveNote={handleSaveVerseNote}
                onJumpToSeerahEvent={handleJumpToSeerahFromAyah}
              />
            ) : (
              <div className="max-w-lg mx-auto px-6 py-28 text-center">
                <h1 className="font-editorial text-2xl" style={{ color: 'var(--text-primary)' }}>
                  Chapter unavailable offline
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {surahError || 'Select one of the bundled starter chapters or connect your GitHub data source in Settings.'}
                </p>
                <div className="mt-6 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleSelectSurah(108)}
                    className="px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                  >
                    Open Al-Kawthar (108)
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('settings')}
                    className="px-4 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
                  >
                    Data Settings
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {view === 'seerah' && (
          <SeerahTimeline
            index={seerahIndex}
            timeline={seerahTimeline}
            settings={settings}
            dataVersion={dataVersion}
            activeEventId={activeSeerahEventId}
            focusedEventId={focusedEventId}
            returnToAyah={returnToAyah}
            bookmarkedEventIds={bookmarkedEventIds}
            bookmarkFolderColorsByEventId={folderColorsByEventId}
            notesByEventId={notesByEventId}
            seerahProgress={seerahProgress}
            loading={seerahTimelineLoading && seerahTimelineNs !== getCacheNamespace(settings)}
            error={seerahTimelineError}
            onRetry={handleRetrySeerahTimeline}
            onClearFocusedEvent={handleClearFocusedEvent}
            onReturnToAyah={handleReturnToAyah}
            onSelectEvent={handleSelectSeerahEvent}
            onChangeSeerahLang={(lang) => handleUpdateSettings({ seerah_lang: lang })}
            onToggleBookmark={handleOpenEventBookmarkPicker}
            onSaveNote={handleSaveEventNote}
            onToggleEpisodeComplete={handleToggleSeerahEpisodeComplete}
            onToggleEventComplete={handleToggleSeerahEventComplete}
            onJumpToVerse={handleJumpToVerseFromSeerah}
          />
        )}

        {view === 'hadith' && (
          <HadithView
            settings={settings}
            bookmarkedIds={bookmarkedHadithIds}
            folderColorsByRefId={folderColorsByHadithRefId}
            notesByRefId={notesByHadithRefId}
            initialCollectionId={hadithTarget?.collectionId}
            initialSectionNo={hadithTarget?.sectionNo}
            onClearInitialTarget={() => setHadithTarget(null)}
            onUpdateLanguages={(next: ReadingLanguageSet) =>
              handleUpdateSettings({ hadith_languages: next })
            }
            onToggleBookmark={handleOpenHadithBookmarkPicker}
            onSaveNote={handleSaveHadithNote}
          />
        )}

        {view === 'saved' && (
          <SavedView
            bookmarks={bookmarks}
            folders={bookmarkFolders}
            notes={notes}
            lastRead={lastRead}
            onOpenVerse={(num, ayah, mode) =>
              handleOpenQuranFromHome(num, ayah, mode || settings.quran_read_mode || 'flow')
            }
            onOpenEvent={handleJumpToSeerahEvent}
            onOpenHadith={(collectionId) => handleOpenHadith(collectionId)}
            onOpenBookmarkPicker={setPickerTarget}
            onRemoveBookmark={handleRemoveBookmark}
            onRemoveNote={handleDeleteNote}
            onUnpinLastRead={handleUnpinLastRead}
            onCreateFolder={handleCreateFolder}
            onUpdateFolder={handleUpdateFolder}
            onDeleteFolder={handleDeleteFolder}
            onBulkMoveBookmarks={handleBulkMoveBookmarks}
            onBulkRemoveBookmarks={handleBulkRemoveBookmarks}
          />
        )}

        {view === 'settings' && (
          <SettingsView
            settings={settings}
            initialTab={settingsInitialTab}
            dataVersion={dataVersion}
            registry={registry}
            userStateSnapshot={userStateSnapshot}
            currentSurah={currentSurah}
            currentSurahIndexEntry={
              currentSurah && Array.isArray(surahIndex?.surahs)
                ? surahIndex.surahs.find((s) => s.surah_number === currentSurah.surah_number)
                : undefined
            }
            seerahTimeline={seerahTimeline}
            latestAppUpdate={appUpdate}
            onUpdateSettings={handleUpdateSettings}
            onDataRefreshed={refreshContent}
            onImportBackup={handleImportBackup}
            onAppUpdateFound={setAppUpdate}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (56px height, total mobile sticky = 56+56=112px < 15% cap on 812px screens) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-md pb-safe pl-safe pr-safe"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 94%, transparent)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="app-mobile-nav-row grid grid-cols-5 h-14">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.2 : 1.7} />
                <span className="text-[10px] font-medium tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Upgraded Navigation Drawer (Surahs / Juz / Global Search) */}
      <SurahDrawer
        open={surahDrawerOpen}
        onClose={() => setSurahDrawerOpen(false)}
        surahs={Array.isArray(surahIndex?.surahs) ? surahIndex.surahs : []}
        cachedSurahs={cachedSurahs}
        seerahEvents={Array.isArray(seerahTimeline?.events) ? seerahTimeline.events : []}
        currentSurahNumber={surahNumber}
        lastRead={lastRead}
        dataSourceMode={settings.data_source_mode}
        onSelectSurah={handleSelectSurah}
        onJumpToVerse={handleJumpToVerse}
        onJumpToSeerahEvent={handleJumpToSeerahEvent}
      />

      {/* Quiet Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Advanced Multi-Folder Bookmark Picker Sheet */}
      <BookmarkFolderSheet
        open={Boolean(pickerTarget)}
        target={pickerTarget}
        folders={bookmarkFolders}
        existingBookmark={
          pickerTarget
            ? bookmarks.find((b) => b.id === `${pickerTarget.kind}:${pickerTarget.refId}`) || null
            : null
        }
        existingNote={
          pickerTarget
            ? notes.find((n) => n.id === `${pickerTarget.kind}:${pickerTarget.refId}`) || null
            : null
        }
        pinnedLastRead={lastRead.pinned}
        onClose={() => setPickerTarget(null)}
        onSave={handleSaveBookmarkFromPicker}
        onRemoveBookmark={handleRemoveBookmark}
        onCreateFolder={handleCreateFolder}
        onTogglePinLastRead={handleTogglePinLastRead}
      />

      {/* Subtle Silent Delta Update Toast */}
      {updateToast && (
        <div
          className="fixed right-[calc(env(safe-area-inset-right,0px)+1rem)] bottom-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] md:bottom-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] z-40 inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium shadow-md animate-fade-in"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--accent)',
            color: 'var(--text-primary)',
          }}
          role="status"
          aria-live="polite"
        >
          <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
          <span>{updateToast}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudyApp />
    </ErrorBoundary>
  );
}
