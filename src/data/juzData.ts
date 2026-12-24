import type { ReciterId } from '../types/schema';

export interface JuzStart {
  juz: number;
  name_ar: string;
  name_en: string;
  surah: number;
  ayah: number;
}

export const JUZ_STARTS: JuzStart[] = [
  { juz: 1, name_ar: 'الم', name_en: 'Alif Lam Mim', surah: 1, ayah: 1 },
  { juz: 2, name_ar: 'سيقول', name_en: 'Sayaqul', surah: 2, ayah: 142 },
  { juz: 3, name_ar: 'تلك الرسل', name_en: 'Tilkar Rusul', surah: 2, ayah: 253 },
  { juz: 4, name_ar: 'لن تنالوا', name_en: 'Lan Tanalu', surah: 3, ayah: 93 },
  { juz: 5, name_ar: 'والمحصنات', name_en: 'Wal Muhsanat', surah: 4, ayah: 24 },
  { juz: 6, name_ar: 'لا يحب الله', name_en: 'La Yuhibbullah', surah: 4, ayah: 148 },
  { juz: 7, name_ar: 'وإذا سمعوا', name_en: 'Wa Iza Sami‘u', surah: 5, ayah: 82 },
  { juz: 8, name_ar: 'ولو أننا', name_en: 'Wa Law Annana', surah: 6, ayah: 111 },
  { juz: 9, name_ar: 'قال الملأ', name_en: 'Qalal Mala’u', surah: 7, ayah: 88 },
  { juz: 10, name_ar: 'واعلموا', name_en: 'Wa‘lamu', surah: 8, ayah: 41 },
  { juz: 11, name_ar: 'يعتذرون', name_en: 'Ya‘tazirun', surah: 9, ayah: 93 },
  { juz: 12, name_ar: 'وما من دابة', name_en: 'Wa Ma Min Dabbah', surah: 11, ayah: 6 },
  { juz: 13, name_ar: 'وما أبرئ', name_en: 'Wa Ma Ubarri’u', surah: 12, ayah: 53 },
  { juz: 14, name_ar: 'ربما', name_en: 'Rubama', surah: 15, ayah: 1 },
  { juz: 15, name_ar: 'سبحان الذي', name_en: 'Subhanallazi', surah: 17, ayah: 1 },
  { juz: 16, name_ar: 'قال ألم', name_en: 'Qala Alam', surah: 18, ayah: 75 },
  { juz: 17, name_ar: 'اقترب للناس', name_en: 'Iqtaraba Lin-Nas', surah: 21, ayah: 1 },
  { juz: 18, name_ar: 'قد أفلح', name_en: 'Qad Aflaha', surah: 23, ayah: 1 },
  { juz: 19, name_ar: 'وقال الذين', name_en: 'Wa Qalallazina', surah: 25, ayah: 21 },
  { juz: 20, name_ar: 'أمن خلق', name_en: 'Amman Khalaqa', surah: 27, ayah: 56 },
  { juz: 21, name_ar: 'اتل ما أوحي', name_en: 'Utlu Ma Uhiya', surah: 29, ayah: 46 },
  { juz: 22, name_ar: 'ومن يقنت', name_en: 'Wa Man Yaqnut', surah: 33, ayah: 31 },
  { juz: 23, name_ar: 'ومالي', name_en: 'Wa Mali', surah: 36, ayah: 28 },
  { juz: 24, name_ar: 'فمن أظلم', name_en: 'Faman Azlamu', surah: 39, ayah: 32 },
  { juz: 25, name_ar: 'إليه يرد', name_en: 'Ilayhi Yuraddu', surah: 41, ayah: 47 },
  { juz: 26, name_ar: 'حم', name_en: 'Ha Mim', surah: 46, ayah: 1 },
  { juz: 27, name_ar: 'قال فما خطبكم', name_en: 'Qala Fama Khatbukum', surah: 51, ayah: 31 },
  { juz: 28, name_ar: 'قد سمع الله', name_en: 'Qad Sami‘allah', surah: 58, ayah: 1 },
  { juz: 29, name_ar: 'تبارك الذي', name_en: 'Tabarakallazi', surah: 67, ayah: 1 },
  { juz: 30, name_ar: 'عم', name_en: '‘Amma', surah: 78, ayah: 1 },
];

export interface ReciterOption {
  id: ReciterId;
  name: string;
  shortName: string;
  style: string;
}

export const RECITERS: ReciterOption[] = [
  {
    id: 'Alafasy_128kbps',
    name: 'Mishary Rashid Alafasy',
    shortName: 'Alafasy',
    style: 'Murattal · 128 kbps',
  },
  {
    id: 'Husary_128kbps',
    name: 'Mahmoud Khalil Al-Husary',
    shortName: 'Al-Husary',
    style: 'Classic Murattal · 128 kbps',
  },
  {
    id: 'Abdul_Basit_Murattal_128kbps',
    name: 'Abdul Basit Abdus Samad',
    shortName: 'Abdul Basit',
    style: 'Murattal · 128 kbps',
  },
];

export function getEveryAyahAudioUrl(
  reciterId: ReciterId,
  surahNumber: number,
  ayahNumber: number
): string {
  const s = String(surahNumber).padStart(3, '0');
  const a = String(ayahNumber).padStart(3, '0');
  return `https://everyayah.com/data/${reciterId}/${s}${a}.mp3`;
}
