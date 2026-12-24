import { SeerahEvent } from '../types/schema';

export type SeerahLocationId =
  | 'arabia_general'
  | 'makkah'
  | 'hira'
  | 'abyssinia'
  | 'taif'
  | 'thawr'
  | 'quba'
  | 'madinah'
  | 'badr'
  | 'uhud'
  | 'khandaq'
  | 'qurayzah'
  | 'hudaybiyyah'
  | 'khaybar'
  | 'sham_mutah'
  | 'hunayn'
  | 'tabuk'
  | 'arafat';

export type LabelPlacement = 'top' | 'bottom' | 'left' | 'right';
export type SeerahRegionScope = 'overview' | 'makkah' | 'madinah';

export interface SeerahLocationDef {
  id: SeerahLocationId;
  nameEn: string;
  shortNameEn: string;
  returnLabel: string;
  nameAr: string;
  regionLabel: string;
  x: number;
  y: number;
  labelPlacement: LabelPlacement;
  significance: string;
  landmarkType: 'city' | 'mountain' | 'cave' | 'valley' | 'crossing';
  canonicalOrder: number;
  /** 'overview' shows in Peninsula Overview; 'makkah' / 'madinah' show when focused/zoomed into that sanctuary region */
  regionScope: SeerahRegionScope;
  /** Chronological progression stop index along the grand Darb al-Hijaz narrative (0..6) */
  spineOrder: number;
}

export interface SeerahMapSnapshot {
  mode: 'region' | 'macro';
  activeRegion: 'makkah' | 'madinah' | null;
  selectedWaypointId: SeerahLocationId | null;
  locationLabel: string;
  zoom: number;
  center: [number, number];
}

