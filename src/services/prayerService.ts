import type {
  PrayerDayRecord,
  PrayerHijriDate,
  PrayerMonthCache,
  PrayerSettings,
  PrayerTimingsMap,
} from '../types/schema';
import { getCachedContent, setCachedContent } from './db';

export const DEFAULT_PRAYER_SETTINGS: PrayerSettings = {
  city: 'Dhaka',
  country: 'Bangladesh',
  use_gps: false,
  method: 1, // University of Islamic Sciences, Karachi (18°/18° — Bangladesh standard)
  school: 1, // Hanafi Asr
  hijri_offset: 0,
};

export interface PresetCity {
  city: string;
  country: string;
  group: 'Bangladesh' | 'Global';
}

export const PRESET_CITIES: PresetCity[] = [
  { city: 'Dhaka', country: 'Bangladesh', group: 'Bangladesh' },
  { city: 'Chattogram', country: 'Bangladesh', group: 'Bangladesh' },
  { city: 'Sylhet', country: 'Bangladesh', group: 'Bangladesh' },
  { city: 'Rajshahi', country: 'Bangladesh', group: 'Bangladesh' },
  { city: 'Khulna', country: 'Bangladesh', group: 'Bangladesh' },
  { city: 'Barishal', country: 'Bangladesh', group: 'Bangladesh' },
  { city: 'Rangpur', country: 'Bangladesh', group: 'Bangladesh' },
  { city: 'Mymensingh', country: 'Bangladesh', group: 'Bangladesh' },
  { city: 'Cumilla', country: 'Bangladesh', group: 'Bangladesh' },
  { city: "Cox's Bazar", country: 'Bangladesh', group: 'Bangladesh' },
  { city: 'Bogura', country: 'Bangladesh', group: 'Bangladesh' },
  { city: 'Gazipur', country: 'Bangladesh', group: 'Bangladesh' },
  { city: 'Makkah', country: 'Saudi Arabia', group: 'Global' },
  { city: 'Madinah', country: 'Saudi Arabia', group: 'Global' },
  { city: 'London', country: 'United Kingdom', group: 'Global' },
  { city: 'New York', country: 'United States', group: 'Global' },
  { city: 'Toronto', country: 'Canada', group: 'Global' },
  { city: 'Kuala Lumpur', country: 'Malaysia', group: 'Global' },
  { city: 'Istanbul', country: 'Turkey', group: 'Global' },
  { city: 'Dubai', country: 'United Arab Emirates', group: 'Global' },
];

export const PRAYER_METHODS: Array<{ id: number; name: string; short: string }> = [
  { id: 1, name: 'University of Islamic Sciences, Karachi (18° / 18°)', short: 'Karachi' },
  { id: 3, name: 'Muslim World League (MWL)', short: 'MWL' },
  { id: 2, name: 'Islamic Society of North America (ISNA)', short: 'ISNA' },
  { id: 4, name: 'Umm Al-Qura University, Makkah', short: 'Umm al-Qura' },
  { id: 5, name: 'Egyptian General Authority of Survey', short: 'Egyptian' },
  { id: 11, name: 'Majlis Ugama Islam Singapura', short: 'Singapore' },
  { id: 13, name: 'Diyanet İşleri Başkanlığı, Turkey', short: 'Diyanet' },
];

export const HIJRI_MONTHS: Array<{ number: number; en: string; ar: string }> = [
  { number: 1, en: 'Muharram', ar: 'مُحَرَّم' },
  { number: 2, en: 'Safar', ar: 'صَفَر' },
  { number: 3, en: "Rabi' al-Awwal", ar: 'رَبِيع الأَوَّل' },
  { number: 4, en: "Rabi' al-Thani", ar: 'رَبِيع الثَّانِي' },
  { number: 5, en: 'Jumada al-Ula', ar: 'جُمَادَى الأُولَى' },
  { number: 6, en: 'Jumada al-Thani', ar: 'جُمَادَى الثَّانِيَة' },
  { number: 7, en: 'Rajab', ar: 'رَجَب' },
  { number: 8, en: "Sha'ban", ar: 'شَعْبَان' },
  { number: 9, en: 'Ramadan', ar: 'رَمَضَان' },
  { number: 10, en: 'Shawwal', ar: 'شَوَّال' },
  { number: 11, en: "Dhu al-Qi'dah", ar: 'ذُو القَعْدَة' },
  { number: 12, en: 'Dhu al-Hijjah', ar: 'ذُو الحِجَّة' },
];

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] ?? d);
}

