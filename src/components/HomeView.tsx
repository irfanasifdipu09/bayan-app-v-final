import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Crosshair,
  Loader2,
  MapPin,
  Pin,
  RefreshCw,
  ScrollText,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  AppSurahData,
  LastReadState,
  PrayerMonthCache,
  PrayerSettings,
  QuranReadMode,
  SeerahEvent,
  SeerahTimelinePayload,
  SurahIndexPayload,
} from '../types/schema';
import {
  DEFAULT_PRAYER_SETTINGS,
  PRAYER_METHODS,
  PRAYER_SLOTS,
  PRESET_CITIES,
  computePrayerWindow,
  formatTime12h,
  getIslamicMilestone,
  getTimeAwareGreeting,
  loadPrayerMonth,
  loadTodayTimingsLive,
  resolveAdjustedHijri,
  toArabicDigits,
} from '../services/prayerService';
import { loadAllCachedSurahs, loadSeerahTimeline, loadSurah } from '../services/dataSource';
import { loadDailyHadith } from '../services/hadithService';
import { getOfflineReadinessStatus, type OfflineReadinessStatus } from '../services/offlineSync';
import { resolveDigestForAyah } from '../utils/study';
import { OrnamentDivider } from './OrnamentDivider';
import { OfflineReadinessBadge } from './OfflineReadinessBadge';

interface HomeViewProps {
  settings: AppSettings;
  lastRead: LastReadState;
  surahIndex: SurahIndexPayload;
  currentSurah: AppSurahData | null;
  seerahTimeline: SeerahTimelinePayload;
  onUpdatePrayerSettings: (patch: Partial<PrayerSettings>) => void;
  onOpenQuran: (surahNumber: number, ayahNumber: number, mode: QuranReadMode) => void;
  onOpenSeerah: (eventId?: string | null) => void;
  onOpenHadith: (collectionId?: string) => void;
  onOpenSettings: (tab?: 'reading' | 'source' | 'updates' | 'resources' | 'backup') => void;
}

type MomentTab = 'ayah' | 'seerah' | 'hadith';

function getDayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