export const SEERAH_LOCATIONS: SeerahLocationDef[] = [
  {
    id: 'arabia_general',
    nameEn: 'Arabian Heartland (Najd)',
    shortNameEn: 'Arabian Heartland',
    returnLabel: 'Arabian Heartland',
    nameAr: 'جَزِيرَةُ الْعَرَب · نَجْد',
    regionLabel: 'Pre-Islamic Arabia & Tribal Lands',
    x: 858,
    y: 446,
    labelPlacement: 'bottom',
    significance:
      'The wider Arabian Peninsula—tribal crossroads of trade, poetry, and covenant before and during the Prophetic call.',
    landmarkType: 'city',
    canonicalOrder: 1,
    regionScope: 'overview',
    spineOrder: 0,
  },
  {
    id: 'makkah',
    nameEn: 'Makkah al-Mukarramah',
    shortNameEn: 'Makkah al-Mukarramah',
    returnLabel: 'Makkah',
    nameAr: 'مَكَّةُ الْمُكَرَّمَة',
    regionLabel: 'Sacred Sanctuary · Hijaz',
    x: 548,
    y: 576,
    labelPlacement: 'left',
    significance:
      'Home of the Sacred House (Ka‘bah), birthplace of the Prophet ﷺ, thirteen years of patient Makkan da‘wah, and the peaceful Conquest in 8 AH.',
    landmarkType: 'city',
    canonicalOrder: 2,
    regionScope: 'overview',
    spineOrder: 1,
  },
  {
    id: 'hira',
    nameEn: "Jabal al-Nour (Cave of Hira')",
    shortNameEn: "Cave of Hira'",
    returnLabel: "Cave of Hira'",
    nameAr: 'غَارُ حِرَاء · جَبَلُ النُّور',
    regionLabel: 'Northeast Ridge of Makkah',
    x: 604,
    y: 500,
    labelPlacement: 'top',
    significance:
      'High upon Jabal al-Nour where the Prophet ﷺ withdrew in contemplation and received the first revelation: “Iqra’…” (Surah Al-‘Alaq).',
    landmarkType: 'cave',
    canonicalOrder: 3,
    regionScope: 'makkah',
    spineOrder: 1,
  },
  {
    id: 'abyssinia',
    nameEn: 'Kingdom of Axum (Abyssinia)',
    shortNameEn: 'Kingdom of Axum',
    returnLabel: 'Abyssinia',
    nameAr: 'مَمْلَكَةُ أَكْسُوم · الْحَبَشَة',
    regionLabel: 'Across the Red Sea · East Africa',
    x: 192,
    y: 672,
    labelPlacement: 'bottom',
    significance:
      'Land of the just Christian king al-Najashi (Negus), where persecuted Muslims sought sanctuary across the Red Sea during the two early Hijrahs.',
    landmarkType: 'crossing',
    canonicalOrder: 4,
    regionScope: 'overview',
    spineOrder: 1,
  },
  {
    id: 'taif',
    nameEn: "Ta'if Highlands",
    shortNameEn: "Ta'if Highlands",
    returnLabel: "Ta'if",
    nameAr: 'مُرْتَفَعَاتُ الطَّائِف',
    regionLabel: 'Southeastern Sarawat Mountains',
    x: 724,
    y: 702,
    labelPlacement: 'right',
    significance:
      'High mountain oasis visited after the Year of Sorrow—marking profound mercy, the du‘a of longing, and the listening band of jinn.',
    landmarkType: 'mountain',
    canonicalOrder: 5,
    regionScope: 'overview',
    spineOrder: 2,
  },
  {
    id: 'thawr',
    nameEn: 'Jabal Thawr',
    shortNameEn: 'Jabal Thawr',
    returnLabel: 'Jabal Thawr',
    nameAr: 'غَارُ ثَوْر',
    regionLabel: 'Southern Escarpment of Makkah',
    x: 520,
    y: 662,
    labelPlacement: 'bottom',
    significance:
      'Rugged southern sanctuary where the Prophet ﷺ and Abu Bakr رضي الله عنه sheltered for three nights as the Hijrah began (Surah At-Tawbah 9:40).',
    landmarkType: 'cave',
    canonicalOrder: 6,
    regionScope: 'makkah',
    spineOrder: 2,
  },
  {
    id: 'quba',
    nameEn: 'Quba',
    shortNameEn: 'Quba',
    returnLabel: 'Quba',
    nameAr: 'مَسْجِدُ قُبَاء',
    regionLabel: 'Southern Palm Groves of Madinah',
    x: 486,
    y: 462,
    labelPlacement: 'bottom',
    significance:
      'First station upon reaching Yathrib where Masjid Quba was founded upon piety—linked to Surah At-Tawbah 9:108.',
    landmarkType: 'city',
    canonicalOrder: 7,
    regionScope: 'madinah',
    spineOrder: 3,
  },
  {
    id: 'madinah',
    nameEn: 'Yathrib (Al-Madinah)',
    shortNameEn: 'Yathrib (Al-Madinah)',
    returnLabel: 'Yathrib',
    nameAr: 'الْمَدِينَةُ الْمُنَوَّرَة',
    regionLabel: 'Illuminated Oasis · Northern Hijaz',
    x: 504,
    y: 386,
    labelPlacement: 'left',
    significance:
      'The illuminated oasis of brotherhood between Muhajirun and Ansar, the Charter of Madinah, and ten transformative years of revelation.',
    landmarkType: 'city',
    canonicalOrder: 8,
    regionScope: 'overview',
    spineOrder: 4,
  },
  {
    id: 'badr',
    nameEn: 'Wells of Badr',
    shortNameEn: 'Wells of Badr',
    returnLabel: 'Badr',
    nameAr: 'بَدْر',
    regionLabel: 'Coastal Incense Highway · SW of Madinah',
    x: 392,
    y: 464,
    labelPlacement: 'left',
    significance:
      'The Day of Criterion (Yawm al-Furqan) in Ramadan 2 AH along the coastal caravan highway—turning point of the early community (Surah Al-Anfal).',
    landmarkType: 'valley',
    canonicalOrder: 9,
    regionScope: 'overview',
    spineOrder: 3,
  },
  {
    id: 'uhud',
    nameEn: 'Mount Uhud',
    shortNameEn: 'Mount Uhud',
    returnLabel: 'Mount Uhud',
    nameAr: 'جَبَلُ أُحُد',
    regionLabel: 'Northern Ridge of Madinah',
    x: 536,
    y: 304,
    labelPlacement: 'top',
    significance:
      'Reddish granite ridge north of Madinah: scene of profound trial, lessons in obedience, and Surah Aal ‘Imran’s consoling verses.',
    landmarkType: 'mountain',
    canonicalOrder: 10,
    regionScope: 'madinah',
    spineOrder: 4,
  },
  {
    id: 'khandaq',
    nameEn: 'The Trench (Khandaq)',
    shortNameEn: 'The Trench',
    returnLabel: 'The Trench',
    nameAr: 'الْخَنْدَق · الْأَحْزَاب',
    regionLabel: 'Northwestern Perimeter of Madinah',
    x: 422,
    y: 350,
    labelPlacement: 'left',
    significance:
      'The defensive trench excavated in 5 AH during the Siege of the Confederates (Surah Al-Ahzab).',
    landmarkType: 'valley',
    canonicalOrder: 11,
    regionScope: 'madinah',
    spineOrder: 4,
  },
  {
    id: 'qurayzah',
    nameEn: 'Banu Qurayzah',
    shortNameEn: 'Banu Qurayzah',
    returnLabel: 'Banu Qurayzah',
    nameAr: 'بَنُو قُرَيْظَة',
    regionLabel: 'Southeastern Oasis of Madinah',
    x: 584,
    y: 432,
    labelPlacement: 'right',
    significance:
      'Southeastern fortified palm district of Yathrib following the Battle of the Trench in 5 AH (Surah Al-Ahzab 33:26).',
    landmarkType: 'city',
    canonicalOrder: 12,
    regionScope: 'madinah',
    spineOrder: 4,
  },
  {
    id: 'hudaybiyyah',
    nameEn: 'Al-Hudaybiyyah',
    shortNameEn: 'Hudaybiyyah',
    returnLabel: 'Hudaybiyyah',
    nameAr: 'الْحُدَيْبِيَة',
    regionLabel: 'Western Sanctuary Boundary',
    x: 454,
    y: 564,
    labelPlacement: 'left',
    significance:
      'Plain on the edge of the Haram where the Pledge of Ridwan and Treaty of Hudaybiyyah were sealed—hailed in Surah Al-Fath as a manifest victory.',
    landmarkType: 'valley',
    canonicalOrder: 13,
    regionScope: 'makkah',
    spineOrder: 4,
  },
  {
    id: 'khaybar',
    nameEn: 'Khaybar Oasis',
    shortNameEn: 'Khaybar',
    returnLabel: 'Khaybar',
    nameAr: 'وَاحَةُ خَيْبَر',
    regionLabel: 'Northern Oasis Fortresses',
    x: 488,
    y: 226,
    labelPlacement: 'right',
    significance:
      'Date-palm oasis north of Madinah reached in 7 AH after Hudaybiyyah, yielding lasting security for the community.',
    landmarkType: 'city',
    canonicalOrder: 14,
    regionScope: 'overview',
    spineOrder: 5,
  },
  {
    id: 'sham_mutah',
    nameEn: "Mu'tah & al-Sham",
    shortNameEn: "Mu'tah & Sham",
    returnLabel: "Mu'tah",
    nameAr: 'مُؤْتَة · الشَّام',
    regionLabel: 'Northern Levant Frontier',
    x: 348,
    y: 74,
    labelPlacement: 'right',
    significance:
      'Northern frontier toward al-Sham and Jerusalem—including the early trade journeys, al-Isra’ wa al-Mi‘raj, and the heroic Battle of Mu’tah.',
    landmarkType: 'crossing',
    canonicalOrder: 15,
    regionScope: 'overview',
    spineOrder: 6,
  },
  {
    id: 'hunayn',
    nameEn: 'Valley of Hunayn',
    shortNameEn: 'Valley of Hunayn',
    returnLabel: 'Hunayn',
    nameAr: 'وَادِي حُنَيْن',
    regionLabel: 'Mountain Pass East of Makkah',
    x: 630,
    y: 650,
    labelPlacement: 'right',
    significance:
      'Steep mountain pass of 8 AH where initial overwhelm gave way to divine tranquility (sakinah), recounted in Surah At-Tawbah 9:25–26.',
    landmarkType: 'valley',
    canonicalOrder: 16,
    regionScope: 'makkah',
    spineOrder: 5,
  },
  {
    id: 'tabuk',
    nameEn: 'Tabuk Oasis',
    shortNameEn: 'Tabuk Oasis',
    returnLabel: 'Tabuk',
    nameAr: 'تَبُوك',
    regionLabel: 'Northwestern Border Toward Sham',
    x: 408,
    y: 146,
    labelPlacement: 'left',
    significance:
      'The arduous northern expedition of 9 AH—testing sincerity and generosity before the Year of Delegations (Surah At-Tawbah).',
    landmarkType: 'crossing',
    canonicalOrder: 17,
    regionScope: 'overview',
    spineOrder: 6,
  },
  {
    id: 'arafat',
    nameEn: "Plain of 'Arafat & Mina",
    shortNameEn: "'Arafat & Mina",
    returnLabel: "'Arafat",
    nameAr: 'عَرَفَات · مِنَى',
    regionLabel: 'East of Makkah Sanctuary',
    x: 656,
    y: 572,
    labelPlacement: 'right',
    significance:
      'Mount of Mercy where the Farewell Sermon was delivered in 10 AH and “This day I have perfected your religion for you” (5:3) was revealed.',
    landmarkType: 'mountain',
    canonicalOrder: 18,
    regionScope: 'makkah',
    spineOrder: 6,
  },
];