export function stripTimezoneSuffix(raw: string): string {
  return (raw || '').split(' ')[0].trim();
}

function normalizeAlAdhanDay(raw: Record<string, unknown>): PrayerDayRecord | null {
  const dateObj = raw.date as Record<string, unknown> | undefined;
  const greg = dateObj?.gregorian as Record<string, unknown> | undefined;
  const hijriRaw = dateObj?.hijri as Record<string, unknown> | undefined;
  const timingsRaw = raw.timings as Record<string, unknown> | undefined;
  const meta = raw.meta as Record<string, unknown> | undefined;
  if (!greg || !hijriRaw || !timingsRaw) return null;

  const gregMonth = greg.month as Record<string, unknown> | undefined;
  const gregWeekday = greg.weekday as Record<string, unknown> | undefined;
  const hijriMonth = hijriRaw.month as Record<string, unknown> | undefined;
  const hijriWeekday = hijriRaw.weekday as Record<string, unknown> | undefined;

  return {
    gregorianDate: String(greg.date || ''),
    gregorianDay: Number(greg.day) || 1,
    gregorianMonth: Number(gregMonth?.number) || 1,
    gregorianYear: Number(greg.year) || new Date().getFullYear(),
    gregorianReadable: String(dateObj?.readable || ''),
    weekdayEn: String(gregWeekday?.en || ''),
    hijri: {
      date: String(hijriRaw.date || ''),
      day: String(hijriRaw.day || '1'),
      month: {
        number: Number(hijriMonth?.number) || 1,
        en: String(hijriMonth?.en || ''),
        ar: String(hijriMonth?.ar || ''),
      },
      year: String(hijriRaw.year || ''),
      weekday: hijriWeekday
        ? { en: String(hijriWeekday.en || ''), ar: String(hijriWeekday.ar || '') }
        : undefined,
    },
    timings: {
      Fajr: stripTimezoneSuffix(String(timingsRaw.Fajr || '')),
      Sunrise: stripTimezoneSuffix(String(timingsRaw.Sunrise || '')),
      Dhuhr: stripTimezoneSuffix(String(timingsRaw.Dhuhr || '')),
      Asr: stripTimezoneSuffix(String(timingsRaw.Asr || '')),
      Maghrib: stripTimezoneSuffix(String(timingsRaw.Maghrib || '')),
      Isha: stripTimezoneSuffix(String(timingsRaw.Isha || '')),
    },
    timezone: meta?.timezone ? String(meta.timezone) : undefined,
  };
}

function getMonthCacheKey(cfg: PrayerSettings, year: number, month: number): string {
  const locPart =
    cfg.use_gps && typeof cfg.latitude === 'number' && typeof cfg.longitude === 'number'
      ? `gps_${cfg.latitude.toFixed(2)}_${cfg.longitude.toFixed(2)}`
      : `city_${cfg.city.trim().toLowerCase()}_${cfg.country.trim().toLowerCase()}`;
  return `prayer_month:${locPart}:m${cfg.method}:s${cfg.school}:${year}-${String(month).padStart(2, '0')}`;
}

