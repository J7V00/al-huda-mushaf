import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  List,
  Mic,
  MicOff,
  Moon,
  RotateCcw,
  Search,
  Settings,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import {
  getHizbQuarterLabel,
  getJuzArabicTitle,
  JUZ_LIST,
  toArabicNumerals,
} from '../data/quranMetadata';
import { useQuranAudio } from '../hooks/useQuranAudio';
import { useRecitationAI } from '../hooks/useRecitationAI';
import {
  fetchAllSurahs,
  fetchAyahLocationPage,
  fetchMushafPage,
  fetchMushafPageLayout,
  MushafPageLayoutData,
} from '../services/quranApi';
import { useQuranStore } from '../store/useQuranStore';
import { AyahData, MushafPageData, SurahMeta, WordToken } from '../types/quran';
import { isDivineNameOrReference } from '../utils/arabicMatching';
import { AudioLoopBar } from './AudioLoopBar';
import { AyahBottomSheet } from './AyahBottomSheet';
import { AyahRosette } from './AyahRosette';
import { MushafFrameColor, MushafImagePage } from './MushafImagePage';
import { SurahHeaderBanner } from './SurahHeaderBanner';

interface PageSurahSummary {
  surahNumber: number;
  surahName: string;
  surahEnglishName?: string;
  startAyahKey: string;
}

