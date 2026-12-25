import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Database,
  Download,
  ExternalLink,
  HardDrive,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  AppSurahData,
  AppUpdateInfo,
  ArabicFontFamily,
  DataSourceMode,
  GitHubReleaseInfo,
  RawSurahStore,
  ReciterId,
  RegistryPayload,
  ResourcePack,
  SeerahTimelinePayload,
  SurahIndexItem,
  ThemeMode,
  UpdateCheckResult,
  UserStateSnapshot,
} from '../types/schema';
import { APP_VERSION, DEFAULT_GITHUB_OWNER, DEFAULT_GITHUB_REPO } from '../data/starterIndex';
import { RECITERS } from '../data/juzData';
import { DEFAULT_PRAYER_SETTINGS, PRAYER_METHODS } from '../services/prayerService';
import { DEFAULT_PROXY_URL, CURRENT_APP_VERSION } from '../config/dataConfig';
import {
  cacheQuickPack,
  checkForUpdates,
  fetchAppUpdateInfo,
  getLocalGitHubToken,
  loadRawTafsir,
  purgeStarterCache,
  runDeltaSync,
  setLocalGitHubToken,
  testDataSourceConnection,
  triggerCacheSnapshotDownload,
  triggerJsonBackupDownload,
  validateBackupSnapshot,
  validateCacheSnapshot,
} from '../services/dataSource';
import {
  clearContentCacheOnly,
  exportContentCacheSnapshot,
  getContentCacheStats,
  importContentCacheSnapshot,
  isFullOfflineArchiveActive,
} from '../services/db';
import {
  OfflineSyncController,
  getOfflineReadinessStatus,
  runCompleteOfflineSync,
  type OfflineReadinessStatus,
  type OfflineSyncSnapshot,
} from '../services/offlineSync';
import { formatBytes } from '../utils/study';
import { OrnamentDivider } from './OrnamentDivider';
import { PWAInstallButton } from './PWAInstallButton';
import { OfflineReadinessBadge } from './OfflineReadinessBadge';

interface SettingsViewProps {
  settings: AppSettings;
  initialTab?: SettingsTab;
  dataVersion: string;
  registry: RegistryPayload;
  userStateSnapshot: UserStateSnapshot;
  currentSurah?: AppSurahData | null;
  currentSurahIndexEntry?: SurahIndexItem;
  seerahTimeline?: SeerahTimelinePayload | null;
  latestAppUpdate?: AppUpdateInfo | null;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onDataRefreshed: (newVersion?: string) => Promise<void>;
  onImportBackup: (snapshot: UserStateSnapshot) => Promise<void>;
  onAppUpdateFound?: (update: AppUpdateInfo | null) => void;
}