export async function loadPrayerMonth(
  rawCfg: PrayerSettings | undefined,
  year: number,
  month: number,
  forceRefresh = false
): Promise<{ data: PrayerMonthCache; fromCache: boolean }> {
  const cfg = { ...DEFAULT_PRAYER_SETTINGS, ...(rawCfg || {}) };
  const cacheKey = getMonthCacheKey(cfg, year, month);

  if (!forceRefresh) {
    const cached = await getCachedContent<PrayerMonthCache>(cacheKey);
    if (cached?.data && Array.isArray(cached.data.days) && cached.data.days.length > 0) {
      return { data: cached.data, fromCache: true };
    }
  }

  const isGps =
    cfg.use_gps && typeof cfg.latitude === 'number' && typeof cfg.longitude === 'number';

  const url = isGps
    ? `https://api.aladhan.com/v1/calendar/${year}/${month}?latitude=${cfg.latitude}&longitude=${cfg.longitude}&method=${cfg.method}&school=${cfg.school}`
    : `https://api.aladhan.com/v1/calendarByCity/${year}/${month}?city=${encodeURIComponent(
        cfg.city.trim() || 'Dhaka'
      )}&country=${encodeURIComponent(cfg.country.trim() || 'Bangladesh')}&method=${
        cfg.method
      }&school=${cfg.school}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Could not fetch prayer times (${res.status})`);
  }

  const json = (await res.json()) as { code?: number; data?: Array<Record<string, unknown>> };
  if (!Array.isArray(json.data) || json.data.length === 0) {
    throw new Error('Prayer times response was empty.');
  }

  const days = json.data
    .map(normalizeAlAdhanDay)
    .filter((d): d is PrayerDayRecord => d !== null);

  if (days.length === 0) {
    throw new Error('Could not parse prayer calendar entries.');
  }

  const payload: PrayerMonthCache = {
    cacheKey,
    year,
    month,
    label: isGps ? 'Current Location (GPS)' : `${cfg.city}, ${cfg.country}`,
    fetchedAt: Date.now(),
    days,
  };

  await setCachedContent(cacheKey, payload, undefined, false);
  return { data: payload, fromCache: false };
}

/**
 * Fetches and caches both the current Gregorian month and the next month (~60 days)
 * so Prayer Times, Next-Prayer countdown, and Hijri dates work 100% offline.
 */
export async function cacheTwoMonthPrayerSchedule(
  rawCfg: PrayerSettings | undefined,
  forceRefresh = false
): Promise<{ monthsCached: number; totalDays: number; byteLength: number }> {
  const now = new Date();
  const y1 = now.getFullYear();
  const m1 = now.getMonth() + 1;
  const y2 = m1 === 12 ? y1 + 1 : y1;
  const m2 = m1 === 12 ? 1 : m1 + 1;

  const targets = [
    { year: y1, month: m1 },
    { year: y2, month: m2 },
  ];

  let monthsCached = 0;
  let totalDays = 0;
  let byteLength = 0;

  for (const t of targets) {
    const res = await loadPrayerMonth(rawCfg, t.year, t.month, forceRefresh);
    monthsCached++;
    totalDays += res.data.days.length;
    try {
      byteLength += new Blob([JSON.stringify(res.data)]).size;
    } catch {
      byteLength += 18000;
    }
  }

  return { monthsCached, totalDays, byteLength };
}

/**
 * Fallback single-day live timings fetch when a user wants instant refresh or current day outside cached month.
 */
export async function loadTodayTimingsLive(
  rawCfg: PrayerSettings | undefined
): Promise<PrayerDayRecord> {
  const cfg = { ...DEFAULT_PRAYER_SETTINGS, ...(rawCfg || {}) };
  const isGps =
    cfg.use_gps && typeof cfg.latitude === 'number' && typeof cfg.longitude === 'number';
  const url = isGps
    ? `https://api.aladhan.com/v1/timings?latitude=${cfg.latitude}&longitude=${cfg.longitude}&method=${cfg.method}&school=${cfg.school}`
    : `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(
        cfg.city.trim() || 'Dhaka'
      )}&country=${encodeURIComponent(cfg.country.trim() || 'Bangladesh')}&method=${
        cfg.method
      }&school=${cfg.school}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Could not fetch today's prayer times (${res.status})`);
  }
  const json = (await res.json()) as { data?: Record<string, unknown> };
  const day = json.data ? normalizeAlAdhanDay(json.data) : null;
  if (!day) {
    throw new Error('Invalid prayer timings payload.');
  }
  return day;
}

/**
 * Apply moon-sighting offset (-1, 0, +1 day) accurately using adjacent days from the cached month
 * whenever available, with clean Hijri month roll-over fallback.
 */
export function resolveAdjustedHijri(
  monthDays: PrayerDayRecord[],
  todayIndex: number,
  offset: -1 | 0 | 1
): PrayerHijriDate | null {
  const base = monthDays[todayIndex];
  if (!base) return null;
  if (offset === 0) return base.hijri;

  const neighbor = monthDays[todayIndex + offset];
  if (neighbor) return neighbor.hijri;

  // Edge of Gregorian month fallback: shift Hijri day cleanly
  let dayNum = (Number(base.hijri.day) || 1) + offset;
  let monthNum = base.hijri.month.number || 1;
  let yearNum = Number(base.hijri.year) || 1448;

  if (dayNum < 1) {
    monthNum -= 1;
    if (monthNum < 1) {
      monthNum = 12;
      yearNum -= 1;
    }
    dayNum = 30;
  } else if (dayNum > 30) {
    monthNum += 1;
    if (monthNum > 12) {
      monthNum = 1;
      yearNum += 1;
    }
    dayNum = 1;
  }

  const mInfo = HIJRI_MONTHS.find((m) => m.number === monthNum) || base.hijri.month;
  return {
    ...base.hijri,
    day: String(dayNum),
    month: { number: mInfo.number, en: mInfo.en, ar: mInfo.ar },
    year: String(yearNum),
  };
}

