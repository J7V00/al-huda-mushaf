import { JuzMeta, Reciter } from '../types/quran';

export const RECITERS: Reciter[] = [
  {
    id: 'badr_turki',
    name: 'Badr Al-Turki',
    arabicName: 'بدر التركي',
    style: 'حفص عن عاصم · مرتل',
    audioGranularity: 'surah',
    mp3quranServer: 'https://server10.mp3quran.net/bader/Rewayat-Hafs-A-n-Assem/',
    mp3quranReadId: 254,
  },
  {
    id: 'yasser_dosari',
    name: 'Yasser Al-Dosari',
    arabicName: 'ياسر الدوسري',
    style: 'إمام الحرم المكي',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Yasser_Ad-Dussary_128kbps',
  },
  {
    id: 'alafasy',
    name: 'Mishary Rashid Alafasy',
    arabicName: 'مشاري راشد العفاسي',
    style: 'مرتل',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Alafasy_128kbps',
  },
  {
    id: 'maher_muaiqly',
    name: 'Maher Al-Muaiqly',
    arabicName: 'ماهر المعيقلي',
    style: 'إمام الحرم المكي',
    audioGranularity: 'ayah',
    everyAyahFolder: 'MaherAlMuaiqly128kbps',
  },
  {
    id: 'nasser_qatami',
    name: 'Nasser Al-Qatami',
    arabicName: 'ناصر القطامي',
    style: 'مرتل',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Nasser_Alqatami_128kbps',
  },
  {
    id: 'sudais',
    name: 'Abdul Rahman Al-Sudais',
    arabicName: 'عبدالرحمن السديس',
    style: 'إمام الحرم المكي',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Abdurrahmaan_As-Sudais_192kbps',
  },
  {
    id: 'shuraim',
    name: 'Saud Al-Shuraim',
    arabicName: 'سعود الشريم',
    style: 'إمام الحرم المكي',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Saood_ash-Shuraym_128kbps',
  },
  {
    id: 'abdulbasit',
    name: 'Abdul Basit Abdul Samad',
    arabicName: 'عبدالباسط عبدالصمد',
    style: 'مرتل',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Abdul_Basit_Murattal_192kbps',
  },
  {
    id: 'husary',
    name: 'Mahmoud Khalil Al-Husary',
    arabicName: 'محمود خليل الحصري',
    style: 'المصحف المعلم',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Husary_128kbps',
  },
  {
    id: 'minshawi',
    name: 'Muhammad Siddiq Al-Minshawi',
    arabicName: 'محمد صديق المنشاوي',
    style: 'مرتل',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Minshawy_Murattal_128kbps',
  },
  {
    id: 'ghamdi',
    name: 'Saad Al-Ghamdi',
    arabicName: 'سعد الغامدي',
    style: 'مرتل',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Ghamadi_40kbps',
  },
  {
    id: 'juhany',
    name: 'Abdullah Awad Al-Juhany',
    arabicName: 'عبدالله عواد الجهني',
    style: 'إمام الحرم المكي',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps',
  },
  {
    id: 'budair',
    name: 'Salah Al-Budair',
    arabicName: 'صلاح البدير',
    style: 'إمام المسجد النبوي',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Salah_Al_Budair_128kbps',
  },
  {
    id: 'hudhaify',
    name: 'Ali Al-Hudhaify',
    arabicName: 'علي الحذيفي',
    style: 'إمام المسجد النبوي',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Hudhaify_128kbps',
  },
  {
    id: 'ayyoub',
    name: 'Muhammad Ayyoub',
    arabicName: 'محمد أيوب',
    style: 'إمام المسجد النبوي',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Muhammad_Ayyoub_128kbps',
  },
  {
    id: 'shatri',
    name: 'Abu Bakr Al-Shatri',
    arabicName: 'أبو بكر الشاطري',
    style: 'مرتل',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Abu_Bakr_Ash-Shaatree_128kbps',
  },
  {
    id: 'ajamy',
    name: 'Ahmed Al-Ajamy',
    arabicName: 'أحمد العجمي',
    style: 'مرتل',
    audioGranularity: 'ayah',
    everyAyahFolder: 'ahmed_ibn_ali_al_ajamy_128kbps',
  },
  {
    id: 'fares_abbad',
    name: 'Fares Abbad',
    arabicName: 'فارس عباد',
    style: 'مرتل',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Fares_Abbad_64kbps',
  },
  {
    id: 'hani_rifai',
    name: 'Hani Ar-Rifai',
    arabicName: 'هاني الرفاعي',
    style: 'مرتل',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Hani_Rifai_192kbps',
  },
  {
    id: 'muhammad_jibreel',
    name: 'Muhammad Jibreel',
    arabicName: 'محمد جبريل',
    style: 'مرتل',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Muhammad_Jibreel_128kbps',
  },
  {
    id: 'ali_jaber',
    name: 'Ali Jaber',
    arabicName: 'علي جابر',
    style: 'إمام الحرم المكي',
    audioGranularity: 'ayah',
    everyAyahFolder: 'Ali_Jaber_64kbps',
  },
];