export const LOCATION_BY_ID: Record<SeerahLocationId, SeerahLocationDef> = SEERAH_LOCATIONS.reduce(
  (acc, loc) => {
    acc[loc.id] = loc;
    return acc;
  },
  {} as Record<SeerahLocationId, SeerahLocationDef>
);

export function getEpisodeNumbersForEvent(ev: SeerahEvent): number[] {
  const nums: number[] = [];
  if (!Array.isArray(ev.source_episodes)) return nums;
  for (const item of ev.source_episodes) {
    const n = typeof item === 'number' ? item : item?.episode ?? item?.number;
    if (typeof n === 'number' && Number.isFinite(n)) nums.push(n);
  }
  return Array.from(new Set(nums)).sort((a, b) => a - b);
}

export function getPrimaryEpisodeKey(ev: SeerahEvent): string | null {
  const nums = getEpisodeNumbersForEvent(ev);
  return nums.length > 0 ? String(nums[0]) : null;
}

export function countRevealedHereLinks(ev: SeerahEvent): number {
  if (!Array.isArray(ev.linked_verses)) return 0;
  return ev.linked_verses.filter((v) => v.relation_type === 'revealed_here').length;
}

/**
 * Deterministic keyword-based location classifier for Seerah events.
 * Uses `event.location`, `event.title`, and `event.era_label` with priority ordering
 * so micro-landmarks around Makkah/Madinah resolve cleanly before city fallbacks.
 */