export interface IslamicMilestone {
  label: string;
  note: string;
  tone: 'accent' | 'subtle';
}

export function getIslamicMilestone(hijri: PrayerHijriDate | null): IslamicMilestone | null {
  if (!hijri) return null;
  const day = Number(hijri.day);
  const month = hijri.month.number;

  if (month === 9 && day === 1) {
    return { label: 'Ramadan Mubarak', note: 'First day of the blessed month of Ramadan', tone: 'accent' };
  }
  if (month === 9 && day >= 21 && day % 2 === 1) {
    return { label: 'Odd Night of Last 10', note: 'Seek Laylat al-Qadr in devotion and du\'a', tone: 'accent' };
  }
  if (month === 9 && day >= 20) {
    return { label: 'Last 10 of Ramadan', note: 'Increase reflection, recitation, and charity', tone: 'accent' };
  }
  if (month === 10 && day === 1) {
    return { label: 'Eid al-Fitr', note: 'Taqabbalallahu minna wa minkum', tone: 'accent' };
  }
  if (month === 12 && day === 9) {
    return { label: 'Day of Arafah', note: 'Best day for du\'a and voluntary fasting', tone: 'accent' };
  }
  if (month === 12 && day === 10) {
    return { label: 'Eid al-Adha', note: 'Day of Sacrifice and gratitude', tone: 'accent' };
  }
  if (month === 12 && day >= 1 && day <= 8) {
    return { label: 'First 10 of Dhu al-Hijjah', note: 'Days most beloved for righteous deeds', tone: 'accent' };
  }
  if (month === 1 && day === 1) {
    return { label: 'Islamic New Year', note: `1 Muharram ${hijri.year} AH`, tone: 'accent' };
  }
  if (month === 1 && day === 10) {
    return { label: 'Day of Ashura', note: 'Recommended voluntary fast (with the 9th or 11th)', tone: 'accent' };
  }
  if (month === 8 && day === 15) {
    return { label: "Mid-Sha'ban", note: '15th night of Sha\'ban — approaching Ramadan', tone: 'subtle' };
  }
  if (month === 7 && day === 27) {
    return { label: "27th of Rajab", note: "Commemorated as Al-Isra' wa'l-Mi'raj", tone: 'subtle' };
  }
  if (day === 1) {
    return { label: `New Lunar Month · ${hijri.month.en}`, note: '1st of the Hijri month', tone: 'subtle' };
  }
  if (day >= 13 && day <= 15) {
    return { label: 'Ayyam al-Beed (White Days)', note: `Recommended voluntary fast · ${day} ${hijri.month.en}`, tone: 'subtle' };
  }

  return null;
}

export type PrayerSlotKey = keyof PrayerTimingsMap;

export const PRAYER_SLOTS: Array<{ key: PrayerSlotKey; label: string; isFard: boolean }> = [
  { key: 'Fajr', label: 'Fajr', isFard: true },
  { key: 'Sunrise', label: 'Sunrise', isFard: false },
  { key: 'Dhuhr', label: 'Dhuhr', isFard: true },
  { key: 'Asr', label: 'Asr', isFard: true },
  { key: 'Maghrib', label: 'Maghrib', isFard: true },
  { key: 'Isha', label: 'Isha', isFard: true },
];

function parseHHMM(timeStr: string): { hours: number; minutes: number } | null {
  const match = stripTimezoneSuffix(timeStr).match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return { hours: Number(match[1]), minutes: Number(match[2]) };
}

export function formatTime12h(timeStr: string): string {
  const parsed = parseHHMM(timeStr);
  if (!parsed) return timeStr || '—';
  const suffix = parsed.hours >= 12 ? 'PM' : 'AM';
  const h12 = parsed.hours % 12 === 0 ? 12 : parsed.hours % 12;
  return `${h12}:${String(parsed.minutes).padStart(2, '0')} ${suffix}`;
}

