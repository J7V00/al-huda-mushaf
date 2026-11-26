export type ThemeMode = 'light' | 'sepia' | 'dark';
export type ViewMode = 'mushaf' | 'verses';
export type HifzHideStyle = 'blur' | 'blank';
export type AppTab = 'mushaf' | 'surahs' | 'adhkar' | 'hifz-analytics' | 'settings';

export interface SurahMeta {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: 'Meccan' | 'Medinan' | string;
}

export interface WordToken {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  wordIndexInAyah: number;
  globalIndex: number;
  text: string;
  normalized: string;
  isWaqfSign: boolean;
}

export interface AyahData {
  number: number;
  numberInSurah: number;
  surahNumber: number;
  surahName: string;
  surahEnglishName: string;
  juz: number;
  hizbQuarter: number;
  page: number;
  textUthmani: string;
  translationEn: string;
  tafsirMuyassar: string;
  words: WordToken[];
}

export interface MushafPageData {
  pageNumber: number;
  juzNumber: number;
  hizbQuarter: number;
  ayahs: AyahData[];
  fetchedAt: number;
}

export interface Reciter {
  id: string;
  name: string;
  arabicName: string;
  style: string;
  audioGranularity: 'ayah' | 'surah';
  everyAyahFolder?: string;
  mp3quranServer?: string;
  mp3quranReadId?: number;
}

export interface BookmarkItem {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  surahEnglishName: string;
  page: number;
  textUthmani: string;
  createdAt: number;
  note?: string;
}

export interface SearchHit {
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  surahEnglishName: string;
  text: string;
  page?: number;
}

export interface AudioLoopConfig {
  enabled: boolean;
  fromAyah: number;
  toAyah: number;
  repeatAyahCount: number; // 999 means infinite repeat
  repeatRangeCount: number;
  playbackRate: number;
}

export interface DailyHabitEntry {
  date: string;
  ayahsRecited: number;
  minutesPracticed: number;
  pagesRead: number[];
}

export interface JuzMeta {
  juz: number;
  name: string;
  arabicName: string;
  startPage: number;
  startSurah: number;
  startAyah: number;
}

export interface AdhkarItem {
  id: string;
  categoryId: string;
  titleAr: string;
  arabic: string;
  translationEn: string;
  virtueAr: string;
  reference: string;
  repeatCount: number;
}

export interface AdhkarCategory {
  id: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
}
