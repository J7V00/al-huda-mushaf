import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Download,
  HardDrive,
  List,
  Moon,
  Search,
  Sun,
  Trash2,
} from 'lucide-react';
import { BISMILLAH_UTHMANI, RECITERS } from '../data/quranMetadata';
import { clearCachedPages, getCachedPageCount } from '../services/offlineDb';
import { downloadPagesBatch } from '../services/quranApi';
import { useQuranStore } from '../store/useQuranStore';
import { ThemeMode } from '../types/quran';

export const SettingsScreen: React.FC = () => {
  const theme = useQuranStore((s) => s.theme);
  const viewMode = useQuranStore((s) => s.viewMode);
  const fontSizePx = useQuranStore((s) => s.fontSizePx);
  const showTranslation = useQuranStore((s) => s.showTranslationInVerseView);
  const reciterId = useQuranStore((s) => s.reciterId);
  const hifzHideStyle = useQuranStore((s) => s.hifzHideStyle);
  const hesitationTimeoutMs = useQuranStore((s) => s.hesitationTimeoutMs);
  const audioHintOnMistake = useQuranStore((s) => s.audioHintOnMistake);

  const setTheme = useQuranStore((s) => s.setTheme);
  const setViewMode = useQuranStore((s) => s.setViewMode);
  const setFontSizePx = useQuranStore((s) => s.setFontSizePx);
  const setShowTranslation = useQuranStore((s) => s.setShowTranslationInVerseView);
  const setReciterId = useQuranStore((s) => s.setReciterId);
  const setHifzHideStyle = useQuranStore((s) => s.setHifzHideStyle);
  const setHesitationTimeoutMs = useQuranStore((s) => s.setHesitationTimeoutMs);
  const setAudioHintOnMistake = useQuranStore((s) => s.setAudioHintOnMistake);
  const setActiveTab = useQuranStore((s) => s.setActiveTab);

  const [qariFilter, setQariFilter] = useState('');
  const [cachedCount, setCachedCount] = useState(0);
  const [downloadingLabel, setDownloadingLabel] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const abortRef = useRef<AbortController | null>(null);

  const refreshCacheCount = async () => {
    const count = await getCachedPageCount();
    setCachedCount(count);
  };

  useEffect(() => {
    void refreshCacheCount();
  }, []);

  const filteredReciters = useMemo(() => {
    const q = qariFilter.trim().toLowerCase();
    if (!q) return RECITERS;
    return RECITERS.filter(
      (r) => r.arabicName.includes(qariFilter.trim()) || r.name.toLowerCase().includes(q)
    );
  }, [qariFilter]);

  const handleDownloadRange = async (label: string, fromPage: number, toPage: number) => {
    if (downloadingLabel) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setDownloadingLabel(label);
    setDownloadProgress({ done: 0, total: toPage - fromPage + 1 });
    try {
      await downloadPagesBatch(
        fromPage,
        toPage,
        (done, total) => setDownloadProgress({ done, total }),
        controller.signal
      );
      await refreshCacheCount();
    } finally {
      setDownloadingLabel(null);
      setDownloadProgress(null);
      abortRef.current = null;
    }
  };

  const handleClearOffline = async () => {
    await clearCachedPages();
    await refreshCacheCount();
  };

  return (
    <div dir="rtl" className="pb-28">
      {/* Mobile Curved Emerald Header */}
      <header className="sticky top-0 z-30 sm:hidden">
        <div
          className="islamic-lattice-bg flex items-center justify-between gap-2 rounded-b-[22px] border-b px-3 py-2.5 text-white shadow-md"
          style={{ borderColor: 'rgba(217, 119, 6, 0.55)' }}
        >
          <button
            type="button"
            onClick={() => {
              setActiveTab('mushaf');
              window.location.hash = '#/mushaf';
            }}
            className="flex h-9 items-center gap-1 rounded-xl bg-white/10 px-2.5 text-xs font-semibold text-[#FDE68A]"
          >
            <ArrowRight className="h-4 w-4" />
            المصحف
          </button>
          <span className="font-quran text-lg font-bold text-[#FDE68A]">الإعدادات والقراء</span>
          <div className="w-16" />
        </div>
      </header>

      <div className="mx-auto w-full max-w-4xl px-4 py-5 sm:py-6 space-y-6">
        <div className="hidden sm:block">
          <h1 className="font-quran text-3xl font-bold tracking-tight">
            الإعدادات والقراء والتخزين
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            اختر القارئ المفضل (بدر التركي وغيره)، مظهر المصحف، حجم الخط، وتحميل المصحف بدون إنترنت.
          </p>
        </div>

      {/* Reciter Selection (27 Qaris with search) */}
      <section
        className="rounded-3xl border p-5 space-y-4"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">قراء القرآن الكريم ({RECITERS.length} قارئاً)</h2>
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-secondary)' }}
            />
            <input
              type="text"
              value={qariFilter}
              onChange={(e) => setQariFilter(e.target.value)}
              placeholder="ابحث عن قارئ (مثل: بدر التركي)…"
              className="h-9 w-full rounded-xl border pr-9 pl-3 text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-96 overflow-y-auto pl-1">
          {filteredReciters.map((r) => {
            const active = reciterId === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setReciterId(r.id)}
                className="flex min-h-[58px] items-center justify-between rounded-2xl border px-3.5 py-2.5 text-right transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-emerald-soft)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent-emerald)' : 'var(--border-hairline)',
                }}
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">{r.arabicName}</p>
                  <p className="truncate text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    {r.name} · {r.style}
                  </p>
                </div>
                {active && (
                  <Check className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-emerald)' }} />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Theme & Typography */}
      <section
        className="rounded-3xl border p-5 space-y-5"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <h2 className="text-sm font-bold">مظهر المصحف وحجم الخط</h2>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setViewMode('mushaf')}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border px-3 text-xs font-semibold transition-all"
            style={{
              backgroundColor: viewMode === 'mushaf' ? 'var(--accent-emerald)' : 'var(--bg-surface)',
              borderColor: viewMode === 'mushaf' ? 'var(--accent-emerald)' : 'var(--border-hairline)',
              color: viewMode === 'mushaf' ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            <BookOpen className="h-4 w-4" />
            صفحة المصحف
          </button>
          <button
            type="button"
            onClick={() => setViewMode('verses')}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border px-3 text-xs font-semibold transition-all"
            style={{
              backgroundColor: viewMode === 'verses' ? 'var(--accent-emerald)' : 'var(--bg-surface)',
              borderColor: viewMode === 'verses' ? 'var(--accent-emerald)' : 'var(--border-hairline)',
              color: viewMode === 'verses' ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            <List className="h-4 w-4" />
            عرض الآيات مع التفسير
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {(
            [
              { id: 'light', label: 'ورق المصحف', bg: '#FCF8EE', fg: '#171410', icon: Sun },
              { id: 'sepia', label: 'عتيق دافئ', bg: '#F7EEDB', fg: '#271E13', icon: Sun },
              { id: 'dark', label: 'ليلي داكن', bg: '#0A0A0A', fg: '#ECE8DF', icon: Moon },
            ] as Array<{ id: ThemeMode; label: string; bg: string; fg: string; icon: typeof Sun }>
          ).map((opt) => {
            const Icon = opt.icon;
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-2xl border p-3 text-xs font-semibold transition-all"
                style={{
                  backgroundColor: opt.bg,
                  color: opt.fg,
                  borderColor: active ? 'var(--accent-emerald)' : 'var(--border-hairline)',
                  boxShadow: active ? '0 0 0 2px var(--accent-emerald)' : 'none',
                }}
              >
                <Icon className="h-4 w-4" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">حجم الخط العثماني</span>
            <span className="font-mono-num" style={{ color: 'var(--accent-emerald)' }}>
              {fontSizePx}px
            </span>
          </div>
          <input
            type="range"
            min={20}
            max={44}
            step={1}
            value={fontSizePx}
            onChange={(e) => setFontSizePx(Number(e.target.value))}
            className="w-full accent-[#0F5132]"
          />
          <div
            className="rounded-2xl border p-4 text-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <p className="font-quran leading-[2]" dir="rtl" style={{ fontSize: `${fontSizePx}px` }}>
              {BISMILLAH_UTHMANI}
            </p>
          </div>
        </div>

        <label className="flex min-h-[44px] items-center justify-between text-sm cursor-pointer">
          <span>عرض الترجمة الإنجليزية في وضع الآيات</span>
          <input
            type="checkbox"
            checked={showTranslation}
            onChange={(e) => setShowTranslation(e.target.checked)}
            className="h-4 w-4 accent-[#0F5132]"
          />
        </label>
      </section>

      {/* AI Hifz & Recitation Behavior */}
      <section
        className="rounded-3xl border p-5 space-y-4"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <h2 className="text-sm font-bold">إعدادات التسميع الذكي (Hifz)</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              طريقة إخفاء الآيات
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(['blur', 'blank'] as const).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setHifzHideStyle(style)}
                  className="min-h-[44px] rounded-xl border px-3 text-xs font-semibold"
                  style={{
                    backgroundColor:
                      hifzHideStyle === style ? 'var(--accent-emerald)' : 'var(--bg-surface)',
                    borderColor:
                      hifzHideStyle === style ? 'var(--accent-emerald)' : 'var(--border-hairline)',
                    color: hifzHideStyle === style ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  {style === 'blur' ? 'تمويه خفيف' : 'فراغات'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              مهلة التوقف قبل التنبيه
            </span>
            <select
              value={hesitationTimeoutMs}
              onChange={(e) => setHesitationTimeoutMs(Number(e.target.value))}
              className="h-11 w-full rounded-xl border px-3 text-xs font-mono-num"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <option value={2200}>٢.٢ ثانية (دقيق)</option>
              <option value={3200}>٣.٢ ثانية (متوازن)</option>
              <option value={5000}>٥.٠ ثوانٍ (مرن)</option>
            </select>
          </div>
        </div>

        <label className="flex min-h-[44px] items-center justify-between text-sm cursor-pointer">
          <span>نطق تلميح الكلمة عند التوقف أو الخطأ</span>
          <input
            type="checkbox"
            checked={audioHintOnMistake}
            onChange={(e) => setAudioHintOnMistake(e.target.checked)}
            className="h-4 w-4 accent-[#0F5132]"
          />
        </label>
      </section>

      {/* Offline Storage Manager */}
      <section
        className="rounded-3xl border p-5 space-y-4"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-4 w-4" style={{ color: 'var(--accent-emerald)' }} />
            <div>
              <h2 className="text-sm font-bold">التخزين للعمل بدون إنترنت</h2>
              <p className="font-mono-num text-xs" style={{ color: 'var(--text-secondary)' }}>
                {cachedCount} / 604 صفحة محفوظة محلياً
              </p>
            </div>
          </div>

          {cachedCount > 0 && (
            <button
              type="button"
              onClick={() => void handleClearOffline()}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--accent-danger)' }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              مسح الذاكرة
            </button>
          )}
        </div>

        {downloadProgress && downloadingLabel && (
          <div
            className="rounded-2xl border p-3.5 space-y-2"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">جاري تحميل {downloadingLabel}…</span>
              <div className="flex items-center gap-3">
                <span className="font-mono-num">
                  {downloadProgress.done}/{downloadProgress.total}
                </span>
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="text-xs font-semibold"
                  style={{ color: 'var(--accent-danger)' }}
                >
                  إلغاء
                </button>
              </div>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--bg-elevated)' }}
            >
              <div
                className="h-full transition-all"
                style={{
                  width: `${Math.round((downloadProgress.done / downloadProgress.total) * 100)}%`,
                  backgroundColor: 'var(--accent-emerald)',
                }}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            disabled={Boolean(downloadingLabel)}
            onClick={() => void handleDownloadRange('جزء عمّ', 582, 604)}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <Download className="h-4 w-4" />
            تحميل جزء عمّ
          </button>

          <button
            type="button"
            disabled={Boolean(downloadingLabel)}
            onClick={() => void handleDownloadRange('سورة البقرة', 2, 49)}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <Download className="h-4 w-4" />
            تحميل سورة البقرة
          </button>

          <button
            type="button"
            disabled={Boolean(downloadingLabel)}
            onClick={() => void handleDownloadRange('المصحف كاملاً', 1, 604)}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
          >
            <Download className="h-4 w-4" />
            تحميل المصحف كاملاً
          </button>
        </div>
      </section>
      </div>
    </div>
  );
};
