import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getTodayISO } from '../data/quranMetadata';
import {
  AppTab,
  AudioLoopConfig,
  BookmarkItem,
  DailyHabitEntry,
  HifzHideStyle,
  ThemeMode,
  ViewMode,
} from '../types/quran';

interface QuranState {
  // Navigation & Reader
  activeTab: AppTab;
  currentPage: number;
  focusedAyahKey: string | null;
  viewMode: ViewMode;
  chromeVisible: boolean;

  // Appearance & Preferences
  theme: ThemeMode;
  fontSizePx: number;
  showTranslationInVerseView: boolean;
  reciterId: string;

  // Hifz & AI Recitation Settings
  hifzMode: boolean;
  hifzHideStyle: HifzHideStyle;
  hesitationTimeoutMs: number;
  audioHintOnMistake: boolean;

  // Audio Loop Config
  audioLoop: AudioLoopConfig;

  // Bookmarks + Khatmah Analytics
  bookmarks: BookmarkItem[];
  dailyGoalAyahs: number;
  reminderEnabled: boolean;
  reminderTime: string;
  dailyLogs: Record<string, DailyHabitEntry>;
  completedPages: number[];
  masteredSurahs: number[];

  // Adhkar & Tasbih State
  adhkarDate: string;
  adhkarCounts: Record<string, number>;
  tasbihCount: number;
  tasbihPhraseIndex: number;

  // Ephemeral UI Triggers
  isRecitationListening: boolean;
  micToggleSignal: number;

  // Actions
  setActiveTab: (tab: AppTab) => void;
  setCurrentPage: (page: number, focusedAyahKey?: string | null) => void;
  setFocusedAyahKey: (key: string | null) => void;
  setViewMode: (mode: ViewMode) => void;
  setChromeVisible: (visible: boolean) => void;
  toggleChrome: () => void;
  setTheme: (theme: ThemeMode) => void;
  setFontSizePx: (size: number) => void;
  setShowTranslationInVerseView: (show: boolean) => void;
  setReciterId: (id: string) => void;
  setHifzMode: (enabled: boolean) => void;
  setHifzHideStyle: (style: HifzHideStyle) => void;
  setHesitationTimeoutMs: (ms: number) => void;
  setAudioHintOnMistake: (enabled: boolean) => void;
  updateAudioLoop: (partial: Partial<AudioLoopConfig>) => void;
  toggleBookmark: (item: BookmarkItem) => void;
  recordRecitationProgress: (ayahsCount: number, pageNumber: number, minutesDelta?: number) => void;
  markPageCompleted: (pageNumber: number) => void;
  toggleSurahMastered: (surahNumber: number) => void;
  setDailyGoalAyahs: (goal: number) => void;
  setReminder: (enabled: boolean, time?: string) => void;
  incrementAdhkar: (id: string, maxCount: number) => void;
  resetAdhkarItem: (id: string) => void;
  resetAllAdhkarToday: () => void;
  incrementTasbih: () => void;
  resetTasbih: () => void;
  setTasbihPhraseIndex: (index: number) => void;
  setIsRecitationListening: (listening: boolean) => void;
  triggerMicToggle: () => void;
}