export const HomeView: React.FC<HomeViewProps> = ({
  settings,
  lastRead,
  surahIndex,
  currentSurah,
  seerahTimeline,
  onUpdatePrayerSettings,
  onOpenQuran,
  onOpenSeerah,
  onOpenHadith,
  onOpenSettings,
}) => {
  const prayerCfg = useMemo<PrayerSettings>(
    () => ({ ...DEFAULT_PRAYER_SETTINGS, ...(settings.prayer || {}) }),
    [settings.prayer]
  );

  const [now, setNow] = useState<Date>(() => new Date());
  const [monthData, setMonthData] = useState<PrayerMonthCache | null>(null);
  const [prayerFromCache, setPrayerFromCache] = useState(false);
  const [prayerLoading, setPrayerLoading] = useState(true);
  const [prayerError, setPrayerError] = useState<string | null>(null);

  const [locPopoverOpen, setLocPopoverOpen] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [customCity, setCustomCity] = useState(prayerCfg.city);
  const [customCountry, setCustomCountry] = useState(prayerCfg.country);
  const locButtonRef = useRef<HTMLButtonElement | null>(null);
  const locPanelRef = useRef<HTMLDivElement | null>(null);
  const [locCoords, setLocCoords] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  }>({ top: 72, left: 12, width: 300, maxHeight: 460 });

  const [momentTab, setMomentTab] = useState<MomentTab>('ayah');
  const [ayahRefreshCount, setAyahRefreshCount] = useState(0);
  const [ayahRefreshing, setAyahRefreshing] = useState(false);
  const [customFeaturedAyah, setCustomFeaturedAyah] = useState<{
    surahNumber: number;
    surahName: string;
    ayahNumber: number;
    verseKey: string;
    arabic: string;
    translationEn: string;
    headline?: string;
  } | null>(null);

  const [seerahRefreshCount, setSeerahRefreshCount] = useState(0);
  const [seerahRefreshing, setSeerahRefreshing] = useState(false);
  const [extraSeerahEvents, setExtraSeerahEvents] = useState<SeerahEvent[] | null>(null);

  const [hadithRefreshCount, setHadithRefreshCount] = useState(0);
  const [hadithRefreshing, setHadithRefreshing] = useState(false);
  const [dailyHadith, setDailyHadith] = useState<{
    collectionId: string;
    collectionTitle: string;
    hadithNumber: number;
    arabicText: string;
    englishText: string;
    bengaliText: string;
    grade: string;
  } | null>(null);
  const [offlineStatus, setOfflineStatus] = useState<OfflineReadinessStatus | null>(null);

  useEffect(() => {
    let active = true;
    getOfflineReadinessStatus(settings)
      .then((res) => {
        if (active) setOfflineStatus(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [
    settings,
    settings.data_source_mode,
    settings.proxy_url,
    settings.github_owner,
    settings.github_repo,
    settings.pinned_release_tag,
    monthData,
  ]);

  const isAllOfflineDownloaded = useMemo(() => {
    if (!offlineStatus) return false;
    return (
      offlineStatus.isFullyReady ||
      (offlineStatus.isCoreReady &&
        offlineStatus.hadithCount >= 9 &&
        offlineStatus.prayerMonthsCount >= 1 &&
        !offlineStatus.fullTafsirMode)
    );
  }, [offlineStatus]);

  const arabicFontClass =
    settings.arabic_font === 'scheherazade' ? 'font-arabic-scheherazade' : 'font-arabic-amiri';

  // Live 1-second clock tick for smooth countdown
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Measure safe viewport coordinates for Location Popover across phones & tablets
  useLayoutEffect(() => {
    if (!locPopoverOpen) return;
    const margin = 12;
    const updatePosition = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const rect = locButtonRef.current?.getBoundingClientRect();
      const top = rect ? Math.max(margin, rect.bottom + 8) : 72;
      const maxHeight = Math.max(220, vh - top - margin);

      if (vw < 640) {
        setLocCoords({
          top,
          left: margin,
          width: Math.max(240, vw - margin * 2),
          maxHeight,
        });
      } else {
        const width = Math.min(320, vw - margin * 2);
        const preferredLeft = rect ? rect.right - width : vw - width - margin;
        const left = Math.max(margin, Math.min(preferredLeft, vw - width - margin));
        setLocCoords({ top, left, width, maxHeight });
      }
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, [locPopoverOpen]);

  // Dismiss location picker on outside click or Escape
  useEffect(() => {
    if (!locPopoverOpen) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (locButtonRef.current && target && locButtonRef.current.contains(target)) return;
      if (locPanelRef.current && target && locPanelRef.current.contains(target)) return;
      setLocPopoverOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLocPopoverOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [locPopoverOpen]);

  const fetchPrayerCalendar = useCallback(
    async (forceRefresh = false) => {
      setPrayerLoading(true);
      setPrayerError(null);
      const d = new Date();
      try {
        const res = await loadPrayerMonth(prayerCfg, d.getFullYear(), d.getMonth() + 1, forceRefresh);
        setMonthData(res.data);
        setPrayerFromCache(res.fromCache);
      } catch (err) {
        // Try single-day live endpoint as backup
        try {
          const single = await loadTodayTimingsLive(prayerCfg);
          setMonthData({
            cacheKey: 'live-single',
            year: single.gregorianYear,
            month: single.gregorianMonth,
            label: prayerCfg.use_gps
              ? 'Current Location (GPS)'
              : `${prayerCfg.city}, ${prayerCfg.country}`,
            fetchedAt: Date.now(),
            days: [single],
          });
          setPrayerFromCache(false);
        } catch {
          setPrayerError(
            err instanceof Error ? err.message : 'Unable to reach prayer times service.'
          );
        }
      } finally {
        setPrayerLoading(false);
      }
    },
    [prayerCfg]
  );

  useEffect(() => {
    fetchPrayerCalendar(false);
  }, [fetchPrayerCalendar]);

  // Daily Sahih Hadith (loaded independently so refreshing Hadith never changes Ayah or Seerah)
  const daySeed = useMemo(() => getDayOfYear(now), [now.getDate(), now.getMonth(), now.getFullYear()]);
  useEffect(() => {
    let active = true;
    if (hadithRefreshCount > 0) setHadithRefreshing(true);
    loadDailyHadith(daySeed + hadithRefreshCount * 23)
      .then((h) => {
        if (active) setDailyHadith(h);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setHadithRefreshing(false);
      });
    return () => {
      active = false;
    };
  }, [daySeed, hadithRefreshCount]);

  // Resolve today's day record from cached monthly calendar
  const todayIdx = useMemo(() => {
    if (!monthData?.days?.length) return -1;
    const gDay = now.getDate();
    const gMonth = now.getMonth() + 1;
    const found = monthData.days.findIndex(
      (d) => d.gregorianDay === gDay && d.gregorianMonth === gMonth
    );
    return found >= 0 ? found : 0;
  }, [monthData, now.getDate(), now.getMonth()]);

  const todayRecord = todayIdx >= 0 && monthData ? monthData.days[todayIdx] : null;
  const tomorrowRecord =
    todayIdx >= 0 && monthData && monthData.days[todayIdx + 1]
      ? monthData.days[todayIdx + 1]
      : null;

  const yesterdayRecord =
    todayIdx > 0 && monthData && monthData.days[todayIdx - 1]
      ? monthData.days[todayIdx - 1]
      : null;

  const adjustedHijri = useMemo(
    () =>
      monthData && todayIdx >= 0
        ? resolveAdjustedHijri(monthData.days, todayIdx, prayerCfg.hijri_offset)
        : null,
    [monthData, todayIdx, prayerCfg.hijri_offset]
  );

  const milestone = useMemo(() => getIslamicMilestone(adjustedHijri), [adjustedHijri]);

  const prayerWindow = useMemo(() => {
    if (!todayRecord) return null;
    return computePrayerWindow(
      todayRecord.timings,
      now,
      tomorrowRecord?.timings.Fajr,
      yesterdayRecord?.timings.Isha
    );
  }, [todayRecord, tomorrowRecord, yesterdayRecord, now]);

  const currentPrayer = prayerWindow?.current || null;
  const nextPrayer = prayerWindow?.next || null;

  const greeting = useMemo(() => getTimeAwareGreeting(now), [now.getHours()]);
  const isFriday = now.getDay() === 5;

  const gregorianFormatted = useMemo(
    () =>
      now.toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    [now.getDate(), now.getMonth(), now.getFullYear()]
  );

  const methodShort =
    PRAYER_METHODS.find((m) => m.id === prayerCfg.method)?.short || `Method ${prayerCfg.method}`;
  const schoolShort = prayerCfg.school === 1 ? 'Hanafi' : 'Standard';

  const handleUseGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('Geolocation is not supported in this browser.');
      return;
    }
    setGpsBusy(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsBusy(false);
        onUpdatePrayerSettings({
          use_gps: true,
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
        });
        setLocPopoverOpen(false);
      },
      () => {
        setGpsBusy(false);
        setGpsError('Location permission denied. Choose a city below.');
      },
      { timeout: 10000, maximumAge: 600000 }
    );
  };

  // Resume metadata
  const lastSurahEntry = useMemo(
    () =>
      Array.isArray(surahIndex?.surahs)
        ? surahIndex.surahs.find((s) => s.surah_number === lastRead.surah_number)
        : undefined,
    [surahIndex, lastRead.surah_number]
  );

  const lastReadingAyahForSurah =
    lastRead.reading_positions?.[String(lastRead.surah_number)] || lastRead.ayah_number || 1;

  // Default Featured Ayah (overridden independently when user refreshes Featured Ayah)
  const defaultFeaturedAyah = useMemo(() => {
    const verses = Array.isArray(currentSurah?.verses) ? currentSurah.verses : [];
    if (!currentSurah || verses.length === 0) return null;
    const picked = verses[daySeed % verses.length];
    const resolved = resolveDigestForAyah(currentSurah, picked);
    return {
      surahNumber: currentSurah.surah_number,
      surahName: currentSurah.name_en,
      ayahNumber: picked.ayah_number,
      verseKey: picked.verse_key,
      arabic: picked.arabic_uthmani ?? picked.arabic ?? picked.text_uthmani ?? '',
      translationEn: picked.translation_en,
      headline: resolved.digest.headline,
    };
  }, [currentSurah, daySeed]);

  const featuredAyah = customFeaturedAyah || defaultFeaturedAyah;

  const handleRefreshAyah = async () => {
    if (ayahRefreshing) return;
    const nextCount = ayahRefreshCount + 1;
    setAyahRefreshCount(nextCount);
    setAyahRefreshing(true);
    const currentKey = featuredAyah?.verseKey;

    try {
      const toFeatured = (surahData: AppSurahData, seedNum: number) => {
        const vs = Array.isArray(surahData.verses) ? surahData.verses : [];
        if (vs.length === 0) return null;
        let idx = Math.abs(seedNum) % vs.length;
        if (vs.length > 1 && vs[idx].verse_key === currentKey) {
          idx = (idx + 1) % vs.length;
        }
        const picked = vs[idx];
        const resolved = resolveDigestForAyah(surahData, picked);
        return {
          surahNumber: surahData.surah_number,
          surahName: surahData.name_en,
          ayahNumber: picked.ayah_number,
          verseKey: picked.verse_key,
          arabic: picked.arabic_uthmani ?? picked.arabic ?? picked.text_uthmani ?? '',
          translationEn: picked.translation_en,
          headline: resolved.digest.headline,
        };
      };

      const indexList = Array.isArray(surahIndex?.surahs) ? surahIndex.surahs : [];
      if (indexList.length > 1) {
        const targetMeta =
          indexList[Math.abs(daySeed * 3 + nextCount * 17) % indexList.length];
        if (targetMeta) {
          const loaded = await loadSurah(targetMeta.surah_number, settings).catch(() => null);
          if (loaded?.data?.verses?.length) {
            const candidate = toFeatured(loaded.data, daySeed + nextCount * 7);
            if (candidate) {
              setCustomFeaturedAyah(candidate);
              return;
            }
          }
        }
      }

      const cachedList = await loadAllCachedSurahs(settings).catch(() => []);
      if (cachedList.length > 0) {
        const poolSurah = cachedList[Math.abs(daySeed + nextCount * 5) % cachedList.length];
        const candidate = toFeatured(poolSurah, daySeed + nextCount * 11);
        if (candidate) {
          setCustomFeaturedAyah(candidate);
          return;
        }
      }

      if (currentSurah?.verses?.length) {
        const candidate = toFeatured(currentSurah, daySeed + nextCount);
        if (candidate) setCustomFeaturedAyah(candidate);
      }
    } finally {
      setAyahRefreshing(false);
    }
  };

  // Featured Seerah Moment (refreshing Seerah only cycles Seerah)
  const seerahEventsPool = useMemo(() => {
    if (extraSeerahEvents && extraSeerahEvents.length > 0) return extraSeerahEvents;
    return Array.isArray(seerahTimeline?.events) ? seerahTimeline.events : [];
  }, [extraSeerahEvents, seerahTimeline]);

  const featuredSeerah = useMemo(() => {
    if (seerahEventsPool.length === 0) return null;
    const idx = Math.abs(daySeed + seerahRefreshCount * 17) % seerahEventsPool.length;
    return seerahEventsPool[idx];
  }, [seerahEventsPool, daySeed, seerahRefreshCount]);

  const handleRefreshSeerah = async () => {
    if (seerahRefreshing) return;
    setSeerahRefreshCount((c) => c + 1);
    if (seerahEventsPool.length <= 12) {
      setSeerahRefreshing(true);
      try {
        const res = await loadSeerahTimeline(settings);
        if (res.timeline?.events?.length > seerahEventsPool.length) {
          setExtraSeerahEvents(res.timeline.events);
        }
      } catch {
        // Ignore gracefully offline
      } finally {
        setSeerahRefreshing(false);
      }
    }
  };

  const handleRefreshHadith = () => {
    if (hadithRefreshing) return;
    setHadithRefreshCount((c) => c + 1);
  };

  const locationDisplay = prayerCfg.use_gps
    ? 'Current Location (GPS)'
    : `${prayerCfg.city}, ${prayerCfg.country}`;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 sm:pt-6 pb-28 md:pb-20 space-y-6 animate-fade-in">
      {/* 1. TOP GREETING & DUAL CALENDAR BAR */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3.5 sm:gap-4">
          <div className="min-w-0 flex-1">
            <p
              dir="rtl"
              lang="ar"
              className={`${arabicFontClass} text-left text-3xl sm:text-4xl leading-[1.55] mb-0.5`}
              style={{ color: 'var(--accent)' }}
            >
              {greeting.arabic}
            </p>
            <h1
              className="font-editorial text-2xl sm:text-3xl font-medium tracking-tight leading-snug"
              style={{ color: 'var(--text-primary)' }}
            >
              {greeting.headline}
            </h1>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              {greeting.sub}
            </p>
            {offlineStatus && !isAllOfflineDownloaded && (
              <div className="mt-2.5">
                <OfflineReadinessBadge
                  status={offlineStatus}
                  compact
                  onClick={() => onOpenSettings('updates')}
                />
              </div>
            )}
          </div>

          {/* Location Pill + Portal Popover */}
          <div className="relative shrink-0 self-start">
            <button
              ref={locButtonRef}
              type="button"
              onClick={() => {
                setCustomCity(prayerCfg.city);
                setCustomCountry(prayerCfg.country);
                setGpsError(null);
                setLocPopoverOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-medium transition-colors cursor-pointer hover:opacity-85 max-w-full"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
              aria-expanded={locPopoverOpen}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="truncate max-w-[200px] sm:max-w-[180px]">{locationDisplay}</span>
            </button>

            {locPopoverOpen &&
              typeof document !== 'undefined' &&
              createPortal(
                <div
                  ref={locPanelRef}
                  role="dialog"
                  aria-label="Prayer Location"
                  className="fixed rounded-2xl border p-4 shadow-xl z-50 animate-fade-in overflow-y-auto"
                  style={{
                    top: `${locCoords.top}px`,
                    left: `${locCoords.left}px`,
                    width: `${locCoords.width}px`,
                    maxHeight: `${locCoords.maxHeight}px`,
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Prayer Location
                  </p>
                  <button
                    type="button"
                    onClick={() => setLocPopoverOpen(false)}
                    className="p-1 opacity-65 hover:opacity-100 cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Close location menu"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleUseGps}
                  disabled={gpsBusy}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer mb-3 disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  {gpsBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Crosshair className="w-3.5 h-3.5" />
                  )}
                  <span>{gpsBusy ? 'Detecting location…' : 'Use GPS Location'}</span>
                </button>

                {gpsError && (
                  <p className="text-[11px] mb-2.5" style={{ color: 'var(--danger)' }}>
                    {gpsError}
                  </p>
                )}

                <div className="mb-3">
                  <p
                    className="text-[10.5px] font-semibold uppercase tracking-wider mb-1.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Bangladesh Districts
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_CITIES.filter((c) => c.group === 'Bangladesh').map((c) => {
                      const active =
                        !prayerCfg.use_gps &&
                        prayerCfg.city.toLowerCase() === c.city.toLowerCase();
                      return (
                        <button
                          key={c.city}
                          type="button"
                          onClick={() => {
                            onUpdatePrayerSettings({
                              city: c.city,
                              country: c.country,
                              use_gps: false,
                            });
                            setLocPopoverOpen(false);
                          }}
                          className="px-2.5 py-1 rounded-full text-[11px] border cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                            color: active ? 'var(--accent)' : 'var(--text-secondary)',
                          }}
                        >
                          {c.city}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!customCity.trim() || !customCountry.trim()) return;
                    onUpdatePrayerSettings({
                      city: customCity.trim(),
                      country: customCountry.trim(),
                      use_gps: false,
                    });
                    setLocPopoverOpen(false);
                  }}
                  className="pt-2.5 border-t space-y-2"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <p
                    className="text-[10.5px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Other City
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={customCity}
                      onChange={(e) => setCustomCity(e.target.value)}
                      placeholder="City"
                      className="rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <input
                      type="text"
                      value={customCountry}
                      onChange={(e) => setCustomCountry(e.target.value)}
                      placeholder="Country"
                      className="rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-1.5 rounded-lg border text-xs font-medium cursor-pointer hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    Set City
                  </button>
                </form>
              </div>,
              document.body
            )}
          </div>
        </div>

        {/* Dual Calendar Strip (Gregorian + Hijri + Moon-Sighting Offset) */}
        <div
          className="rounded-2xl border px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <Calendar className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" style={{ color: 'var(--accent)' }} />
            <div className="min-w-0">
              {adjustedHijri ? (
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <span
                    className="font-editorial text-sm sm:text-base font-semibold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {adjustedHijri.day} {adjustedHijri.month.en} {adjustedHijri.year} AH
                  </span>
                  <span
                    dir="rtl"
                    lang="ar"
                    className={`${arabicFontClass} text-base sm:text-lg leading-none`}
                    style={{ color: 'var(--accent)' }}
                  >
                    {toArabicDigits(adjustedHijri.day)} {adjustedHijri.month.ar}{' '}
                    {toArabicDigits(adjustedHijri.year)}
                  </span>
                </div>
              ) : (
                <span className="font-editorial text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Hijri calendar syncing…
                </span>
              )}
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {gregorianFormatted}
              </p>
            </div>
          </div>

          {/* Moon-Sighting Offset Control (-1 | 0 | +1 day) */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[10.5px] font-medium" style={{ color: 'var(--text-muted)' }}>
              Moon offset
            </span>
            <div
              className="inline-flex items-center p-0.5 rounded-lg border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
              role="group"
              aria-label="Hijri moon-sighting offset"
            >
              {([-1, 0, 1] as const).map((val) => {
                const active = prayerCfg.hijri_offset === val;
                const label = val > 0 ? `+${val}` : String(val);
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onUpdatePrayerSettings({ hijri_offset: val })}
                    className="px-2 py-1 rounded-md text-[11px] font-semibold tabular-nums cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                      color: active ? 'var(--accent)' : 'var(--text-muted)',
                      boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                    }}
                    aria-pressed={active}
                    title={`Shift Hijri date by ${label} day`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Relevant Islamic Milestone Line */}
        {milestone && (
          <div
            className="rounded-xl border px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
            style={{
              backgroundColor:
                milestone.tone === 'accent' ? 'var(--accent-soft)' : 'var(--bg-surface)',
              borderColor:
                milestone.tone === 'accent' ? 'var(--accent)' : 'var(--border-hairline)',
              color: milestone.tone === 'accent' ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="font-semibold shrink-0">{milestone.label}</span>
              <span aria-hidden="true" className="opacity-50 hidden sm:inline">
                ·
              </span>
              <span className="truncate opacity-85 hidden sm:inline">{milestone.note}</span>
            </div>
          </div>
        )}
      </section>

      {/* 2. PRAYER TIMES & LIVE NEXT-PRAYER COUNTDOWN CARD */}
      <section
        className="rounded-2xl border p-5 sm:p-6 shadow-[0_2px_20px_rgba(28,25,23,0.03)]"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {prayerLoading && !todayRecord ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2.5">
            <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent)' }} />
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Loading prayer schedule for {locationDisplay}…
            </p>
          </div>
        ) : prayerError && !todayRecord ? (
          <div className="py-8 text-center space-y-3">
            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              Prayer times unavailable right now
            </p>
            <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--text-muted)' }}>
              {prayerError}
            </p>
            <button
              type="button"
              onClick={() => fetchPrayerCalendar(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        ) : todayRecord && currentPrayer && nextPrayer ? (
          <>
            {/* Calm Current + Next Prayer Hero Strip */}
            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 pb-5 border-b"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {/* Current Prayer */}
              <div className="sm:pr-6 sm:border-r" style={{ borderColor: 'var(--border-hairline)' }}>
                <p
                  className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span
                    className="inline-block w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--accent)' }}
                    aria-hidden="true"
                  />
                  <span>
                    {currentPrayer.key === 'Sunrise'
                      ? 'Current Time · After Sunrise'
                      : 'Current Prayer'}
                  </span>
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <span
                    className="font-editorial text-2xl sm:text-3xl font-medium"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {currentPrayer.label}
                  </span>
                  <span
                    className="text-xs sm:text-sm tabular-nums"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    since {currentPrayer.time12h}
                    {currentPrayer.isYesterday ? ' (prev.)' : ''}
                  </span>
                </div>
              </div>

              {/* Next Prayer */}
              <div className="flex flex-col sm:items-end">
                <p
                  className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <Clock className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>{nextPrayer.isTomorrow ? 'Next Prayer (Tomorrow)' : 'Next Prayer'}</span>
                </p>
                <div className="mt-1 flex flex-wrap sm:justify-end items-baseline gap-x-2.5 gap-y-0.5">
                  <span
                    className="font-editorial text-2xl sm:text-3xl font-medium"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {nextPrayer.label}
                  </span>
                  <span
                    className="font-editorial text-lg sm:text-xl tabular-nums"
                    style={{ color: 'var(--accent)' }}
                  >
                    in {nextPrayer.countdownText}
                  </span>
                </div>
                <div
                  className="mt-1 flex flex-wrap items-center gap-2 text-[11px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span className="font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {nextPrayer.time12h}
                  </span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenSettings('reading')}
                    className="hover:underline cursor-pointer"
                  >
                    {methodShort} · {schoolShort}
                  </button>
                  <span aria-hidden="true">·</span>
                  <span>{prayerFromCache ? 'Offline cache' : 'Live'}</span>
                  <button
                    type="button"
                    onClick={() => fetchPrayerCalendar(true)}
                    className="p-0.5 hover:opacity-80 cursor-pointer"
                    title="Refresh monthly schedule"
                    aria-label="Refresh prayer times"
                  >
                    <RefreshCw className={`w-3 h-3 ${prayerLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>
            </div>

            {/* Horizontal Row of 5 Prayers + Sunrise */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-5">
              {PRAYER_SLOTS.map((slot) => {
                const isCurrent = currentPrayer.key === slot.key && !currentPrayer.isYesterday;
                const isNext = nextPrayer.key === slot.key;
                const formatted = formatTime12h(todayRecord.timings[slot.key]);
                return (
                  <div
                    key={slot.key}
                    className="rounded-xl px-2.5 py-2.5 text-center transition-colors border flex flex-col justify-center"
                    style={{
                      backgroundColor: isCurrent
                        ? 'var(--accent-soft)'
                        : isNext
                        ? 'color-mix(in srgb, var(--accent-soft) 45%, var(--bg-surface))'
                        : 'var(--bg-surface)',
                      borderColor: isCurrent
                        ? 'var(--accent)'
                        : isNext
                        ? 'color-mix(in srgb, var(--accent) 45%, var(--border-hairline))'
                        : 'transparent',
                    }}
                  >
                    <p
                      className="text-[11px] font-medium flex items-center justify-center gap-1"
                      style={{
                        color:
                          isCurrent || isNext
                            ? 'var(--accent)'
                            : slot.isFard
                            ? 'var(--text-secondary)'
                            : 'var(--text-muted)',
                      }}
                    >
                      <span>{slot.label}</span>
                    </p>
                    <p
                      className="mt-1 text-xs sm:text-[13px] font-semibold tabular-nums whitespace-nowrap"
                      style={{
                        color: isCurrent || isNext ? 'var(--accent)' : 'var(--text-primary)',
                      }}
                    >
                      {formatted.replace(' AM', 'a').replace(' PM', 'p')}
                    </p>
                    <p
                      className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-wide h-3 leading-none"
                      style={{
                        color: isCurrent || isNext ? 'var(--accent)' : 'transparent',
                      }}
                      aria-hidden={!isCurrent && !isNext}
                    >
                      {isCurrent ? 'Now' : isNext ? (nextPrayer.isTomorrow ? 'Next · Tom.' : 'Next') : '·'}
                    </p>
                  </div>
                );
              })}
            </div>
          </>
        ) : null}
      </section>

      {/* 3. CONTINUE YOUR JOURNEY (Quick Resume Cards) */}
      <section className="space-y-3">
        <h2
          className="text-[11px] font-semibold uppercase tracking-wider px-0.5"
          style={{ color: 'var(--text-muted)' }}
        >
          Continue Your Journey
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Al-Quran Resume Card */}
          <article
            className="rounded-2xl border p-5 flex flex-col justify-between gap-4"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--accent)' }}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Al-Quran
                </span>
                <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {lastRead.surah_number}:{lastReadingAyahForSurah}
                </span>
              </div>
              <p
                className="font-editorial text-xl font-medium mt-2 leading-snug"
                style={{ color: 'var(--text-primary)' }}
              >
                {lastSurahEntry?.name_en || `Surah ${lastRead.surah_number}`}
                {lastSurahEntry?.name_en_translation && (
                  <span className="font-normal italic text-base" style={{ color: 'var(--text-muted)' }}>
                    {' '}
                    · {lastSurahEntry.name_en_translation}
                  </span>
                )}
              </p>

              {/* Pinned Last Read Dedicated Spotlight */}
              {lastRead.pinned && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenQuran(
                      lastRead.pinned!.surah_number,
                      lastRead.pinned!.ayah_number,
                      'flow'
                    )
                  }
                  className="mt-3 w-full rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Pin className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} fill="currentColor" />
                    <span className="text-xs font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                      Pinned: {lastRead.pinned.surah_name || `Surah ${lastRead.pinned.surah_number}`} ·{' '}
                      {lastRead.pinned.surah_number}:{lastRead.pinned.ayah_number}
                    </span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                </button>
              )}

              {/* Quick Surah Chips */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[
                  { num: 18, label: isFriday ? 'Al-Kahf · Friday' : 'Al-Kahf (18)', highlight: isFriday },
                  { num: 67, label: 'Al-Mulk (67)', highlight: false },
                  { num: 1, label: 'Al-Fatihah (1)', highlight: false },
                ].map((chip) => (
                  <button
                    key={chip.num}
                    type="button"
                    onClick={() => onOpenQuran(chip.num, 1, 'flow')}
                    className="px-2.5 py-1 rounded-full border text-[11px] font-medium cursor-pointer transition-colors hover:opacity-85"
                    style={{
                      backgroundColor: chip.highlight ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      borderColor: chip.highlight ? 'var(--accent)' : 'var(--border-hairline)',
                      color: chip.highlight ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  onOpenQuran(lastRead.surah_number, lastReadingAyahForSurah, 'flow')
                }
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                <span>Reading</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenQuran(lastRead.surah_number, lastRead.ayah_number || 1, 'card')
                }
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                Learn
              </button>
            </div>
          </article>

          {/* Seerah Resume Card */}
          <article
            className="rounded-2xl border p-5 flex flex-col justify-between gap-4"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div>
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--accent)' }}
              >
                <Clock className="w-3.5 h-3.5" />
                Seerah · Yasir Qadhi
              </span>
              <p
                className="font-editorial text-xl font-medium mt-2 leading-snug line-clamp-2"
                style={{ color: 'var(--text-primary)' }}
              >
                {lastRead.last_seerah_event_title || 'Begin the Prophetic Biography'}
              </p>
              <p className="text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {lastRead.last_seerah_event_title
                  ? 'Return directly to your last studied episode & segment.'
                  : 'Walk chronologically through Makkah, the Hijrah, and Madinah linked to the Quran.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onOpenSeerah(lastRead.last_seerah_event_id || null)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <span>
                {lastRead.last_seerah_event_title ? 'Continue Episode' : 'Explore Timeline'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>
        </div>
      </section>

      <OrnamentDivider className="my-2" />

      {/* 4. DAILY COMPANION STRIP ("Moment of the Day") */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            className="text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            Moment of the Day
          </h2>
          <div
            className="inline-flex items-center p-0.5 rounded-lg border max-w-full overflow-x-auto"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
            role="tablist"
            aria-label="Moment of the Day"
          >
            {(
              [
                ['ayah', 'Featured Ayah'],
                ['seerah', 'Seerah Moment'],
                ['hadith', 'Sahih Hadith'],
              ] as const
            ).map(([key, label]) => {
              const active = momentTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMomentTab(key)}
                  className="px-2.5 sm:px-3 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap"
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
        </div>

        <article
          className="rounded-2xl border p-4 sm:p-7 transition-colors"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {momentTab === 'ayah' && featuredAyah && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="text-xs font-semibold tabular-nums"
                  style={{ color: 'var(--accent)' }}
                >
                  {featuredAyah.surahName} · {featuredAyah.verseKey}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleRefreshAyah}
                    disabled={ayahRefreshing}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors hover:opacity-85 disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-secondary)',
                    }}
                    aria-label="Refresh Featured Ayah"
                    title="Show another Ayah"
                  >
                    <RefreshCw className={`w-3 h-3 ${ayahRefreshing ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenQuran(featuredAyah.surahNumber, featuredAyah.ayahNumber, 'card')
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    <span>Open in Learn</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {featuredAyah.arabic && (
                <p
                  dir="rtl"
                  lang="ar"
                  className={`${arabicFontClass} text-right sm:text-center text-2xl sm:text-3xl leading-[2]`}
                  style={{ color: 'var(--text-primary)' }}
                >
                  {featuredAyah.arabic}
                </p>
              )}
              {featuredAyah.headline && (
                <p
                  className="font-editorial text-sm sm:text-base font-medium text-center"
                  style={{ color: 'var(--accent)' }}
                >
                  “{featuredAyah.headline}”
                </p>
              )}
              <p
                className="font-editorial text-sm sm:text-base leading-relaxed text-center max-w-2xl mx-auto"
                style={{ color: 'var(--text-secondary)' }}
              >
                {featuredAyah.translationEn}
              </p>
            </div>
          )}

          {momentTab === 'seerah' && featuredSeerah && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                  {featuredSeerah.era_label}
                  {featuredSeerah.date_hijri_approx
                    ? ` · ${featuredSeerah.date_hijri_approx}`
                    : ''}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleRefreshSeerah}
                    disabled={seerahRefreshing}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors hover:opacity-85 disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-secondary)',
                    }}
                    aria-label="Refresh Seerah Moment"
                    title="Show another Seerah Moment"
                  >
                    <RefreshCw className={`w-3 h-3 ${seerahRefreshing ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSeerah(featuredSeerah.event_id)}
                    className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    <span>Read in Seerah</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <h3
                className="font-editorial text-xl sm:text-2xl font-medium leading-snug"
                style={{ color: 'var(--text-primary)' }}
              >
                {featuredSeerah.title}
              </h3>
              <p
                className="font-editorial text-sm sm:text-base leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                {featuredSeerah.summary_en}
              </p>
            </div>
          )}

          {momentTab === 'hadith' && dailyHadith && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ScrollText className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span className="text-xs font-semibold truncate" style={{ color: 'var(--accent)' }}>
                    {dailyHadith.collectionTitle} · #{dailyHadith.hadithNumber}
                  </span>
                  {dailyHadith.grade && (
                    <span
                      className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      {dailyHadith.grade}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleRefreshHadith}
                    disabled={hadithRefreshing}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors hover:opacity-85 disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-secondary)',
                    }}
                    aria-label="Refresh Sahih Hadith"
                    title="Show another Sahih Hadith"
                  >
                    <RefreshCw className={`w-3 h-3 ${hadithRefreshing ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenHadith(dailyHadith.collectionId)}
                    className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer hover:underline shrink-0"
                    style={{ color: 'var(--accent)' }}
                  >
                    <span>Browse Hadith</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {dailyHadith.arabicText && (
                <p
                  dir="rtl"
                  lang="ar"
                  className={`${arabicFontClass} text-right text-xl sm:text-2xl leading-[2]`}
                  style={{ color: 'var(--text-primary)' }}
                >
                  {dailyHadith.arabicText}
                </p>
              )}
              <p
                className="font-editorial text-sm sm:text-base leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                {dailyHadith.englishText}
              </p>
            </div>
          )}
        </article>
      </section>
    </div>
  );
};