export const JUZ_LIST: JuzMeta[] = [
  { juz: 1, name: 'Alif Lam Mim', arabicName: 'الم', startPage: 1, startSurah: 1, startAyah: 1 },
  { juz: 2, name: 'Sayaqul', arabicName: 'سيقول', startPage: 22, startSurah: 2, startAyah: 142 },
  { juz: 3, name: 'Tilka Ar-Rusul', arabicName: 'تلك الرسل', startPage: 42, startSurah: 2, startAyah: 253 },
  { juz: 4, name: 'Lan Tanalu', arabicName: 'لن تنالوا', startPage: 62, startSurah: 3, startAyah: 93 },
  { juz: 5, name: 'Wal-Muhsanat', arabicName: 'والمحصنات', startPage: 82, startSurah: 4, startAyah: 24 },
  { juz: 6, name: 'La Yuhibbu Allah', arabicName: 'لا يحب الله', startPage: 102, startSurah: 4, startAyah: 148 },
  { juz: 7, name: 'Wa Idha Samiu', arabicName: 'وإذا سمعوا', startPage: 121, startSurah: 5, startAyah: 82 },
  { juz: 8, name: 'Wa Law Annana', arabicName: 'ولو أننا', startPage: 142, startSurah: 6, startAyah: 111 },
  { juz: 9, name: 'Qal Al-Mala', arabicName: 'قال الملأ', startPage: 162, startSurah: 7, startAyah: 88 },
  { juz: 10, name: 'Wa Alamoo', arabicName: 'واعلموا', startPage: 182, startSurah: 8, startAyah: 41 },
  { juz: 11, name: 'Yatadhirun', arabicName: 'يعتذرون', startPage: 201, startSurah: 9, startAyah: 93 },
  { juz: 12, name: 'Wa Ma Min Dabbah', arabicName: 'وما من دابة', startPage: 222, startSurah: 11, startAyah: 6 },
  { juz: 13, name: 'Wa Ma Ubarriu', arabicName: 'وما أبرئ', startPage: 242, startSurah: 12, startAyah: 53 },
  { juz: 14, name: 'Rubama', arabicName: 'ربما', startPage: 262, startSurah: 15, startAyah: 1 },
  { juz: 15, name: 'Subhana Alladhi', arabicName: 'سبحان الذي', startPage: 282, startSurah: 17, startAyah: 1 },
  { juz: 16, name: 'Qal Alam', arabicName: 'قال ألم', startPage: 302, startSurah: 18, startAyah: 75 },
  { juz: 17, name: 'Iqtaraba', arabicName: 'اقترب', startPage: 322, startSurah: 21, startAyah: 1 },
  { juz: 18, name: 'Qad Aflaha', arabicName: 'قد أفلح', startPage: 342, startSurah: 23, startAyah: 1 },
  { juz: 19, name: 'Wa Qal Alladhina', arabicName: 'وقال الذين', startPage: 362, startSurah: 25, startAyah: 21 },
  { juz: 20, name: 'Amman Khalaqa', arabicName: 'أمن خلق', startPage: 382, startSurah: 27, startAyah: 56 },
  { juz: 21, name: 'Utlu Ma Uhiya', arabicName: 'اتل ما أوحي', startPage: 402, startSurah: 29, startAyah: 46 },
  { juz: 22, name: 'Wa Man Yaqnut', arabicName: 'ومن يقنت', startPage: 422, startSurah: 33, startAyah: 31 },
  { juz: 23, name: 'Wa Ma Liya', arabicName: 'وما لي', startPage: 442, startSurah: 36, startAyah: 28 },
  { juz: 24, name: 'Faman Azlamu', arabicName: 'فمن أظلم', startPage: 462, startSurah: 39, startAyah: 32 },
  { juz: 25, name: 'Ilayhi Yuraddu', arabicName: 'إليه يرد', startPage: 482, startSurah: 41, startAyah: 47 },
  { juz: 26, name: 'Ha Mim', arabicName: 'حم', startPage: 502, startSurah: 46, startAyah: 1 },
  { juz: 27, name: 'Qala Fama Khatbukum', arabicName: 'قال فما خطبكم', startPage: 522, startSurah: 51, startAyah: 31 },
  { juz: 28, name: 'Qad Samia', arabicName: 'قد سمع', startPage: 542, startSurah: 58, startAyah: 1 },
  { juz: 29, name: 'Tabaraka Alladhi', arabicName: 'تبارك الذي', startPage: 562, startSurah: 67, startAyah: 1 },
  { juz: 30, name: 'Amma', arabicName: 'عمّ', startPage: 582, startSurah: 78, startAyah: 1 },
];