export interface NextPrayerInfo {
  key: PrayerSlotKey;
  label: string;
  time12h: string;
  remainingMs: number;
  countdownText: string;
  isTomorrow: boolean;
}

export function computeNextPrayer(
  todayTimings: PrayerTimingsMap,
  now: Date,
  tomorrowFajr?: string
): NextPrayerInfo {
  const fardKeys: PrayerSlotKey[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const currentMs = now.getTime();

  for (const key of fardKeys) {
    const parsed = parseHHMM(todayTimings[key]);
    if (!parsed) continue;
    const target = new Date(now);
    target.setHours(parsed.hours, parsed.minutes, 0, 0);
    if (target.getTime() > currentMs) {
      const remainingMs = target.getTime() - currentMs;
      return {
        key,
        label: key,
        time12h: formatTime12h(todayTimings[key]),
        remainingMs,
        countdownText: formatCountdown(remainingMs),
        isTomorrow: false,
      };
    }
  }

  // After Isha -> countdown to tomorrow's Fajr
  const nextFajrStr = tomorrowFajr || todayTimings.Fajr;
  const parsed = parseHHMM(nextFajrStr) || { hours: 5, minutes: 0 };
  const target = new Date(now);
  target.setDate(target.getDate() + 1);
  target.setHours(parsed.hours, parsed.minutes, 0, 0);
  const remainingMs = Math.max(0, target.getTime() - currentMs);

  return {
    key: 'Fajr',
    label: 'Fajr',
    time12h: formatTime12h(nextFajrStr),
    remainingMs,
    countdownText: formatCountdown(remainingMs),
    isTomorrow: true,
  };
}

export interface CurrentPrayerInfo {
  key: PrayerSlotKey;
  label: string;
  time12h: string;
  isYesterday: boolean;
}

export function computePrayerWindow(
  todayTimings: PrayerTimingsMap,
  now: Date,
  tomorrowFajr?: string,
  yesterdayIsha?: string
): { current: CurrentPrayerInfo; next: NextPrayerInfo } {
  const orderedKeys: PrayerSlotKey[] = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const currentMs = now.getTime();

  let current: CurrentPrayerInfo = {
    key: 'Isha',
    label: 'Isha',
    time12h: formatTime12h(yesterdayIsha || todayTimings.Isha),
    isYesterday: true,
  };

  for (const key of orderedKeys) {
    const parsed = parseHHMM(todayTimings[key]);
    if (!parsed) continue;
    const slotTime = new Date(now);
    slotTime.setHours(parsed.hours, parsed.minutes, 0, 0);
    if (slotTime.getTime() <= currentMs) {
      current = {
        key,
        label: key === 'Sunrise' ? 'Sunrise' : key,
        time12h: formatTime12h(todayTimings[key]),
        isYesterday: false,
      };
    }
  }

  return {
    current,
    next: computeNextPrayer(todayTimings, now, tomorrowFajr),
  };
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export function getTimeAwareGreeting(now: Date): { arabic: string; headline: string; sub: string } {
  const h = now.getHours();
  if (h < 5) {
    return {
      arabic: 'السَّلَامُ عَلَيْكُمْ',
      headline: 'Peaceful Pre-Dawn',
      sub: 'A quiet hour for reflection and Fajr',
    };
  }
  if (h < 12) {
    return {
      arabic: 'السَّلَامُ عَلَيْكُمْ',
      headline: 'Assalamu Alaikum · Morning',
      sub: 'Begin your day with remembrance and clarity',
    };
  }
  if (h < 17) {
    return {
      arabic: 'السَّلَامُ عَلَيْكُمْ',
      headline: 'Assalamu Alaikum · Afternoon',
      sub: 'Pause between tasks for a verse and a breath',
    };
  }
  if (h < 20) {
    return {
      arabic: 'السَّلَامُ عَلَيْكُمْ',
      headline: 'Assalamu Alaikum · Evening',
      sub: 'Slow down at dusk with gratitude and stillness',
    };
  }
  return {
    arabic: 'السَّلَامُ عَلَيْكُمْ',
    headline: 'Assalamu Alaikum · Night',
    sub: 'Close the day with calm study and reflection',
  };
}
