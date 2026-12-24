import type { SeerahTimelinePayload } from '../types/schema';
import { STARTER_DATA_VERSION } from './starterIndex';

export const STARTER_SEERAH_TIMELINE: SeerahTimelinePayload = {
  data_version: STARTER_DATA_VERSION,
  is_starter_preview: true,
  events: [
    {
      event_id: 'ev_01_cave_hira_retreat',
      era_id: 'pre-islamic',
      era_label: 'Pre-Islamic Makkah',
      order_index: 1,
      title: 'Seclusion and Contemplation in Cave Hira',
      date_hijri_approx: '13 BH',
      date_ce_approx: '607 – 610 CE',
      location: 'Jabal al-Nour (Cave Hira), Makkah',
      summary_en:
        'Disillusioned with the idolatry and social injustices of Makkah, Muhammad ﷺ began retreating for days at a time to Cave Hira on Mount Nour to worship and reflect in solitude.',
      summary_bn:
        'মক্কার মূর্তিপূজা ও সামাজিক অন্যায় থেকে দূরে থাকতে রাসূলুল্লাহ ﷺ প্রায়ই জাবালুন নূরের হেরা গুহায় নির্জনে অবস্থান করতেন এবং গভীর ইবাদত ও চিন্তায় মগ্ন থাকতেন।',
      what_happened_points: [
        'He carried provisions prepared by Khadijah (may Allah be pleased with her) for several nights at a time.',
        'His solitude followed the remnants of the Abrahamic tradition (hanifiyyah).',
        'Six months prior to revelation, he began experiencing true, lucid visions that unfolded just as he saw them.',
      ],
      key_people: ['Prophet Muhammad ﷺ', 'Khadijah bint Khuwaylid'],
      scholarly_confidence_note:
        'Well-established across Sahih al-Bukhari and Ibn Ishaq; exact year count of retreats before prophethood varies slightly in early reports.',
      source_episodes: [8, 9],
      linked_verses: [
        {
          verse_key: '96:1',
          surah_number: 96,
          ayah_number: 1,
          surah_name_en: "Al-'Alaq",
          relation_type: 'discussed_in_seerah',
          note: 'Backdrop to the opening command to read in Cave Hira.',
        },
      ],
    },
    {
      event_id: 'ev_02_first_revelation',
      era_id: 'early-revelation',
      era_label: 'Early Revelation',
      order_index: 2,
      title: 'The First Revelation: Iqra in Cave Hira',
      date_hijri_approx: '13 BH (Ramadan)',
      date_ce_approx: '610 CE',
      location: 'Cave Hira, Makkah',
      summary_en:
        'During Ramadan, the Angel Jibril appeared to the Prophet ﷺ in Cave Hira, embraced him three times, and delivered the opening five verses of Surah Al-Alaq—marking the dawn of Quranic revelation.',
      summary_bn:
        'রমজান মাসে হেরা গুহায় ফেরেশতা জিবরীল (আ.) উপস্থিত হয়ে রাসূলুল্লাহ ﷺ-কে তিনবার আলিঙ্গন করেন এবং সূরা আল-আলাকের প্রথম পাঁচটি আয়াত ওহী হিসেবে নাযিল করেন।',
      what_happened_points: [
        'Jibril commanded "Iqra!" (Read/Recite); the Prophet ﷺ replied honestly that he could not read.',
        'Trembling with awe, he returned home to Khadijah saying "Zammiluni, zammiluni" (Cover me, cover me).',
        'Khadijah reassured him by listing his virtues: maintaining ties, helping the weak, honoring guests, and upholding truth.',
        'Waraqah ibn Nawfal confirmed that the visitor was the same Namus (Jibril) sent to Musa (peace be upon him).',
      ],
      key_people: ['Prophet Muhammad ﷺ', 'Angel Jibril', 'Khadijah bint Khuwaylid', 'Waraqah ibn Nawfal'],
      scholarly_confidence_note:
        'High confidence (Sahih al-Bukhari 3, Sahih Muslim 160). Scholars differ on the exact night within Ramadan (e.g. 21st or 27th).',
      source_episodes: [9, 10],
      linked_verses: [
        {
          verse_key: '96:1',
          surah_number: 96,
          ayah_number: 1,
          surah_name_en: "Al-'Alaq",
          relation_type: 'revealed_here',
          note: 'First verses ever revealed to the Prophet ﷺ.',
        },
        {
          verse_key: '96:5',
          surah_number: 96,
          ayah_number: 5,
          surah_name_en: "Al-'Alaq",
          relation_type: 'revealed_here',
          note: 'Concludes the opening five-verse revelation.',
        },
      ],
    },
    {
      event_id: 'ev_03_fatrat_al_wahy',
      era_id: 'early-revelation',
      era_label: 'Early Revelation',
      order_index: 3,
      title: 'Pause in Revelation & Consolation of Ad-Duha',
      date_hijri_approx: '12–11 BH',
      date_ce_approx: '611–612 CE',
      location: 'Makkah',
      summary_en:
        'After a period in which revelation temporarily paused (Fatrat al-Wahy), some opponents mocked the Prophet ﷺ, claiming his Lord had abandoned him. Surah Ad-Duha descended with tender reassurance and promises for his future.',
      summary_bn:
        'কিছুদিন ওহী বন্ধ থাকার পর (ফাতরাতুল ওহী) কুরাইশের বিরোধীরা ঠাট্টা করে বলতে লাগল যে তাঁর রব তাঁকে পরিত্যাগ করেছেন। তখন সূরা আদ-দুহা সান্ত্বনা ও আশার বাণী নিয়ে নাযিল হয়।',
      what_happened_points: [
        'According to Sahih al-Bukhari, a woman (often identified as Umm Jamil, wife of Abu Lahab) remarked that his companion had forsaken him.',
        'The Prophet ﷺ felt deep longing and grief during the pause, worried he might have displeased Allah.',
        'Surah Ad-Duha swore by the serene morning light and quiet night to assure him: your Lord has neither abandoned you nor grown displeased.',
      ],
      key_people: ['Prophet Muhammad ﷺ', 'Umm Jamil (reported by classical exegetes)'],
      scholarly_confidence_note:
        'The core occasion is authentic in Sahih al-Bukhari and Muslim; estimates of the pause duration vary from several days to months across reports.',
      source_episodes: [11, 14],
      linked_verses: [
        {
          verse_key: '93:1',
          surah_number: 93,
          ayah_number: 1,
          surah_name_en: 'Ad-Duha',
          relation_type: 'revealed_here',
          note: 'Oath by the morning light and quiet night.',
        },
        {
          verse_key: '93:3',
          surah_number: 93,
          ayah_number: 3,
          surah_name_en: 'Ad-Duha',
          relation_type: 'revealed_here',
          note: 'Direct reassurance: Your Lord has not taken leave of you.',
        },
      ],
    },
    {
      event_id: 'ev_04_early_prayer_fatihah',
      era_id: 'early-revelation',
      era_label: 'Early Revelation',
      order_index: 4,
      title: 'Teaching of the Prayer & Al-Fatihah',
      date_hijri_approx: '12–10 BH',
      date_ce_approx: '611–613 CE',
      location: 'Makkah (House of Al-Arqam & Homes)',
      summary_en:
        'As early believers gathered quietly to learn the faith, Jibril taught the Prophet ﷺ ablution and prayer. Surah Al-Fatihah became the indispensable opening chapter recited in every unit of salah.',
      summary_bn:
        'প্রাথমিক মুসলিমরা যখন গোপনে দ্বীন শিখছিলেন, তখন জিবরীল (আ.) নবী ﷺ-কে ওযু ও নামাজ শিক্ষা দেন। সূরা আল-ফাতিহা প্রতিটি রাকাতের অপরিহার্য অংশ হিসেবে প্রতিষ্ঠিত হয়।',
      what_happened_points: [
        'Known as Umm al-Kitab (Mother of the Book) and As-Sab’ al-Mathani (the Seven Oft-Repeated).',
        'Balances praise of Allah’s mercy with accountability on the Day of Judgment and a direct plea for guidance.',
        'Early Muslims gathered in secret around Dar al-Arqam to recite and internalize these foundational chapters.',
      ],
      key_people: ['Prophet Muhammad ﷺ', 'Khadijah', 'Abu Bakr as-Siddiq', 'Ali ibn Abi Talib', 'Zayd ibn Harithah'],
      scholarly_confidence_note:
        'Surah Al-Fatihah’s central role in prayer from the Makkan era is firmly established; exact chronological placement relative to the earliest short surahs is discussed by Ibn Kathir.',
      source_episodes: [12, 13],
      linked_verses: [
        {
          verse_key: '1:1',
          surah_number: 1,
          ayah_number: 1,
          surah_name_en: 'Al-Fatihah',
          relation_type: 'revealed_here',
          note: 'Foundation of daily recitation and intimate dialogue with Allah.',
        },
      ],
    },
    {
      event_id: 'ev_05_abu_jahl_prayer_hostility',
      era_id: 'early-revelation',
      era_label: 'Early Revelation',
      order_index: 5,
      title: 'Abu Jahl Confronts the Prophet in Prayer',
      date_hijri_approx: '9–8 BH',
      date_ce_approx: '614–615 CE',
      location: "Masjid al-Haram (Maqam Ibrahim), Makkah",
      summary_en:
        'When public preaching began, Abu Jahl threatened to stomp upon the Prophet’s ﷺ neck if he saw him praying at the Ka’bah. Later verses of Surah Al-Alaq answered this arrogance and reaffirmed spiritual nearness in prostration.',
      summary_bn:
        'প্রকাশ্য দাওয়াত শুরু হলে আবু জাহল হুমকি দেয় যে সে নবী ﷺ-কে কাবায় নামাজ পড়তে দেখলে তাঁর ঘাড়ে পা রাখবে। সূরা আল-আলাকের পরবর্তী আয়াতগুলো সেই অহংকারের জবাব দেয় এবং সিজদার মাধ্যমে নৈকট্য অর্জনের আহ্বান জানায়।',
      what_happened_points: [
        'Abu Jahl boasted before the Quraysh assembly that he would stop Muhammad ﷺ from prostrating.',
        'When he approached, he suddenly recoiled in terror, later describing a trench of fire and wings between them.',
        'Verses 6–19 of Surah Al-Alaq diagnose human tyranny rooted in self-sufficiency and close with the command: prostrate and draw near.',
      ],
      key_people: ['Prophet Muhammad ﷺ', 'Abu Jahl (Amr ibn Hisham)'],
      scholarly_confidence_note:
        'Narrated authentically in Sahih Muslim (2797) and Tirmidhi in connection with Surah Al-Alaq 96:6–19.',
      source_episodes: [15, 16],
      linked_verses: [
        {
          verse_key: '96:9',
          surah_number: 96,
          ayah_number: 9,
          surah_name_en: "Al-'Alaq",
          relation_type: 'revealed_here',
          note: 'Direct rebuke of the one who forbids a servant when he prays.',
        },
        {
          verse_key: '96:19',
          surah_number: 96,
          ayah_number: 19,
          surah_name_en: "Al-'Alaq",
          relation_type: 'revealed_here',
          note: 'Concluding command: Do not obey him; prostrate and draw near.',
        },
      ],
    },
    {
      event_id: 'ev_06_kawthar_abtar_consolation',
      era_id: 'boycott-taif',
      era_label: "Boycott, Grief & Ta'if",
      order_index: 6,
      title: 'Mocked as “Abtar” — Revelation of Al-Kawthar',
      date_hijri_approx: '7–5 BH',
      date_ce_approx: '616–618 CE',
      location: 'Makkah',
      summary_en:
        'Following the heartbreaking loss of the Prophet’s infant son, leaders like Al-As ibn Wa’il cruelly mocked him as "abtar" (cut off with no male legacy). Allah responded with the shortest yet deeply resonant chapter: Surah Al-Kawthar.',
      summary_bn:
        'নবী ﷺ-এর পুত্রসন্তানের ইন্তেকালের পর আস ইবনে ওয়াইলসহ বিরোধীরা তাঁকে নির্দয়ভাবে ‘আবতার’ (বংশহীন ও নিঃশেষ) বলে বিদ্রূপ করে। এর জবাবে আল্লাহ তাআলা সংক্ষিপ্ততম কিন্তু গভীর অর্থবহ সূরা আল-কাওসার নাযিল করেন।',
      what_happened_points: [
        'In tribal Arabian society, lacking surviving sons was treated as erasure of a man’s name and honor.',
        'Al-Kawthar promises boundless good in this world and a river in Paradise named al-Kawthar.',
        'It redirects the Prophet ﷺ away from arguing with mockers toward grateful prayer and sacrifice.',
        'History reversed the insult: billions daily send peace upon Muhammad ﷺ, while his mockers are recalled only in shame.',
      ],
      key_people: ['Prophet Muhammad ﷺ', "Al-'As ibn Wa'il", 'Abu Lahab (in some reports)'],
      scholarly_confidence_note:
        'Majority classical commentators (Ibn Kathir, Tabari, Qurtubi) link this event to the Makkan period; a minority narration mentions Hudaybiyyah.',
      source_episodes: [19, 20],
      linked_verses: [
        {
          verse_key: '108:1',
          surah_number: 108,
          ayah_number: 1,
          surah_name_en: 'Al-Kawthar',
          relation_type: 'revealed_here',
          note: 'Promise of Al-Kawthar — abundant goodness.',
        },
        {
          verse_key: '108:3',
          surah_number: 108,
          ayah_number: 3,
          surah_name_en: 'Al-Kawthar',
          relation_type: 'revealed_here',
          note: 'Direct reversal: it is your enemy who is truly cut off.',
        },
      ],
    },
    {
      event_id: 'ev_07_hijrah_madinah',
      era_id: 'hijrah',
      era_label: 'Hijrah & Establishment',
      order_index: 7,
      title: 'Arrival in Madinah & Brotherhood of Believers',
      date_hijri_approx: '1 AH (Rabi al-Awwal)',
      date_ce_approx: '622 CE',
      location: 'Quba & Madinah al-Munawwarah',
      summary_en:
        'Completing the perilous migration from Makkah, the Prophet ﷺ established Masjid al-Nabawi, paired the Muhajirun with the Ansar in brotherhood, and drafted the Constitution of Madinah.',
      summary_bn:
        'মক্কা থেকে কঠিন হিজরত সম্পন্ন করে রাসূলুল্লাহ ﷺ মদিনায় মসজিদে নববী প্রতিষ্ঠা করেন, মুহাজির ও আনসারদের মধ্যে ভ্রাতৃত্ব স্থাপন করেন এবং মদিনা সনদ প্রণয়ন করেন।',
      what_happened_points: [
        'Masjid Quba was founded as the first mosque built upon piety.',
        'The charter of Madinah established shared civic responsibility across tribal and religious communities.',
        'The Hijrah later became Year 1 of the Islamic calendar under Umar ibn al-Khattab.',
      ],
      key_people: ['Prophet Muhammad ﷺ', 'Abu Bakr as-Siddiq', 'Sa’d ibn ar-Rabi’', 'Abdurrahman ibn Awf'],
      scholarly_confidence_note:
        'Anchor event of Islamic chronology. Connect the full GitHub dataset in Settings to explore all 310 detailed Seerah events.',
      source_episodes: [29, 31],
      linked_verses: [],
    },
    {
      event_id: 'ev_08_conquest_makkah',
      era_id: 'makkah-conquest',
      era_label: 'Conquest of Makkah',
      order_index: 8,
      title: 'Peaceful Entry & General Amnesty in Makkah',
      date_hijri_approx: '8 AH (Ramadan 20)',
      date_ce_approx: '630 CE',
      location: 'Makkah al-Mukarramah',
      summary_en:
        'Returning to his birthplace nearly eight years after fleeing in secret, the Prophet ﷺ bowed his head in humility on his mount and granted sweeping amnesty to those who had once persecuted him.',
      summary_bn:
        'গোপনে হিজরতের প্রায় আট বছর পর জন্মভূমি মক্কায় ফিরে এসে রাসূলুল্লাহ ﷺ বিনয়ে মাথা নত রেখে প্রবেশ করেন এবং তাঁর পূর্বের নির্যাতকদের সাধারণ ক্ষমা ঘোষণা করেন।',
      what_happened_points: [
        'Echoed Prophet Yusuf’s words: "No blame upon you today; may Allah forgive you."',
        'Recalled the triumph promised in Ad-Duha and Al-Kawthar—honoring truth through mercy.',
      ],
      key_people: ['Prophet Muhammad ﷺ', 'Abu Sufyan ibn Harb', 'Bilal ibn Rabah'],
      scholarly_confidence_note:
        'Universally attested across canonical hadith and Seerah compilations.',
      source_episodes: [76, 78],
      linked_verses: [
        {
          verse_key: '93:5',
          surah_number: 93,
          ayah_number: 5,
          surah_name_en: 'Ad-Duha',
          relation_type: 'references_event',
          note: 'Historical fulfillment of the promise that your Lord will give you until you are pleased.',
        },
      ],
    },
    {
      event_id: 'ev_09_farewell_passing',
      era_id: 'passing-burial',
      era_label: 'Passing & Burial',
      order_index: 9,
      title: 'Completion of the Mission & Passing in Madinah',
      date_hijri_approx: '11 AH (Rabi al-Awwal 12)',
      date_ce_approx: '632 CE',
      location: "Aisha's Chamber, Masjid al-Nabawi, Madinah",
      summary_en:
        'Shortly after delivering the Farewell Sermon affirming human equality and sacred rights, the Prophet ﷺ passed away peacefully in Madinah, leaving behind the Quran and his lived example.',
      summary_bn:
        'বিদায় হজের ভাষণে মানুষের সমতা ও মর্যাদার ঘোষণা দেওয়ার কিছুদিন পর রাসূলুল্লাহ ﷺ মদিনায় শান্তিপূর্ণভাবে ইন্তেকাল করেন এবং উম্মাহর জন্য কুরআন ও সুন্নাহ রেখে যান।',
      what_happened_points: [
        'Abu Bakr steadied the grieving community: "Whoever worshipped Muhammad, he has died; whoever worships Allah, Allah is Ever-Living and never dies."',
        'His final counsel centered on guarding the prayer and treating the vulnerable with kindness.',
      ],
      key_people: ['Prophet Muhammad ﷺ', 'Aisha bint Abi Bakr', 'Abu Bakr as-Siddiq', 'Umar ibn al-Khattab'],
      scholarly_confidence_note:
        'Well-documented across Sahih al-Bukhari and Ibn Hisham. Connect GitHub data in Settings for complete Badr, Uhud, Khandaq, Tabuk, and Burial entries.',
      source_episodes: [99, 100, 101],
      linked_verses: [],
    },
  ],
};
