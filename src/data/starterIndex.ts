import type {
  ChecksumsPayload,
  RegistryPayload,
  SeerahIndexPayload,
  SourceRef,
  SurahIndexPayload,
} from '../types/schema';
import { CURRENT_APP_VERSION } from '../config/dataConfig';

export const APP_VERSION = CURRENT_APP_VERSION;
export const DEFAULT_GITHUB_OWNER = 'irfanasifdipu09';
export const DEFAULT_GITHUB_REPO = 'Quran-Data';
export const STARTER_DATA_VERSION = 'starter-2026.01';

export const SOURCES = {
  ibnKathir: {
    name: 'Tafsir Ibn Kathir',
    short_label: 'Ibn Kathir',
    work: 'Tafsir al-Qur’an al-‘Azim',
  } satisfies SourceRef,
  maarif: {
    name: "Ma'arif al-Qur'an",
    short_label: "Ma'arif",
    work: 'Mufti Muhammad Shafi',
  } satisfies SourceRef,
  qurtubi: {
    name: 'Tafsir al-Qurtubi',
    short_label: 'Qurtubi',
    work: "Al-Jami' li-Ahkam al-Qur'an",
  } satisfies SourceRef,
  alWahidi: {
    name: 'Asbab al-Nuzul (Al-Wahidi)',
    short_label: 'Al-Wahidi',
    work: 'Asbab al-Nuzul',
  } satisfies SourceRef,
  ahsanulBayaan: {
    name: 'Tafsir Ahsanul Bayaan (Bengali)',
    short_label: 'Ahsanul Bayaan',
    work: 'Bengali Translation & Notes',
  } satisfies SourceRef,
  tabari: {
    name: 'Tafsir al-Tabari',
    short_label: 'Tabari',
    work: "Jami' al-Bayan",
  } satisfies SourceRef,
  saadi: {
    name: 'Tafsir al-Sa’di',
    short_label: 'As-Sa’di',
    work: 'Taysir al-Karim al-Rahman',
  } satisfies SourceRef,
  seerahYQ: {
    name: 'Seerah Series (Yasir Qadhi)',
    short_label: 'Seerah Eps',
    work: 'Chronological Seerah Lectures (Eps 1–101)',
  } satisfies SourceRef,
};

export const STARTER_SURAH_INDEX: SurahIndexPayload = {
  schema_version: '1.0',
  data_version: STARTER_DATA_VERSION,
  generated_at: '2026-01-15T00:00:00Z',
  total_surahs: 4,
  surahs: [
    {
      surah_number: 1,
      name_ar: 'الفاتحة',
      name_en: 'Al-Fatihah',
      name_en_translation: 'The Opening',
      revelation_type: 'Makkan',
      revelation_consensus_note:
        'Unanimously held by the majority to be Makkan; some scholars mention a second revelation in Madinah, though the primary Makkan position is strongest.',
      ayah_count: 7,
      has_seerah_links: true,
      seerah_link_count: 1,
      is_bundled_in_starter: true,
    },
    {
      surah_number: 93,
      name_ar: 'الضحى',
      name_en: 'Ad-Duha',
      name_en_translation: 'The Morning Brightness',
      revelation_type: 'Makkan',
      revelation_consensus_note:
        'Consensus Makkan revelation, revealed following the pause in revelation (Fatrat al-Wahy) during the early phase of prophethood.',
      ayah_count: 11,
      has_seerah_links: true,
      seerah_link_count: 1,
      is_bundled_in_starter: true,
    },
    {
      surah_number: 96,
      name_ar: 'العلق',
      name_en: "Al-'Alaq",
      name_en_translation: 'The Clinging Clot',
      revelation_type: 'Makkan',
      revelation_consensus_note:
        'Consensus Makkan. Verses 1–5 are universally recognized as the first revelation in Cave Hira; verses 6–19 were revealed later during Abu Jahl’s hostility.',
      ayah_count: 19,
      has_seerah_links: true,
      seerah_link_count: 2,
      is_bundled_in_starter: true,
    },
    {
      surah_number: 108,
      name_ar: 'الكوثر',
      name_en: 'Al-Kawthar',
      name_en_translation: 'Abundance',
      revelation_type: 'Makkan',
      revelation_consensus_note:
        'Majority classical opinion considers Al-Kawthar Makkan (Ibn Kathir, Qurtubi), though a minority report places it around Hudaybiyyah in Madinah.',
      ayah_count: 3,
      has_seerah_links: true,
      seerah_link_count: 1,
      is_bundled_in_starter: true,
    },
  ],
};