export const useQuranStore = create<QuranState>()(
  persist(
    (set, get) => ({
      activeTab: 'mushaf',
      currentPage: 562,
      focusedAyahKey: null,
      viewMode: 'mushaf',
      chromeVisible: true,

      theme: 'light',
      fontSizePx: 26,
      showTranslationInVerseView: true,
      reciterId: 'badr_turki',

      hifzMode: false,
      hifzHideStyle: 'blur',
      hesitationTimeoutMs: 3200,
      audioHintOnMistake: true,

      audioLoop: {
        enabled: false,
        fromAyah: 1,
        toAyah: 5,
        repeatAyahCount: 1,
        repeatRangeCount: 1,
        playbackRate: 1.0,
      },

      bookmarks: [],
      dailyGoalAyahs: 20,
      reminderEnabled: false,
      reminderTime: '06:00',
      dailyLogs: {},
      completedPages: [],
      masteredSurahs: [],

      adhkarDate: getTodayISO(),
      adhkarCounts: {},
      tasbihCount: 0,
      tasbihPhraseIndex: 0,

      isRecitationListening: false,
      micToggleSignal: 0,

      setActiveTab: (activeTab) => set({ activeTab }),
      setCurrentPage: (page, focusedAyahKey = null) =>
        set({
          currentPage: Math.max(1, Math.min(604, page)),
          focusedAyahKey,
        }),
      setFocusedAyahKey: (focusedAyahKey) => set({ focusedAyahKey }),
      setViewMode: (viewMode) => set({ viewMode }),
      setChromeVisible: (chromeVisible) => set({ chromeVisible }),
      toggleChrome: () => set((s) => ({ chromeVisible: !s.chromeVisible })),
      setTheme: (theme) => set({ theme }),
      setFontSizePx: (fontSizePx) => set({ fontSizePx: Math.max(20, Math.min(44, fontSizePx)) }),
      setShowTranslationInVerseView: (showTranslationInVerseView) =>
        set({ showTranslationInVerseView }),
      setReciterId: (reciterId) => set({ reciterId }),
      setHifzMode: (hifzMode) => set({ hifzMode }),
      setHifzHideStyle: (hifzHideStyle) => set({ hifzHideStyle }),
      setHesitationTimeoutMs: (hesitationTimeoutMs) => set({ hesitationTimeoutMs }),
      setAudioHintOnMistake: (audioHintOnMistake) => set({ audioHintOnMistake }),
      updateAudioLoop: (partial) =>
        set((s) => ({ audioLoop: { ...s.audioLoop, ...partial } })),

      toggleBookmark: (item) =>
        set((s) => {
          const exists = s.bookmarks.some((b) => b.id === item.id);
          if (exists) {
            return { bookmarks: s.bookmarks.filter((b) => b.id !== item.id) };
          }
          return { bookmarks: [item, ...s.bookmarks] };
        }),

      recordRecitationProgress: (ayahsCount, pageNumber, minutesDelta = 0) =>
        set((s) => {
          const today = getTodayISO();
          const prev = s.dailyLogs[today] ?? {
            date: today,
            ayahsRecited: 0,
            minutesPracticed: 0,
            pagesRead: [],
          };
          const pagesSet = new Set(prev.pagesRead);
          pagesSet.add(pageNumber);
          return {
            dailyLogs: {
              ...s.dailyLogs,
              [today]: {
                date: today,
                ayahsRecited: prev.ayahsRecited + ayahsCount,
                minutesPracticed: Number((prev.minutesPracticed + minutesDelta).toFixed(2)),
                pagesRead: Array.from(pagesSet),
              },
            },
          };
        }),

      markPageCompleted: (pageNumber) =>
        set((s) => {
          if (s.completedPages.includes(pageNumber)) return s;
          return { completedPages: [...s.completedPages, pageNumber] };
        }),

      toggleSurahMastered: (surahNumber) =>
        set((s) => {
          const exists = s.masteredSurahs.includes(surahNumber);
          return {
            masteredSurahs: exists
              ? s.masteredSurahs.filter((n) => n !== surahNumber)
              : [...s.masteredSurahs, surahNumber],
          };
        }),

      setDailyGoalAyahs: (dailyGoalAyahs) => set({ dailyGoalAyahs: Math.max(5, dailyGoalAyahs) }),
      setReminder: (reminderEnabled, reminderTime) =>
        set({
          reminderEnabled,
          reminderTime: reminderTime ?? get().reminderTime,
        }),

      incrementAdhkar: (id, maxCount) =>
        set((s) => {
          const today = getTodayISO();
          const baseCounts = s.adhkarDate === today ? s.adhkarCounts : {};
          const cur = baseCounts[id] ?? 0;
          if (cur >= maxCount) return { adhkarDate: today, adhkarCounts: baseCounts };
          return {
            adhkarDate: today,
            adhkarCounts: { ...baseCounts, [id]: cur + 1 },
          };
        }),

      resetAdhkarItem: (id) =>
        set((s) => ({
          adhkarCounts: { ...s.adhkarCounts, [id]: 0 },
        })),

      resetAllAdhkarToday: () =>
        set({
          adhkarDate: getTodayISO(),
          adhkarCounts: {},
        }),

      incrementTasbih: () => set((s) => ({ tasbihCount: s.tasbihCount + 1 })),
      resetTasbih: () => set({ tasbihCount: 0 }),
      setTasbihPhraseIndex: (tasbihPhraseIndex) => set({ tasbihPhraseIndex }),
      setIsRecitationListening: (isRecitationListening) => set({ isRecitationListening }),
      triggerMicToggle: () =>
        set((s) => ({
          activeTab: 'mushaf',
          micToggleSignal: s.micToggleSignal + 1,
        })),
    }),
    {
      name: 'bayaan-quran-store-v4',
      partialize: (state) => {
        const {
          isRecitationListening: _listening,
          micToggleSignal: _sig,
          ...persisted
        } = state;
        return persisted;
      },
    }
  )
);