export const BISMILLAH_UTHMANI = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

export const JUZ_ARABIC_ORDINALS: string[] = [
  'الْجُزْءُ الأَوَّلُ',
  'الْجُزْءُ الثَّانِي',
  'الْجُزْءُ الثَّالِثُ',
  'الْجُزْءُ الرَّابِعُ',
  'الْجُزْءُ الْخَامِسُ',
  'الْجُزْءُ السَّادِسُ',
  'الْجُزْءُ السَّابِعُ',
  'الْجُزْءُ الثَّامِنُ',
  'الْجُزْءُ التَّاسِعُ',
  'الْجُزْءُ الْعَاشِرُ',
  'الْجُزْءُ الْحَادِي عَشَرَ',
  'الْجُزْءُ الثَّانِي عَشَرَ',
  'الْجُزْءُ الثَّالِثَ عَشَرَ',
  'الْجُزْءُ الرَّابِعَ عَشَرَ',
  'الْجُزْءُ الْخَامِسَ عَشَرَ',
  'الْجُزْءُ السَّادِسَ عَشَرَ',
  'الْجُزْءُ السَّابِعَ عَشَرَ',
  'الْجُزْءُ الثَّامِنَ عَشَرَ',
  'الْجُزْءُ التَّاسِعَ عَشَرَ',
  'الْجُزْءُ الْعِشْرُونَ',
  'الْجُزْءُ الْحَادِي وَالْعِشْرُونَ',
  'الْجُزْءُ الثَّانِي وَالْعِشْرُونَ',
  'الْجُزْءُ الثَّالِثُ وَالْعِشْرُونَ',
  'الْجُزْءُ الرَّابِعُ وَالْعِشْرُونَ',
  'الْجُزْءُ الْخَامِسُ وَالْعِشْرُونَ',
  'الْجُزْءُ السَّادِسُ وَالْعِشْرُونَ',
  'الْجُزْءُ السَّابِعُ وَالْعِشْرُونَ',
  'الْجُزْءُ الثَّامِنُ وَالْعِشْرُونَ',
  'الْجُزْءُ التَّاسِعُ وَالْعِشْرُونَ',
  'الْجُزْءُ الثَّلَاثُونَ',
];

export function getJuzArabicTitle(juzNumber: number): string {
  return JUZ_ARABIC_ORDINALS[juzNumber - 1] ?? `الْجُزْءُ ${toArabicNumerals(juzNumber)}`;
}

export function getHizbQuarterLabel(hizbQuarter: number): {
  hizbNumber: number;
  prefix: string;
} {
  const hizbNumber = Math.ceil(hizbQuarter / 4);
  const pos = (hizbQuarter - 1) % 4;
  if (pos === 0) return { hizbNumber, prefix: 'الحِزْب' };
  if (pos === 1) return { hizbNumber, prefix: 'ربع الحِزْب' };
  if (pos === 2) return { hizbNumber, prefix: 'نصف الحِزْب' };
  return { hizbNumber, prefix: 'ثلاثة أرباع الحِزْب' };
}

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicNumerals(num: number): string {
  return String(num)
    .split('')
    .map((ch) => {
      const idx = Number(ch);
      return Number.isNaN(idx) ? ch : ARABIC_DIGITS[idx];
    })
    .join('');
}

export function pad3(n: number): string {
  return String(n).padStart(3, '0');
}

export function getReciterAudioUrl(
  reciter: Reciter,
  surahNumber: number,
  ayahNumber: number
): string {
  if (reciter.audioGranularity === 'surah' && reciter.mp3quranServer) {
    return `${reciter.mp3quranServer}${pad3(surahNumber)}.mp3`;
  }
  const folder = reciter.everyAyahFolder ?? 'Yasser_Ad-Dussary_128kbps';
  return `https://everyayah.com/data/${folder}/${pad3(surahNumber)}${pad3(ayahNumber)}.mp3`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}