export const STARTER_SEERAH_INDEX: SeerahIndexPayload = {
  schema_version: '1.0',
  data_version: STARTER_DATA_VERSION,
  series_title: 'Seerah of the Prophet Muhammad ﷺ — Yasir Qadhi',
  episode_range: 'Episodes 1–101',
  total_events: 9,
  revealed_here_count: 4,
  eras: [
    {
      era_id: 'pre-islamic',
      title: 'Pre-Islamic Makkah',
      date_span: '570 – 610 CE',
      description: 'Arabia before prophethood, the lineage of Quraysh, and the years leading to Cave Hira.',
      order_index: 1,
    },
    {
      era_id: 'early-revelation',
      title: 'Early Revelation',
      date_span: '610 – 613 CE',
      description: 'The descent of Jibril in Cave Hira, the pause in revelation, and the earliest calls to faith.',
      order_index: 2,
    },
    {
      era_id: 'boycott-taif',
      title: "Boycott, Grief & Ta'if",
      date_span: '616 – 620 CE',
      description: 'Intensifying hostility from Quraysh leaders, the Year of Sorrow, and consolation from above.',
      order_index: 3,
    },
    {
      era_id: 'hijrah',
      title: 'Hijrah & Establishment',
      date_span: '622 CE (1 AH)',
      description: 'Migration to Yathrib (Madinah), building the mosque, and forging the brotherhood.',
      order_index: 4,
    },
    {
      era_id: 'badr-uhud',
      title: 'Badr & Uhud',
      date_span: '2 – 3 AH',
      description: 'The decisive early tests of the nascent community in defense of Madinah.',
      order_index: 5,
    },
    {
      era_id: 'khandaq-hudaybiyyah',
      title: 'Khandaq & Hudaybiyyah',
      date_span: '5 – 6 AH',
      description: 'The siege of the Trench and the quiet strategic triumph of the Treaty of Hudaybiyyah.',
      order_index: 6,
    },
    {
      era_id: 'makkah-conquest',
      title: 'Conquest of Makkah',
      date_span: '8 AH',
      description: 'The peaceful return to Makkah and the declaration of general amnesty.',
      order_index: 7,
    },
    {
      era_id: 'tabuk-farewell',
      title: 'Tabuk & Farewell Pilgrimage',
      date_span: '9 – 10 AH',
      description: 'The final expedition and the sermon of unity delivered on the plains of Arafat.',
      order_index: 8,
    },
    {
      era_id: 'passing-burial',
      title: 'Passing & Burial',
      date_span: '11 AH (632 CE)',
      description: 'The final illness in Madinah, the Prophet’s passing, and the steadfastness of the Companions.',
      order_index: 9,
    },
  ],
};

export const STARTER_REGISTRY: RegistryPayload = {
  app_min_version: '1.0.0',
  data_version: STARTER_DATA_VERSION,
  released_at: '2026-01-15T00:00:00Z',
  changelog:
    'Built-in Starter Preview containing Surahs 001 (Al-Fatihah), 093 (Ad-Duha), 096 (Al-Alaq), and 108 (Al-Kawthar) with linked Seerah timeline anchors. Connect your GitHub data repository in Settings to sync all 114 surahs and 310 Seerah events.',
  total_offline_mb: 7.4,
  resources: [
    {
      id: 'core-quran-digests',
      name: 'Quran Text & Structured Digests',
      description: 'Uthmani Arabic text, English & Bengali translations, word-by-word roots, and Tafsir digests across 114 surahs.',
      type: 'tafsir',
      language: 'ar / en / bn',
      size_mb: 3.6,
      version: STARTER_DATA_VERSION,
      license: 'Scholarly study / Attribution retained',
      required: true,
      default_enabled: true,
      base_path: 'output/app_surah',
    },
    {
      id: 'raw-tafsir-store',
      name: 'Verbatim Classical Tafsir Archive',
      description: 'On-demand raw passages from Ibn Kathir, Ma’arif al-Qur’an, Qurtubi, Al-Wahidi, and Bengali Ahsanul Bayaan.',
      type: 'tafsir',
      language: 'en / bn / ar',
      size_mb: 2.8,
      version: STARTER_DATA_VERSION,
      license: 'Open study editions / See per-source notes',
      required: false,
      default_enabled: true,
      base_path: 'output/surah',
    },
    {
      id: 'seerah-timeline-yq',
      name: 'Interactive Seerah Timeline (Eps 1–101)',
      description: 'Chronological Seerah events with Hijri/CE dates, scholarly confidence notes, and direct verse links.',
      type: 'seerah',
      language: 'en / bn',
      size_mb: 1.0,
      version: STARTER_DATA_VERSION,
      license: 'Educational summary notes with episode citations',
      required: false,
      default_enabled: true,
      base_path: 'seerah',
    },
  ],
};

export const STARTER_CHECKSUMS: ChecksumsPayload = {
  data_version: STARTER_DATA_VERSION,
  generated_at: '2026-01-15T00:00:00Z',
  files: {
    'output/app_surah/index.json': 'starter-index-001',
    'output/app_surah/001.json': 'starter-surah-001',
    'output/app_surah/093.json': 'starter-surah-093',
    'output/app_surah/096.json': 'starter-surah-096',
    'output/app_surah/108.json': 'starter-surah-108',
    'seerah/seerah_index.json': 'starter-seerah-index',
    'seerah/seerah_timeline.json': 'starter-seerah-timeline',
  },
};