export const MushafScreen: React.FC = () => {
  const currentPage = useQuranStore((s) => s.currentPage);
  const focusedAyahKey = useQuranStore((s) => s.focusedAyahKey);
  const viewMode = useQuranStore((s) => s.viewMode);
  const chromeVisible = useQuranStore((s) => s.chromeVisible);
  const fontSizePx = useQuranStore((s) => s.fontSizePx);
  const showTranslation = useQuranStore((s) => s.showTranslationInVerseView);
  const hifzMode = useQuranStore((s) => s.hifzMode);
  const hifzHideStyle = useQuranStore((s) => s.hifzHideStyle);
  const bookmarks = useQuranStore((s) => s.bookmarks);
  const theme = useQuranStore((s) => s.theme);
  const micToggleSignal = useQuranStore((s) => s.micToggleSignal);

  const setCurrentPage = useQuranStore((s) => s.setCurrentPage);
  const setViewMode = useQuranStore((s) => s.setViewMode);
  const toggleChrome = useQuranStore((s) => s.toggleChrome);
  const setChromeVisible = useQuranStore((s) => s.setChromeVisible);
  const setHifzMode = useQuranStore((s) => s.setHifzMode);
  const setTheme = useQuranStore((s) => s.setTheme);
  const setActiveTab = useQuranStore((s) => s.setActiveTab);
  const setIsRecitationListening = useQuranStore((s) => s.setIsRecitationListening);

  const [pageData, setPageData] = useState<MushafPageData | null>(null);
  const [pageLayout, setPageLayout] = useState<MushafPageLayoutData | null>(null);
  const [frameColor, setFrameColor] = useState<MushafFrameColor>('emerald');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedAyah, setSelectedAyah] = useState<AyahData | null>(null);
  const [highlightedSurahNumber, setHighlightedSurahNumber] = useState<number | null>(null);
  const [showAudioBar, setShowAudioBar] = useState(false);
  const [jumpModalOpen, setJumpModalOpen] = useState(false);
  const [voiceSearchOpen, setVoiceSearchOpen] = useState(false);
  const [surahsList, setSurahsList] = useState<SurahMeta[]>([]);
  const [jumpPageInput, setJumpPageInput] = useState(String(currentPage));
  const [jumpTab, setJumpTab] = useState<'page' | 'surah' | 'juz' | 'hizb'>('page');
  const [peekWordId, setPeekWordId] = useState<string | null>(null);

  useEffect(() => {
    setJumpPageInput(String(currentPage));
  }, [currentPage]);

  useEffect(() => {
    setHighlightedSurahNumber(null);
  }, [currentPage]);

  const loadPage = useCallback(async (page: number) => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchMushafPage(page);
      const layout = await fetchMushafPageLayout(page, data.ayahs).catch(() => null);
      setPageData(data);
      setPageLayout(layout);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load Mushaf page.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPage(currentPage);
  }, [currentPage, loadPage]);

  useEffect(() => {
    fetchAllSurahs()
      .then(setSurahsList)
      .catch(() => {
        // handled when jump modal opens if needed
      });
  }, []);

  const ayahs = useMemo(() => {
    const raw = pageData?.ayahs ?? [];
    return [...raw].sort((a, b) =>
      a.surahNumber !== b.surahNumber
        ? a.surahNumber - b.surahNumber
        : a.numberInSurah - b.numberInSurah
    );
  }, [pageData]);

  const pageSurahs = useMemo<PageSurahSummary[]>(() => {
    const seen = new Map<number, PageSurahSummary>();
    for (const a of ayahs) {
      if (!seen.has(a.surahNumber)) {
        seen.set(a.surahNumber, {
          surahNumber: a.surahNumber,
          surahName: a.surahName,
          surahEnglishName: a.surahEnglishName,
          startAyahKey: `${a.surahNumber}:${a.numberInSurah}`,
        });
      }
    }
    return Array.from(seen.values());
  }, [ayahs]);

  const handleNextPage = useCallback(() => {
    if (currentPage < 604) {
      setCurrentPage(currentPage + 1);
    }
  }, [currentPage, setCurrentPage]);

  const handlePrevPage = useCallback(() => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  }, [currentPage, setCurrentPage]);

  const audio = useQuranAudio(ayahs, handleNextPage);
  const recitation = useRecitationAI(ayahs, () => {
    setTimeout(() => {
      if (currentPage < 604) setCurrentPage(currentPage + 1);
    }, 1200);
  });

  useEffect(() => {
    setIsRecitationListening(recitation.isListening);
    return () => setIsRecitationListening(false);
  }, [recitation.isListening, setIsRecitationListening]);

  const prevMicSignalRef = useRef(micToggleSignal);
  useEffect(() => {
    if (micToggleSignal !== prevMicSignalRef.current) {
      prevMicSignalRef.current = micToggleSignal;
      if (recitation.isListening) {
        void recitation.stopListening();
      } else {
        void recitation.startListening(hifzMode ? 'hifz' : 'follow');
      }
    }
  }, [micToggleSignal, hifzMode, recitation]);

  useEffect(() => {
    if (!focusedAyahKey || loading) return;
    const el = document.getElementById(`ayah-${focusedAyahKey}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusedAyahKey, loading, pageData]);

  const trackedAyahKey =
    recitation.isListening && recitation.activeRecitingAyahKey
      ? recitation.activeRecitingAyahKey
      : audio.activeAyah
      ? `${audio.activeAyah.surahNumber}:${audio.activeAyah.numberInSurah}`
      : null;

  useEffect(() => {
    if (!trackedAyahKey || loading) return;
    const el = document.getElementById(`ayah-${trackedAyahKey}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [trackedAyahKey, loading]);

  const headerSurahSummary = useMemo(() => {
    if (pageSurahs.length === 0) return 'جاري تحميل المصحف…';
    return pageSurahs.map((s) => s.surahName).join(' · ');
  }, [pageSurahs]);

  const pageHizbBadge = useMemo(() => {
    if (ayahs.length === 0) return null;
    const rubAyah = ayahs.find((a) => a.textUthmani.includes('۞'));
    const targetQ = rubAyah?.hizbQuarter ?? ayahs[0].hizbQuarter;
    return getHizbQuarterLabel(targetQ);
  }, [ayahs]);

  const surahMetaMap = useMemo(() => {
    const map = new Map<number, SurahMeta>();
    for (const s of surahsList) map.set(s.number, s);
    return map;
  }, [surahsList]);

  const bookmarkedSet = useMemo(() => new Set(bookmarks.map((b) => b.id)), [bookmarks]);

  const activeWordKeyByGlobal = useMemo(() => {
    const map = new Map<number, string>();
    for (const ayah of ayahs) {
      let playableIdx = 0;
      for (const w of ayah.words) {
        if (!w.isWaqfSign && w.globalIndex >= 0) {
          map.set(w.globalIndex, `${ayah.surahNumber}:${ayah.numberInSurah}:${playableIdx}`);
          playableIdx += 1;
        }
      }
    }
    return map;
  }, [ayahs]);

  const activeAudioWordKey =
    audio.activeAyah && audio.activeWordGlobalIndex !== null
      ? activeWordKeyByGlobal.get(audio.activeWordGlobalIndex) ?? null
      : null;

  const activeVoiceWordKey =
    recitation.isListening && recitation.mode !== 'voice-search'
      ? activeWordKeyByGlobal.get(recitation.cursorIndex) ?? null
      : null;

  const handleJumpToSurah = async (surahNum: number) => {
    try {
      const page = await fetchAyahLocationPage(surahNum, 1);
      setCurrentPage(page, `${surahNum}:1`);
      setHighlightedSurahNumber(surahNum);
      setJumpModalOpen(false);
    } catch {
      // ignore
    }
  };

  const handleJumpToVoiceMatch = async (surahNumber: number, ayahNumber: number) => {
    try {
      const page = await fetchAyahLocationPage(surahNumber, ayahNumber);
      setCurrentPage(page, `${surahNumber}:${ayahNumber}`);
      setHighlightedSurahNumber(surahNumber);
      setVoiceSearchOpen(false);
      recitation.clearVoiceSearchResults();
    } catch {
      // ignore
    }
  };

  const handlePageSurahPillClick = (surah: PageSurahSummary) => {
    setHighlightedSurahNumber((prev) =>
      prev === surah.surahNumber ? null : surah.surahNumber
    );
    const el = document.getElementById(`ayah-${surah.startAyahKey}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const cycleFrameColor = () => {
    setFrameColor((prev) =>
      prev === 'emerald'
        ? 'brown'
        : prev === 'brown'
        ? 'gray'
        : prev === 'gray'
        ? 'original'
        : 'emerald'
    );
  };

  const frameColorButtonConfig = useMemo(() => {
    if (frameColor === 'emerald') {
      return {
        label: 'إطار أخضر',
        bg: 'var(--accent-emerald-soft)',
        border: 'var(--accent-emerald)',
        text: 'var(--accent-emerald)',
      };
    }
    if (frameColor === 'brown') {
      return {
        label: 'إطار بني',
        bg: 'rgba(180, 83, 9, 0.12)',
        border: '#92400E',
        text: '#92400E',
      };
    }
    if (frameColor === 'gray') {
      return {
        label: 'إطار رمادي',
        bg: 'rgba(107, 114, 128, 0.14)',
        border: '#4B5563',
        text: '#4B5563',
      };
    }
    return {
      label: 'إطار أزرق',
      bg: 'rgba(2, 132, 199, 0.1)',
      border: '#0369A1',
      text: '#0369A1',
    };
  }, [frameColor]);

  const renderWord = (word: WordToken, ayah: AyahData, wordIdx: number) => {
    const isAudioActive =
      audio.activeAyah?.number === ayah.number &&
      audio.activeWordGlobalIndex === word.globalIndex;
    const isMatched = word.globalIndex >= 0 && recitation.matchedIndices.has(word.globalIndex);
    const isMistake = word.globalIndex >= 0 && recitation.mistakeIndices.has(word.globalIndex);
    const isCursor =
      recitation.isListening &&
      recitation.mode !== 'voice-search' &&
      word.globalIndex === recitation.cursorIndex;
    const isHiddenInHifz =
      hifzMode &&
      !word.isWaqfSign &&
      word.globalIndex >= 0 &&
      !recitation.revealedIndices.has(word.globalIndex) &&
      peekWordId !== word.id;

    const { isDivine, splitWawPrefix } = isDivineNameOrReference(ayah.words, wordIdx);

    let colorStyle: React.CSSProperties = isDivine && !splitWawPrefix
      ? { color: 'var(--lafz-jalalah)' }
      : {};
    if (isMistake) {
      colorStyle = {
        backgroundColor: 'var(--accent-danger-soft)',
        color: 'var(--accent-danger)',
        borderRadius: '6px',
        paddingInline: '3px',
      };
    } else if (isMatched) {
      colorStyle = {
        backgroundColor: 'var(--accent-emerald-soft)',
        color: isDivine ? 'var(--lafz-jalalah)' : 'var(--accent-emerald)',
        borderRadius: '6px',
        paddingInline: '2px',
      };
    } else if (isAudioActive) {
      colorStyle = {
        borderBottom: '2px solid var(--mushaf-gold)',
        color: isDivine && !splitWawPrefix ? 'var(--lafz-jalalah)' : 'var(--mushaf-ink)',
      };
    } else if (isCursor) {
      colorStyle = {
        ...colorStyle,
        borderBottom: '2px dashed var(--accent-gold)',
        borderRadius: '2px',
      };
    }

    if (isHiddenInHifz) {
      return (
        <span
          key={word.id}
          onClick={(e) => {
            e.stopPropagation();
            setPeekWordId(word.id);
            setTimeout(() => setPeekWordId(null), 1800);
          }}
          title="اضغط لكشف الكلمة"
          className={`mushaf-word inline-block cursor-pointer mx-0.5 ${
            hifzHideStyle === 'blur' ? 'blur-[6px] opacity-55 select-none' : 'opacity-45 select-none'
          }`}
          style={colorStyle}
        >
          {hifzHideStyle === 'blank' ? 'ـ'.repeat(Math.max(3, word.normalized.length)) : word.text}
        </span>
      );
    }

    const wawMatch =
      splitWawPrefix && !isMistake
        ? word.text.match(/^(و[\u064B-\u065F\u0670]*)(.+)$/)
        : null;

    return (
      <span
        key={word.id}
        onClick={(e) => {
          e.stopPropagation();
          audio.playSpecificAyah(ayah.surahNumber, ayah.numberInSurah);
          setShowAudioBar(true);
        }}
        className="mushaf-word inline cursor-pointer hover:opacity-80"
        style={colorStyle}
      >
        {wawMatch ? (
          <>
            <span style={{ color: isMatched ? 'var(--accent-emerald)' : 'var(--mushaf-ink)' }}>
              {wawMatch[1]}
            </span>
            <span style={{ color: 'var(--lafz-jalalah)' }}>{wawMatch[2]}</span>
          </>
        ) : (
          word.text
        )}{' '}
      </span>
    );
  };

  const toggleDarkLight = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  return (
    <div
      className="relative flex min-h-[calc(100dvh-4rem)] flex-col pb-28 sm:pb-24"
      data-mushaf-page={currentPage}
      data-page-surahs={pageSurahs.map((s) => s.surahNumber).join(',')}
    >
      {/* Mobile Curved Deep Emerald & Gold Header */}
      <header
        dir="rtl"
        className={`sticky top-0 z-30 sm:hidden transition-all duration-200 ${
          chromeVisible && !recitation.isListening
            ? 'translate-y-0 opacity-100'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div
          className="islamic-lattice-bg flex items-center justify-between gap-1.5 rounded-b-[22px] border-b px-2.5 py-2 text-white shadow-md"
          style={{ borderColor: 'rgba(217, 119, 6, 0.55)' }}
        >
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setVoiceSearchOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl transition-colors hover:bg-white/10"
              aria-label="البحث الصوتي عن آية"
            >
              <Search className="h-4 w-4 text-[#FDE68A]" />
            </button>
            <button
              type="button"
              onClick={() => setHifzMode(!hifzMode)}
              className="flex h-9 w-9 items-center justify-center rounded-xl transition-colors"
              style={{
                backgroundColor: hifzMode ? '#D97706' : 'rgba(255,255,255,0.1)',
                color: '#FFFFFF',
              }}
              aria-pressed={hifzMode}
              aria-label="وضع الحفظ"
            >
              {hifzMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setJumpModalOpen(true)}
            className="min-w-0 flex-1 text-center px-1"
          >
            <p className="font-quran truncate text-[17px] font-bold leading-snug text-[#FDE68A]">
              {headerSurahSummary}
            </p>
            <p className="font-mono-num truncate text-[11px] font-semibold text-white/95">
              صفحة {toArabicNumerals(currentPage)}
              {pageData ? ` · جزء ${toArabicNumerals(pageData.juzNumber)}` : ''}
            </p>
          </button>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowAudioBar((v) => !v)}
              className="flex h-9 w-8 items-center justify-center rounded-xl transition-colors"
              style={{
                backgroundColor:
                  showAudioBar || audio.isPlaying ? 'rgba(217, 119, 6, 0.28)' : 'transparent',
                color: showAudioBar || audio.isPlaying ? '#FBBF24' : '#FAF6EE',
              }}
              aria-label="المشغل الصوتي"
            >
              <Volume2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleDarkLight}
              className="flex h-9 w-8 items-center justify-center rounded-xl transition-colors hover:bg-white/10"
              aria-label="تبديل الوضع الليلي"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#FDE68A]" />
              ) : (
                <Moon className="h-4 w-4 text-[#FDE68A]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('settings');
                window.location.hash = '#/settings';
              }}
              className="flex h-9 w-8 items-center justify-center rounded-xl transition-colors hover:bg-white/10"
              aria-label="الإعدادات"
            >
              <Settings className="h-4 w-4 text-white/90" />
            </button>
          </div>
        </div>
      </header>

      {/* Desktop Compact Workspace Toolbar */}
      <div
        className={`hidden sm:block sticky top-0 z-30 border-b backdrop-blur-md transition-all duration-200 ${
          chromeVisible && !recitation.isListening
            ? 'translate-y-0 opacity-100'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 94%, transparent)',
          borderColor: 'var(--border-hairline)',
        }}
        dir="rtl"
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2.5 px-4 py-2">
          <button
            type="button"
            onClick={() => setJumpModalOpen(true)}
            className="flex min-h-[42px] min-w-0 items-center gap-2 rounded-xl border px-3 py-1 text-right transition-colors hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <Compass className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-emerald)' }} />
            <div className="min-w-0">
              <p className="font-quran truncate text-sm font-bold leading-tight">
                {headerSurahSummary}
              </p>
              <p className="font-mono-num truncate text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                صفحة {toArabicNumerals(currentPage)} ·{' '}
                {pageData ? getJuzArabicTitle(pageData.juzNumber) : '—'}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <div
              className="flex items-center rounded-xl p-0.5 border"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <button
                type="button"
                onClick={() => setViewMode('mushaf')}
                className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: viewMode === 'mushaf' ? 'var(--bg-surface)' : 'transparent',
                  color: viewMode === 'mushaf' ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
                aria-label="عرض المصحف"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>المصحف</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('verses')}
                className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: viewMode === 'verses' ? 'var(--bg-surface)' : 'transparent',
                  color: viewMode === 'verses' ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
                aria-label="عرض الآيات"
              >
                <List className="h-3.5 w-3.5" />
                <span>الآيات</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setHifzMode(!hifzMode)}
              className="flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap"
              style={{
                backgroundColor: hifzMode ? 'var(--accent-emerald)' : 'var(--bg-elevated)',
                borderColor: hifzMode ? 'var(--accent-emerald)' : 'var(--border-hairline)',
                color: hifzMode ? '#FFFFFF' : 'var(--text-primary)',
              }}
              aria-pressed={hifzMode}
            >
              {hifzMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>وضع الحفظ</span>
            </button>

            <button
              type="button"
              onClick={() => setVoiceSearchOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border transition-colors"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
              aria-label="البحث الصوتي عن آية"
              title="البحث الصوتي"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowAudioBar((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border transition-colors"
              style={{
                backgroundColor:
                  showAudioBar || audio.isPlaying ? 'var(--accent-gold-soft)' : 'var(--bg-elevated)',
                borderColor:
                  showAudioBar || audio.isPlaying ? 'var(--accent-gold)' : 'var(--border-hairline)',
                color:
                  showAudioBar || audio.isPlaying ? 'var(--accent-gold)' : 'var(--text-primary)',
              }}
              aria-label="تشغيل التلاوة"
              title="المشغل الصوتي"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Live AI Recitation Floating HUD */}
      {(recitation.isListening || recitation.hesitationHint || recitation.micError) && (
        <div className="sticky top-2 z-40 mx-auto mt-2 w-full max-w-2xl px-4">
          <div
            className="flex flex-col gap-2 rounded-2xl border px-4 py-3 shadow-lg backdrop-blur-md"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: recitation.hesitationHint
                ? 'var(--accent-danger)'
                : 'var(--accent-emerald)',
            }}
            dir="rtl"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  {recitation.isListening && (
                    <span
                      className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                      style={{ backgroundColor: 'var(--accent-emerald)' }}
                    />
                  )}
                  <span
                    className="relative inline-flex h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor: recitation.isListening
                        ? 'var(--accent-emerald)'
                        : 'var(--accent-gold)',
                    }}
                  />
                </span>
                <span className="truncate text-xs font-bold">
                  {recitation.mode === 'hifz'
                    ? 'اختبار الحفظ الذكي'
                    : 'متابعة التلاوة المباشرة'}
                </span>
                <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  {recitation.cursorIndex}/{recitation.playableWordsCount}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={recitation.resetProgress}
                  className="flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium whitespace-nowrap"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <RotateCcw className="h-3 w-3" />
                  إعادة
                </button>
                {!chromeVisible && (
                  <button
                    type="button"
                    onClick={() => setChromeVisible(true)}
                    className="flex h-8 items-center rounded-lg border px-2 text-[11px] font-medium whitespace-nowrap"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    إظهار القوائم
                  </button>
                )}
              </div>
            </div>

            {recitation.hesitationHint && (
              <div
                className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--accent-danger-soft)',
                  color: 'var(--accent-danger)',
                }}
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    {recitation.hesitationHint.reason === 'hesitation'
                      ? 'توقف لأكثر من ٣ ثوانٍ — الكلمة التالية:'
                      : 'كلمة ناقصة أو غير مطابقة:'}
                  </span>
                </div>
                <span className="font-quran text-lg font-bold" dir="rtl">
                  {recitation.hesitationHint.wordText}
                </span>
              </div>
            )}

            {recitation.micError && (
              <p className="text-xs" style={{ color: 'var(--accent-danger)' }}>
                {recitation.micError}
              </p>
            )}

            {recitation.liveTranscript && !recitation.hesitationHint && (
              <p
                className="font-quran truncate text-right text-base"
                dir="rtl"
                style={{ color: 'var(--text-secondary)' }}
              >
                {recitation.liveTranscript}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Main Mushaf Reading Canvas */}
      <main
        className="mx-auto flex w-full max-w-[740px] flex-1 flex-col px-2 py-2 sm:px-6 sm:py-5"
        onClick={() => toggleChrome()}
      >
        {!loading && !loadError && pageSurahs.length > 1 && (
          <div
            dir="rtl"
            className="mb-2 flex flex-wrap items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
              سور هذه الصفحة:
            </span>
            {pageSurahs.map((s) => {
              const isMarked = highlightedSurahNumber === s.surahNumber;
              return (
                <button
                  key={s.surahNumber}
                  type="button"
                  onClick={() => handlePageSurahPillClick(s)}
                  className="rounded-lg border px-2.5 py-0.5 font-quran text-sm font-bold transition-colors"
                  style={{
                    backgroundColor: isMarked ? 'var(--accent-emerald)' : 'var(--bg-surface)',
                    borderColor: isMarked ? 'var(--accent-emerald)' : 'var(--border-hairline)',
                    color: isMarked ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  {s.surahName}
                </button>
              );
            })}
          </div>
        )}

        {loading ? (
          <div
            className="mx-auto flex min-h-[70vh] w-full flex-col items-center justify-center rounded-2xl border p-8 text-center"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div
              className="h-8 w-8 animate-spin rounded-full border-2 border-t-transparent"
              style={{ borderColor: 'var(--accent-emerald)', borderTopColor: 'transparent' }}
            />
            <p className="mt-4 text-sm font-medium">
              جاري تحميل صفحة {toArabicNumerals(currentPage)}…
            </p>
          </div>
        ) : loadError ? (
          <div
            className="mx-auto flex min-h-[55vh] w-full flex-col items-center justify-center gap-4 rounded-2xl border p-8 text-center"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <AlertCircle className="h-8 w-8" style={{ color: 'var(--accent-danger)' }} />
            <p className="max-w-md text-sm">{loadError}</p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void loadPage(currentPage);
              }}
              className="min-h-[44px] rounded-xl px-5 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              إعادة المحاولة
            </button>
          </div>
        ) : viewMode === 'mushaf' ? (
          <div className="relative mx-auto flex w-full max-w-[680px] flex-1 flex-col justify-between">
            {hifzMode && (
              <div
                className="mb-1.5 flex items-center justify-between gap-2 px-1.5 font-quran text-[14px] sm:text-lg font-bold"
                dir="rtl"
                style={{ color: 'var(--text-primary)' }}
              >
                <span className="shrink-0">
                  {pageData ? getJuzArabicTitle(pageData.juzNumber) : ''}
                </span>
                <span className="truncate text-left">{headerSurahSummary}</span>
              </div>
            )}

            <div className="relative flex flex-1 items-stretch justify-center">
              {hifzMode && pageHizbBadge && (
                <div
                  className="hidden md:flex flex-col items-center justify-end pb-16 -mr-14 ml-2 shrink-0 select-none"
                  title={`${pageHizbBadge.prefix} ${toArabicNumerals(pageHizbBadge.hizbNumber)}`}
                >
                  <div className="relative flex w-14 flex-col items-center justify-center pt-5 pb-2.5 px-1 text-center">
                    <svg
                      viewBox="0 0 64 90"
                      className="absolute inset-0 h-full w-full"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M32 2 L32 14 C22 24 6 32 6 48 L6 86 L58 86 L58 48 C58 32 42 24 32 14 Z"
                        fill="var(--mushaf-badge)"
                      />
                    </svg>
                    <div
                      className="relative z-10 font-quran text-[11px] font-bold leading-tight pt-3"
                      style={{ color: 'var(--text-primary)' }}
                      dir="rtl"
                    >
                      <div>{pageHizbBadge.prefix}</div>
                      <div className="text-sm">{toArabicNumerals(pageHizbBadge.hizbNumber)}</div>
                    </div>
                  </div>
                </div>
              )}

              {!hifzMode ? (
                <MushafImagePage
                  pageNumber={currentPage}
                  theme={theme}
                  frameColor={frameColor}
                  layoutData={pageLayout}
                  ayahs={ayahs}
                  focusSurahNumber={highlightedSurahNumber}
                  activeAudioAyahKey={
                    audio.activeAyah
                      ? `${audio.activeAyah.surahNumber}:${audio.activeAyah.numberInSurah}`
                      : null
                  }
                  activeAudioWordKey={activeAudioWordKey}
                  activeVoiceAyahKey={
                    recitation.isListening ? recitation.activeRecitingAyahKey : null
                  }
                  activeVoiceWordKey={activeVoiceWordKey}
                  focusedAyahKey={focusedAyahKey}
                  selectedAyahKey={
                    selectedAyah ? `${selectedAyah.surahNumber}:${selectedAyah.numberInSurah}` : null
                  }
                  onAyahClick={(surahNum, ayahNum) => {
                    audio.playSpecificAyah(surahNum, ayahNum);
                    setShowAudioBar(true);
                  }}
                />
              ) : (
                <article className="mushaf-double-frame flex w-full flex-col shadow-sm">
                  <div
                    className="mushaf-double-frame-inner relative z-10 flex flex-1 flex-col justify-center px-3 py-2.5 sm:px-6 sm:py-4"
                    dir="rtl"
                  >
                    <div
                      className="font-quran text-justify"
                      dir="rtl"
                      style={{
                        fontSize: `clamp(1.38rem, 4.9vw, ${Math.max(25, fontSizePx)}px)`,
                        lineHeight: 2.35,
                        textAlignLast: 'center',
                        color: 'var(--mushaf-ink)',
                      }}
                    >
                      {ayahs.map((ayah, ayahIdx) => {
                        const ayahKey = `${ayah.surahNumber}:${ayah.numberInSurah}`;
                        const isSelected = selectedAyah?.number === ayah.number;
                        const isFocused = focusedAyahKey === ayahKey;
                        const isSurahMarked = highlightedSurahNumber === ayah.surahNumber;
                        const isAudioAyah = audio.activeAyah?.number === ayah.number;
                        const isVoiceAyah =
                          recitation.isListening && recitation.activeRecitingAyahKey === ayahKey;
                        const isBookmarked = bookmarkedSet.has(ayahKey);
                        const surahMeta = surahMetaMap.get(ayah.surahNumber);

                        return (
                          <React.Fragment key={ayah.number}>
                            {ayah.numberInSurah === 1 && (
                              <div dir="ltr" onClick={(e) => e.stopPropagation()}>
                                <SurahHeaderBanner
                                  surahNumber={ayah.surahNumber}
                                  surahName={ayah.surahName}
                                  surahEnglishName={ayah.surahEnglishName}
                                  ayahCountInSurah={surahMeta?.numberOfAyahs}
                                  showBismillah={ayah.surahNumber !== 1 && ayah.surahNumber !== 9}
                                />
                              </div>
                            )}

                            <span
                              id={`ayah-${ayah.surahNumber}:${ayah.numberInSurah}`}
                              data-ayah-key={ayahKey}
                              data-surah-number={ayah.surahNumber}
                              data-ayah-number={ayah.numberInSurah}
                              data-ayah-index={ayahIdx}
                              onClick={(e) => {
                                e.stopPropagation();
                                audio.playSpecificAyah(ayah.surahNumber, ayah.numberInSurah);
                                setShowAudioBar(true);
                              }}
                              className={`inline cursor-pointer transition-colors duration-150 ${
                                isAudioAyah
                                  ? 'active-ayah'
                                  : isSelected || isFocused || isVoiceAyah || isSurahMarked
                                  ? 'ayah-highlight-box'
                                  : ''
                              }`}
                            >
                              {ayah.words.map((w, wIdx) => renderWord(w, ayah, wIdx))}

                              <AyahRosette
                                ayahNumber={ayah.numberInSurah}
                                sizePx={Math.max(23, Math.round(fontSizePx * 0.92))}
                                isBookmarked={isBookmarked}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  audio.playSpecificAyah(ayah.surahNumber, ayah.numberInSurah);
                                  setShowAudioBar(true);
                                }}
                                ariaLabel={`تشغيل ${ayah.surahName} آية ${ayah.numberInSurah}`}
                              />
                            </span>{' '}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </div>
                </article>
              )}
            </div>

            {/* Bottom Page Number & Subtle Turn Arrows */}
            <div
              className="mt-2.5 mb-2 flex items-center justify-between px-1 sm:px-2"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={handleNextPage}
                disabled={currentPage >= 604}
                className="flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold disabled:opacity-35 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <ChevronLeft className="h-4 w-4" />
                التالية
              </button>

              <div className="flex flex-col items-center gap-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-quran text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                    {toArabicNumerals(currentPage)}
                  </span>
                  {!hifzMode && theme !== 'dark' && (
                    <button
                      type="button"
                      onClick={cycleFrameColor}
                      className="rounded-lg border px-2.5 py-0.5 text-[10px] font-semibold transition-colors"
                      style={{
                        backgroundColor: frameColorButtonConfig.bg,
                        borderColor: frameColorButtonConfig.border,
                        color: frameColorButtonConfig.text,
                      }}
                      title="تبديل لون إطار المصحف (أخضر / بني / رمادي / أزرق)"
                    >
                      {frameColorButtonConfig.label}
                    </button>
                  )}
                </div>
                {pageHizbBadge && (
                  <span
                    className="sm:hidden text-[11px] font-semibold"
                    style={{ color: 'var(--accent-emerald)' }}
                  >
                    {pageHizbBadge.prefix} {toArabicNumerals(pageHizbBadge.hizbNumber)}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handlePrevPage}
                disabled={currentPage <= 1}
                className="flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold disabled:opacity-35 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                السابقة
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          /* VERSE-BY-VERSE LIST VIEW */
          <section
            className="rounded-2xl border px-4 py-5 sm:px-8 sm:py-7 shadow-sm"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
              {ayahs.map((ayah, ayahIdx) => {
                const ayahKey = `${ayah.surahNumber}:${ayah.numberInSurah}`;
                const isSelected = selectedAyah?.number === ayah.number;
                const isFocused = focusedAyahKey === ayahKey;
                const isSurahMarked = highlightedSurahNumber === ayah.surahNumber;
                const isAudioAyah = audio.activeAyah?.number === ayah.number;
                const isVoiceAyah =
                  recitation.isListening && recitation.activeRecitingAyahKey === ayahKey;
                const isHighlighted =
                  isSelected || isFocused || isAudioAyah || isVoiceAyah || isSurahMarked;
                const surahMeta = surahMetaMap.get(ayah.surahNumber);

                return (
                  <div
                    key={ayah.number}
                    id={`ayah-${ayah.surahNumber}:${ayah.numberInSurah}`}
                    data-ayah-key={ayahKey}
                    data-surah-number={ayah.surahNumber}
                    data-ayah-number={ayah.numberInSurah}
                    data-ayah-index={ayahIdx}
                    className={`py-5 first:pt-1 last:pb-1 rounded-xl px-2 ${
                      isAudioAyah ? 'active-ayah' : ''
                    }`}
                    style={{
                      borderColor: 'var(--border-hairline)',
                      backgroundColor: isHighlighted ? 'var(--mushaf-highlight-bg)' : 'transparent',
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedAyah(ayah);
                    }}
                  >
                    {ayah.numberInSurah === 1 && (
                      <SurahHeaderBanner
                        surahNumber={ayah.surahNumber}
                        surahName={ayah.surahName}
                        surahEnglishName={ayah.surahEnglishName}
                        ayahCountInSurah={surahMeta?.numberOfAyahs}
                        showBismillah={ayah.surahNumber !== 1 && ayah.surahNumber !== 9}
                      />
                    )}

                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className="font-mono-num text-xs font-semibold"
                        style={{ color: 'var(--accent-emerald)' }}
                      >
                        {ayah.surahName} · {toArabicNumerals(ayah.numberInSurah)}
                      </span>
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            audio.playSpecificAyah(ayah.surahNumber, ayah.numberInSurah);
                            setShowAudioBar(true);
                          }}
                          className="rounded-lg border px-2.5 py-1 font-medium hover:opacity-80"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          استماع
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedAyah(ayah);
                          }}
                          className="rounded-lg border px-2.5 py-1 font-medium hover:opacity-80"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          التفسير والخيارات
                        </button>
                      </div>
                    </div>

                    <p
                      className="font-quran text-right leading-[2.35]"
                      dir="rtl"
                      style={{ fontSize: `${fontSizePx}px`, color: 'var(--mushaf-ink)' }}
                    >
                      {ayah.words.map((w, wIdx) => renderWord(w, ayah, wIdx))}
                      <AyahRosette
                        ayahNumber={ayah.numberInSurah}
                        sizePx={fontSizePx}
                        onClick={(e) => {
                          e.stopPropagation();
                          audio.playSpecificAyah(ayah.surahNumber, ayah.numberInSurah);
                          setShowAudioBar(true);
                        }}
                        ariaLabel={`تشغيل آية ${ayah.numberInSurah}`}
                      />
                    </p>

                    {showTranslation && ayah.translationEn && (
                      <p
                        className="mt-3 text-[15px] leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {ayah.translationEn}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Ultra-Slim Dismissible Floating Audio Bar */}
      {showAudioBar && chromeVisible && (
        <div className="fixed bottom-[78px] left-3 right-3 z-30 sm:bottom-24 sm:left-6 sm:right-6">
          <AudioLoopBar
            reciter={audio.reciter}
            isPlaying={audio.isPlaying}
            isBuffering={audio.isBuffering}
            activeAyah={audio.activeAyah}
            ayahsOnPage={ayahs}
            currentTime={audio.currentTime}
            duration={audio.duration}
            pageProgress={audio.pageProgress}
            audioError={audio.audioError}
            audioLoop={audio.audioLoop}
            onUpdateLoop={audio.updateAudioLoop}
            onTogglePlay={audio.togglePlayPause}
            onSeek={audio.seekToFraction}
            onNext={audio.nextAyah}
            onPrev={audio.prevAyah}
            onStop={() => {
              audio.stopAudio();
              setShowAudioBar(false);
            }}
            onDismiss={() => setShowAudioBar(false)}
            onOpenTafsir={() => {
              if (audio.activeAyah) {
                setSelectedAyah(audio.activeAyah);
              }
            }}
          />
        </div>
      )}

      {/* Desktop Centered Glowing Emerald & Gold Tarteel Mic Orb */}
      <div
        className={`hidden sm:flex fixed bottom-5 left-1/2 -translate-x-1/2 z-40 transition-all duration-200 ${
          chromeVisible || recitation.isListening
            ? 'translate-y-0 opacity-100'
            : 'translate-y-24 opacity-0 pointer-events-none'
        }`}
      >
        <div className="relative flex items-center justify-center">
          {recitation.isListening && (
            <span
              className="animate-mic-ring pointer-events-none absolute h-16 w-16 rounded-full"
              style={{ backgroundColor: '#10B981' }}
              aria-hidden="true"
            />
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (recitation.isListening) {
                void recitation.stopListening();
              } else {
                void recitation.startListening(hifzMode ? 'hifz' : 'follow');
              }
            }}
            className="relative flex h-15 w-15 items-center justify-center rounded-full border-[2.5px] text-white shadow-xl transition-transform hover:scale-105 active:scale-95"
            style={{
              background: recitation.isListening
                ? 'radial-gradient(circle at 35% 30%, #EF4444, #991B1B)'
                : 'radial-gradient(circle at 35% 30%, #10B981, #064E3B)',
              borderColor: '#D97706',
              boxShadow: recitation.isListening
                ? '0 0 24px rgba(239, 68, 68, 0.55)'
                : '0 0 24px rgba(16, 185, 129, 0.45)',
            }}
            aria-label={
              recitation.isListening
                ? 'إيقاف الميكروفون'
                : hifzMode
                ? 'بدء اختبار التسميع'
                : 'بدء التلاوة المباشرة'
            }
          >
            {recitation.isListening ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Tap-on-Ayah Bottom Sheet */}
      <AyahBottomSheet
        ayah={selectedAyah}
        onClose={() => setSelectedAyah(null)}
        onPlayFromHere={(surahNum, ayahNum, overrideReciterId) => {
          audio.playSpecificAyah(surahNum, ayahNum, overrideReciterId);
          setShowAudioBar(true);
        }}
        onReciteFromHere={(surahNum, ayahNum) => {
          recitation.jumpCursorToAyah(surahNum, ayahNum);
          void recitation.startListening(hifzMode ? 'hifz' : 'follow');
        }}
      />

      {/* Quick Jump Navigator Modal */}
      {jumpModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setJumpModalOpen(false)}
        >
          <div
            className="flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:rounded-3xl"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
          >
            <div
              className="flex items-center justify-between border-b px-5 py-3.5"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <h3 className="text-base font-bold">الانتقال السريع في المصحف</h3>
              <button
                type="button"
                onClick={() => setJumpModalOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full"
                style={{ backgroundColor: 'var(--bg-surface)' }}
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto">
              <div
                className="grid grid-cols-4 gap-1 rounded-xl p-1"
                style={{ backgroundColor: 'var(--bg-surface)' }}
              >
                {(
                  [
                    { id: 'page', label: 'صفحة' },
                    { id: 'surah', label: 'سورة' },
                    { id: 'juz', label: 'جزء' },
                    { id: 'hizb', label: 'حزب' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setJumpTab(t.id)}
                    className="h-9 rounded-lg text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor: jumpTab === t.id ? 'var(--bg-elevated)' : 'transparent',
                      color: jumpTab === t.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {jumpTab === 'page' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const p = Math.max(1, Math.min(604, Number(jumpPageInput) || 1));
                    setCurrentPage(p);
                    setJumpModalOpen(false);
                  }}
                  className="space-y-3"
                >
                  <label className="block text-xs" style={{ color: 'var(--text-secondary)' }}>
                    أدخل رقم الصفحة (١ – ٦٠٤)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      max={604}
                      value={jumpPageInput}
                      onChange={(e) => setJumpPageInput(e.target.value)}
                      className="h-11 flex-1 rounded-xl border px-3.5 font-mono-num text-sm"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    />
                    <button
                      type="submit"
                      className="h-11 rounded-xl px-5 text-xs font-semibold text-white whitespace-nowrap"
                      style={{ backgroundColor: 'var(--accent-emerald)' }}
                    >
                      انتقال
                    </button>
                  </div>
                </form>
              )}

              {jumpTab === 'surah' && (
                <div
                  className="max-h-80 overflow-y-auto divide-y"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  {surahsList.map((s) => (
                    <button
                      key={s.number}
                      type="button"
                      onClick={() => void handleJumpToSurah(s.number)}
                      className="flex w-full min-h-[48px] items-center justify-between px-2 py-2.5 text-right hover:opacity-80"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="font-mono-num text-xs font-bold"
                          style={{ color: 'var(--accent-emerald)' }}
                        >
                          {s.number}
                        </span>
                        <span className="font-quran text-xl">{s.name}</span>
                      </div>
                      <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {s.englishName} · {s.numberOfAyahs} آية
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {jumpTab === 'juz' && (
                <div className="grid grid-cols-2 gap-2 max-h-80 overflow-y-auto">
                  {JUZ_LIST.map((j) => (
                    <button
                      key={j.juz}
                      type="button"
                      onClick={() => {
                        setCurrentPage(j.startPage, `${j.startSurah}:${j.startAyah}`);
                        setJumpModalOpen(false);
                      }}
                      className="flex min-h-[52px] items-center justify-between rounded-xl border px-3 py-2 text-right hover:opacity-85"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div>
                        <p className="text-xs font-bold">الجزء {toArabicNumerals(j.juz)}</p>
                        <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          صفحة {toArabicNumerals(j.startPage)}
                        </p>
                      </div>
                      <span className="font-quran text-base">{j.arabicName}</span>
                    </button>
                  ))}
                </div>
              )}

              {jumpTab === 'hizb' && (
                <div className="grid grid-cols-4 gap-2 max-h-80 overflow-y-auto">
                  {Array.from({ length: 60 }, (_, idx) => idx + 1).map((hizb) => {
                    const approxPage = Math.min(
                      604,
                      Math.max(1, Math.round(((hizb - 1) / 60) * 604) + 1)
                    );
                    return (
                      <button
                        key={hizb}
                        type="button"
                        onClick={() => {
                          setCurrentPage(approxPage);
                          setJumpModalOpen(false);
                        }}
                        className="flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center hover:opacity-85"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <span className="text-xs font-semibold">حزب {toArabicNumerals(hizb)}</span>
                        <span
                          className="font-mono-num text-[10px]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          ص {approxPage}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Voice Search Modal */}
      {voiceSearchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => {
            if (recitation.isListening && recitation.mode === 'voice-search') {
              void recitation.stopListening();
            }
            setVoiceSearchOpen(false);
          }}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl space-y-4"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">البحث الصوتي عن آية</h3>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  اقرأ أي آية بصوتك للانتقال إلى موضعها في المصحف فوراً
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (recitation.isListening && recitation.mode === 'voice-search') {
                    void recitation.stopListening();
                  }
                  setVoiceSearchOpen(false);
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full"
                style={{ backgroundColor: 'var(--bg-surface)' }}
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-3 py-4">
              <button
                type="button"
                onClick={() => {
                  if (recitation.isListening && recitation.mode === 'voice-search') {
                    void recitation.stopListening();
                    if (recitation.liveTranscript) {
                      void recitation.runVoiceSearchWithTranscript(recitation.liveTranscript);
                    }
                  } else {
                    void recitation.startListening('voice-search');
                  }
                }}
                className="flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg transition-transform active:scale-95"
                style={{
                  backgroundColor:
                    recitation.isListening && recitation.mode === 'voice-search'
                      ? 'var(--accent-danger)'
                      : 'var(--accent-emerald)',
                }}
                aria-label="تشغيل الميكروفون للبحث"
              >
                {recitation.isListening && recitation.mode === 'voice-search' ? (
                  <MicOff className="h-7 w-7" />
                ) : (
                  <Mic className="h-7 w-7" />
                )}
              </button>
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                {recitation.isAnalyzingVoiceSearch
                  ? 'جاري التعرف على الآية…'
                  : recitation.isListening && recitation.mode === 'voice-search'
                  ? 'جاري الاستماع… اضغط للبحث'
                  : 'اضغط الميكروفون واقرأ الآية'}
              </p>
              {recitation.liveTranscript && (
                <p className="font-quran text-xl text-center">{recitation.liveTranscript}</p>
              )}
              {recitation.micError && (
                <p className="text-xs text-center" style={{ color: 'var(--accent-danger)' }}>
                  {recitation.micError}
                </p>
              )}
            </div>

            {recitation.voiceSearchMatches && (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {recitation.voiceSearchMatches.length === 0 ? (
                  <p className="text-center text-xs py-3" style={{ color: 'var(--text-secondary)' }}>
                    لم يتم العثور على مطابقة دقيقة، حاول قراءة عبارة أطول قليلاً.
                  </p>
                ) : (
                  recitation.voiceSearchMatches.map((m, idx) => (
                    <button
                      key={`${m.surahNumber}-${m.ayahNumber}-${idx}`}
                      type="button"
                      onClick={() => void handleJumpToVoiceMatch(m.surahNumber, m.ayahNumber)}
                      className="w-full rounded-2xl border p-3 text-right transition-colors hover:opacity-85"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold mb-1">
                        <span>
                          {m.surahName} · {m.surahNumber}:{m.ayahNumber}
                        </span>
                        <span className="font-mono-num" style={{ color: 'var(--accent-emerald)' }}>
                          {Math.round(m.confidence * 100)}%
                        </span>
                      </div>
                      <p className="font-quran text-lg">{m.arabicSnippet}</p>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};