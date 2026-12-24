import type { AppSurahData } from '../types/schema';
import { SOURCES } from './starterIndex';

export const STARTER_SURAHS: Record<number, AppSurahData> = {
  1: {
    surah_number: 1,
    name_ar: 'الفاتحة',
    name_en: 'Al-Fatihah',
    name_en_translation: 'The Opening',
    revelation_type: 'Makkan',
    revelation_consensus_note:
      'Strongest consensus places Al-Fatihah in Makkah before the Hijrah; a minority report suggests a second descent in Madinah to affirm its centrality.',
    ayah_count: 7,
    bismillah_header: false,
    surah_intro_digest: {
      summary:
        'Al-Fatihah is the spiritual charter of the Quran—a compact prayer in which the servant praises Allah, acknowledges sole dependence on Him, and asks for steady guidance upon the straight path.',
      themes: ['Praise & Mercy', 'Divine Sovereignty', 'Worship & Dependence', 'Guidance & Moral Clarity'],
      historical_context:
        'Revealed early in Makkah as the cornerstone of daily salah, establishing a direct, unmediated conversation between the believer and their Creator.',
      revelation_note:
        'Known as Umm al-Kitab (Mother of the Book) and As-Sab’ al-Mathani (the Seven Oft-Repeated Verses).',
      sources: [SOURCES.ibnKathir, SOURCES.maarif, SOURCES.qurtubi],
    },
    verses: [
      {
        ayah_number: 1,
        verse_key: '1:1',
        text_uthmani: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
        translation_en: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.',
        translation_bn: 'শুরু করছি আল্লাহর নামে, যিনি পরম করুণাময়, অতি দয়ালু।',
        tafseer_group_range: '1:1-4',
        words: [
          { position: 1, arabic: 'بِسْمِ', transliteration: 'Bismi', gloss_en: 'In the name of', root_ar: 'س م و', morphology: 'Preposition bi + Noun, genitive' },
          { position: 2, arabic: 'اللَّهِ', transliteration: 'Allāhi', gloss_en: 'Allah', root_ar: 'أ ل ه', morphology: 'Proper noun, genitive' },
          { position: 3, arabic: 'الرَّحْمَٰنِ', transliteration: 'Ar-Raḥmāni', gloss_en: 'The Entirely Merciful', root_ar: 'ر ح م', morphology: 'Intensive adjective (fa‘lan), genitive' },
          { position: 4, arabic: 'الرَّحِيمِ', transliteration: 'Ar-Raḥīmi', gloss_en: 'The Especially Merciful', root_ar: 'ر ح م', morphology: 'Permanent adjective (fa‘il), genitive' },
        ],
        seerah_links: [
          {
            event_id: 'ev_04_early_prayer_fatihah',
            title: 'Teaching of the Prayer & Al-Fatihah',
            era_label: 'Early Revelation',
            relation_type: 'revealed_here',
            date_approx: '611–613 CE',
          },
        ],
      },
      {
        ayah_number: 2,
        verse_key: '1:2',
        text_uthmani: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
        translation_en: 'All praise is due to Allah, Lord of the worlds.',
        translation_bn: 'সমস্ত প্রশংসা জগতসমূহের প্রতিপালক আল্লাহর জন্য।',
        tafseer_group_range: '1:1-4',
        words: [
          { position: 1, arabic: 'الْحَمْدُ', transliteration: 'Al-ḥamdu', gloss_en: 'All praise & gratitude', root_ar: 'ح م د', morphology: 'Definite verbal noun, nominative' },
          { position: 2, arabic: 'لِلَّهِ', transliteration: 'lillāhi', gloss_en: 'belongs to Allah', root_ar: 'أ ل ه', morphology: 'Preposition li + Proper noun' },
          { position: 3, arabic: 'رَبِّ', transliteration: 'Rabbi', gloss_en: 'Lord / Sustainer', root_ar: 'ر ب ب', morphology: 'Noun in construct (idafah), genitive' },
          { position: 4, arabic: 'الْعَالَمِينَ', transliteration: 'al-‘ālamīn', gloss_en: 'of all worlds', root_ar: 'ع ل م', morphology: 'Sound masculine plural noun, genitive' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 3,
        verse_key: '1:3',
        text_uthmani: 'الرَّحْمَٰنِ الرَّحِيمِ',
        translation_en: 'The Entirely Merciful, the Especially Merciful.',
        translation_bn: 'যিনি পরম করুণাময়, অতি দয়ালু।',
        tafseer_group_range: '1:1-4',
        words: [
          { position: 1, arabic: 'الرَّحْمَٰنِ', transliteration: 'Ar-Raḥmāni', gloss_en: 'The Entirely Merciful', root_ar: 'ر ح م', morphology: 'Intensive adjective, genitive' },
          { position: 2, arabic: 'الرَّحِيمِ', transliteration: 'Ar-Raḥīmi', gloss_en: 'The Especially Merciful', root_ar: 'ر ح م', morphology: 'Permanent adjective, genitive' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 4,
        verse_key: '1:4',
        text_uthmani: 'مَالِكِ يَوْمِ الدِّينِ',
        translation_en: 'Sovereign of the Day of Recompense.',
        translation_bn: 'প্রতিফল দিবসের মালিক।',
        tafseer_group_range: '1:1-4',
        words: [
          { position: 1, arabic: 'مَالِكِ', transliteration: 'Māliki', gloss_en: 'Master / Sovereign', root_ar: 'م ل ك', morphology: 'Active participle, genitive' },
          { position: 2, arabic: 'يَوْمِ', transliteration: 'yawmi', gloss_en: 'of the Day', root_ar: 'ي و م', morphology: 'Noun in construct, genitive' },
          { position: 3, arabic: 'الدِّينِ', transliteration: 'ad-dīn', gloss_en: 'of Judgment / Recompense', root_ar: 'د ي ن', morphology: 'Definite noun, genitive' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 5,
        verse_key: '1:5',
        text_uthmani: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
        translation_en: 'It is You we worship and You we ask for help.',
        translation_bn: 'আমরা কেবল আপনারই ইবাদত করি এবং কেবল আপনারই কাছে সাহায্য প্রার্থনা করি।',
        tafseer_group_range: '1:5-7',
        words: [
          { position: 1, arabic: 'إِيَّاكَ', transliteration: 'Iyyāka', gloss_en: 'You alone', root_ar: null, morphology: 'Detached accusative pronoun (fronted for exclusivity)' },
          { position: 2, arabic: 'نَعْبُدُ', transliteration: 'na‘budu', gloss_en: 'we worship', root_ar: 'ع ب د', morphology: 'Present tense verb, 1st pl.' },
          { position: 3, arabic: 'وَإِيَّاكَ', transliteration: 'wa-iyyāka', gloss_en: 'and You alone', root_ar: null, morphology: 'Conjunction + detached accusative pronoun' },
          { position: 4, arabic: 'نَسْتَعِينُ', transliteration: 'nasta‘īn', gloss_en: 'we seek help from', root_ar: 'ع و ن', morphology: 'Form X verb, present 1st pl.' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 6,
        verse_key: '1:6',
        text_uthmani: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ',
        translation_en: 'Guide us to the straight path —',
        translation_bn: 'আমাদেরকে সরল পথ দেখান।',
        tafseer_group_range: '1:5-7',
        words: [
          { position: 1, arabic: 'اهْدِنَا', transliteration: 'Ihdinā', gloss_en: 'Guide us', root_ar: 'ه د ي', morphology: 'Imperative verb (du‘a) + 1st pl. object pronoun' },
          { position: 2, arabic: 'الصِّرَاطَ', transliteration: 'aṣ-ṣirāṭa', gloss_en: 'to the path', root_ar: 'ص ر ط', morphology: 'Definite noun, accusative' },
          { position: 3, arabic: 'الْمُسْتَقِيمَ', transliteration: 'al-mustaqīm', gloss_en: 'the straight', root_ar: 'ق و م', morphology: 'Form X active participle, accusative' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 7,
        verse_key: '1:7',
        text_uthmani: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
        translation_en: 'The path of those upon whom You have bestowed favor, not of those who have evoked anger or of those who are astray.',
        translation_bn: 'সেই সমস্ত লোকদের পথ, যাদেরকে আপনি নেয়ামত দান করেছেন; তাদের পথ নয় যারা গজবপ্রাপ্ত এবং তাদেরও নয় যারা পথভ্রষ্ট।',
        tafseer_group_range: '1:5-7',
        words: [
          { position: 1, arabic: 'صِرَاطَ', transliteration: 'Ṣirāṭa', gloss_en: 'The path', root_ar: 'ص ر ط', morphology: 'Appositive noun, accusative' },
          { position: 2, arabic: 'الَّذِينَ', transliteration: 'alladhīna', gloss_en: 'of those who', root_ar: null, morphology: 'Relative pronoun, pl.' },
          { position: 3, arabic: 'أَنْعَمْتَ', transliteration: 'an‘amta', gloss_en: 'You bestowed favor', root_ar: 'ن ع م', morphology: 'Form IV past verb, 2nd sg.' },
          { position: 4, arabic: 'عَلَيْهِمْ', transliteration: '‘alayhim', gloss_en: 'upon them', root_ar: null, morphology: 'Preposition + 3rd pl. pronoun' },
          { position: 5, arabic: 'غَيْرِ', transliteration: 'ghayri', gloss_en: 'not of', root_ar: 'غ ي ر', morphology: 'Noun of exclusion, genitive' },
          { position: 6, arabic: 'الْمَغْضُوبِ', transliteration: 'al-maghḍūbi', gloss_en: 'those evoking anger', root_ar: 'غ ض ب', morphology: 'Passive participle, genitive' },
          { position: 7, arabic: 'عَلَيْهِمْ', transliteration: '‘alayhim', gloss_en: 'upon them', root_ar: null, morphology: 'Preposition + 3rd pl. pronoun' },
          { position: 8, arabic: 'وَلَا', transliteration: 'wa-lā', gloss_en: 'and not', root_ar: null, morphology: 'Conjunction + negation' },
          { position: 9, arabic: 'الضَّالِّينَ', transliteration: 'aḍ-ḍāllīn', gloss_en: 'those who go astray', root_ar: 'ض ل ل', morphology: 'Active participle, pl. genitive' },
        ],
        seerah_links: [],
      },
    ],
    ayah_digests: {
      '1:1': {
        headline: 'Beginning every pursuit anchored in Allah’s encompassing mercy',
        headline_sources: [SOURCES.ibnKathir, SOURCES.maarif],
        shan_e_nuzul: null,
        takeaway_bn: {
          summary:
            'কুরআনের শুরুই হচ্ছে বিসমিল্লাহ দিয়ে—যাতে বান্দা প্রতিটি কাজের সূচনায় আল্লাহর করুণা ও দয়ার আশ্রয় গ্রহণ করে এবং অহংকারমুক্ত হয়ে শুরু করে।',
          sources: [SOURCES.ahsanulBayaan, SOURCES.maarif],
        },
        word_spotlights: [
          {
            arabic: 'الرَّحْمَٰنِ الرَّحِيمِ',
            transliteration: 'Ar-Raḥmān Ar-Raḥīm',
            root_ar: 'ر ح م',
            insight:
              'Both stem from raḥmah (mercy, connected linguistically to the womb). Ar-Rahman captures vast, overflowing mercy for all creation; Ar-Rahim emphasizes enduring, targeted mercy especially for believers.',
            sources: [SOURCES.ibnKathir, SOURCES.qurtubi],
          },
        ],
        arabic_nuances_explained: [
          {
            topic: 'Two adjective patterns of mercy',
            explanation:
              'The Arabic pattern fa‘lān (Raḥmān) conveys intensity and fullness right now (like a cup overflowing), whereas fa‘īl (Raḥīm) indicates a permanent, abiding attribute.',
            sources: [SOURCES.qurtubi, SOURCES.tabari],
          },
        ],
        key_lessons: {
          points: [
            'Mercy precedes law and judgment as the first lens through which we meet Allah.',
            'Opening daily tasks with Bismillah shifts the heart from self-reliance to humble trust.',
          ],
          sources: [SOURCES.saadi, SOURCES.maarif],
        },
      },
      '1:5': {
        headline: 'The hinge of the surah: exclusivity in worship and reliance',
        headline_sources: [SOURCES.ibnKathir, SOURCES.saadi],
        shan_e_nuzul: null,
        takeaway_bn: {
          summary:
            'এই আয়াতটি বান্দা ও রবের মধ্যে সেতুবন্ধন। এখানে একবচন নয় বরং ‘আমরা’ ব্যবহার করে সমগ্র উম্মাহর সম্মিলিত বিনয় ও নির্ভরতাকে প্রকাশ করা হয়েছে।',
          sources: [SOURCES.ahsanulBayaan],
        },
        word_spotlights: [
          {
            arabic: 'إِيَّاكَ',
            transliteration: 'Iyyāka',
            root_ar: null,
            insight:
              'By placing the object pronoun "You" before the verb "we worship," Arabic grammar creates sharp exclusivity: You and no one else.',
            sources: [SOURCES.ibnKathir, SOURCES.tabari],
          },
        ],
        arabic_nuances_explained: [
          {
            topic: 'Shift from third person to direct address',
            explanation:
              'Verses 2–4 speak of Allah in the third person ("Praise belongs to Allah"). Overwhelmed by gratitude and awe, verse 5 turns straight to second person: "You alone we worship."',
            sources: [SOURCES.qurtubi, SOURCES.maarif],
          },
          {
            topic: 'Collective plural "we"',
            explanation:
              'Even when praying alone, a believer says "we worship" and "guide us," anchoring solitary devotion inside the global community of believers.',
            sources: [SOURCES.saadi],
          },
        ],
        key_lessons: {
          points: [
            'Worship without seeking Allah’s help breeds pride; asking help without worship breeds entitlement.',
            'Sincere devotion and honest dependence walk together.',
          ],
          sources: [SOURCES.ibnKathir, SOURCES.saadi],
        },
      },
      '1:6': {
        headline: 'Why even guided believers ask for guidance every single day',
        headline_sources: [SOURCES.ibnKathir, SOURCES.maarif],
        shan_e_nuzul: null,
        takeaway_bn: {
          summary:
            'প্রতিদিন অন্তত সতেরো বার এই দোয়া পড়ার অর্থ হলো—হিদায়াত একবার পেয়েই শেষ হয়ে যায় না; বরং প্রতিটি পদক্ষেপে অবিচল থাকার জন্য আল্লাহর সাহায্য প্রয়োজন।',
          sources: [SOURCES.ahsanulBayaan, SOURCES.maarif],
        },
        arabic_nuances_explained: [
          {
            topic: 'Ihdinā without a preposition',
            explanation:
              'Omitting the preposition ("to") gives ihdinā layered depth: show us the path, enable us to walk it, increase us in clarity, and keep us firm upon it until the end.',
            sources: [SOURCES.ibnKathir],
          },
        ],
        key_lessons: {
          points: [
            'Guidance is a lifelong journey needing daily renewal, not a one-time certificate.',
            'True clarity unites sound knowledge with faithful action.',
          ],
          sources: [SOURCES.saadi],
        },
      },
    },
    group_digests: {
      '1:1-4': {
        headline: 'Praise framed by nurturing Lordship, mercy, and ultimate justice',
        headline_sources: [SOURCES.ibnKathir, SOURCES.maarif],
        shan_e_nuzul: null,
        takeaway_bn: {
          summary:
            'প্রথম চার আয়াতে আল্লাহর প্রশংসা, সার্বভৌমত্ব, দয়া এবং শেষ বিচারের ন্যায়বিচারের পরিচয় তুলে ধরা হয়েছে—যা বান্দার অন্তরে আশা ও শ্রদ্ধার ভারসাম্য তৈরি করে।',
          sources: [SOURCES.ahsanulBayaan, SOURCES.maarif],
        },
        arabic_nuances_explained: [
          {
            topic: 'Balance of mercy and accountability',
            explanation:
              'The title Rabb encompasses patient nurturing; Raḥmān and Raḥīm cultivate hope; Sovereign of Judgment Day anchors moral responsibility.',
            sources: [SOURCES.saadi],
          },
        ],
        key_lessons: {
          points: [
            'Start every prayer by remembering who Allah is before making a single request.',
            'Healthy faith balances loving hope in mercy with sober reverence for justice.',
          ],
          sources: [SOURCES.ibnKathir, SOURCES.maarif],
        },
      },
      '1:5-7': {
        headline: 'Pledge of devotion followed by the prayer for steady company on the path',
        headline_sources: [SOURCES.ibnKathir, SOURCES.tabari],
        shan_e_nuzul: null,
        takeaway_bn: {
          summary:
            'শেষ তিন আয়াতে ইবাদতের অঙ্গীকারের পর সরল পথের প্রার্থনা করা হয়েছে—যা জ্ঞান ও আমলের সমন্বয়ে সত্যনিষ্ঠ মানুষের পদাঙ্ক অনুসরণের শিক্ষা দেয়।',
          sources: [SOURCES.ahsanulBayaan],
        },
        arabic_nuances_explained: [
          {
            topic: 'Knowledge paired with action',
            explanation:
              'Classical commentators note two ways off the path: knowing truth yet resisting it (evoking anger), and acting with zeal without sound knowledge (going astray).',
            sources: [SOURCES.ibnKathir, SOURCES.tabari],
          },
        ],
        key_lessons: {
          points: [
            'We ask for the company of righteous predecessors—prophets, truthful ones, and witnesses to truth.',
            'The highest gift worth asking for repeatedly is guidance itself.',
          ],
          sources: [SOURCES.saadi],
        },
      },
    },
  },

  93: {
    surah_number: 93,
    name_ar: 'الضحى',
    name_en: 'Ad-Duha',
    name_en_translation: 'The Morning Brightness',
    revelation_type: 'Makkan',
    revelation_consensus_note:
      'Consensus Makkan revelation delivered to console the Prophet ﷺ after the early pause in revelation (Fatrat al-Wahy).',
    ayah_count: 11,
    bismillah_header: true,
    surah_intro_digest: {
      summary:
        'A tender, intimate surah spoken directly to a wounded heart. Allah swears by the serene morning light and restful night, reminds His Prophet ﷺ of past care, promises brighter days ahead, and turns gratitude into compassionate service.',
      themes: ['Divine Consolation', 'Hope After Hardship', 'Memory of Past Mercy', 'Care for the Vulnerable'],
      historical_context:
        'Revealed when revelation briefly paused in Makkah and opponents taunted the Prophet ﷺ, claiming his Lord had abandoned him.',
      revelation_note: 'Recorded in Sahih al-Bukhari (4950) and Sahih Muslim (1797).',
      sources: [SOURCES.ibnKathir, SOURCES.alWahidi, SOURCES.maarif],
    },
    verses: [
      {
        ayah_number: 1,
        verse_key: '93:1',
        text_uthmani: 'وَالضُّحَىٰ',
        translation_en: 'By the morning brightness,',
        translation_bn: 'শপথ পূর্বাহ্নের উজ্জ্বল আলোর,',
        tafseer_group_range: '93:1-5',
        words: [
          { position: 1, arabic: 'وَالضُّحَىٰ', transliteration: 'Waḍ-ḍuḥā', gloss_en: 'By the morning brightness', root_ar: 'ض ح و', morphology: 'Oath particle wa + definite noun' },
        ],
        seerah_links: [
          {
            event_id: 'ev_03_fatrat_al_wahy',
            title: 'Pause in Revelation & Consolation of Ad-Duha',
            era_label: 'Early Revelation',
            relation_type: 'revealed_here',
            date_approx: '611–612 CE',
          },
        ],
      },
      {
        ayah_number: 2,
        verse_key: '93:2',
        text_uthmani: 'وَاللَّيْلِ إِذَا سَجَىٰ',
        translation_en: 'And by the night when it covers with stillness,',
        translation_bn: 'এবং শপথ রাতের, যখন তা নিস্তব্ধ ও গভীর হয়,',
        tafseer_group_range: '93:1-5',
        words: [
          { position: 1, arabic: 'وَاللَّيْلِ', transliteration: 'Wal-layli', gloss_en: 'And by the night', root_ar: 'ل ي ل', morphology: 'Conjunction/oath + definite noun' },
          { position: 2, arabic: 'إِذَا', transliteration: 'idhā', gloss_en: 'when', root_ar: null, morphology: 'Temporal conditional particle' },
          { position: 3, arabic: 'سَجَىٰ', transliteration: 'sajā', gloss_en: 'it grows still & calm', root_ar: 'س ج و', morphology: 'Past tense verb, 3rd sg.' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 3,
        verse_key: '93:3',
        text_uthmani: 'مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ',
        translation_en: 'Your Lord has not taken leave of you, nor has He detested you.',
        translation_bn: 'আপনার রব আপনাকে পরিত্যাগ করেননি এবং আপনার প্রতি অসন্তুষ্টও হননি।',
        tafseer_group_range: '93:1-5',
        words: [
          { position: 1, arabic: 'مَا', transliteration: 'Mā', gloss_en: 'Not', root_ar: null, morphology: 'Negative particle' },
          { position: 2, arabic: 'وَدَّعَكَ', transliteration: 'wadda‘aka', gloss_en: 'has forsaken / bid farewell to you', root_ar: 'و د ع', morphology: 'Form II past verb + 2nd sg. pronoun' },
          { position: 3, arabic: 'رَبُّكَ', transliteration: 'Rabbuka', gloss_en: 'your Lord', root_ar: 'ر ب ب', morphology: 'Noun + possessive pronoun' },
          { position: 4, arabic: 'وَمَا', transliteration: 'wa-mā', gloss_en: 'and not', root_ar: null, morphology: 'Conjunction + negation' },
          { position: 5, arabic: 'قَلَىٰ', transliteration: 'qalā', gloss_en: 'has He grown displeased', root_ar: 'ق ل و', morphology: 'Past tense verb, 3rd sg.' },
        ],
        seerah_links: [
          {
            event_id: 'ev_03_fatrat_al_wahy',
            title: 'Pause in Revelation & Consolation of Ad-Duha',
            era_label: 'Early Revelation',
            relation_type: 'revealed_here',
            date_approx: '611–612 CE',
          },
        ],
      },
      {
        ayah_number: 4,
        verse_key: '93:4',
        text_uthmani: 'وَلَلْآخِرَةُ خَيْرٌ لَّكَ مِنَ الْأُولَىٰ',
        translation_en: 'And the Hereafter is better for you than the first [life].',
        translation_bn: 'আর আপনার জন্য পরবর্তীকাল পূর্ববর্তীকালের চেয়ে অবশ্যই উত্তম।',
        tafseer_group_range: '93:1-5',
        words: [
          { position: 1, arabic: 'وَلَلْآخِرَةُ', transliteration: 'Wa-lal-ākhiratu', gloss_en: 'And surely the hereafter / what comes next', root_ar: 'أ خ ر', morphology: 'Emphatic lām + definite noun' },
          { position: 2, arabic: 'خَيْرٌ', transliteration: 'khayrun', gloss_en: 'is better', root_ar: 'خ ي ر', morphology: 'Elative noun, nominative' },
          { position: 3, arabic: 'لَّكَ', transliteration: 'laka', gloss_en: 'for you', root_ar: null, morphology: 'Preposition + 2nd sg. pronoun' },
          { position: 4, arabic: 'مِنَ', transliteration: 'mina', gloss_en: 'than', root_ar: null, morphology: 'Preposition' },
          { position: 5, arabic: 'الْأُولَىٰ', transliteration: 'al-ūlā', gloss_en: 'the first / earlier', root_ar: 'أ و ل', morphology: 'Definite adjective, genitive' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 5,
        verse_key: '93:5',
        text_uthmani: 'وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ',
        translation_en: 'And your Lord is going to give you, and you will be satisfied.',
        translation_bn: 'অচিরেই আপনার রব আপনাকে এত দান করবেন যে আপনি সন্তুষ্ট হয়ে যাবেন।',
        tafseer_group_range: '93:1-5',
        words: [
          { position: 1, arabic: 'وَلَسَوْفَ', transliteration: 'Wa-la-sawfa', gloss_en: 'And surely soon', root_ar: null, morphology: 'Emphatic lām + future particle' },
          { position: 2, arabic: 'يُعْطِيكَ', transliteration: 'yu‘ṭīka', gloss_en: 'He will give you', root_ar: 'ع ط و', morphology: 'Form IV present verb + object pronoun' },
          { position: 3, arabic: 'رَبُّكَ', transliteration: 'Rabbuka', gloss_en: 'your Lord', root_ar: 'ر ب ب', morphology: 'Noun + possessive pronoun' },
          { position: 4, arabic: 'فَتَرْضَىٰ', transliteration: 'fatarḍā', gloss_en: 'so you will be pleased', root_ar: 'ر ض و', morphology: 'Result fa + present verb' },
        ],
        seerah_links: [
          {
            event_id: 'ev_08_conquest_makkah',
            title: 'Peaceful Entry & General Amnesty in Makkah',
            era_label: 'Conquest of Makkah',
            relation_type: 'references_event',
            date_approx: '630 CE',
          },
        ],
      },
      {
        ayah_number: 6,
        verse_key: '93:6',
        text_uthmani: 'أَلَمْ يَجِدْكَ يَتِيمًا فَآوَىٰ',
        translation_en: 'Did He not find you an orphan and give [you] refuge?',
        translation_bn: 'তিনি কি আপনাকে এতিম অবস্থায় পাননি এবং আশ্রয় দান করেননি?',
        tafseer_group_range: '93:6-8',
        words: [
          { position: 1, arabic: 'أَلَمْ', transliteration: 'Alam', gloss_en: 'Did not', root_ar: null, morphology: 'Interrogative + negation' },
          { position: 2, arabic: 'يَجِدْكَ', transliteration: 'yajidka', gloss_en: 'He find you', root_ar: 'و ج د', morphology: 'Jussive present verb + pronoun' },
          { position: 3, arabic: 'يَتِيمًا', transliteration: 'yatīman', gloss_en: 'an orphan', root_ar: 'ي ت م', morphology: 'Indefinite noun, accusative' },
          { position: 4, arabic: 'فَآوَىٰ', transliteration: 'fa-āwā', gloss_en: 'and shelter you', root_ar: 'أ و ي', morphology: 'Form IV past verb' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 7,
        verse_key: '93:7',
        text_uthmani: 'وَوَجَدَكَ ضَالًّا فَهَدَىٰ',
        translation_en: 'And He found you lost and guided [you],',
        translation_bn: 'তিনি আপনাকে পথের সন্ধানে পেয়েছেন, অতঃপর পথপ্রদর্শন করেছেন,',
        tafseer_group_range: '93:6-8',
        words: [
          { position: 1, arabic: 'وَوَجَدَكَ', transliteration: 'Wa-wajadaka', gloss_en: 'And He found you', root_ar: 'و ج د', morphology: 'Past verb + object pronoun' },
          { position: 2, arabic: 'ضَالًّا', transliteration: 'ḍāllan', gloss_en: 'seeking the way / unaware of scripture', root_ar: 'ض ل ل', morphology: 'Active participle, accusative' },
          { position: 3, arabic: 'فَهَدَىٰ', transliteration: 'fahadā', gloss_en: 'and guided you', root_ar: 'ه د ي', morphology: 'Past verb, 3rd sg.' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 8,
        verse_key: '93:8',
        text_uthmani: 'وَوَجَدَكَ عَائِلًا فَأَغْنَىٰ',
        translation_en: 'And He found you in need and made [you] self-sufficient.',
        translation_bn: 'তিনি আপনাকে অভাবগ্রস্ত অবস্থায় পেয়েছেন, অতঃপর অভাবমুক্ত করেছেন।',
        tafseer_group_range: '93:6-8',
        words: [
          { position: 1, arabic: 'وَوَجَدَكَ', transliteration: 'Wa-wajadaka', gloss_en: 'And He found you', root_ar: 'و ج د', morphology: 'Past verb + object pronoun' },
          { position: 2, arabic: 'عَائِلًا', transliteration: '‘ā’ilan', gloss_en: 'in need / dependent', root_ar: 'ع و ل', morphology: 'Active participle, accusative' },
          { position: 3, arabic: 'فَأَغْنَىٰ', transliteration: 'fa-aghnā', gloss_en: 'and enriched you', root_ar: 'غ ن ي', morphology: 'Form IV past verb' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 9,
        verse_key: '93:9',
        text_uthmani: 'فَأَمَّا الْيَتِيمَ فَلَا تَقْهَرْ',
        translation_en: 'So as for the orphan, do not oppress [him].',
        translation_bn: 'অতএব এতিমের প্রতি আপনি কঠোর হবেন না।',
        tafseer_group_range: '93:9-11',
        words: [
          { position: 1, arabic: 'فَأَمَّا', transliteration: 'Fa-ammā', gloss_en: 'So as for', root_ar: null, morphology: 'Topicalizing particle' },
          { position: 2, arabic: 'الْيَتِيمَ', transliteration: 'al-yatīma', gloss_en: 'the orphan', root_ar: 'ي ت م', morphology: 'Definite noun, fronted accusative' },
          { position: 3, arabic: 'فَلَا', transliteration: 'falā', gloss_en: 'then do not', root_ar: null, morphology: 'Result fa + prohibitive lā' },
          { position: 4, arabic: 'تَقْهَرْ', transliteration: 'taqhar', gloss_en: 'oppress or overpower', root_ar: 'ق ه ر', morphology: 'Jussive verb, 2nd sg.' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 10,
        verse_key: '93:10',
        text_uthmani: 'وَأَمَّا السَّائِلَ فَلَا تَنْهَرْ',
        translation_en: 'And as for the petitioner, do not repel [him].',
        translation_bn: 'এবং কোনো প্রার্থীকে ধমক দিয়ে ফিরিয়ে দেবেন না।',
        tafseer_group_range: '93:9-11',
        words: [
          { position: 1, arabic: 'وَأَمَّا', transliteration: 'Wa-ammā', gloss_en: 'And as for', root_ar: null, morphology: 'Topicalizing particle' },
          { position: 2, arabic: 'السَّائِلَ', transliteration: 'as-sā’ila', gloss_en: 'the one who asks', root_ar: 'س أ ل', morphology: 'Active participle, accusative' },
          { position: 3, arabic: 'فَلَا', transliteration: 'falā', gloss_en: 'then do not', root_ar: null, morphology: 'Result fa + prohibitive lā' },
          { position: 4, arabic: 'تَنْهَرْ', transliteration: 'tanhar', gloss_en: 'chide or repel harshly', root_ar: 'ن ه ر', morphology: 'Jussive verb, 2nd sg.' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 11,
        verse_key: '93:11',
        text_uthmani: 'وَأَمَّا بِنِعْمَةِ رَبِّكَ فَحَدِّثْ',
        translation_en: 'But as for the favor of your Lord, report [it].',
        translation_bn: 'আর আপনার রবের নেয়ামতের কথা প্রকাশ ও আলোচনা করুন।',
        tafseer_group_range: '93:9-11',
        words: [
          { position: 1, arabic: 'وَأَمَّا', transliteration: 'Wa-ammā', gloss_en: 'And as for', root_ar: null, morphology: 'Topicalizing particle' },
          { position: 2, arabic: 'بِنِعْمَةِ', transliteration: 'bini‘mati', gloss_en: 'the favor of', root_ar: 'ن ع م', morphology: 'Preposition + noun' },
          { position: 3, arabic: 'رَبِّكَ', transliteration: 'Rabbika', gloss_en: 'your Lord', root_ar: 'ر ب ب', morphology: 'Noun + possessive pronoun' },
          { position: 4, arabic: 'فَحَدِّثْ', transliteration: 'faḥaddith', gloss_en: 'speak / recount with gratitude', root_ar: 'ح د ث', morphology: 'Form II imperative verb' },
        ],
        seerah_links: [],
      },
    ],
    ayah_digests: {
      '93:3': {
        headline: 'A pause in care is never abandonment',
        headline_sources: [SOURCES.ibnKathir, SOURCES.alWahidi],
        shan_e_nuzul: {
          summary:
            'After a period without new revelation (Fatrat al-Wahy), a woman in Makkah mocked the Prophet ﷺ, saying his Lord had abandoned him. Allah responded with this gentle negation.',
          sources: [SOURCES.alWahidi, SOURCES.ibnKathir],
        },
        takeaway_bn: {
          summary:
            'ওহীর সাময়িক বিরতি কখনোই পরিত্যাগ নয়। মানুষের কঠিন সময়েও আল্লাহর অনুগ্রহ নীরবে কাজ করে চলে—এই আয়াতটি সেই গভীর আশ্বাস দেয়।',
          sources: [SOURCES.ahsanulBayaan],
        },
        word_spotlights: [
          {
            arabic: 'وَدَّعَكَ',
            transliteration: 'Wadda‘aka',
            root_ar: 'و د ع',
            insight:
              'Unlike a simple departure, wadda‘a is to bid a formal farewell—cutting off closeness. Even the pronoun "-ka" (you) is omitted from the second verb qalā to avoid pairing the Prophet’s beloved presence with the word for dislike.',
            sources: [SOURCES.qurtubi, SOURCES.maarif],
          },
        ],
        arabic_nuances_explained: [
          {
            topic: 'Delicate omission of the object pronoun',
            explanation:
              'The verse says "mā wadda‘aka... wa-mā qalā" rather than "wa-mā qalāka"—classical rhetoricians note this poetic restraint keeps the tone deeply affectionate.',
            sources: [SOURCES.qurtubi],
          },
        ],
        key_lessons: {
          points: [
            'Silence or delay in answers does not mean absence of divine love.',
            'Notice how Allah addresses Himself as "Rabbuka" (your nurturing Lord) to reinforce personal care.',
          ],
          sources: [SOURCES.saadi, SOURCES.maarif],
        },
      },
    },
    group_digests: {
      '93:1-5': {
        headline: 'Morning brightness and quiet night both serve as signs of mercy',
        headline_sources: [SOURCES.ibnKathir, SOURCES.saadi],
        shan_e_nuzul: {
          summary:
            'Revealed following the temporary pause in revelation (Fatrat al-Wahy) to soothe the Prophet’s heart against mockery.',
          sources: [SOURCES.alWahidi, SOURCES.ibnKathir],
        },
        takeaway_bn: {
          summary:
            'যেভাবে রাতের নিস্তব্ধতা বিশ্রামের জন্য এবং সকালের আলো সজীবতার জন্য, তেমনি কষ্টের পরও আল্লাহর পক্ষ থেকে প্রশান্তি ও কল্যাণ আসে।',
          sources: [SOURCES.ahsanulBayaan],
        },
        arabic_nuances_explained: [
          {
            topic: 'Sajā — the calm night, not the harsh one',
            explanation:
              'Sajā describes a night that is hushed, restful, and peaceful—turning even the metaphor for waiting into an image of mercy.',
            sources: [SOURCES.tabari, SOURCES.qurtubi],
          },
        ],
        key_lessons: {
          points: [
            'Just as night prepares the earth for sunrise, seasons of waiting prepare the heart for growth.',
            'Hope is anchored in the promise of what lies ahead, both in life and the Hereafter.',
          ],
          sources: [SOURCES.saadi],
        },
      },
      '93:6-8': {
        headline: 'Recall three past rescues to steady your heart for the future',
        headline_sources: [SOURCES.ibnKathir, SOURCES.maarif],
        shan_e_nuzul: null,
        takeaway_bn: {
          summary:
            'এতিম অবস্থায় আশ্রয়, দিকনির্দেশনার অন্বেষণে হিদায়াত এবং অভাবে সচ্ছলতা—অতীতের এই তিনটি নেয়ামত স্মরণ করিয়ে ভবিষ্যতের প্রতি আস্থা দৃঢ় করা হয়েছে।',
          sources: [SOURCES.ahsanulBayaan],
        },
        key_lessons: {
          points: [
            'Gratitude grows when we pause to review how Allah carried us through earlier vulnerabilities.',
            'True richness (ghinā) in the prophetic sense is contentment of the heart.',
          ],
          sources: [SOURCES.ibnKathir, SOURCES.saadi],
        },
      },
      '93:9-11': {
        headline: 'Every gift remembered becomes a duty of gentleness toward others',
        headline_sources: [SOURCES.ibnKathir, SOURCES.qurtubi],
        shan_e_nuzul: null,
        takeaway_bn: {
          summary:
            'তিনটি অতীত অনুগ্রহের বিপরীতে তিনটি দায়িত্ব: এতিমের প্রতি মমতা, সাহায্যপ্রার্থীর প্রতি নম্রতা এবং আল্লাহর নেয়ামতের কৃতজ্ঞ প্রচার।',
          sources: [SOURCES.ahsanulBayaan, SOURCES.maarif],
        },
        arabic_nuances_explained: [
          {
            topic: 'Mirror symmetry with verses 6–8',
            explanation:
              'Sheltered as an orphan → never oppress the orphan. Guided when seeking → never turn away the seeker of help or knowledge. Enriched when in need → speak gratefully of Allah’s bounty.',
            sources: [SOURCES.qurtubi, SOURCES.saadi],
          },
        ],
        key_lessons: {
          points: [
            'If you cannot give material aid, still respond with dignity and gentle speech.',
            'Empathy flows naturally from remembering our own times of need.',
          ],
          sources: [SOURCES.saadi],
        },
      },
    },
  },

  96: {
    surah_number: 96,
    name_ar: 'العلق',
    name_en: "Al-'Alaq",
    name_en_translation: 'The Clinging Clot',
    revelation_type: 'Makkan',
    revelation_consensus_note:
      'Verses 1–5 are unanimously recognized as the very first revelation in Cave Hira (610 CE). Verses 6–19 came later amid Abu Jahl’s hostility.',
    ayah_count: 19,
    bismillah_header: true,
    surah_intro_digest: {
      summary:
        'Al-Alaq opens the entire Quranic story in Cave Hira with the command to read in the name of the Creator who teaches by the pen. Its second movement warns against arrogance born of self-sufficiency and ends with the intimate command to prostrate and draw near.',
      themes: ['Sacred Knowledge & Literacy', 'Humility of Origin', 'Warning Against Tyranny', 'Nearness Through Prostration'],
      historical_context:
        'Two distinct Makkan moments: the awe-inspiring first revelation to Muhammad ﷺ (vv. 1–5) and a later confrontation with Abu Jahl at the Ka’bah (vv. 6–19).',
      revelation_note: 'First revelation attested in Sahih al-Bukhari (3) and Sahih Muslim (160).',
      sources: [SOURCES.ibnKathir, SOURCES.alWahidi, SOURCES.maarif],
    },
    verses: [
      {
        ayah_number: 1,
        verse_key: '96:1',
        text_uthmani: 'اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ',
        translation_en: 'Recite in the name of your Lord who created —',
        translation_bn: 'পড়ুন আপনার রবের নামে, যিনি সৃষ্টি করেছেন—',
        tafseer_group_range: '96:1-5',
        words: [
          { position: 1, arabic: 'اقْرَأْ', transliteration: 'Iqra’', gloss_en: 'Read / Recite', root_ar: 'ق ر أ', morphology: 'Imperative verb, 2nd sg.' },
          { position: 2, arabic: 'بِاسْمِ', transliteration: 'bismi', gloss_en: 'in the name of', root_ar: 'س م و', morphology: 'Preposition + noun' },
          { position: 3, arabic: 'رَبِّكَ', transliteration: 'Rabbika', gloss_en: 'your Lord', root_ar: 'ر ب ب', morphology: 'Noun + possessive pronoun' },
          { position: 4, arabic: 'الَّذِي', transliteration: 'alladhī', gloss_en: 'who', root_ar: null, morphology: 'Relative pronoun' },
          { position: 5, arabic: 'خَلَقَ', transliteration: 'khalaqa', gloss_en: 'created', root_ar: 'خ ل ق', morphology: 'Past tense verb, 3rd sg.' },
        ],
        seerah_links: [
          {
            event_id: 'ev_02_first_revelation',
            title: 'The First Revelation: Iqra in Cave Hira',
            era_label: 'Early Revelation',
            relation_type: 'revealed_here',
            date_approx: '610 CE',
          },
          {
            event_id: 'ev_01_cave_hira_retreat',
            title: 'Seclusion and Contemplation in Cave Hira',
            era_label: 'Pre-Islamic Makkah',
            relation_type: 'discussed_in_seerah',
            date_approx: '607–610 CE',
          },
        ],
      },
      {
        ayah_number: 2,
        verse_key: '96:2',
        text_uthmani: 'خَلَقَ الْإِنسَانَ مِنْ عَلَقٍ',
        translation_en: 'Created humanity from a clinging substance.',
        translation_bn: 'মানুষকে সৃষ্টি করেছেন এক ঝুলন্ত জমাটবদ্ধ বস্তু থেকে।',
        tafseer_group_range: '96:1-5',
        words: [
          { position: 1, arabic: 'خَلَقَ', transliteration: 'Khalaqa', gloss_en: 'He created', root_ar: 'خ ل ق', morphology: 'Past verb, 3rd sg.' },
          { position: 2, arabic: 'الْإِنسَانَ', transliteration: 'al-insāna', gloss_en: 'humankind', root_ar: 'أ ن س', morphology: 'Definite noun, accusative' },
          { position: 3, arabic: 'مِنْ', transliteration: 'min', gloss_en: 'from', root_ar: null, morphology: 'Preposition' },
          { position: 4, arabic: 'عَلَقٍ', transliteration: '‘alaq', gloss_en: 'a clinging substance', root_ar: 'ع ل ق', morphology: 'Collective noun, genitive' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 3,
        verse_key: '96:3',
        text_uthmani: 'اقْرَأْ وَرَبُّكَ الْأَكْرَمُ',
        translation_en: 'Recite, and your Lord is the most Generous —',
        translation_bn: 'পড়ুন, আর আপনার রব সর্বাধিক সম্মানিত ও মহাদানশীল—',
        tafseer_group_range: '96:1-5',
        words: [
          { position: 1, arabic: 'اقْرَأْ', transliteration: 'Iqra’', gloss_en: 'Recite / Read', root_ar: 'ق ر أ', morphology: 'Imperative verb, 2nd sg.' },
          { position: 2, arabic: 'وَرَبُّكَ', transliteration: 'wa-Rabbuka', gloss_en: 'and your Lord', root_ar: 'ر ب ب', morphology: 'Conjunction + noun + pronoun' },
          { position: 3, arabic: 'الْأَكْرَمُ', transliteration: 'al-Akram', gloss_en: 'the Most Generous', root_ar: 'ك ر م', morphology: 'Elative adjective, nominative' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 4,
        verse_key: '96:4',
        text_uthmani: 'الَّذِي عَلَّمَ بِالْقَلَمِ',
        translation_en: 'Who taught by the pen —',
        translation_bn: 'যিনি কলমের মাধ্যমে শিক্ষা দিয়েছেন—',
        tafseer_group_range: '96:1-5',
        words: [
          { position: 1, arabic: 'الَّذِي', transliteration: 'Alladhī', gloss_en: 'Who', root_ar: null, morphology: 'Relative pronoun' },
          { position: 2, arabic: 'عَلَّمَ', transliteration: '‘allama', gloss_en: 'taught', root_ar: 'ع ل م', morphology: 'Form II past verb' },
          { position: 3, arabic: 'بِالْقَلَمِ', transliteration: 'bil-qalam', gloss_en: 'by the pen', root_ar: 'ق ل م', morphology: 'Preposition + definite noun' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 5,
        verse_key: '96:5',
        text_uthmani: 'عَلَّمَ الْإِنسَانَ مَا لَمْ يَعْلَمْ',
        translation_en: 'Taught humanity that which it knew not.',
        translation_bn: 'মানুষকে তা শিক্ষা দিয়েছেন, যা সে জানত না।',
        tafseer_group_range: '96:1-5',
        words: [
          { position: 1, arabic: 'عَلَّمَ', transliteration: '‘Allama', gloss_en: 'He taught', root_ar: 'ع ل م', morphology: 'Form II past verb' },
          { position: 2, arabic: 'الْإِنسَانَ', transliteration: 'al-insāna', gloss_en: 'humankind', root_ar: 'أ ن س', morphology: 'Definite noun, accusative' },
          { position: 3, arabic: 'مَا', transliteration: 'mā', gloss_en: 'what', root_ar: null, morphology: 'Relative pronoun' },
          { position: 4, arabic: 'لَمْ', transliteration: 'lam', gloss_en: 'not', root_ar: null, morphology: 'Negative jussive particle' },
          { position: 5, arabic: 'يَعْلَمْ', transliteration: 'ya‘lam', gloss_en: 'it knew', root_ar: 'ع ل م', morphology: 'Present jussive verb' },
        ],
        seerah_links: [
          {
            event_id: 'ev_02_first_revelation',
            title: 'The First Revelation: Iqra in Cave Hira',
            era_label: 'Early Revelation',
            relation_type: 'revealed_here',
            date_approx: '610 CE',
          },
        ],
      },
      {
        ayah_number: 6,
        verse_key: '96:6',
        text_uthmani: 'كَلَّا إِنَّ الْإِنسَانَ لَيَطْغَىٰ',
        translation_en: 'No! Indeed, humanity transgresses,',
        translation_bn: 'কখনই নয়! নিশ্চয়ই মানুষ সীমালঙ্ঘন করে,',
        tafseer_group_range: '96:6-19',
        words: [
          { position: 1, arabic: 'كَلَّا', transliteration: 'Kallā', gloss_en: 'No indeed!', root_ar: null, morphology: 'Emphatic deterrent particle' },
          { position: 2, arabic: 'إِنَّ', transliteration: 'inna', gloss_en: 'surely', root_ar: null, morphology: 'Emphatic particle' },
          { position: 3, arabic: 'الْإِنسَانَ', transliteration: 'al-insāna', gloss_en: 'humankind', root_ar: 'أ ن س', morphology: 'Definite noun, accusative' },
          { position: 4, arabic: 'لَيَطْغَىٰ', transliteration: 'layaṭghā', gloss_en: 'truly transgresses', root_ar: 'ط غ و', morphology: 'Emphatic lām + present verb' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 7,
        verse_key: '96:7',
        text_uthmani: 'أَن رَّآهُ اسْتَغْنَىٰ',
        translation_en: 'Because he sees himself self-sufficient.',
        translation_bn: 'কারণ সে নিজেকে অভাবমুক্ত ও স্বয়ংসম্পূর্ণ মনে করে।',
        tafseer_group_range: '96:6-19',
        words: [
          { position: 1, arabic: 'أَن', transliteration: 'An', gloss_en: 'because', root_ar: null, morphology: 'Subordinating particle' },
          { position: 2, arabic: 'رَّآهُ', transliteration: 'ra’āhu', gloss_en: 'he sees himself', root_ar: 'ر أ ي', morphology: 'Past verb + pronoun' },
          { position: 3, arabic: 'اسْتَغْنَىٰ', transliteration: 'istaghnā', gloss_en: 'self-sufficient / independent', root_ar: 'غ ن ي', morphology: 'Form X past verb' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 8,
        verse_key: '96:8',
        text_uthmani: 'إِنَّ إِلَىٰ رَبِّكَ الرُّجْعَىٰ',
        translation_en: 'Indeed, to your Lord is the return.',
        translation_bn: 'নিশ্চয়ই আপনার রবের দিকেই প্রত্যাবর্তন।',
        tafseer_group_range: '96:6-19',
        words: [
          { position: 1, arabic: 'إِنَّ', transliteration: 'Inna', gloss_en: 'Indeed', root_ar: null, morphology: 'Emphatic particle' },
          { position: 2, arabic: 'إِلَىٰ', transliteration: 'ilā', gloss_en: 'to', root_ar: null, morphology: 'Preposition' },
          { position: 3, arabic: 'رَبِّكَ', transliteration: 'Rabbika', gloss_en: 'your Lord', root_ar: 'ر ب ب', morphology: 'Noun + pronoun' },
          { position: 4, arabic: 'الرُّجْعَىٰ', transliteration: 'ar-ruj‘ā', gloss_en: 'is the return', root_ar: 'ر ج ع', morphology: 'Verbal noun, nominative' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 9,
        verse_key: '96:9',
        text_uthmani: 'أَرَأَيْتَ الَّذِي يَنْهَىٰ',
        translation_en: 'Have you seen the one who forbids',
        translation_bn: 'আপনি কি দেখেছেন তাকে, যে নিষেধ করে—',
        tafseer_group_range: '96:6-19',
        words: [
          { position: 1, arabic: 'أَرَأَيْتَ', transliteration: 'Ara’ayta', gloss_en: 'Have you seen', root_ar: 'ر أ ي', morphology: 'Interrogative + past verb' },
          { position: 2, arabic: 'الَّذِي', transliteration: 'alladhī', gloss_en: 'the one who', root_ar: null, morphology: 'Relative pronoun' },
          { position: 3, arabic: 'يَنْهَىٰ', transliteration: 'yanhā', gloss_en: 'forbids', root_ar: 'ن ه ي', morphology: 'Present verb, 3rd sg.' },
        ],
        seerah_links: [
          {
            event_id: 'ev_05_abu_jahl_prayer_hostility',
            title: 'Abu Jahl Confronts the Prophet in Prayer',
            era_label: 'Early Revelation',
            relation_type: 'revealed_here',
            date_approx: '614–615 CE',
          },
        ],
      },
      {
        ayah_number: 10,
        verse_key: '96:10',
        text_uthmani: 'عَبْدًا إِذَا صَلَّىٰ',
        translation_en: 'A servant when he prays?',
        translation_bn: 'একজন বান্দাকে, যখন সে সালাত আদায় করে?',
        tafseer_group_range: '96:6-19',
        words: [
          { position: 1, arabic: 'عَبْدًا', transliteration: '‘Abdan', gloss_en: 'a servant', root_ar: 'ع ب د', morphology: 'Indefinite noun, accusative' },
          { position: 2, arabic: 'إِذَا', transliteration: 'idhā', gloss_en: 'when', root_ar: null, morphology: 'Temporal particle' },
          { position: 3, arabic: 'صَلَّىٰ', transliteration: 'ṣallā', gloss_en: 'he prays', root_ar: 'ص ل و', morphology: 'Form II past verb' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 11,
        verse_key: '96:11',
        text_uthmani: 'أَرَأَيْتَ إِن كَانَ عَلَى الْهُدَىٰ',
        translation_en: 'Have you seen if he is upon guidance',
        translation_bn: 'আপনি কি ভেবে দেখেছেন, যদি সে সৎপথে থাকে,',
        tafseer_group_range: '96:6-19',
        words: [
          { position: 1, arabic: 'أَرَأَيْتَ', transliteration: 'Ara’ayta', gloss_en: 'Have you considered', root_ar: 'ر أ ي', morphology: 'Interrogative + past verb' },
          { position: 2, arabic: 'إِن', transliteration: 'in', gloss_en: 'if', root_ar: null, morphology: 'Conditional particle' },
          { position: 3, arabic: 'كَانَ', transliteration: 'kāna', gloss_en: 'he is', root_ar: 'ك و ن', morphology: 'Past verb' },
          { position: 4, arabic: 'عَلَى', transliteration: '‘alā', gloss_en: 'upon', root_ar: null, morphology: 'Preposition' },
          { position: 5, arabic: 'الْهُدَىٰ', transliteration: 'al-hudā', gloss_en: 'guidance', root_ar: 'ه د ي', morphology: 'Definite noun' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 12,
        verse_key: '96:12',
        text_uthmani: 'أَوْ أَمَرَ بِالتَّقْوَىٰ',
        translation_en: 'Or enjoins righteousness?',
        translation_bn: 'অথবা তাকওয়ার নির্দেশ দেয়?',
        tafseer_group_range: '96:6-19',
        words: [
          { position: 1, arabic: 'أَوْ', transliteration: 'Aw', gloss_en: 'or', root_ar: null, morphology: 'Conjunction' },
          { position: 2, arabic: 'أَمَرَ', transliteration: 'amara', gloss_en: 'enjoins', root_ar: 'أ م ر', morphology: 'Past verb' },
          { position: 3, arabic: 'بِالتَّقْوَىٰ', transliteration: 'bit-taqwā', gloss_en: 'God-consciousness', root_ar: 'و ق ي', morphology: 'Preposition + noun' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 13,
        verse_key: '96:13',
        text_uthmani: 'أَرَأَيْتَ إِن كَذَّبَ وَتَوَلَّىٰ',
        translation_en: 'Have you seen if he denies and turns away?',
        translation_bn: 'আপনি কি দেখেছেন, যদি সে মিথ্যারোপ করে এবং মুখ ফিরিয়ে নেয়?',
        tafseer_group_range: '96:6-19',
        words: [
          { position: 1, arabic: 'أَرَأَيْتَ', transliteration: 'Ara’ayta', gloss_en: 'Have you seen', root_ar: 'ر أ ي', morphology: 'Interrogative + past verb' },
          { position: 2, arabic: 'إِن', transliteration: 'in', gloss_en: 'if', root_ar: null, morphology: 'Conditional particle' },
          { position: 3, arabic: 'كَذَّبَ', transliteration: 'kadhdhaba', gloss_en: 'he denies', root_ar: 'ك ذ ب', morphology: 'Form II past verb' },
          { position: 4, arabic: 'وَتَوَلَّىٰ', transliteration: 'wa-tawallā', gloss_en: 'and turns away', root_ar: 'و ل ي', morphology: 'Form V past verb' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 14,
        verse_key: '96:14',
        text_uthmani: 'أَلَمْ يَعْلَم بِأَنَّ اللَّهَ يَرَىٰ',
        translation_en: 'Does he not know that Allah sees?',
        translation_bn: 'সে কি জানে না যে আল্লাহ সবকিছু দেখেন?',
        tafseer_group_range: '96:6-19',
        words: [
          { position: 1, arabic: 'أَلَمْ', transliteration: 'Alam', gloss_en: 'Does not', root_ar: null, morphology: 'Interrogative + negation' },
          { position: 2, arabic: 'يَعْلَم', transliteration: 'ya‘lam', gloss_en: 'he know', root_ar: 'ع ل م', morphology: 'Jussive verb' },
          { position: 3, arabic: 'بِأَنَّ', transliteration: 'bi-anna', gloss_en: 'that', root_ar: null, morphology: 'Preposition + particle' },
          { position: 4, arabic: 'اللَّهَ', transliteration: 'Allāha', gloss_en: 'Allah', root_ar: 'أ ل ه', morphology: 'Proper noun, accusative' },
          { position: 5, arabic: 'يَرَىٰ', transliteration: 'yarā', gloss_en: 'sees', root_ar: 'ر أ ي', morphology: 'Present verb, 3rd sg.' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 15,
        verse_key: '96:15',
        text_uthmani: 'كَلَّا لَئِن لَّمْ يَنتَهِ لَنَسْفَعًا بِالنَّاصِيَةِ',
        translation_en: 'No! If he does not desist, We will surely drag him by the forelock —',
        translation_bn: 'কখনই নয়! সে যদি বিরত না হয়, তবে আমি অবশ্যই তার সামনের ঝুঁটি ধরে টানব—',
        tafseer_group_range: '96:6-19',
        words: [
          { position: 1, arabic: 'كَلَّا', transliteration: 'Kallā', gloss_en: 'No!', root_ar: null, morphology: 'Deterrent particle' },
          { position: 2, arabic: 'لَئِن', transliteration: 'la-in', gloss_en: 'if indeed', root_ar: null, morphology: 'Oath lām + conditional' },
          { position: 3, arabic: 'لَّمْ', transliteration: 'lam', gloss_en: 'not', root_ar: null, morphology: 'Negation' },
          { position: 4, arabic: 'يَنتَهِ', transliteration: 'yantahi', gloss_en: 'he desists', root_ar: 'ن ه ي', morphology: 'Form VIII jussive verb' },
          { position: 5, arabic: 'لَنَسْفَعًا', transliteration: 'lanasfa‘an', gloss_en: 'We will surely seize', root_ar: 'س ف ع', morphology: 'Light energetic verb' },
          { position: 6, arabic: 'بِالنَّاصِيَةِ', transliteration: 'bin-nāṣiyah', gloss_en: 'by the forelock', root_ar: 'ن ص و', morphology: 'Preposition + definite noun' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 16,
        verse_key: '96:16',
        text_uthmani: 'نَاصِيَةٍ كَاذِبَةٍ خَاطِئَةٍ',
        translation_en: 'A lying, sinning forelock.',
        translation_bn: 'মিথ্যাবাদী ও পাপিষ্ঠ ঝুঁটি।',
        tafseer_group_range: '96:6-19',
        words: [
          { position: 1, arabic: 'نَاصِيَةٍ', transliteration: 'Nāṣiyatin', gloss_en: 'A forelock', root_ar: 'ن ص و', morphology: 'Noun, genitive' },
          { position: 2, arabic: 'كَاذِبَةٍ', transliteration: 'kādhibatin', gloss_en: 'lying', root_ar: 'ك ذ ب', morphology: 'Active participle, genitive' },
          { position: 3, arabic: 'خَاطِئَةٍ', transliteration: 'khāṭi’atin', gloss_en: 'sinning', root_ar: 'خ ط أ', morphology: 'Active participle, genitive' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 17,
        verse_key: '96:17',
        text_uthmani: 'فَلْيَدْعُ نَادِيَهُ',
        translation_en: 'Then let him call his associates;',
        translation_bn: 'অতএব সে তার সভাসদদের ডাকুক;',
        tafseer_group_range: '96:6-19',
        words: [
          { position: 1, arabic: 'فَلْيَدْعُ', transliteration: 'Falyad‘u', gloss_en: 'Then let him call', root_ar: 'د ع و', morphology: 'Jussive imperative, 3rd sg.' },
          { position: 2, arabic: 'نَادِيَهُ', transliteration: 'nādiyahu', gloss_en: 'his council / associates', root_ar: 'ن د و', morphology: 'Noun + possessive pronoun' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 18,
        verse_key: '96:18',
        text_uthmani: 'سَنَدْعُ الزَّبَانِيَةَ',
        translation_en: 'We will call the angels of Hell.',
        translation_bn: 'আমরাও ডেকে পাঠাব জাহান্নামের কঠোর প্রহরীদের।',
        tafseer_group_range: '96:6-19',
        words: [
          { position: 1, arabic: 'سَنَدْعُ', transliteration: 'Sanad‘u', gloss_en: 'We will call', root_ar: 'د ع و', morphology: 'Future particle + 1st pl. verb' },
          { position: 2, arabic: 'الزَّبَانِيَةَ', transliteration: 'az-zabāniyah', gloss_en: 'the stern angels', root_ar: 'ز ب ن', morphology: 'Definite plural noun, accusative' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 19,
        verse_key: '96:19',
        text_uthmani: 'كَلَّا لَا تُطِعْهُ وَاسْجُدْ وَاقْتَرِب ۩',
        translation_en: 'No! Do not obey him. But prostrate and draw near [to Allah].',
        translation_bn: 'কখনই নয়! আপনি তার আনুগত্য করবেন না; বরং সিজদা করুন এবং নিকটবর্তী হোন।',
        tafseer_group_range: '96:6-19',
        words: [
          { position: 1, arabic: 'كَلَّا', transliteration: 'Kallā', gloss_en: 'No indeed!', root_ar: null, morphology: 'Deterrent particle' },
          { position: 2, arabic: 'لَا', transliteration: 'lā', gloss_en: 'do not', root_ar: null, morphology: 'Prohibitive particle' },
          { position: 3, arabic: 'تُطِعْهُ', transliteration: 'tuṭi‘hu', gloss_en: 'obey him', root_ar: 'ط و ع', morphology: 'Form IV jussive verb + pronoun' },
          { position: 4, arabic: 'وَاسْجُدْ', transliteration: 'wasjud', gloss_en: 'and prostrate', root_ar: 'س ج د', morphology: 'Imperative verb, 2nd sg.' },
          { position: 5, arabic: 'وَاقْتَرِب', transliteration: 'waqtarib', gloss_en: 'and draw near', root_ar: 'ق ر ب', morphology: 'Form VIII imperative verb' },
        ],
        seerah_links: [
          {
            event_id: 'ev_05_abu_jahl_prayer_hostility',
            title: 'Abu Jahl Confronts the Prophet in Prayer',
            era_label: 'Early Revelation',
            relation_type: 'revealed_here',
            date_approx: '614–615 CE',
          },
        ],
      },
    ],
    ayah_digests: {
      '96:1': {
        headline: 'The very first word revealed to Muhammad ﷺ: read anchored in God',
        headline_sources: [SOURCES.ibnKathir, SOURCES.maarif],
        shan_e_nuzul: {
          summary:
            'In Ramadan 610 CE inside Cave Hira, Angel Jibril embraced the Prophet ﷺ three times and commanded "Iqra!"—delivering verses 1–5 as the opening of the Quran.',
          sources: [SOURCES.ibnKathir, SOURCES.alWahidi],
        },
        takeaway_bn: {
          summary:
            'ইসলামের প্রথম বার্তাই ছিল জ্ঞান ও পড়ার আহ্বান—কিন্তু সেই পড়া হতে হবে স্রষ্টার নামে, বিনয় ও কৃতজ্ঞতার সঙ্গে।',
          sources: [SOURCES.ahsanulBayaan, SOURCES.maarif],
        },
        word_spotlights: [
          {
            arabic: 'اقْرَأْ',
            transliteration: 'Iqra’',
            root_ar: 'ق ر أ',
            insight:
              'Comes from the same root as "Qur’an." Notice no object is specified ("read what?"), signaling an open invitation to read revelation, the cosmos, and human history through God’s lens.',
            sources: [SOURCES.qurtubi, SOURCES.maarif],
          },
        ],
        arabic_nuances_explained: [
          {
            topic: 'Reading tethered to "bismi Rabbika"',
            explanation:
              'Knowledge untethered from humility easily breeds arrogance (described in v. 6–7). Reading in the name of your Lord keeps learning tethered to compassion and truth.',
            sources: [SOURCES.saadi, SOURCES.maarif],
          },
        ],
        key_lessons: {
          points: [
            'Faith and literacy are companions from the very first moment of revelation.',
            'Humility begins by recalling our fragile origin and acknowledging every insight as a gift.',
          ],
          sources: [SOURCES.ibnKathir, SOURCES.maarif],
        },
      },
      '96:19': {
        headline: 'The quiet triumph of prostration over the threats of arrogance',
        headline_sources: [SOURCES.ibnKathir, SOURCES.qurtubi],
        shan_e_nuzul: {
          summary:
            'Concludes the response to Abu Jahl’s threat to harm the Prophet ﷺ while praying at the Ka’bah (Sahih Muslim 2797).',
          sources: [SOURCES.ibnKathir, SOURCES.alWahidi],
        },
        takeaway_bn: {
          summary:
            'পৃথিবীর সবচেয়ে উঁচু শক্তি ও অহংকারের জবাব দেওয়া হয়েছে সবচেয়ে বিনয়ী ভঙ্গি দিয়ে—সিজদায় গিয়ে আল্লাহর নিকটবর্তী হওয়ার মাধ্যমে।',
          sources: [SOURCES.ahsanulBayaan],
        },
        key_lessons: {
          points: [
            'In the lowest physical posture (sujūd), the believer achieves the highest spiritual nearness.',
            'This is a verse of Sajdat at-Tilawah (prostration of recitation).',
          ],
          sources: [SOURCES.ibnKathir, SOURCES.saadi],
        },
      },
    },
    group_digests: {
      '96:1-5': {
        headline: 'First revelation in Cave Hira: origin, generosity, and the pen',
        headline_sources: [SOURCES.ibnKathir, SOURCES.maarif],
        shan_e_nuzul: {
          summary: 'Revealed to the Prophet Muhammad ﷺ in Cave Hira during Ramadan 610 CE.',
          sources: [SOURCES.alWahidi, SOURCES.ibnKathir],
        },
        takeaway_bn: {
          summary:
            'প্রথম পাঁচটি আয়াতে মানুষ তার সূচনা, স্রষ্টার মহাদানশীলতা এবং কলমের মাধ্যমে জ্ঞান অর্জনের মর্যাদা সম্পর্কে অবহিত হয়।',
          sources: [SOURCES.ahsanulBayaan],
        },
        key_lessons: {
          points: [
            'Allah introduces Himself first as Creator, then as Generous Teacher.',
            'Honoring the pen establishes preservation of knowledge as a sacred trust.',
          ],
          sources: [SOURCES.maarif],
        },
      },
      '96:6-19': {
        headline: 'When self-sufficiency forgets accountability, humility becomes the cure',
        headline_sources: [SOURCES.ibnKathir, SOURCES.qurtubi],
        shan_e_nuzul: {
          summary: 'Addressed Abu Jahl’s confrontation when he sought to prevent the Prophet ﷺ from praying near the Ka’bah.',
          sources: [SOURCES.ibnKathir, SOURCES.alWahidi],
        },
        takeaway_bn: {
          summary:
            'নিজেকে স্বয়ংসম্পূর্ণ ভাবাই মানুষের অহংকারের মূল। তাই সূরার শেষে সিজদা ও নৈকট্যের মাধ্যমে বিনয়ী আত্মসমর্পণের পথ দেখানো হয়েছে।',
          sources: [SOURCES.ahsanulBayaan],
        },
        key_lessons: {
          points: [
            'Wealth or power without accountability tricks the ego into thinking it needs no one.',
            'Do not let hostility distract you from intimate devotion.',
          ],
          sources: [SOURCES.saadi],
        },
      },
    },
  },

  108: {
    surah_number: 108,
    name_ar: 'الكوثر',
    name_en: 'Al-Kawthar',
    name_en_translation: 'Abundance',
    revelation_type: 'Makkan',
    revelation_consensus_note:
      'Majority classical consensus (Ibn Kathir, Tabari, Qurtubi) places Al-Kawthar in Makkah; a minority narration mentions Hudaybiyyah.',
    ayah_count: 3,
    bismillah_header: true,
    surah_intro_digest: {
      summary:
        'The shortest chapter of the Quran delivers an immense promise: when the Prophet ﷺ was cruelly mocked for losing his sons, Allah answered by granting him Al-Kawthar—boundless goodness across both worlds—and redirecting him toward grateful prayer and sacrifice.',
      themes: ['Abundant Blessing', 'Prayer & Sacrifice', 'Legacy Beyond Lineage', 'Divine Vindication'],
      historical_context:
        'Revealed after Al-‘As ibn Wa’il and other Quraysh opponents dismissed the Prophet ﷺ as abtar (cut off, with no enduring legacy).',
      revelation_note: 'Only three verses long, yet rich with classical linguistic emphasis.',
      sources: [SOURCES.ibnKathir, SOURCES.alWahidi, SOURCES.qurtubi],
    },
    verses: [
      {
        ayah_number: 1,
        verse_key: '108:1',
        text_uthmani: 'إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ',
        translation_en: 'Indeed, We have granted you, [O Muhammad], al-Kawthar.',
        translation_bn: 'নিশ্চয়ই আমি আপনাকে আল-কাওসার (অফুরন্ত কল্যাণ) দান করেছি।',
        tafseer_group_range: '108:1-3',
        words: [
          { position: 1, arabic: 'إِنَّا', transliteration: 'Innā', gloss_en: 'Indeed We', root_ar: null, morphology: 'Emphatic particle + royal plural pronoun' },
          { position: 2, arabic: 'أَعْطَيْنَاكَ', transliteration: 'a‘ṭaynāka', gloss_en: 'have gifted you', root_ar: 'ع ط و', morphology: 'Form IV past verb, 1st pl. + 2nd sg.' },
          { position: 3, arabic: 'الْكَوْثَرَ', transliteration: 'al-Kawthar', gloss_en: 'abundance / River Kawthar', root_ar: 'ك ث ر', morphology: 'Intensive pattern faw‘al, accusative' },
        ],
        seerah_links: [
          {
            event_id: 'ev_06_kawthar_abtar_consolation',
            title: 'Mocked as “Abtar” — Revelation of Al-Kawthar',
            era_label: "Boycott, Grief & Ta'if",
            relation_type: 'revealed_here',
            date_approx: '616–618 CE',
          },
        ],
      },
      {
        ayah_number: 2,
        verse_key: '108:2',
        text_uthmani: 'فَصَلِّ لِرَبِّكَ وَانْحَرْ',
        translation_en: 'So pray to your Lord and sacrifice [to Him alone].',
        translation_bn: 'অতএব আপনার রবের উদ্দেশ্যে সালাত আদায় করুন এবং কুরবানি করুন।',
        tafseer_group_range: '108:1-3',
        words: [
          { position: 1, arabic: 'فَصَلِّ', transliteration: 'Faṣalli', gloss_en: 'So pray', root_ar: 'ص ل و', morphology: 'Result fa + Form II imperative' },
          { position: 2, arabic: 'لِرَبِّكَ', transliteration: 'li-Rabbika', gloss_en: 'for your Lord', root_ar: 'ر ب ب', morphology: 'Preposition + noun + pronoun' },
          { position: 3, arabic: 'وَانْحَرْ', transliteration: 'wanḥar', gloss_en: 'and offer sacrifice', root_ar: 'ن ح ر', morphology: 'Conjunction + imperative verb' },
        ],
        seerah_links: [],
      },
      {
        ayah_number: 3,
        verse_key: '108:3',
        text_uthmani: 'إِنَّ شَانِئَكَ هُوَ الْأَبْتَرُ',
        translation_en: 'Indeed, your enemy is the one cut off.',
        translation_bn: 'নিশ্চয়ই আপনার বিদ্বেষীই হলো শিকড়বিচ্ছিন্ন ও নির্বংশ।',
        tafseer_group_range: '108:1-3',
        words: [
          { position: 1, arabic: 'إِنَّ', transliteration: 'Inna', gloss_en: 'Indeed', root_ar: null, morphology: 'Emphatic particle' },
          { position: 2, arabic: 'شَانِئَكَ', transliteration: 'shāni’aka', gloss_en: 'the one who hates you', root_ar: 'ش ن أ', morphology: 'Active participle + pronoun' },
          { position: 3, arabic: 'هُوَ', transliteration: 'huwa', gloss_en: 'he alone', root_ar: null, morphology: 'Separating pronoun (exclusivity)' },
          { position: 4, arabic: 'الْأَبْتَرُ', transliteration: 'al-abtar', gloss_en: 'is the one cut off', root_ar: 'ب ت ر', morphology: 'Elative adjective, nominative' },
        ],
        seerah_links: [
          {
            event_id: 'ev_06_kawthar_abtar_consolation',
            title: 'Mocked as “Abtar” — Revelation of Al-Kawthar',
            era_label: "Boycott, Grief & Ta'if",
            relation_type: 'revealed_here',
            date_approx: '616–618 CE',
          },
        ],
      },
    ],
    ayah_digests: {
      '108:1': {
        headline: 'A royal promise of abundance answering deep personal grief',
        headline_sources: [SOURCES.ibnKathir, SOURCES.maarif],
        shan_e_nuzul: {
          summary:
            'After the Prophet’s infant son passed away, Al-‘As ibn Wa’il mocked him as "abtar" (cut off without legacy). Surah Al-Kawthar descended immediately to comfort him.',
          sources: [SOURCES.alWahidi, SOURCES.ibnKathir],
        },
        takeaway_bn: {
          summary:
            'প্রিয় পুত্রের মৃত্যু ও শত্রুদের কটূক্তির মুহূর্তে আল্লাহ নিজস্ব রাজকীয় ভঙ্গিতে (‘আমিই দান করেছি’) রাসূল ﷺ-কে অফুরন্ত কল্যাণের সুসংবাদ দিয়েছেন।',
          sources: [SOURCES.ahsanulBayaan, SOURCES.maarif],
        },
        word_spotlights: [
          {
            arabic: 'الْكَوْثَرَ',
            transliteration: 'Al-Kawthar',
            root_ar: 'ك ث ر',
            insight:
              'Ibn ‘Abbas defined it as "the abundant good that Allah granted him," which includes the celestial river in Paradise narrated in Sahih al-Bukhari, enduring prophethood, and billions of loving followers.',
            sources: [SOURCES.ibnKathir, SOURCES.tabari],
          },
        ],
        arabic_nuances_explained: [
          {
            topic: 'Past tense for a future certainty',
            explanation:
              'Saying "We have already granted" (a‘ṭaynāka) uses the Arabic past tense to certify that the future gift of Paradise and legacy is as certain as something already completed.',
            sources: [SOURCES.qurtubi],
          },
          {
            topic: 'Three layers of emphasis',
            explanation:
              'Inna (indeed), the majestic plural nā (We), and the definite noun al-Kawthar reinforce total reassurance in just three words.',
            sources: [SOURCES.maarif],
          },
        ],
        key_lessons: {
          points: [
            'When the world counts your losses, remember Allah counts the enduring good He plants through you.',
            'Gratitude turns grief into steady devotion rather than bitterness.',
          ],
          sources: [SOURCES.saadi, SOURCES.maarif],
        },
      },
      '108:3': {
        headline: 'History’s quiet verdict: hatred fades, prophetic mercy endures',
        headline_sources: [SOURCES.ibnKathir, SOURCES.qurtubi],
        shan_e_nuzul: {
          summary: 'Direct reversal of the taunt directed at the Prophet ﷺ following the death of his sons.',
          sources: [SOURCES.alWahidi, SOURCES.tabari],
        },
        takeaway_bn: {
          summary:
            'যারা নবী ﷺ-কে ‘নির্বংশ’ বলে উপহাস করেছিল, ইতিহাসের পাতায় তাদের নাম কেবল ধিক্কারের সঙ্গে বেঁচে আছে; আর নবী ﷺ-এর নাম প্রতিদিন কোটি কোটি মানুষের দরুদে উচ্চারিত হয়।',
          sources: [SOURCES.ahsanulBayaan],
        },
        word_spotlights: [
          {
            arabic: 'الْأَبْتَرُ',
            transliteration: 'Al-Abtar',
            root_ar: 'ب ت ر',
            insight:
              'Literally means an animal whose tail is severed—in Arabian idioms, a man whose memory dies out. The separating pronoun "huwa" flips the label cleanly: "he—and only he—is truly cut off."',
            sources: [SOURCES.qurtubi, SOURCES.ibnKathir],
          },
        ],
        key_lessons: {
          points: [
            'True legacy is measured by guidance and mercy left behind, not merely biological lineage.',
            'Notice Allah defends the Prophet’s honor directly so he doesn’t have to spend energy trading insults.',
          ],
          sources: [SOURCES.saadi],
        },
      },
    },
    group_digests: {
      '108:1-3': {
        headline: 'Promise of boundless good, response of worship, and vindication of honor',
        headline_sources: [SOURCES.ibnKathir, SOURCES.maarif],
        shan_e_nuzul: {
          summary: 'Revealed when Quraysh opponents ridiculed the Prophet ﷺ as abtar after his son’s passing.',
          sources: [SOURCES.alWahidi, SOURCES.ibnKathir],
        },
        takeaway_bn: {
          summary:
            'এই তিনটি আয়াত জীবনের কঠিন অপমান ও শোকের মুহূর্তে আত্মসম্মান, কৃতজ্ঞতা ও ইবাদতের মাধ্যমে স্থির থাকার শিক্ষা দেয়।',
          sources: [SOURCES.ahsanulBayaan],
        },
        key_lessons: {
          points: [
            'Receive abundance with prayer (spiritual gratitude) and sacrifice (generous sharing).',
            'Leave the defense of your dignity to Allah.',
          ],
          sources: [SOURCES.saadi],
        },
      },
    },
  },
};