export function matchEventToLocation(event: SeerahEvent): SeerahLocationDef {
  const locText = (event.location || '').toLowerCase();
  const titleText = (event.title || '').toLowerCase();
  const eraText = `${event.era_id || ''} ${event.era_label || ''}`.toLowerCase();
  const combined = `${locText} | ${titleText}`;

  // Specific Makkah/Madinah & Frontier landmarks first
  if (/\b(hira|jabal\s*al-?nour|mountain of light)\b/i.test(combined)) {
    return LOCATION_BY_ID.hira;
  }
  if (/\b(thawr|cave of thawr)\b/i.test(combined)) {
    return LOCATION_BY_ID.thawr;
  }
  if (/\b(arafat|arafah|mina|muzdalifah|farewell pilgrimage|farewell sermon)\b/i.test(combined)) {
    return LOCATION_BY_ID.arafat;
  }
  if (/\b(hudaybiy|hudaibiy|ridwan)\b/i.test(combined)) {
    return LOCATION_BY_ID.hudaybiyyah;
  }
  if (/\b(hunayn|hunain|awtas|hawazin)\b/i.test(combined)) {
    return LOCATION_BY_ID.hunayn;
  }
  if (/\b(ta['’`]?if|thaqif)\b/i.test(combined)) {
    return LOCATION_BY_ID.taif;
  }
  if (/\b(abyssinia|habash|axum|aksum|najashi|negus|ethiopia)\b/i.test(combined)) {
    return LOCATION_BY_ID.abyssinia;
  }
  if (/\b(quba)\b/i.test(combined)) {
    return LOCATION_BY_ID.quba;
  }
  if (/\b(badr)\b/i.test(combined)) {
    return LOCATION_BY_ID.badr;
  }
  if (/\b(uhud|hamra\s*al-?asad)\b/i.test(combined)) {
    return LOCATION_BY_ID.uhud;
  }
  if (/\b(khandaq|trench|ahzab|confederates|ditch)\b/i.test(combined)) {
    return LOCATION_BY_ID.khandaq;
  }
  if (/\b(qurayzah|qurayza|quraiza|quraizah)\b/i.test(combined)) {
    return LOCATION_BY_ID.qurayzah;
  }
  if (/\b(khaybar|khaibar|fadak)\b/i.test(combined)) {
    return LOCATION_BY_ID.khaybar;
  }
  if (/\b(tabuk|tabouk)\b/i.test(combined)) {
    return LOCATION_BY_ID.tabuk;
  }
  if (
    /\b(mu['’`]?tah|mutah|sham|syria|levant|busra|jerusalem|aqsa|isra|mi['’`]?raj|heraclius|gaza|jordan|dumat)\b/i.test(
      combined
    )
  ) {
    return LOCATION_BY_ID.sham_mutah;
  }

  // City-level matches
  if (/\b(madinah|medina|yathrib|masjid\s*al?-?nabawi|qaynuqa|nadir)\b/i.test(combined)) {
    return LOCATION_BY_ID.madinah;
  }
  if (
    /\b(makkah|mecca|ka['’`]?bah|kaaba|haram|safa|marwa|abwa|arqa|shi['’`]?b|boycott|quraish|quraysh|zamzam|elephant)\b/i.test(
      combined
    )
  ) {
    return LOCATION_BY_ID.makkah;
  }

  // Broad Arabia / Najd / Yemen / delegations
  if (
    /\b(arabia|najd|yemen|oman|bahrain|yamamah|delegation|bir\s*ma['’`]?unah|raji|ghatafan|sulaym)\b/i.test(
      combined
    )
  ) {
    return LOCATION_BY_ID.arabia_general;
  }

  // Fallback based on Era
  if (/pre[-_\s]?islam|jahili/i.test(eraText)) {
    return LOCATION_BY_ID.arabia_general;
  }
  if (/makk|mecc|early|revelation|persecut|boycott|sorrow|hijr/i.test(eraText)) {
    return LOCATION_BY_ID.makkah;
  }
  if (/madin|medin|conquest|treat|expedition|farewell|delegation/i.test(eraText)) {
    return LOCATION_BY_ID.madinah;
  }

  return LOCATION_BY_ID.arabia_general;
}

export function getRegionParentForLocation(id: SeerahLocationId): 'makkah' | 'madinah' | null {
  const loc = LOCATION_BY_ID[id];
  if (!loc) return null;
  if (loc.regionScope === 'makkah' || id === 'makkah') return 'makkah';
  if (loc.regionScope === 'madinah' || id === 'madinah') return 'madinah';
  return null;
}

export interface SeerahLocationNode {
  location: SeerahLocationDef;
  events: SeerahEvent[];
  episodeNumbers: number[];
  revealedHereCount: number;
  revealedEventCount: number;
  completedEventsCount: number;
  isFullyCompleted: boolean;
  hasPartialProgress: boolean;
  isCurrentActive: boolean;
  firstOrderIndex: number;
  firstLinkedVerseKey: string | null;
  firstLinkedVerseIsDirect: boolean;
}

export interface SeerahClusterSummary {
  parentId: 'makkah' | 'madinah';
  totalEvents: number;
  completedEvents: number;
  totalEpisodes: number;
  revealedHereCount: number;
  firstLinkedVerseKey: string | null;
  localSitesCount: number;
  hasActiveChild: boolean;
}

export interface SeerahTrailState {
  /** Normalized progression 0..1 along the continuous Darb al-Hijaz coastal/northern corridor (Makkah -> Badr -> Madinah -> Khaybar -> Tabuk -> Sham) */
  darbProgress: number;
  abyssiniaLit: boolean;
  taifLit: boolean;
  arabiaLit: boolean;
}

export interface SeerahGeoGraph {
  nodes: SeerahLocationNode[];
  nodeById: Record<SeerahLocationId, SeerahLocationNode>;
  regionClusters: {
    makkah: SeerahClusterSummary;
    madinah: SeerahClusterSummary;
  };
  trailState: SeerahTrailState;
  activeLocationId: SeerahLocationId;
  macroActiveLocationId: SeerahLocationId;
  nextUnreadEvent: SeerahEvent | null;
  nextUnreadEpisodeNum: number | null;
  totalEventsCount: number;
  completedEventsCount: number;
  totalEpisodesCount: number;
  completedEpisodesCount: number;
  percentIlluminated: number;
}

export function isEventConsideredCompleted(
  ev: SeerahEvent,
  completedEpisodes: Set<string>,
  completedEvents: Set<string>
): boolean {
  if (completedEvents.has(ev.event_id)) return true;
  const epNums = getEpisodeNumbersForEvent(ev);
  if (epNums.length > 0 && epNums.some((n) => completedEpisodes.has(String(n)))) {
    return true;
  }
  return false;
}

export function buildSeerahGeoGraph(
  events: SeerahEvent[],
  completedEpisodesList: string[],
  completedEventsList: string[],
  expectedTotalEpisodes = 101,
  expectedTotalEvents = 310
): SeerahGeoGraph {
  const completedEpisodes = new Set(completedEpisodesList);
  const completedEvents = new Set(completedEventsList);

  const sortedEvents = [...events].sort((a, b) => a.order_index - b.order_index);

  const allEpisodeSet = new Set<number>();
  const completedEpisodeSet = new Set<number>();
  for (const epStr of completedEpisodes) {
    const n = Number(epStr);
    if (Number.isFinite(n)) completedEpisodeSet.add(n);
  }

  const grouped = new Map<SeerahLocationId, SeerahEvent[]>();
  for (const loc of SEERAH_LOCATIONS) {
    grouped.set(loc.id, []);
  }

  const eventLocationPairs: Array<{ event: SeerahEvent; location: SeerahLocationDef; done: boolean }> = [];
  for (const ev of sortedEvents) {
    for (const n of getEpisodeNumbersForEvent(ev)) {
      allEpisodeSet.add(n);
    }
    const loc = matchEventToLocation(ev);
    const done = isEventConsideredCompleted(ev, completedEpisodes, completedEvents);
    grouped.get(loc.id)!.push(ev);
    eventLocationPairs.push({ event: ev, location: loc, done });
  }

  // Determine Next Unread Episode / Event
  let nextUnreadEvent: SeerahEvent | null = null;
  let nextUnreadEpisodeNum: number | null = null;

  for (const pair of eventLocationPairs) {
    if (!pair.done) {
      nextUnreadEvent = pair.event;
      const epNums = getEpisodeNumbersForEvent(pair.event);
      nextUnreadEpisodeNum = epNums[0] ?? null;
      break;
    }
  }
  if (!nextUnreadEvent && sortedEvents.length > 0) {
    nextUnreadEvent = sortedEvents[sortedEvents.length - 1];
    const epNums = getEpisodeNumbersForEvent(nextUnreadEvent);
    nextUnreadEpisodeNum = epNums[0] ?? null;
  }

  const activeLocationId: SeerahLocationId = nextUnreadEvent
    ? matchEventToLocation(nextUnreadEvent).id
    : 'makkah';

  const activeLocDef = LOCATION_BY_ID[activeLocationId];
  const macroActiveLocationId: SeerahLocationId =
    activeLocDef?.regionScope === 'makkah'
      ? 'makkah'
      : activeLocDef?.regionScope === 'madinah'
      ? 'madinah'
      : activeLocationId;

  const nodes: SeerahLocationNode[] = [];
  const nodeById = {} as Record<SeerahLocationId, SeerahLocationNode>;

  for (const loc of SEERAH_LOCATIONS) {
    const locEvents = grouped.get(loc.id) || [];
    const epSet = new Set<number>();
    let revealedHereCount = 0;
    let revealedEventCount = 0;
    let completedCount = 0;
    let firstDirectVerse: string | null = null;
    let firstAnyVerse: string | null = null;

    for (const ev of locEvents) {
      for (const n of getEpisodeNumbersForEvent(ev)) epSet.add(n);
      const revLinks = countRevealedHereLinks(ev);
      if (revLinks > 0) {
        revealedHereCount += revLinks;
        revealedEventCount += 1;
      }
      if (Array.isArray(ev.linked_verses)) {
        for (const lv of ev.linked_verses) {
          if (!firstAnyVerse && lv.verse_key) firstAnyVerse = lv.verse_key;
          if (!firstDirectVerse && lv.relation_type === 'revealed_here' && lv.verse_key) {
            firstDirectVerse = lv.verse_key;
          }
        }
      }
      if (isEventConsideredCompleted(ev, completedEpisodes, completedEvents)) {
        completedCount += 1;
      }
    }

    const node: SeerahLocationNode = {
      location: loc,
      events: locEvents,
      episodeNumbers: Array.from(epSet).sort((a, b) => a - b),
      revealedHereCount,
      revealedEventCount,
      completedEventsCount: completedCount,
      isFullyCompleted: locEvents.length > 0 && completedCount === locEvents.length,
      hasPartialProgress: completedCount > 0 && completedCount < locEvents.length,
      isCurrentActive: loc.id === activeLocationId,
      firstOrderIndex: locEvents[0]?.order_index ?? 9999,
      firstLinkedVerseKey: firstDirectVerse || firstAnyVerse,
      firstLinkedVerseIsDirect: Boolean(firstDirectVerse),
    };

    nodes.push(node);
    nodeById[loc.id] = node;
  }

  // Build Cluster Summaries for Makkah & Madinah sanctuaries
  const buildClusterSummary = (parentId: 'makkah' | 'madinah'): SeerahClusterSummary => {
    const memberNodes = nodes.filter(
      (n) => n.location.id === parentId || n.location.regionScope === parentId
    );
    const epSet = new Set<number>();
    let totalEvents = 0;
    let completedEvents = 0;
    let revealedHereCount = 0;
    let firstLinkedVerseKey: string | null = null;
    let localSitesCount = 0;
    let hasActiveChild = false;

    for (const mn of memberNodes) {
      if (mn.location.regionScope === parentId) localSitesCount += 1;
      if (mn.isCurrentActive) hasActiveChild = true;
      totalEvents += mn.events.length;
      completedEvents += mn.completedEventsCount;
      revealedHereCount += mn.revealedHereCount;
      for (const ep of mn.episodeNumbers) epSet.add(ep);
      if (!firstLinkedVerseKey && mn.firstLinkedVerseKey) {
        firstLinkedVerseKey = mn.firstLinkedVerseKey;
      }
    }

    return {
      parentId,
      totalEvents,
      completedEvents,
      totalEpisodes: epSet.size,
      revealedHereCount,
      firstLinkedVerseKey,
      localSitesCount,
      hasActiveChild,
    };
  };

  // Compute graceful single continuous progression along Darb al-Hijaz spine:
  // Spine stops in geographic order from South to North:
  // 0.00 = Makkah Sanctuary
  // 0.28 = Wells of Badr
  // 0.48 = Yathrib / Madinah (and local Madinah sites)
  // 0.68 = Khaybar Oasis
  // 0.85 = Tabuk
  // 1.00 = Northern Frontier (Mu'tah & Sham)
  const spineFractionByLoc: Partial<Record<SeerahLocationId, number>> = {
    arabia_general: 0.02,
    makkah: 0.04,
    hira: 0.05,
    abyssinia: 0.06,
    taif: 0.08,
    thawr: 0.14,
    badr: 0.28,
    quba: 0.44,
    madinah: 0.48,
    uhud: 0.50,
    khandaq: 0.52,
    qurayzah: 0.53,
    hudaybiyyah: 0.56,
    hunayn: 0.60,
    khaybar: 0.68,
    tabuk: 0.85,
    sham_mutah: 1.0,
    arafat: 1.0,
  };

  let maxReachedProgress = 0;
  for (const pair of eventLocationPairs) {
    if (pair.done) {
      const f = spineFractionByLoc[pair.location.id] ?? 0;
      if (f > maxReachedProgress) maxReachedProgress = f;
    }
  }
  const activeSpineFrac = spineFractionByLoc[activeLocationId] ?? 0;
  // Blend gently up to active waypoint when user has started or when active step is ahead
  const completedAny = eventLocationPairs.some((p) => p.done);
  const darbProgress = completedAny
    ? Math.max(maxReachedProgress, Math.min(1, activeSpineFrac))
    : 0.04; // Subtle origin ember glow at Makkah before first completed step

  const trailState: SeerahTrailState = {
    darbProgress,
    abyssiniaLit:
      (nodeById.abyssinia?.completedEventsCount || 0) > 0 || activeLocationId === 'abyssinia',
    taifLit: (nodeById.taif?.completedEventsCount || 0) > 0 || activeLocationId === 'taif',
    arabiaLit:
      (nodeById.arabia_general?.completedEventsCount || 0) > 0 ||
      activeLocationId === 'arabia_general',
  };

  const totalEventsCount = Math.max(sortedEvents.length, expectedTotalEvents);
  const completedEventsCount = eventLocationPairs.filter((p) => p.done).length;
  const totalEpisodesCount = Math.max(allEpisodeSet.size, expectedTotalEpisodes);
  const completedEpisodesCount = completedEpisodeSet.size;
  const percentIlluminated =
    totalEpisodesCount > 0
      ? Math.min(100, Math.round((completedEpisodesCount / totalEpisodesCount) * 100))
      : 0;

  return {
    nodes,
    nodeById,
    regionClusters: {
      makkah: buildClusterSummary('makkah'),
      madinah: buildClusterSummary('madinah'),
    },
    trailState,
    activeLocationId,
    macroActiveLocationId,
    nextUnreadEvent,
    nextUnreadEpisodeNum,
    totalEventsCount,
    completedEventsCount,
    totalEpisodesCount,
    completedEpisodesCount,
    percentIlluminated,
  };
}
