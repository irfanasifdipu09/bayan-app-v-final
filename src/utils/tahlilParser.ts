export interface TahlilTerm {
  arabic: string;
  en: string;
  bn: string;
}

export interface ParsedTahlilNote {
  isArabic: boolean;
  enTags: string[];
  bnTags: string[];
  rootAr?: string;
  rawArabic: string;
}

const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

function normalizeArabicForMatch(text: string): string {
  return text
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ة')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Ordered from longest/most-specific phrases to single words so multi-word
 * Arabic grammatical terms match before their component tokens.
 * Note: patterns are matched against diacritic-stripped, alef-normalized Arabic.
 */
const TAHLIL_RULES: Array<{ pattern: RegExp; en: string; bn: string }> = [
  // Multi-word particles & nouns
  { pattern: /حرف\s+جر/g, en: 'Preposition', bn: 'অব্যয় / সম্বন্ধপদ' },
  { pattern: /حرف\s+نصب/g, en: 'Accusative particle', bn: 'নসব কারক অব্যয়' },
  { pattern: /حرف\s+عطف/g, en: 'Conjunction', bn: 'সংযোজক অব্যয়' },
  { pattern: /حرف\s+جزم/g, en: 'Jussive particle', bn: 'জযম কারক অব্যয়' },
  { pattern: /حرف\s+نفي/g, en: 'Negation particle', bn: 'না-বোধক অব্যয়' },
  { pattern: /حرف\s+نهي/g, en: 'Prohibitive particle', bn: 'নিষেধসূচক অব্যয়' },
  { pattern: /حرف\s+نداء/g, en: 'Vocative particle', bn: 'সম্বোধন অব্যয়' },
  { pattern: /حرف\s+شرط/g, en: 'Conditional particle', bn: 'শর্তসূচক অব্যয়' },
  { pattern: /حرف\s+توكيد/g, en: 'Emphatic particle', bn: 'জোরসূচক অব্যয়' },
  { pattern: /حرف\s+استثناء/g, en: 'Exceptive particle', bn: 'ব্যতিক্রমসূচক অব্যয়' },
  { pattern: /حرف\s+استفهام|همزة\s+استفهام/g, en: 'Interrogative particle', bn: 'প্রশ্নবোধক অব্যয়' },
  { pattern: /حرف\s+استقبال/g, en: 'Future particle', bn: 'ভবিষ্যৎসূচক অব্যয়' },
  { pattern: /حرف\s+تحقيق/g, en: 'Certitude particle', bn: 'নিশ্চয়তাসূচক অব্যয়' },
  { pattern: /حرف\s+ردع/g, en: 'Particle of deterrence', bn: 'সতর্কসূচক অব্যয়' },
  { pattern: /حرف\s+تفسير/g, en: 'Explanatory particle', bn: 'ব্যাখ্যামূলক অব্যয়' },
  { pattern: /حرف\s+جواب/g, en: 'Response particle', bn: 'উত্তরসূচক অব্যয়' },
  { pattern: /حرف\s+قسم|واو\s+القسم/g, en: 'Particle of oath', bn: 'শপথসূচক অব্যয়' },
  { pattern: /حرف\s+مصدر[ي]?/g, en: 'Verbal-noun particle', bn: 'ক্রিয়াবাচক অব্যয়' },

  { pattern: /اسم\s+فاعل/g, en: 'Active participle', bn: 'কর্তৃবাচক বিশেষ্য' },
  { pattern: /اسم\s+مفعول/g, en: 'Passive participle', bn: 'কর্মবাচক বিশেষ্য' },
  { pattern: /اسم\s+اشارة/g, en: 'Demonstrative noun', bn: 'নির্দেশক সর্বনাম' },
  { pattern: /اسم\s+موصول/g, en: 'Relative pronoun', bn: 'সম্বন্ধবাচক সর্বনাম' },
  { pattern: /اسم\s+تفضيل/g, en: 'Comparative/superlative', bn: 'তুলনামূলক বিশেষ্য' },
  { pattern: /اسم\s+علم/g, en: 'Proper noun', bn: 'নামবাচক বিশেষ্য' },
  { pattern: /اسم\s+مكان/g, en: 'Noun of place', bn: 'স্থানবাচক বিশেষ্য' },
  { pattern: /اسم\s+زمان/g, en: 'Noun of time', bn: 'সময়বাচক বিশেষ্য' },
  { pattern: /اسم\s+جنس/g, en: 'Generic noun', bn: 'জাতিবাচক বিশেষ্য' },
  { pattern: /اسم\s+مجرور/g, en: 'Genitive noun', bn: 'সম্বন্ধপদীয় বিশেষ্য' },
  { pattern: /اسم\s+ان|اسم\s+كان/g, en: 'Clause subject', bn: 'বাক্যের উদ্দেশ্য বিশেষ্য' },
  { pattern: /خبر\s+ان|خبر\s+كان/g, en: 'Clause predicate', bn: 'বাক্যের বিধেয়' },

  // Verb forms & inflections
  { pattern: /فعل\s+ماض[ي]?/g, en: 'Past tense verb', bn: 'অতীত কালের ক্রিয়া' },
  { pattern: /فعل\s+مضارع/g, en: 'Present/future verb', bn: 'বর্তমান/ভবিষ্যৎ ক্রিয়া' },
  { pattern: /فعل\s+امر/g, en: 'Imperative verb', bn: 'আদেশসূচক ক্রিয়া' },
  { pattern: /فعل\s+نهي/g, en: 'Prohibitive verb', bn: 'নিষেধসূচক ক্রিয়া' },
  { pattern: /فعل\s+ناقص/g, en: 'Incomplete verb', bn: 'অসমাপিকা / অসম্পূর্ণ ক্রিয়া' },
  { pattern: /مبني\s+للمجهول/g, en: 'Passive voice', bn: 'কর্মবাচ্য' },
  { pattern: /مبني\s+للمعلوم/g, en: 'Active voice', bn: 'কর্তৃবাচ্য' },

  // Pronouns & syntactical roles
  { pattern: /ضمير\s+متصل/g, en: 'Attached pronoun', bn: 'সংযুক্ত সর্বনাম' },
  { pattern: /ضمير\s+منفصل/g, en: 'Independent pronoun', bn: 'স্বতন্ত্র সর্বনাম' },
  { pattern: /ضمير\s+مستتر/g, en: 'Implied pronoun', bn: 'উহ্য সর্বনাম' },
  { pattern: /ضمير\s+الغائب/g, en: '3rd person pronoun', bn: 'নাম পুরুষ সর্বনাম' },
  { pattern: /ضمير\s+المخاطب/g, en: '2nd person pronoun', bn: 'মধ্যম পুরুষ সর্বনাম' },
  { pattern: /ضمير\s+المتكلم/g, en: '1st person pronoun', bn: 'উত্তম পুরুষ সর্বনাম' },
  { pattern: /واو\s+الجماعة/g, en: 'Plural subject marker', bn: 'বহুবচন কর্তার চিহ্ন (ওয়াও)' },
  { pattern: /الف\s+الاثنين/g, en: 'Dual subject marker', bn: 'দ্বিবচন কর্তার চিহ্ন (আলিফ)' },
  { pattern: /تاء\s+التانيث/g, en: 'Feminine marker', bn: 'স্ত্রীলিঙ্গ চিহ্ন (তা)' },
  { pattern: /نون\s+النسوة/g, en: 'Fem. plural marker', bn: 'স্ত্রীলিঙ্গ বহুবচন চিহ্ন' },
  { pattern: /نون\s+التوكيد/g, en: 'Emphatic nun', bn: 'জোরসূচক নুন' },
  { pattern: /مضاف\s+اليه/g, en: 'Possessive (genitive)', bn: 'সম্বন্ধপদ (মুযাফ ইলাইহি)' },
  { pattern: /مفعول\s+به/g, en: 'Direct object', bn: 'কর্মকারক (মাফউল বিহি)' },
  { pattern: /مفعول\s+مطلق/g, en: 'Cognate accusative', bn: 'সজাত কর্ম (মাফউল মুতলাক)' },
  { pattern: /مفعول\s+لاجله/g, en: 'Accusative of reason', bn: 'কারণসূচক কর্ম' },
  { pattern: /مفعول\s+فيه|ظرف\s+مكان|ظرف\s+زمان/g, en: 'Adverbial phrase', bn: 'অধিকরণ / কাল-স্থানবাচক পদ' },
  { pattern: /شبه\s+جملة/g, en: 'Prepositional phrase', bn: 'অব্যয় পদগুচ্ছ' },
  { pattern: /جار\s+ومجرور/g, en: 'Prep. + genitive noun', bn: 'অব্যয় ও সম্বন্ধপদ' },
  { pattern: /جمع\s+مذكر\s+سالم/g, en: 'Sound masc. plural', bn: 'পুংলিঙ্গ বহুবচন' },
  { pattern: /جمع\s+مؤنث\s+سالم/g, en: 'Sound fem. plural', bn: 'স্ত্রীলিঙ্গ বহুবচন' },
  { pattern: /جمع\s+تكسير/g, en: 'Broken plural', bn: 'ভগ্ন বহুবচন' },
  { pattern: /صفة\s+مشبهة/g, en: 'Permanent adjective', bn: 'স্থায়ী বিশেষণ' },
  { pattern: /صيغة\s+مبالغة/g, en: 'Intensive adjective', bn: 'আধিক্যসূচক বিশেষণ' },

  // Single-word core categories
  { pattern: /(?<![\u0600-\u06FF])اسم(?![\u0600-\u06FF])/g, en: 'Noun', bn: 'বিশেষ্য' },
  { pattern: /ضمير/g, en: 'Pronoun', bn: 'সর্বনাম' },
  { pattern: /(?<![\u0600-\u06FF])فعل(?![\u0600-\u06FF])/g, en: 'Verb', bn: 'ক্রিয়া' },
  { pattern: /مصدر/g, en: 'Verbal noun', bn: 'ক্রিয়াবাচক বিশেষ্য' },
  { pattern: /(?<![\u0600-\u06FF])حرف(?![\u0600-\u06FF])|اداة/g, en: 'Particle', bn: 'অব্যয়' },
  { pattern: /مضاف/g, en: 'Construct noun', bn: 'সম্বন্ধযুক্ত বিশেষ্য (মুযাফ)' },
  { pattern: /فاعل/g, en: 'Subject/doer', bn: 'কর্তা (ফায়েল)' },
  { pattern: /مبتدا/g, en: 'Subject (nominal)', bn: 'উদ্দেশ্য (মুবতাদা)' },
  { pattern: /خبر/g, en: 'Predicate', bn: 'বিধেয় (খবর)' },
  { pattern: /صفة|نعت/g, en: 'Adjective', bn: 'বিশেষণ' },
  { pattern: /حال/g, en: 'Circumstantial state', bn: 'অবস্থাবাচক পদ (হাল)' },
  { pattern: /تمييز/g, en: 'Specification', bn: 'বিশেষীকরণ (তাময়ীয)' },
  { pattern: /بدل/g, en: 'Apposition', bn: 'প্রতিস্থাপিত পদ (বদল)' },
  { pattern: /معطوف/g, en: 'Conjoined word', bn: 'সংযুক্ত পদ (মাতুফ)' },
  { pattern: /منادي/g, en: 'Vocative noun', bn: 'সম্বোধিত বিশেষ্য' },
  { pattern: /مستثني/g, en: 'Excepted noun', bn: 'ব্যতিক্রম পদ' },
  { pattern: /ظرف/g, en: 'Adverb', bn: 'ক্রিয়াবিশেষণ' },
  { pattern: /معرفة/g, en: 'Definite', bn: 'নির্দিষ্ট' },
  { pattern: /نكرة/g, en: 'Indefinite', bn: 'অনির্দিষ্ট' },

  // Morphology pattern hints
  { pattern: /ثلاثي/g, en: 'Triliteral root', bn: 'তিন-বর্ণমূল' },
  { pattern: /رباعي/g, en: 'Quadriliteral root', bn: 'চার-বর্ণমূল' },
  { pattern: /مزيد/g, en: 'Derived form', bn: 'সাধিত ক্রিয়া/পদ' },
  { pattern: /مجرد/g, en: 'Base form', bn: 'মৌলিক রূপ' },

  // Person
  { pattern: /متكلم/g, en: '1st person', bn: 'উত্তম পুরুষ' },
  { pattern: /مخاطب/g, en: '2nd person', bn: 'মধ্যম পুরুষ' },
  { pattern: /غائب/g, en: '3rd person', bn: 'নাম পুরুষ' },

  // Number
  { pattern: /مفرد/g, en: 'Singular', bn: 'একবচন' },
  { pattern: /مثني/g, en: 'Dual', bn: 'দ্বিবচন' },
  { pattern: /جمع/g, en: 'Plural', bn: 'বহুবচন' },

  // Gender
  { pattern: /مذكر/g, en: 'Masculine', bn: 'পুংলিঙ্গ' },
  { pattern: /مؤنث/g, en: 'Feminine', bn: 'স্ত্রীলিঙ্গ' },

  // Case / mood
  { pattern: /مرفوع/g, en: 'Nominative', bn: 'কর্তৃকারক (মারফু)' },
  { pattern: /منصوب/g, en: 'Accusative', bn: 'কর্মকারক (মানসুব)' },
  { pattern: /مجرور/g, en: 'Genitive', bn: 'সম্বন্ধপদ (মাজরুর)' },
  { pattern: /مجزوم/g, en: 'Jussive', bn: 'জযমযুক্ত (মাজযুম)' },
  { pattern: /مبني/g, en: 'Indeclinable', bn: 'অপরিবর্তনীয় (মাবনি)' },
  { pattern: /معرب/g, en: 'Declinable', bn: 'পরিবর্তনশীল (মু‘রাব)' },
];

/**
 * Maps English morphology phrases (used in starter data & some API sources) to Bengali
 * so BOTH Arabic and English morphology notes provide clean EN + বাংলা explanations.
 */
const EN_TO_BN_RULES: Array<{ pattern: RegExp; bn: string }> = [
  { pattern: /preposition/i, bn: 'অব্যয় / সম্বন্ধপদ' },
  { pattern: /active participle/i, bn: 'কর্তৃবাচক বিশেষ্য' },
  { pattern: /passive participle/i, bn: 'কর্মবাচক বিশেষ্য' },
  { pattern: /intensive adjective/i, bn: 'আধিক্যসূচক বিশেষণ' },
  { pattern: /permanent adjective/i, bn: 'স্থায়ী বিশেষণ' },
  { pattern: /proper noun/i, bn: 'নামবাচক বিশেষ্য' },
  { pattern: /verbal noun/i, bn: 'ক্রিয়াবাচক বিশেষ্য' },
  { pattern: /adjective/i, bn: 'বিশেষণ' },
  { pattern: /pronoun/i, bn: 'সর্বনাম' },
  { pattern: /detached|independent/i, bn: 'স্বতন্ত্র' },
  { pattern: /attached/i, bn: 'সংযুক্ত' },
  { pattern: /conjunction/i, bn: 'সংযোজক অব্যয়' },
  { pattern: /particle/i, bn: 'অব্যয়' },
  { pattern: /imperative/i, bn: 'আদেশসূচক' },
  { pattern: /present\s*tense|present/i, bn: 'বর্তমান কাল' },
  { pattern: /past\s*tense|past/i, bn: 'অতীত কাল' },
  { pattern: /future/i, bn: 'ভবিষ্যৎ কাল' },
  { pattern: /passive/i, bn: 'কর্মবাচ্য' },
  { pattern: /verb/i, bn: 'ক্রিয়া' },
  { pattern: /construct|idafah/i, bn: 'সম্বন্ধযুক্ত পদ (মুযাফ)' },
  { pattern: /definite/i, bn: 'নির্দিষ্ট' },
  { pattern: /indefinite/i, bn: 'অনির্দিষ্ট' },
  { pattern: /genitive/i, bn: 'সম্বন্ধপদ (মাজরুর)' },
  { pattern: /nominative/i, bn: 'কর্তৃকারক (মারফু)' },
  { pattern: /accusative/i, bn: 'কর্মকারক (মানসুব)' },
  { pattern: /jussive/i, bn: 'জযমযুক্ত (মাজযুম)' },
  { pattern: /masculine/i, bn: 'পুংলিঙ্গ' },
  { pattern: /feminine/i, bn: 'স্ত্রীলিঙ্গ' },
  { pattern: /singular/i, bn: 'একবচন' },
  { pattern: /dual/i, bn: 'দ্বিবচন' },
  { pattern: /plural|\bpl\./i, bn: 'বহুবচন' },
  { pattern: /\bnoun\b/i, bn: 'বিশেষ্য' },
  { pattern: /1st/i, bn: 'উত্তম পুরুষ' },
  { pattern: /2nd/i, bn: 'মধ্যম পুরুষ' },
  { pattern: /3rd/i, bn: 'নাম পুরুষ' },
  { pattern: /emphatic|exclusivity/i, bn: 'জোরসূচক' },
];

const HAS_ARABIC_RE = /[\u0600-\u06FF]/;
const ROOT_EXTRACT_RE =
  /(?:من\s+ماد[ّ]?ة|ماد[ّ]?تها|ماد[ّ]?ة|الجذر|root)\s*[:\-]?\s*([(\[«"]?[\u0600-\u06FF\s\-]{2,18}[)\]»"]?)/i;

export function parseTahlilGrammarNote(rawNote?: string | null): ParsedTahlilNote {
  const note = (rawNote || '').trim();
  if (!note) {
    return { isArabic: false, enTags: [], bnTags: [], rawArabic: '' };
  }

  const isArabic = HAS_ARABIC_RE.test(note);
  if (!isArabic) {
    const enTags = note
      .split(/[,+;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const bnTags: string[] = [];
    const seenBn = new Set<string>();
    for (const rule of EN_TO_BN_RULES) {
      if (rule.pattern.test(note) && !seenBn.has(rule.bn)) {
        seenBn.add(rule.bn);
        bnTags.push(rule.bn);
      }
    }
    return {
      isArabic: false,
      enTags: enTags.length > 0 ? enTags : [note],
      bnTags,
      rawArabic: '',
    };
  }

  const normalized = normalizeArabicForMatch(note);

  // Extract root cleanly before consuming phrases
  let rootAr: string | undefined;
  const rootMatch = normalized.match(ROOT_EXTRACT_RE) || note.match(ROOT_EXTRACT_RE);
  if (rootMatch && rootMatch[1]) {
    const cleanedRoot = rootMatch[1]
      .replace(/[()[\]«»".,،؛:]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleanedRoot && cleanedRoot.length <= 16) {
      rootAr = cleanedRoot;
    }
  }

  // Match rules on diacritic-stripped, alef-normalized copy so harakat never break matches
  let masked = normalized;
  const enTags: string[] = [];
  const bnTags: string[] = [];
  const seenEn = new Set<string>();
  const seenBn = new Set<string>();

  for (const rule of TAHLIL_RULES) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(masked)) {
      if (!seenEn.has(rule.en)) {
        seenEn.add(rule.en);
        enTags.push(rule.en);
      }
      if (!seenBn.has(rule.bn)) {
        seenBn.add(rule.bn);
        bnTags.push(rule.bn);
      }
      rule.pattern.lastIndex = 0;
      masked = masked.replace(rule.pattern, ' ');
    }
  }

  return {
    isArabic: true,
    enTags,
    bnTags,
    rootAr,
    rawArabic: note,
  };
}