type SettingsTab = 'reading' | 'source' | 'updates' | 'resources' | 'backup';

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  initialTab = 'reading',
  dataVersion,
  registry,
  userStateSnapshot,
  currentSurah,
  currentSurahIndexEntry,
  seerahTimeline,
  latestAppUpdate = null,
  onUpdateSettings,
  onDataRefreshed,
  onImportBackup,
  onAppUpdateFound,
}) => {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [rawStoreForCoverage, setRawStoreForCoverage] = useState<RawSurahStore | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (tab !== 'source' || !currentSurah) return;
    let cancelled = false;
    loadRawTafsir(currentSurah.surah_number, settings)
      .then((res) => {
        if (!cancelled) setRawStoreForCoverage(res.data || null);
      })
      .catch(() => {
        if (!cancelled) setRawStoreForCoverage(null);
      });
    return () => {
      cancelled = true;
    };
  }, [
    tab,
    currentSurah,
    settings,
    settings.data_source_mode,
    settings.pinned_release_tag,
    settings.github_owner,
    settings.github_repo,
    settings.proxy_url,
  ]);
  const [githubToken, setGithubToken] = useState(() => getLocalGitHubToken());
  const [tokenSavedMsg, setTokenSavedMsg] = useState('');
  const [testingConnection, setTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Update center state
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<UpdateCheckResult | null>(null);
  const [manualAppUpdate, setManualAppUpdate] = useState<AppUpdateInfo | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ done: number; total: number; file: string } | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncIsError, setSyncIsError] = useState(false);
  const [includeRawTafsirs, setIncludeRawTafsirs] = useState(true);
  const [showAdvancedSource, setShowAdvancedSource] = useState(
    () => settings.data_source_mode === 'github'
  );
  const [fullSyncSnap, setFullSyncSnap] = useState<OfflineSyncSnapshot | null>(null);
  const syncControllerRef = useRef<OfflineSyncController | null>(null);
  const [readiness, setReadiness] = useState<OfflineReadinessStatus | null>(null);
  const [cacheStats, setCacheStats] = useState<{ item_count: number; raw_tafsir_count: number; total_bytes: number }>({
    item_count: 0,
    raw_tafsir_count: 0,
    total_bytes: 0,
  });

  // Custom resource form
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customType, setCustomType] = useState<ResourcePack['type']>('custom');
  const [customLang, setCustomLang] = useState('en');
  const [customLicense, setCustomLicense] = useState('External / User-added');

  // Backup import
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [cacheNoticeIsError, setCacheNoticeIsError] = useState(false);
  const [cacheBusy, setCacheBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cacheFileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshStats = async () => {
    const [s, r] = await Promise.all([
      getContentCacheStats(),
      getOfflineReadinessStatus(settings),
    ]);
    setCacheStats({
      item_count: s.item_count,
      raw_tafsir_count: s.raw_tafsir_count,
      total_bytes: s.total_bytes,
    });
    setReadiness(r);
  };

  useEffect(() => {
    refreshStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, settings.data_source_mode, settings.proxy_url, settings.pinned_release_tag]);

  const handleSaveToken = async () => {
    setLocalGitHubToken(githubToken);
    const trimmed = githubToken.trim();
    if (trimmed) {
      await purgeStarterCache();
      setTokenSavedMsg('Token saved locally. Starter Preview cache cleared.');
      if (settings.data_source_mode === 'github') {
        await onDataRefreshed();
      }
      await refreshStats();
    } else {
      setTokenSavedMsg('Local token cleared.');
    }
    setTestResult(null);
    window.setTimeout(() => setTokenSavedMsg(''), 3500);
  };

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setTestResult(null);
    try {
      const res = await testDataSourceConnection(settings);
      if (res.ok) {
        if (settings.data_source_mode !== 'starter') {
          await purgeStarterCache();
          await onDataRefreshed(res.dataVersion);
          await refreshStats();
        }
        setTestResult({
          ok: true,
          message: `Connected — ${res.surahCount ?? 0} chapters verified from ${res.sourceLabel}${
            res.dataVersion ? ` (${res.dataVersion})` : ''
          }.`,
        });
      } else {
        setTestResult({
          ok: false,
          message: res.error || 'Unable to reach data source.',
        });
      }
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Connection test failed.',
      });
    } finally {
      setTestingConnection(false);
    }
  };

  const [appUpdateError, setAppUpdateError] = useState<string | null>(null);

  const handleCheckUpdates = async () => {
    setChecking(true);
    setSyncNotice(null);
    setSyncIsError(false);
    setAppUpdateError(null);
    try {
      const [dataOutcome, appOutcome] = await Promise.allSettled([
        checkForUpdates(settings, dataVersion, true),
        fetchAppUpdateInfo(),
      ]);

      if (dataOutcome.status === 'fulfilled') {
        setCheckResult(dataOutcome.value);
      } else {
        setSyncIsError(true);
        setSyncNotice(dataOutcome.reason instanceof Error ? dataOutcome.reason.message : 'Unable to check data updates.');
      }

      if (appOutcome.status === 'fulfilled') {
        setManualAppUpdate(appOutcome.value);
        if (appOutcome.value) {
          onAppUpdateFound?.(appOutcome.value);
        }
      } else {
        setAppUpdateError(appOutcome.reason instanceof Error ? appOutcome.reason.message : 'Unable to check GitHub app releases.');
      }
    } catch (err) {
      setSyncIsError(true);
      setSyncNotice(err instanceof Error ? err.message : 'Unable to check for updates.');
    } finally {
      setChecking(false);
    }
  };

  const handleRunDeltaSync = async () => {
    if (!checkResult) return;
    const files = [...(checkResult.changed_files ?? []), ...(checkResult.new_files ?? [])];
    if (files.length === 0) return;

    setSyncing(true);
    setSyncNotice(null);
    setSyncIsError(false);
    try {
      const outcome = await runDeltaSync(
        settings,
        files,
        checkResult.registry,
        checkResult.checksums,
        (done, total, file) => setSyncProgress({ done, total, file })
      );
      await refreshStats();
      await onDataRefreshed(checkResult.latest_data_version);
      setSyncIsError(outcome.failed.length > 0 && outcome.syncedCount === 0);
      setSyncNotice(
        `Delta sync finished: ${outcome.syncedCount} file(s) updated${
          outcome.failed.length ? `, ${outcome.failed.length} failed` : ''
        }. Your bookmarks & notes were preserved.`
      );
      setCheckResult({ ...checkResult, changed_files: [], new_files: [], up_to_date: true });
    } catch (err) {
      setSyncIsError(true);
      setSyncNotice(err instanceof Error ? err.message : 'Delta sync failed.');
    } finally {
      setSyncing(false);
      setSyncProgress(null);
    }
  };

  const handleCacheQuickPack = async () => {
    setSyncing(true);
    setSyncNotice(null);
    setSyncIsError(false);
    try {
      const outcome = await cacheQuickPack(settings, (done, total, file) =>
        setSyncProgress({ done, total, file })
      );
      await refreshStats();
      await onDataRefreshed(outcome.dataVersion);
      setSyncIsError(outcome.syncedCount === 0 && outcome.failed.length > 0);
      setSyncNotice(
        `Quick Pack ready: ${outcome.syncedCount}/${outcome.total} files cached (Surahs 1, 18, 36, 96, 108 + indexes & Seerah).${
          outcome.failed.length ? ` (${outcome.failed.length} unavailable)` : ''
        }`
      );
    } catch (err) {
      setSyncIsError(true);
      setSyncNotice(
        err instanceof Error
          ? err.message
          : 'Connect a Proxy URL or Read-Only GitHub Token in Data Source above to cache the Quick Pack.'
      );
    } finally {
      setSyncing(false);
      setSyncProgress(null);
    }
  };

  const handleDownloadCompleteLibrary = async () => {
    if (syncing) return;
    const controller = new OfflineSyncController();
    syncControllerRef.current = controller;
    setSyncing(true);
    setSyncNotice(null);
    setSyncIsError(false);

    try {
      const result = await runCompleteOfflineSync(settings, {
        includeRawTafsirs,
        controller,
        onProgress: (snap) => {
          setFullSyncSnap(snap);
        },
      });
      await refreshStats();
      await onDataRefreshed(result.dataVersion !== 'remote' ? result.dataVersion : undefined);

      if (result.cancelled) {
        setSyncIsError(false);
        setSyncNotice('Offline download cancelled. Already-downloaded chapters remain cached.');
      } else if (result.failedFiles.length > 0) {
        setSyncIsError(false);
        setSyncNotice(
          `Downloaded ${result.totalDone}/${result.totalExpected} items (${formatBytes(
            result.totalBytes
          )}). ${result.failedFiles.length} item(s) could not be reached and can be retried later.`
        );
      } else {
        setSyncIsError(false);
        setSyncNotice(
          `Complete Offline Library ready! Cached ${result.totalDone} items (${formatBytes(
            result.totalBytes
          )})${result.persistentStorageGranted ? ' with persistent storage protection.' : '.'}`
        );
      }
    } catch (err) {
      setSyncIsError(true);
      setSyncNotice(
        err instanceof Error ? err.message : 'Unable to complete offline library download.'
      );
    } finally {
      setSyncing(false);
      syncControllerRef.current = null;
    }
  };

  const handleTogglePauseSync = () => {
    const ctrl = syncControllerRef.current;
    if (!ctrl) return;
    if (ctrl.isPaused) {
      ctrl.resume();
      setFullSyncSnap((prev) => (prev ? { ...prev, paused: false } : prev));
    } else {
      ctrl.pause();
      setFullSyncSnap((prev) => (prev ? { ...prev, paused: true } : prev));
    }
  };

  const handleCancelSync = () => {
    const ctrl = syncControllerRef.current;
    if (!ctrl) return;
    ctrl.cancel();
  };

  const handleClearCache = async () => {
    await clearContentCacheOnly();
    await refreshStats();
    await onDataRefreshed();
    setSyncIsError(false);
    setSyncNotice('Content cache cleared. Your bookmarks, notes, streak, and settings were never touched.');
  };

  const handleToggleResource = (id: string) => {
    const current = new Set(settings.enabled_resources ?? []);
    if (current.has(id)) current.delete(id);
    else current.add(id);
    onUpdateSettings({ enabled_resources: Array.from(current) });
  };

  const handleAddCustomResource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim() || !customUrl.trim()) return;
    const newPack: ResourcePack = {
      id: `custom-${Date.now()}`,
      name: customName.trim(),
      description: `User-added external resource pack connected via ${customUrl.trim()}`,
      type: customType,
      language: customLang.trim() || 'multi',
      size_mb: 0,
      version: 'custom',
      license: customLicense.trim() || 'External source',
      default_enabled: true,
      repo_or_url: customUrl.trim(),
      is_custom: true,
    };
    onUpdateSettings({
      custom_resources: [...(settings.custom_resources ?? []), newPack],
      enabled_resources: [...(settings.enabled_resources ?? []), newPack.id],
    });
    setCustomName('');
    setCustomUrl('');
    setShowCustomForm(false);
  };

  const handleRemoveCustomResource = (id: string) => {
    onUpdateSettings({
      custom_resources: (settings.custom_resources ?? []).filter((r) => r.id !== id),
      enabled_resources: (settings.enabled_resources ?? []).filter((rId) => rId !== id),
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = validateBackupSnapshot(JSON.parse(text));
      await onImportBackup(parsed);
      setBackupNotice('Backup imported successfully. All bookmarks, notes, and reading preferences restored.');
    } catch (err) {
      setBackupNotice(err instanceof Error ? err.message : 'Could not parse backup JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportCacheSnapshot = async () => {
    setCacheBusy(true);
    setCacheNotice(null);
    setCacheNoticeIsError(false);
    try {
      const snap = await exportContentCacheSnapshot();
      if (snap.entry_count === 0) {
        setCacheNoticeIsError(true);
        setCacheNotice('No cached content found yet. Open a few Surahs or run Cache Quick Pack first.');
        return;
      }
      triggerCacheSnapshotDownload(snap);
      setCacheNotice(`Exported ${snap.entry_count} cached content entries (tokens and user notes excluded).`);
    } catch (err) {
      setCacheNoticeIsError(true);
      setCacheNotice(err instanceof Error ? err.message : 'Failed to export cached content.');
    } finally {
      setCacheBusy(false);
    }
  };

  const handleImportCacheSnapshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCacheBusy(true);
    setCacheNotice(null);
    setCacheNoticeIsError(false);
    try {
      const text = await file.text();
      const parsed = validateCacheSnapshot(JSON.parse(text));
      const count = await importContentCacheSnapshot(parsed.entries);
      await refreshStats();
      await onDataRefreshed();
      setCacheNotice(`Imported ${count} cached content entries into IndexedDB. Already-cached Surahs now open instantaneously.`);
    } catch (err) {
      setCacheNoticeIsError(true);
      setCacheNotice(err instanceof Error ? err.message : 'Could not parse cache snapshot JSON file.');
    } finally {
      setCacheBusy(false);
      e.target.value = '';
    }
  };

  const allResources: ResourcePack[] = [
    ...(Array.isArray(registry?.resources) ? registry.resources : []),
    ...(Array.isArray(settings?.custom_resources) ? settings.custom_resources : []),
  ];
  const releases: GitHubReleaseInfo[] = Array.isArray(checkResult?.releases)
    ? checkResult.releases
    : [];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-20">
      <header className="text-center">
        <p className="text-xs font-medium tracking-wide tabular-nums" style={{ color: 'var(--accent)' }}>
          App v{APP_VERSION} · Data {dataVersion}
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl mt-2 font-medium" style={{ color: 'var(--text-primary)' }}>
          Settings &amp; Library
        </h1>
        <p className="mt-2 text-sm max-w-lg mx-auto" style={{ color: 'var(--text-secondary)' }}>
          Adjust typography and theme, connect your private GitHub repository, manage offline updates, and back up your study notes.
        </p>
      </header>

      <OrnamentDivider className="my-7" />

      {/* Section Tab Bar */}
      <div
        className="flex items-center gap-1 p-1 rounded-lg overflow-x-auto mb-8"
        style={{ backgroundColor: 'var(--bg-surface)' }}
        role="tablist"
      >
        {(
          [
            ['reading', 'Reading'],
            ['source', 'Data Source'],
            ['updates', 'Updates'],
            ['resources', 'Resources'],
            ['backup', 'Backup'],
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
              className="flex-1 py-2 px-3 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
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

      {/* TAB 1: Reading & Themes */}
      {tab === 'reading' && (
        <div className="space-y-8 animate-fade-in">
          <section className="pb-7 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Theme
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              Designed for calm, extended daylight and evening study.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
              {(
                [
                  { id: 'paper', label: 'Warm Paper', bg: '#FAF7F0', fg: '#1C1917', accent: '#1E4D3B' },
                  { id: 'sepia', label: 'Soft Sepia', bg: '#F2E9D8', fg: '#2B2016', accent: '#6E3F1E' },
                  { id: 'night', label: 'Deep Night', bg: '#111315', fg: '#ECE7DC', accent: '#D4AF37' },
                ] as { id: ThemeMode; label: string; bg: string; fg: string; accent: string }[]
              ).map((t) => {
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: t.id })}
                    className="rounded-xl border p-4 text-left transition-all cursor-pointer"
                    style={{
                      backgroundColor: t.bg,
                      borderColor: active ? t.accent : 'var(--border-hairline)',
                      boxShadow: active ? `0 0 0 1px ${t.accent}` : 'none',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-editorial text-sm font-medium" style={{ color: t.fg }}>
                        {t.label}
                      </span>
                      {active && <Check className="w-4 h-4" style={{ color: t.accent }} />}
                    </div>
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-arabic-amiri text-xl mt-2"
                      style={{ color: t.accent }}
                    >
                      بِسْمِ اللَّهِ
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="pb-7 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Arabic Typeface
            </h2>
            <div className="grid grid-cols-2 gap-3 mt-4">
              {(
                [
                  { id: 'amiri', label: 'Amiri', cls: 'font-arabic-amiri', sample: 'اقْرَأْ بِاسْمِ رَبِّكَ' },
                  { id: 'scheherazade', label: 'Scheherazade New', cls: 'font-arabic-scheherazade', sample: 'اقْرَأْ بِاسْمِ رَبِّكَ' },
                ] as { id: ArabicFontFamily; label: string; cls: string; sample: string }[]
              ).map((f) => {
                const active = settings.arabic_font === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onUpdateSettings({ arabic_font: f.id })}
                    className="rounded-xl border p-4 text-center cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                    }}
                  >
                    <p dir="rtl" lang="ar" className={`${f.cls} text-2xl`} style={{ color: 'var(--text-primary)' }}>
                      {f.sample}
                    </p>
                    <p className="text-xs font-medium mt-2" style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}>
                      {f.label}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="pb-7 border-b space-y-5" style={{ borderColor: 'var(--border-hairline)' }}>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Type Scale
            </h2>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span style={{ color: 'var(--text-secondary)' }}>Arabic Script</span>
                <span className="tabular-nums font-medium" style={{ color: 'var(--accent)' }}>{settings.arabic_size}px</span>
              </div>
              <input
                type="range"
                min={24}
                max={54}
                value={settings.arabic_size}
                onChange={(e) => onUpdateSettings({ arabic_size: Number(e.target.value) })}
                className="study-slider w-full"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span style={{ color: 'var(--text-secondary)' }}>Translations</span>
                <span className="tabular-nums font-medium" style={{ color: 'var(--accent)' }}>{settings.translation_size}px</span>
              </div>
              <input
                type="range"
                min={15}
                max={26}
                value={settings.translation_size}
                onChange={(e) => onUpdateSettings({ translation_size: Number(e.target.value) })}
                className="study-slider w-full"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span style={{ color: 'var(--text-secondary)' }}>Tafsir Insights</span>
                <span className="tabular-nums font-medium" style={{ color: 'var(--accent)' }}>{settings.insights_size}px</span>
              </div>
              <input
                type="range"
                min={13}
                max={21}
                value={settings.insights_size}
                onChange={(e) => onUpdateSettings({ insights_size: Number(e.target.value) })}
                className="study-slider w-full"
              />
            </div>
          </section>

          <section className="pb-7 border-b space-y-4" style={{ borderColor: 'var(--border-hairline)' }}>
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Audio Recitation &amp; Study Aids
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                Audio streams on demand from EveryAyah (zero local repo storage).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {RECITERS.map((r) => {
                const active = (settings.reciter_id || 'Alafasy_128kbps') === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onUpdateSettings({ reciter_id: r.id as ReciterId })}
                    className="rounded-xl border p-3.5 text-left transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                    }}
                  >
                    <p
                      className="text-xs font-semibold"
                      style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                    >
                      {r.name}
                    </p>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {r.style}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5 pt-2">
              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span style={{ color: 'var(--text-secondary)' }}>Auto-advance to next ayah while playing</span>
                <input
                  type="checkbox"
                  checked={settings.audio_auto_advance !== false}
                  onChange={(e) => onUpdateSettings({ audio_auto_advance: e.target.checked })}
                  className="accent-[var(--accent)] w-4 h-4 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span style={{ color: 'var(--text-secondary)' }}>Show transliteration under Arabic &amp; word cards</span>
                <input
                  type="checkbox"
                  checked={settings.show_transliteration !== false}
                  onChange={(e) => onUpdateSettings({ show_transliteration: e.target.checked })}
                  className="accent-[var(--accent)] w-4 h-4 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span style={{ color: 'var(--text-secondary)' }}>Show Word-by-Word &amp; Roots section</span>
                <input
                  type="checkbox"
                  checked={settings.show_word_by_word !== false}
                  onChange={(e) => onUpdateSettings({ show_word_by_word: e.target.checked })}
                  className="accent-[var(--accent)] w-4 h-4 cursor-pointer"
                />
              </label>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Prayer Times &amp; Hijri Calendar
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Defaulted for Bangladesh (Karachi 18°/18° · Hanafi Asr). Monthly schedules cache offline automatically.
            </p>
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="prayer-method-select"
                  className="block text-[11px] font-medium mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Calculation Method
                </label>
                <select
                  id="prayer-method-select"
                  value={settings.prayer?.method ?? DEFAULT_PRAYER_SETTINGS.method}
                  onChange={(e) =>
                    onUpdateSettings({
                      prayer: {
                        ...DEFAULT_PRAYER_SETTINGS,
                        ...(settings.prayer || {}),
                        method: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {PRAYER_METHODS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Asr Juristic School
                </span>
                <div
                  className="inline-flex items-center p-0.5 rounded-lg border"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  {(
                    [
                      [1, 'Hanafi'],
                      [0, 'Standard (Shafi/Maliki/Hanbali)'],
                    ] as const
                  ).map(([val, label]) => {
                    const active = (settings.prayer?.school ?? DEFAULT_PRAYER_SETTINGS.school) === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            prayer: {
                              ...DEFAULT_PRAYER_SETTINGS,
                              ...(settings.prayer || {}),
                              school: val,
                            },
                          })
                        }
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                          color: active ? 'var(--accent)' : 'var(--text-muted)',
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Hijri Moon-Sighting Offset
                </span>
                <div
                  className="inline-flex items-center p-0.5 rounded-lg border"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  {([-1, 0, 1] as const).map((val) => {
                    const active =
                      (settings.prayer?.hijri_offset ?? DEFAULT_PRAYER_SETTINGS.hijri_offset) ===
                      val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            prayer: {
                              ...DEFAULT_PRAYER_SETTINGS,
                              ...(settings.prayer || {}),
                              hijri_offset: val,
                            },
                          })
                        }
                        className="px-3 py-1 rounded-md text-[11px] font-semibold tabular-nums cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                          color: active ? 'var(--accent)' : 'var(--text-muted)',
                        }}
                      >
                        {val > 0 ? `+${val} day` : `${val} day`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          <section className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Install as Offline App (PWA)
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                Keep Al-Quran &amp; Seerah Study on your home screen for distraction-free offline reading.
              </p>
            </div>
            <PWAInstallButton />
          </section>
        </div>
      )}

      {/* TAB 2: Data Source */}
      {tab === 'source' && (
        <div className="space-y-6 animate-fade-in">
          {/* Live Status Pill & Test Connection Bar */}
          <div
            className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
                {(() => {
                  const isStarter = settings.data_source_mode === 'starter';
                  const isLiveConnected =
                    !isStarter &&
                    (Boolean(testResult?.ok) ||
                      (Boolean(dataVersion) && !dataVersion.startsWith('starter')));
                  const dotColor = isLiveConnected
                    ? 'var(--accent)'
                    : 'var(--text-muted)';
                  const bgColor = isLiveConnected
                    ? 'var(--accent-soft)'
                    : 'var(--bg-surface)';
                  const textColor = isLiveConnected
                    ? 'var(--accent)'
                    : 'var(--text-secondary)';
                  const hasCreds =
                    settings.data_source_mode === 'proxy'
                      ? Boolean(settings.proxy_url?.trim())
                      : Boolean(getLocalGitHubToken().trim());
                  const label = isStarter
                    ? 'Starter Preview'
                    : isLiveConnected
                    ? `Connected: ${
                        settings.data_source_mode === 'proxy' ? 'Proxy' : 'GitHub'
                      } (${dataVersion})`
                    : hasCreds
                    ? `${
                        settings.data_source_mode === 'proxy' ? 'Proxy' : 'GitHub'
                      } (Not verified yet)`
                    : `${
                        settings.data_source_mode === 'proxy' ? 'Proxy' : 'GitHub'
                      } (Setup required)`;

                  return (
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap"
                      style={{ backgroundColor: bgColor, color: textColor }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: dotColor }}
                        aria-hidden="true"
                      />
                      {label}
                    </span>
                  );
                })()}
            </div>

            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testingConnection}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
                backgroundColor: 'var(--bg-canvas)',
              }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testingConnection ? 'animate-spin' : ''}`} />
              {testingConnection ? 'Testing…' : 'Test Connection'}
            </button>
          </div>

          {testResult && (
            <p
              className="text-xs leading-relaxed px-1 -mt-3"
              style={{ color: testResult.ok ? 'var(--accent)' : 'var(--danger)' }}
              role={testResult.ok ? 'status' : 'alert'}
            >
              {testResult.message}
            </p>
          )}

          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Choose where Quran text, Tafsir digests, raw classical stores, and the Seerah timeline are loaded from. Tokens are never hardcoded and live strictly inside your own browser storage.
          </p>

          {/* Data Coverage Check (live counts for active Surah & Seerah) */}
          {(() => {
            const verses = Array.isArray(currentSurah?.verses) ? currentSurah.verses : [];
            const ayahDigests = currentSurah?.ayah_digests ?? {};
            const groupDigests = currentSurah?.group_digests ?? {};
            const digestCount = verses.filter((v) => Boolean(ayahDigests[v.verse_key])).length;
            const totalVerses = currentSurah?.ayah_count || verses.length;

            const allDigestObjs = [
              ...Object.values(ayahDigests ?? {}),
              ...Object.values(groupDigests ?? {}),
            ].filter(Boolean);
            const nuancesCount = allDigestObjs.reduce(
              (sum, d) => sum + (Array.isArray(d?.arabic_nuances_explained) ? d.arabic_nuances_explained.length : 0),
              0
            );
            const spotlightsCount = allDigestObjs.reduce(
              (sum, d) => sum + (Array.isArray(d?.word_spotlights) ? d.word_spotlights.length : 0),
              0
            );
            const wordsCount = verses.reduce(
              (sum, v) => sum + (Array.isArray(v.words) ? v.words.length : 0),
              0
            );
            const seerahLinksCount = verses.reduce(
              (sum, v) => sum + (Array.isArray(v.seerah_links) ? v.seerah_links.length : 0),
              0
            );

            const bookSlugs = new Set<string>();
            const rawDict =
              rawStoreForCoverage?.raw_store ?? currentSurah?.raw_store ?? {};
            for (const key of Object.keys(rawDict ?? {})) {
              const slug = key.split(':')[0]?.trim().toLowerCase();
              if (slug) bookSlugs.add(slug);
            }
            for (const arr of Object.values(rawStoreForCoverage?.entries_by_verse ?? {})) {
              if (!Array.isArray(arr)) continue;
              for (const entry of arr) {
                const slug = (entry?.source_slug || entry?.source_name || '').trim().toLowerCase();
                if (slug) bookSlugs.add(slug);
              }
            }

            const events = Array.isArray(seerahTimeline?.events) ? seerahTimeline.events : [];
            const seerahBnCount = events.filter((e) => Boolean(e.summary_bn?.trim())).length;
            const seerahLinkedCount = events.reduce(
              (sum, e) => sum + (Array.isArray(e.linked_verses) ? e.linked_verses.length : 0),
              0
            );
            const seerahEpCount = events.filter(
              (e) => Array.isArray(e.source_episodes) && e.source_episodes.length > 0
            ).length;

            const activeSurahName =
              (currentSurah?.surah_metadata?.name_en &&
              !/^surah\s+\d+$/i.test(currentSurah.surah_metadata.name_en.trim())
                ? currentSurah.surah_metadata.name_en
                : currentSurah?.name_en && !/^surah\s+\d+$/i.test(currentSurah.name_en.trim())
                ? currentSurah.name_en
                : currentSurahIndexEntry?.name_en) ||
              (currentSurah ? `Surah ${currentSurah.surah_number}` : 'None loaded');

            return (
              <div
                className="rounded-xl border p-4 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Data Coverage Check
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Active: {currentSurah ? `${currentSurah.surah_number}. ${activeSurahName}` : activeSurahName}
                  </span>
                </div>
                <p className="text-xs leading-relaxed tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  Digests: <strong>{digestCount}/{totalVerses}</strong>
                  {' · '}Group Digests: <strong>{Object.keys(groupDigests ?? {}).length}</strong>
                  {' · '}Nuances: <strong>{nuancesCount}</strong>
                  {' · '}Spotlights: <strong>{spotlightsCount}</strong>
                  {' · '}Words: <strong>{wordsCount}</strong>
                  {' · '}Seerah Links: <strong>{seerahLinksCount}</strong>
                  {' · '}Raw Books: <strong>{bookSlugs.size}/10</strong>
                </p>
                <p className="text-[11.5px] leading-relaxed tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  Seerah Events: <strong style={{ color: 'var(--text-secondary)' }}>{events.length}</strong>
                  {' · '}With বাংলা: <strong style={{ color: 'var(--text-secondary)' }}>{seerahBnCount}</strong>
                  {' · '}Linked Verses: <strong style={{ color: 'var(--text-secondary)' }}>{seerahLinkedCount}</strong>
                  {' · '}With Lectures: <strong style={{ color: 'var(--text-secondary)' }}>{seerahEpCount}</strong>
                </p>
              </div>
            );
          })()}

          {/* Primary Zero-Key Proxy Card */}
          <div
            className="rounded-xl border p-5 space-y-4 animate-fade-in"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Cloudflare Worker Proxy
                </h2>
                <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Zero-key default connection — no GitHub token required on any device.
                </p>
              </div>
              {settings.data_source_mode !== 'proxy' && (
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ data_source_mode: 'proxy' })}
                  className="px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  Use Proxy
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                Proxy URL
              </label>
              <input
                type="url"
                value={settings.proxy_url}
                onChange={(e) => onUpdateSettings({ proxy_url: e.target.value })}
                placeholder={DEFAULT_PROXY_URL || 'https://bayan-quran-proxy.asifdipu88.workers.dev'}
                className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                Optional Passcode <span className="font-normal text-[11px]" style={{ color: 'var(--text-muted)' }}>(only if enabled on Worker · <code className="font-mono">X-App-Passcode</code>)</span>
              </label>
              <input
                type="password"
                value={settings.proxy_passcode}
                onChange={(e) => onUpdateSettings({ proxy_passcode: e.target.value })}
                placeholder="Leave blank if not required"
                className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div className="pt-2 border-t flex flex-wrap gap-2.5" style={{ borderColor: 'var(--border-hairline)' }}>
              <button
                type="button"
                disabled={syncing}
                onClick={() => {
                  setTab('updates');
                  handleDownloadCompleteLibrary();
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                <Download className="w-3.5 h-3.5" />
                Download Complete Offline Library
              </button>
              <button
                type="button"
                disabled={checking || syncing}
                onClick={() => {
                  setTab('updates');
                  handleCheckUpdates();
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-50"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                Check for Updates
              </button>
            </div>
          </div>

          {/* Collapsed Advanced / Direct GitHub Token Section */}
          <div
            className="rounded-xl border overflow-hidden"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <button
              type="button"
              onClick={() => setShowAdvancedSource((v) => !v)}
              className="w-full px-5 py-3.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:opacity-85 transition-opacity"
              aria-expanded={showAdvancedSource}
            >
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Advanced / Direct GitHub Token
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                  showAdvancedSource ? 'rotate-180' : ''
                }`}
                style={{ color: 'var(--text-muted)' }}
              />
            </button>

            {showAdvancedSource && (
              <div
                className="px-5 pb-5 pt-3 border-t space-y-4 animate-fade-in"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
              >
                <div className="space-y-2.5">
                  <p className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    Connection Mode Override
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'proxy', label: 'Cloudflare Proxy' },
                        { id: 'github', label: 'Direct GitHub Token' },
                        { id: 'starter', label: 'Starter Preview' },
                      ] as { id: DataSourceMode; label: string }[]
                    ).map((m) => {
                      const active = settings.data_source_mode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onUpdateSettings({ data_source_mode: m.id })}
                          className="px-3 py-2 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                            color: active ? 'var(--accent)' : 'var(--text-secondary)',
                          }}
                        >
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {settings.data_source_mode === 'starter' && (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Built-in Starter Preview includes Surahs 001, 093, 096, 108 and 9 linked Seerah anchor events.
                  </p>
                )}

                {settings.data_source_mode === 'github' && (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                          Repository Owner
                        </label>
                        <input
                          type="text"
                          value={settings.github_owner}
                          onChange={(e) => onUpdateSettings({ github_owner: e.target.value })}
                          placeholder={DEFAULT_GITHUB_OWNER}
                          className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                          Repository Name
                        </label>
                        <input
                          type="text"
                          value={settings.github_repo}
                          onChange={(e) => onUpdateSettings({ github_repo: e.target.value })}
                          placeholder={DEFAULT_GITHUB_REPO}
                          className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
                        Personal Read-Only Fine-Grained Token (Stored Locally Only)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={githubToken}
                          onChange={(e) => setGithubToken(e.target.value)}
                          placeholder="github_pat_..."
                          className="flex-1 rounded-lg border px-3 py-2 text-sm outline-none"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-primary)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={handleSaveToken}
                          className="px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                        >
                          Save Token
                        </button>
                      </div>
                      {tokenSavedMsg ? (
                        <p className="mt-1.5 text-xs" style={{ color: 'var(--accent)' }}>
                          {tokenSavedMsg}
                        </p>
                      ) : (
                        <p className="mt-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          Grant only <strong>Contents: Read-only</strong> on your Quran-Data repository. Saved strictly in browser localStorage and never exported in backups.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Updates & Releases */}
      {tab === 'updates' && (
        <div className="space-y-6 animate-fade-in">
          <div
            className="rounded-xl border p-5 flex flex-wrap items-center justify-between gap-4"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <div>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Installed Versions</p>
              <p className="font-editorial text-lg mt-0.5 tabular-nums" style={{ color: 'var(--text-primary)' }}>
                App v{APP_VERSION} · Data {dataVersion}
              </p>
              <p className="text-[11px] mt-1 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                Pinned tag: <strong>{settings.pinned_release_tag}</strong> · Cached: {cacheStats.item_count} entries ({formatBytes(cacheStats.total_bytes)})
              </p>
            </div>
            <button
              type="button"
              onClick={handleCheckUpdates}
              disabled={checking || syncing}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'Checking for app and data updates...' : 'Check for Updates'}
            </button>
          </div>

          {/* Automatic Update Preferences */}
          <div
            className="rounded-xl border p-5 space-y-3.5"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <div>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Automatic Updates
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Keep your study library fresh without touching your bookmarks, notes, or reading streak.
              </p>
            </div>

            <div className="space-y-3 pt-1">
              <label className="flex items-start justify-between gap-4 cursor-pointer select-none">
                <div>
                  <span className="text-xs font-medium block" style={{ color: 'var(--text-primary)' }}>
                    Auto-check for updates on launch
                  </span>
                  <span className="text-[11px] block mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Quietly checks for newer <code className="text-[10px]">data-v*</code> content and <code className="text-[10px]">app-v*</code> releases at most once every 6 hours.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={settings.auto_check_updates !== false}
                  onChange={(e) => onUpdateSettings({ auto_check_updates: e.target.checked })}
                  className="accent-[var(--accent)] w-4 h-4 mt-0.5 shrink-0 cursor-pointer"
                />
              </label>

              <label className="flex items-start justify-between gap-4 pt-3 border-t cursor-pointer select-none" style={{ borderColor: 'var(--border-hairline)' }}>
                <div>
                  <span className="text-xs font-medium block" style={{ color: 'var(--text-primary)' }}>
                    Auto-apply delta data updates silently
                  </span>
                  <span className="text-[11px] block mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Automatically downloads only changed SHA-256 study files from <code className="text-[10px]">checksums.json</code> and keeps your personal data untouched.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={settings.auto_apply_delta_updates !== false}
                  onChange={(e) => onUpdateSettings({ auto_apply_delta_updates: e.target.checked })}
                  className="accent-[var(--accent)] w-4 h-4 mt-0.5 shrink-0 cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Card 1: App Binary Status (bayan-app-v-final) */}
          <div
            className="rounded-xl border p-5 space-y-3.5 animate-fade-in"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  App Binary Status
                </h3>
              </div>
              <span className="text-[11px] font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
                Current v{CURRENT_APP_VERSION}
              </span>
            </div>

            {appUpdateError ? (
              <div className="space-y-1.5">
                <p className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
                  Could not check GitHub releases repository (bayan-app-v-final)
                </p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {appUpdateError}
                </p>
              </div>
            ) : manualAppUpdate || latestAppUpdate ? (() => {
              const upd = manualAppUpdate || latestAppUpdate!;
              const hasNewer = upd.is_newer !== false;
              return (
                <div
                  className="rounded-lg border p-4 space-y-3"
                  style={{
                    backgroundColor: hasNewer ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                    borderColor: hasNewer ? 'var(--accent)' : 'var(--border-hairline)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {hasNewer ? `App Update Available (${upd.tag_name})` : `App is Up to Date (v${CURRENT_APP_VERSION})`}
                    </span>
                    {upd.published_at && (
                      <span className="text-[10.5px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {new Date(upd.published_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  {upd.body && (
                    <p
                      className="font-editorial text-xs sm:text-sm leading-relaxed whitespace-pre-line line-clamp-4"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {upd.body}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    {upd.android_download_url || (upd.platform === 'android' && upd.download_url) ? (
                      <a
                        href={upd.android_download_url || upd.download_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer hover:opacity-95"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          Download Android APK
                          {upd.android_asset_size ? ` (${formatBytes(upd.android_asset_size)})` : ''}
                        </span>
                        <ExternalLink className="w-3 h-3 opacity-80" />
                      </a>
                    ) : null}

                    {upd.windows_download_url || (upd.platform === 'windows' && upd.download_url) ? (
                      <a
                        href={upd.windows_download_url || upd.download_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer hover:opacity-95"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          Download Windows Installer (.exe)
                          {upd.windows_asset_size ? ` (${formatBytes(upd.windows_asset_size)})` : ''}
                        </span>
                        <ExternalLink className="w-3 h-3 opacity-80" />
                      </a>
                    ) : null}

                    {!upd.android_download_url && !upd.windows_download_url && (
                      <a
                        href={upd.download_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer hover:opacity-95"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download {upd.tag_name} Asset</span>
                        <ExternalLink className="w-3 h-3 opacity-80" />
                      </a>
                    )}
                  </div>
                  {!hasNewer && (
                    <a
                      href={upd.html_url || 'https://github.com/irfanasifdipu09/bayan-app-v-final/releases'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline"
                      style={{ color: 'var(--accent)' }}
                    >
                      <span>Re-download current build (.apk / .exe)</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              );
            })() : (
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs py-1">
                <span style={{ color: 'var(--text-secondary)' }}>
                  App is Up to Date (v{CURRENT_APP_VERSION})
                </span>
                <a
                  href="https://github.com/irfanasifdipu09/bayan-app-v-final/releases"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  <span>Re-download current build (.apk / .exe)</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>

          {/* Card 2: Data & Content Status (Quran-Data) */}
          <div
            className="rounded-xl border p-5 space-y-3.5 animate-fade-in"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Data &amp; Content Status (Quran-Data)
                </h3>
              </div>
              <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {checkResult ? `Latest tag: ${checkResult.resolved_data_tag || checkResult.latest_data_version}` : `Active: ${dataVersion}`}
              </span>
            </div>

            {checkResult ? (
              checkResult.error ? (
                <p className="text-xs leading-relaxed" style={{ color: 'var(--danger)' }}>
                  {checkResult.error}
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium" style={{ color: checkResult.up_to_date ? 'var(--text-primary)' : 'var(--accent)' }}>
                      {checkResult.up_to_date
                        ? `Data is Up to Date (${checkResult.latest_data_version})`
                        : `${(checkResult.new_files ?? []).length + (checkResult.changed_files ?? []).length} files updated via delta sync`}
                    </span>
                    <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {checkResult.source_label}
                    </span>
                  </div>

                  {checkResult.changelog && (
                    <p className="font-editorial text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {checkResult.changelog}
                    </p>
                  )}

                  {((checkResult.new_files ?? []).length > 0 || (checkResult.changed_files ?? []).length > 0) && (
                    <button
                      type="button"
                      onClick={handleRunDeltaSync}
                      disabled={syncing}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Apply Delta Sync ({(checkResult.new_files ?? []).length + (checkResult.changed_files ?? []).length} files)</span>
                    </button>
                  )}
                </div>
              )
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs py-1">
                <span style={{ color: 'var(--text-secondary)' }}>
                  Data Version: <strong style={{ color: 'var(--text-primary)' }}>{dataVersion}</strong>
                </span>
                <span style={{ color: 'var(--text-muted)' }}>
                  Click &ldquo;Check for Updates&rdquo; above to scan for changes.
                </span>
              </div>
            )}
          </div>

          {/* Complete 1-Click Offline Library Sync & Release Rollback */}
          <div
            className="rounded-xl border p-5 space-y-5"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                    <HardDrive className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    Complete Offline Library
                  </h3>
                  <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Download Quran digests, optional 10-book verbatim Tafsirs, Seerah timeline, AR/EN/BN Hadith collections, and 60-day prayer timings for 100% Airplane-Mode use.
                  </p>
                </div>
              </div>

              {readiness && (
                <div>
                  <OfflineReadinessBadge status={readiness} />
                </div>
              )}

              {settings.data_source_mode === 'starter' && (
                <div
                  className="rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Currently in Starter Preview: clicking download below will cache all core <strong>Hadith collections</strong> and <strong>60-day Prayer Times</strong>. Connect a Proxy URL or GitHub Token in <strong>Data Source</strong> to also download all 114 Surahs, Raw Tafsirs, and 310 Seerah events.
                </div>
              )}

              <label
                className="flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs cursor-pointer select-none"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                }}
              >
                <input
                  type="checkbox"
                  checked={includeRawTafsirs}
                  disabled={syncing}
                  onChange={(e) => setIncludeRawTafsirs(e.target.checked)}
                  className="accent-[var(--accent)] w-4 h-4 cursor-pointer"
                />
                <span>
                  Include <strong>10-Book Raw Tafsir Archive</strong> (+164 MB)
                  <span className="block text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {includeRawTafsirs
                      ? 'Disables the 15-chapter LRU cap so all 114 verbatim chapters stay pinned offline.'
                      : 'Lighter ~50 MB sync — Raw Tafsirs stay on-demand when online.'}
                  </span>
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-2.5">
                {!syncing ? (
                  <button
                    type="button"
                    onClick={handleDownloadCompleteLibrary}
                    disabled={syncing}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <Download className="w-4 h-4" />
                    Download Complete Offline Library
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleTogglePauseSync}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      {fullSyncSnap?.paused ? (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          Resume
                        </>
                      ) : (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          Pause
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelSync}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                      style={{
                        borderColor: 'var(--border-strong)',
                        color: 'var(--danger)',
                        backgroundColor: 'var(--bg-canvas)',
                      }}
                    >
                      <X className="w-3.5 h-3.5" />
                      Cancel
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleCacheQuickPack}
                  disabled={syncing}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-50"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                    backgroundColor: 'var(--bg-canvas)',
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  Quick Pack (5 Key Surahs)
                </button>
              </div>
            </div>

            {/* Category Progress Rows */}
            {fullSyncSnap && (
              <div
                className="rounded-xl border p-4 space-y-3 animate-fade-in"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium truncate max-w-xs" style={{ color: 'var(--text-primary)' }}>
                    {fullSyncSnap.paused ? 'Paused' : fullSyncSnap.currentLabel || 'Sync Progress'}
                  </span>
                  <span className="tabular-nums font-medium" style={{ color: 'var(--accent)' }}>
                    {fullSyncSnap.totalDone}/{fullSyncSnap.totalExpected} files · {formatBytes(fullSyncSnap.totalBytes)}
                  </span>
                </div>

                <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-muted)' }}>
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${
                        fullSyncSnap.totalExpected > 0
                          ? Math.min(100, (fullSyncSnap.totalDone / fullSyncSnap.totalExpected) * 100)
                          : 0
                      }%`,
                      backgroundColor: 'var(--accent)',
                    }}
                  />
                </div>

                <div className="divide-y pt-1" style={{ borderColor: 'var(--border-hairline)' }}>
                  {(['quran', 'tafsir', 'seerah', 'hadith', 'prayer'] as const).map((catId) => {
                    const cat = fullSyncSnap.categories[catId];
                    const statusColor =
                      cat.status === 'done'
                        ? 'var(--accent)'
                        : cat.status === 'error'
                        ? 'var(--danger)'
                        : cat.status === 'partial'
                        ? 'var(--text-primary)'
                        : 'var(--text-muted)';
                    const statusText =
                      cat.status === 'done'
                        ? 'Done ✓'
                        : cat.status === 'active'
                        ? 'Syncing…'
                        : cat.status === 'skipped'
                        ? 'Skipped'
                        : cat.status === 'partial'
                        ? `Partial (${cat.failedCount} failed)`
                        : cat.status === 'error'
                        ? 'Failed'
                        : cat.status === 'cancelled'
                        ? 'Cancelled'
                        : 'Queued';
                    return (
                      <div key={catId} className="py-2 flex items-center justify-between gap-3 text-[11.5px]">
                        <div className="min-w-0">
                          <p className="font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                            {cat.label}
                          </p>
                          <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                            {cat.detail}
                          </p>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <p className="font-semibold" style={{ color: statusColor }}>
                            {statusText}
                          </p>
                          <p className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                            {cat.total > 0 ? `${cat.done}/${cat.total}` : '—'}
                            {cat.bytes > 0 ? ` · ${formatBytes(cat.bytes)}` : ''}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {syncProgress && !fullSyncSnap && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  <span className="truncate max-w-xs">{syncProgress.file}</span>
                  <span>
                    {syncProgress.done}/{syncProgress.total}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-muted)' }}>
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${syncProgress.total ? (syncProgress.done / syncProgress.total) * 100 : 0}%`,
                      backgroundColor: 'var(--accent)',
                    }}
                  />
                </div>
              </div>
            )}

            {syncNotice && (
              <p
                className="text-xs leading-relaxed"
                style={{ color: syncIsError ? 'var(--danger)' : 'var(--accent)' }}
                role={syncIsError ? 'alert' : 'status'}
              >
                {syncNotice}
              </p>
            )}

            <div className="pt-4 border-t flex flex-wrap items-center justify-between gap-4" style={{ borderColor: 'var(--border-hairline)' }}>
              <div>
                <label className="block text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                  Release Tag Picker / Rollback
                </label>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Pin a specific <code className="text-[10px]">data-*</code> or <code className="text-[10px]">app-*</code> tag to stay on or roll back to.
                </p>
              </div>
              <select
                value={settings.pinned_release_tag}
                onChange={(e) => onUpdateSettings({ pinned_release_tag: e.target.value })}
                className="rounded-lg border px-3 py-2 text-xs outline-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="latest">Latest (Default)</option>
                {releases.map((rel) => (
                  <option key={rel.tag_name} value={rel.tag_name}>
                    {rel.tag_name} ({rel.kind})
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-4 border-t flex flex-wrap items-center justify-between gap-4" style={{ borderColor: 'var(--border-hairline)' }}>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {isFullOfflineArchiveActive()
                  ? `Full Offline Tafsir Archive pinned (${cacheStats.raw_tafsir_count}/114 chapters — LRU disabled).`
                  : `Raw tafsir LRU cache currently holds ${cacheStats.raw_tafsir_count} chapter(s).`}
              </div>
              <button
                type="button"
                onClick={handleClearCache}
                className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline cursor-pointer"
                style={{ color: 'var(--danger)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Content Cache Only
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Extensible Resources */}
      {tab === 'resources' && (
        <div className="space-y-5 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Resource Packs
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Dynamically loaded from <code className="text-[11px]">registry.json</code>. Plug in future Tafsirs, Audio, Flashcards, or Hadith packs without app changes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCustomForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Custom Pack
            </button>
          </div>

          {showCustomForm && (
            <form
              onSubmit={handleAddCustomResource}
              className="rounded-xl border p-5 space-y-3.5 animate-fade-in"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
            >
              <h3 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Add Custom Resource Pack URL / Repo
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Pack Name (e.g. Arabic Root Flashcards)"
                  className="rounded-lg border px-3 py-2 text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
                <select
                  value={customType}
                  onChange={(e) => setCustomType(e.target.value as ResourcePack['type'])}
                  className="rounded-lg border px-3 py-2 text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                >
                  <option value="tafsir">Tafsir Pack</option>
                  <option value="audio">Audio Reciter Pack</option>
                  <option value="vocabulary">Vocabulary / Roots</option>
                  <option value="hadith">Hadith Links</option>
                  <option value="custom">Other / Custom</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="https://github.com/owner/pack-repo or manifest JSON URL"
                className="w-full rounded-lg border px-3 py-2 text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={customLang}
                  onChange={(e) => setCustomLang(e.target.value)}
                  placeholder="Languages (e.g. ar / en)"
                  className="rounded-lg border px-3 py-2 text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
                <input
                  type="text"
                  value={customLicense}
                  onChange={(e) => setCustomLicense(e.target.value)}
                  placeholder="License note"
                  className="rounded-lg border px-3 py-2 text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCustomForm(false)}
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
                  Save Pack
                </button>
              </div>
            </form>
          )}

          <div className="divide-y rounded-xl border" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
            {allResources.map((pack) => {
              const enabled = pack.required || settings.enabled_resources.includes(pack.id);
              return (
                <div key={pack.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {pack.name}
                      </h3>
                      {pack.required && (
                        <span className="text-[11px]" style={{ color: 'var(--accent)' }}>
                          Core
                        </span>
                      )}
                    </div>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {pack.description}
                    </p>
                    <p className="text-[11px] mt-2 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {pack.language}
                      {pack.size_mb > 0 ? ` · ~${pack.size_mb} MB` : ''}
                      {` · ${pack.license}`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {pack.is_custom && (
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomResource(pack.id)}
                        className="p-1.5 opacity-60 hover:opacity-100 cursor-pointer"
                        style={{ color: 'var(--danger)' }}
                        aria-label="Remove custom pack"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={pack.required}
                      onClick={() => handleToggleResource(pack.id)}
                      className="px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      style={{
                        backgroundColor: enabled ? 'var(--accent-soft)' : 'transparent',
                        borderColor: enabled ? 'var(--accent)' : 'var(--border-hairline)',
                        color: enabled ? 'var(--accent)' : 'var(--text-muted)',
                      }}
                    >
                      {enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: Backup & Privacy */}
      {tab === 'backup' && (
        <div className="space-y-6 animate-fade-in">
          <div
            className="rounded-xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
              <div>
                <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Isolated User State Guarantee
                </h2>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  All bookmarks, personal reflection notes, reading streak, last-read verse, themes, font sizes, and resource preferences live in a dedicated <code className="text-[11px]">user_state</code> IndexedDB store. Content updates and cache clears only touch <code className="text-[11px]">content_cache</code>.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t flex flex-wrap gap-3" style={{ borderColor: 'var(--border-hairline)' }}>
              <button
                type="button"
                onClick={() => {
                  triggerJsonBackupDownload(userStateSnapshot);
                  setBackupNotice('JSON backup downloaded. Your GitHub token is intentionally excluded for security.');
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                <Download className="w-4 h-4" />
                Export JSON Backup
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-medium cursor-pointer"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              >
                <Upload className="w-4 h-4" />
                Import JSON Backup
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>

            {backupNotice && (
              <p className="text-xs leading-relaxed" style={{ color: 'var(--accent)' }}>
                {backupNotice}
              </p>
            )}
          </div>

          {/* Separate Optional Full Content Cache Snapshot (Dev Time-Saver) */}
          <div
            className="rounded-xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-start gap-3">
              <HardDrive className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
              <div>
                <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Cached Content Snapshot (Optional)
                </h2>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Keep your study backup separate from downloaded chapters. Export or restore the <code className="text-[11px]">content_cache</code> IndexedDB store in one click if a preview environment resets browser storage.
                </p>
                <p className="text-[11px] mt-1.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  Currently cached: {cacheStats.item_count} entries ({formatBytes(cacheStats.total_bytes)}) · Raw tafsir LRU: {cacheStats.raw_tafsir_count} chapter(s)
                </p>
              </div>
            </div>

            <div className="pt-4 border-t flex flex-wrap gap-3" style={{ borderColor: 'var(--border-hairline)' }}>
              <button
                type="button"
                disabled={cacheBusy}
                onClick={handleExportCacheSnapshot}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-50"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              >
                <Download className="w-4 h-4" />
                Export Cached Content
              </button>

              <button
                type="button"
                disabled={cacheBusy}
                onClick={() => cacheFileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-50"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              >
                <Upload className="w-4 h-4" />
                Import Cached Content
              </button>
              <input
                ref={cacheFileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportCacheSnapshot}
                className="hidden"
              />
            </div>

            {cacheNotice && (
              <p
                className="text-xs leading-relaxed"
                style={{ color: cacheNoticeIsError ? 'var(--danger)' : 'var(--accent)' }}
                role={cacheNoticeIsError ? 'alert' : 'status'}
              >
                {cacheNotice}
              </p>
            )}
          </div>

          <div className="text-xs leading-relaxed px-1 space-y-1.5" style={{ color: 'var(--text-muted)' }}>
            <p className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--text-secondary)' }}>
              <Database className="w-3.5 h-3.5" />
              Current Backup Summary
            </p>
            <p className="tabular-nums">
              {userStateSnapshot.bookmarks.length} bookmarks ·{' '}
              {(userStateSnapshot.bookmark_folders || []).length} folders ·{' '}
              {userStateSnapshot.notes.length} reflections ·{' '}
              {(userStateSnapshot.seerah_progress?.completed_episodes || []).length} Seerah episodes ·{' '}
              {userStateSnapshot.streak.current_days}-day streak · Last read{' '}
              {userStateSnapshot.last_read.surah_number}:{userStateSnapshot.last_read.ayah_number}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
