import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  Gauge,
  Image as ImageIcon,
  Mic,
  Play,
  Repeat,
  Share2,
  Volume2,
  X,
} from 'lucide-react';
import { RECITERS, toArabicNumerals } from '../data/quranMetadata';
import { fetchTafsirByResource } from '../services/quranApi';
import { useQuranStore } from '../store/useQuranStore';
import { AyahData } from '../types/quran';
import { generateVerseCardDataUrl } from '../utils/verseCardGenerator';
import { AyahRosette } from './AyahRosette';

interface AyahBottomSheetProps {
  ayah: AyahData | null;
  onClose: () => void;
  onPlayFromHere: (surahNumber: number, ayahNumber: number, reciterId?: string) => void;
  onReciteFromHere: (surahNumber: number, ayahNumber: number) => void;
}

type TafsirTab = 'muyassar' | 'saadi' | 'ibnkathir_ar' | 'english';

const QUICK_QARI_IDS = [
  'badr_turki',
  'yasser_dosari',
  'alafasy',
  'maher_muaiqly',
  'nasser_qatami',
  'sudais',
  'idrees_abkar',
  'khalid_jalil',
  'husary',
  'minshawi',
];

export const AyahBottomSheet: React.FC<AyahBottomSheetProps> = ({
  ayah,
  onClose,
  onPlayFromHere,
  onReciteFromHere,
}) => {
  const bookmarks = useQuranStore((s) => s.bookmarks);
  const reciterId = useQuranStore((s) => s.reciterId);
  const audioLoop = useQuranStore((s) => s.audioLoop);
  const toggleBookmark = useQuranStore((s) => s.toggleBookmark);
  const setReciterId = useQuranStore((s) => s.setReciterId);
  const updateAudioLoop = useQuranStore((s) => s.updateAudioLoop);

  const [activeTab, setActiveTab] = useState<TafsirTab>('muyassar');
  const [tafsirCache, setTafsirCache] = useState<Partial<Record<TafsirTab, string>>>({});
  const [loadingTafsir, setLoadingTafsir] = useState(false);
  const [tafsirError, setTafsirError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [cardPreviewUrl, setCardPreviewUrl] = useState<string | null>(null);
  const [cardVariant, setCardVariant] = useState<'emerald' | 'parchment'>('emerald');
  const [generatingCard, setGeneratingCard] = useState(false);

  useEffect(() => {
    setCardPreviewUrl(null);
    setCopied(false);
    setTafsirCache({});
    setTafsirError(null);
  }, [ayah?.number]);

  useEffect(() => {
    if (!ayah) return;
    if (activeTab === 'muyassar' && ayah.tafsirMuyassar) return;
    if (tafsirCache[activeTab]) return;

    const resourceMap: Record<TafsirTab, 14 | 16 | 91 | 169> = {
      muyassar: 16,
      saadi: 91,
      ibnkathir_ar: 14,
      english: 169,
    };

    let cancelled = false;
    setLoadingTafsir(true);
    setTafsirError(null);
    fetchTafsirByResource(resourceMap[activeTab], ayah.surahNumber, ayah.numberInSurah)
      .then((text) => {
        if (!cancelled) {
          setTafsirCache((prev) => ({ ...prev, [activeTab]: text }));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setTafsirError(err instanceof Error ? err.message : 'تعذر تحميل التفسير.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingTafsir(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ayah, activeTab, tafsirCache]);

  if (!ayah) return null;

  const currentReciter = RECITERS.find((r) => r.id === reciterId) ?? RECITERS[0];
  const bookmarkId = `${ayah.surahNumber}:${ayah.numberInSurah}`;
  const isBookmarked = bookmarks.some((b) => b.id === bookmarkId);

  const handleSelectRepeatCount = (count: number) => {
    updateAudioLoop({
      enabled: count > 1,
      fromAyah: ayah.numberInSurah,
      toAyah: Math.max(ayah.numberInSurah, audioLoop.toAyah),
      repeatAyahCount: count,
    });
  };

  const handlePlayNow = (chosenReciterId?: string) => {
    const id = chosenReciterId ?? reciterId;
    if (chosenReciterId) setReciterId(chosenReciterId);
    onPlayFromHere(ayah.surahNumber, ayah.numberInSurah, id);
    onClose();
  };

  const handleCopy = async () => {
    const formatted = `${ayah.textUthmani} ﴿${toArabicNumerals(ayah.numberInSurah)}﴾\n\n— ${ayah.surahName} (${ayah.surahNumber}:${ayah.numberInSurah})`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleGenerateCard = async (variant: 'emerald' | 'parchment') => {
    setCardVariant(variant);
    setGeneratingCard(true);
    try {
      const url = await generateVerseCardDataUrl(ayah, variant);
      setCardPreviewUrl(url);
    } finally {
      setGeneratingCard(false);
    }
  };

  const handleDownloadCard = () => {
    if (!cardPreviewUrl) return;
    const link = document.createElement('a');
    link.href = cardPreviewUrl;
    link.download = `bayaan-${ayah.surahNumber}-${ayah.numberInSurah}.png`;
    link.click();
  };

  const handleNativeShareCard = async () => {
    if (!cardPreviewUrl) return;
    try {
      const res = await fetch(cardPreviewUrl);
      const blob = await res.blob();
      const file = new File([blob], `bayaan-${ayah.surahNumber}-${ayah.numberInSurah}.png`, {
        type: 'image/png',
      });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: `${ayah.surahName} ${ayah.surahNumber}:${ayah.numberInSurah}`,
          files: [file],
        });
      } else {
        handleDownloadCard();
      }
    } catch {
      handleDownloadCard();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`خيارات الآية ${ayah.numberInSurah}`}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:rounded-3xl"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-3 sm:hidden">
          <div
            className="mx-auto h-1.5 w-10 rounded-full opacity-30"
            style={{ backgroundColor: 'var(--text-secondary)' }}
          />
        </div>

        {/* Sheet Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="min-w-0" dir="rtl">
            <h3 className="truncate text-base font-bold">
              {ayah.surahName} · آية {toArabicNumerals(ayah.numberInSurah)}
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {ayah.surahEnglishName} · صفحة {toArabicNumerals(ayah.page)} · جزء{' '}
              {toArabicNumerals(ayah.juz)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-surface)' }}
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Highlighted Ayah Preview */}
          <div
            className="rounded-2xl border p-4 text-right"
            style={{
              backgroundColor: 'var(--mushaf-highlight-bg)',
              borderColor: 'var(--mushaf-highlight-border)',
            }}
          >
            <p className="font-quran text-2xl sm:text-3xl leading-[2.2]" dir="rtl">
              {ayah.textUthmani}{' '}
              <AyahRosette
                ayahNumber={ayah.numberInSurah}
                sizePx={30}
                isBookmarked={isBookmarked}
                onClick={(e) => e.stopPropagation()}
                ariaLabel={`آية ${ayah.numberInSurah}`}
              />
            </p>
          </div>

          {/* Primary Play + Reciter + Repeat + Speed Control Studio */}
          <div
            className="rounded-2xl border p-4 space-y-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
            dir="rtl"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Volume2 className="h-4 w-4" style={{ color: 'var(--accent-emerald)' }} />
                <span>القارئ والتلاوة</span>
              </div>

              <select
                value={reciterId}
                onChange={(e) => setReciterId(e.target.value)}
                className="h-9 max-w-[230px] rounded-xl border px-2.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
                aria-label="اختر القارئ"
              >
                {RECITERS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.arabicName} — {r.style}
                  </option>
                ))}
              </select>
            </div>

            {/* Quick Reciter Chips (Badr Al-Turki first) */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {QUICK_QARI_IDS.map((qId) => {
                const q = RECITERS.find((r) => r.id === qId);
                if (!q) return null;
                const active = reciterId === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setReciterId(q.id)}
                    className="min-h-[36px] shrink-0 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-emerald)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--accent-emerald)' : 'var(--border-hairline)',
                      color: active ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    {q.arabicName}
                  </button>
                );
              })}
            </div>

            {/* Repeat Ayah Count (كم مرة يتكرر) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Repeat className="h-3.5 w-3.5" style={{ color: 'var(--accent-gold)' }} />
                  تكرار الآية:
                </span>
                <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  {audioLoop.repeatAyahCount >= 999
                    ? 'تكرار مستمر ∞'
                    : `${audioLoop.repeatAyahCount}×`}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {[1, 2, 3, 5, 7, 10, 999].map((cnt) => {
                  const active = audioLoop.repeatAyahCount === cnt;
                  return (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => handleSelectRepeatCount(cnt)}
                      className="min-h-[38px] rounded-xl border font-mono-num text-xs font-semibold transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent-emerald)' : 'var(--bg-elevated)',
                        borderColor: active ? 'var(--accent-emerald)' : 'var(--border-hairline)',
                        color: active ? '#FFFFFF' : 'var(--text-primary)',
                      }}
                    >
                      {cnt >= 999 ? '∞' : `${cnt}×`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Playback Speed (السرعة) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Gauge className="h-3.5 w-3.5" style={{ color: 'var(--accent-gold)' }} />
                  سرعة القراءة:
                </span>
                <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  {audioLoop.playbackRate}×
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => {
                  const active = audioLoop.playbackRate === rate;
                  return (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => updateAudioLoop({ playbackRate: rate })}
                      className="min-h-[38px] rounded-xl border font-mono-num text-xs font-semibold transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent-gold)' : 'var(--bg-elevated)',
                        borderColor: active ? 'var(--accent-gold)' : 'var(--border-hairline)',
                        color: active ? '#FFFFFF' : 'var(--text-primary)',
                      }}
                    >
                      {rate}×
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Range Loop Quick Inputs */}
            <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
              <label className="flex flex-col gap-1">
                <span style={{ color: 'var(--text-secondary)' }}>من آية</span>
                <input
                  type="number"
                  min={1}
                  value={audioLoop.fromAyah}
                  onChange={(e) =>
                    updateAudioLoop({
                      enabled: true,
                      fromAyah: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="h-9 rounded-xl border px-2.5 font-mono-num"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span style={{ color: 'var(--text-secondary)' }}>إلى آية</span>
                <input
                  type="number"
                  min={1}
                  value={audioLoop.toAyah}
                  onChange={(e) =>
                    updateAudioLoop({
                      enabled: true,
                      toAyah: Math.max(1, Number(e.target.value) || ayah.numberInSurah),
                    })
                  }
                  className="h-9 rounded-xl border px-2.5 font-mono-num"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span style={{ color: 'var(--text-secondary)' }}>تكرار المقطع</span>
                <select
                  value={audioLoop.repeatRangeCount}
                  onChange={(e) =>
                    updateAudioLoop({
                      enabled: true,
                      repeatRangeCount: Number(e.target.value),
                    })
                  }
                  className="h-9 rounded-xl border px-2 font-mono-num"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  {[1, 2, 3, 5, 10, 20].map((n) => (
                    <option key={n} value={n}>
                      {n}×
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Big Play Button */}
            <button
              type="button"
              onClick={() => handlePlayNow()}
              className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-transform active:scale-[0.98]"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              <Play className="h-4 w-4" />
              <span>استماع بصوت {currentReciter.arabicName}</span>
            </button>
          </div>

          {/* Quick Secondary Action Row */}
          <div className="grid grid-cols-4 gap-2" dir="rtl">
            <button
              type="button"
              onClick={() => {
                onReciteFromHere(ayah.surahNumber, ayah.numberInSurah);
                onClose();
              }}
              className="flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <Mic className="h-4 w-4" style={{ color: 'var(--accent-emerald)' }} />
              <span className="whitespace-nowrap">تسميع من هنا</span>
            </button>

            <button
              type="button"
              onClick={() =>
                toggleBookmark({
                  id: bookmarkId,
                  surahNumber: ayah.surahNumber,
                  ayahNumber: ayah.numberInSurah,
                  surahName: ayah.surahName,
                  surahEnglishName: ayah.surahEnglishName,
                  page: ayah.page,
                  textUthmani: ayah.textUthmani,
                  createdAt: Date.now(),
                })
              }
              className="flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-medium"
              style={{
                backgroundColor: isBookmarked ? 'var(--accent-gold-soft)' : 'var(--bg-surface)',
                borderColor: isBookmarked ? 'var(--accent-gold)' : 'var(--border-hairline)',
              }}
            >
              <Bookmark
                className="h-4 w-4"
                fill={isBookmarked ? 'currentColor' : 'none'}
                style={{ color: isBookmarked ? 'var(--accent-gold)' : 'var(--text-primary)' }}
              />
              <span className="whitespace-nowrap">{isBookmarked ? 'محفوظة' : 'حفظ'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {copied ? (
                <Check className="h-4 w-4" style={{ color: 'var(--accent-emerald)' }} />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span className="whitespace-nowrap">{copied ? 'تم النسخ' : 'نسخ'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleGenerateCard(cardVariant)}
              className="flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-medium"
              style={{
                backgroundColor: cardPreviewUrl ? 'var(--accent-emerald-soft)' : 'var(--bg-surface)',
                borderColor: cardPreviewUrl ? 'var(--accent-emerald)' : 'var(--border-hairline)',
              }}
            >
              <ImageIcon className="h-4 w-4" />
              <span className="whitespace-nowrap">بطاقة آية</span>
            </button>
          </div>

          {/* Verse Card Image Share Preview */}
          {cardPreviewUrl && (
            <div
              className="rounded-2xl border p-4 space-y-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">بطاقة مشاركة الآية</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleGenerateCard('emerald')}
                    className="rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap"
                    style={{
                      backgroundColor:
                        cardVariant === 'emerald' ? 'var(--accent-emerald)' : 'var(--bg-elevated)',
                      color: cardVariant === 'emerald' ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    زمردي
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleGenerateCard('parchment')}
                    className="rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap"
                    style={{
                      backgroundColor:
                        cardVariant === 'parchment' ? 'var(--accent-gold)' : 'var(--bg-elevated)',
                      color: cardVariant === 'parchment' ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    مصحفي
                  </button>
                </div>
              </div>

              <img
                src={cardPreviewUrl}
                alt={`بطاقة الآية ${ayah.numberInSurah}`}
                className="w-full rounded-xl border object-contain max-h-72"
                style={{ borderColor: 'var(--border-hairline)' }}
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadCard}
                  disabled={generatingCard}
                  className="flex flex-1 min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white whitespace-nowrap"
                  style={{ backgroundColor: 'var(--accent-emerald)' }}
                >
                  <Download className="h-4 w-4" />
                  تحميل الصورة
                </button>
                <button
                  type="button"
                  onClick={() => void handleNativeShareCard()}
                  disabled={generatingCard}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <Share2 className="h-4 w-4" />
                  مشاركة
                </button>
              </div>
            </div>
          )}

          {/* Tafsir & Translation Tabs */}
          <div className="space-y-3" dir="rtl">
            <div
              className="grid grid-cols-4 gap-1 rounded-xl p-1"
              style={{ backgroundColor: 'var(--bg-surface)' }}
            >
              {(
                [
                  { id: 'muyassar', label: 'الميسر' },
                  { id: 'saadi', label: 'السعدي' },
                  { id: 'ibnkathir_ar', label: 'ابن كثير' },
                  { id: 'english', label: 'English' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className="min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: activeTab === t.id ? 'var(--bg-elevated)' : 'transparent',
                    color: activeTab === t.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div
              className="rounded-2xl border p-4 text-sm leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {activeTab === 'muyassar' && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold" style={{ color: 'var(--accent-emerald)' }}>
                    التفسير الميسر
                  </p>
                  {loadingTafsir && !ayah.tafsirMuyassar ? (
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      جاري تحميل التفسير…
                    </p>
                  ) : (
                    <p className="font-quran text-xl leading-[2]">
                      {ayah.tafsirMuyassar || tafsirCache.muyassar || 'التفسير غير متوفر حالياً.'}
                    </p>
                  )}
                </div>
              )}

              {activeTab === 'saadi' && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold" style={{ color: 'var(--accent-emerald)' }}>
                    تفسير العلامة عبدالرحمن السعدي
                  </p>
                  {loadingTafsir ? (
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      جاري تحميل تفسير السعدي…
                    </p>
                  ) : tafsirError ? (
                    <p className="text-xs" style={{ color: 'var(--accent-danger)' }}>
                      {tafsirError}
                    </p>
                  ) : (
                    <div className="font-quran text-xl leading-[2] whitespace-pre-line">
                      {tafsirCache.saadi}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'ibnkathir_ar' && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold" style={{ color: 'var(--accent-emerald)' }}>
                    تفسير الحافظ ابن كثير
                  </p>
                  {loadingTafsir ? (
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      جاري تحميل تفسير ابن كثير…
                    </p>
                  ) : tafsirError ? (
                    <p className="text-xs" style={{ color: 'var(--accent-danger)' }}>
                      {tafsirError}
                    </p>
                  ) : (
                    <div className="font-quran text-xl leading-[2] whitespace-pre-line">
                      {tafsirCache.ibnkathir_ar}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'english' && (
                <div className="space-y-3 text-left" dir="ltr">
                  <div>
                    <p className="text-xs font-semibold mb-1" style={{ color: 'var(--accent-emerald)' }}>
                      Sahih International Translation
                    </p>
                    <p className="text-[15px] leading-7">
                      {ayah.translationEn || 'English translation unavailable offline.'}
                    </p>
                  </div>
                  <div className="border-t pt-3" style={{ borderColor: 'var(--border-hairline)' }}>
                    <p className="text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                      Tafsir Ibn Kathir (English)
                    </p>
                    {loadingTafsir ? (
                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        Loading Tafsir Ibn Kathir…
                      </p>
                    ) : tafsirError ? (
                      <p className="text-xs" style={{ color: 'var(--accent-danger)' }}>
                        {tafsirError}
                      </p>
                    ) : (
                      <div className="space-y-2 whitespace-pre-line text-sm leading-relaxed">
                        {tafsirCache.english}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
