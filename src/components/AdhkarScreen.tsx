import React, { useMemo, useState } from 'react';
import { Check, Copy, RotateCcw, Search, Sparkles } from 'lucide-react';
import { ADHKAR_CATEGORIES, ADHKAR_ITEMS, TASBIH_PHRASES } from '../data/adhkarData';
import { getTodayISO, toArabicNumerals } from '../data/quranMetadata';
import { useQuranStore } from '../store/useQuranStore';

export const AdhkarScreen: React.FC = () => {
  const adhkarDate = useQuranStore((s) => s.adhkarDate);
  const adhkarCounts = useQuranStore((s) => s.adhkarCounts);
  const tasbihCount = useQuranStore((s) => s.tasbihCount);
  const tasbihPhraseIndex = useQuranStore((s) => s.tasbihPhraseIndex);

  const incrementAdhkar = useQuranStore((s) => s.incrementAdhkar);
  const resetAdhkarItem = useQuranStore((s) => s.resetAdhkarItem);
  const resetAllAdhkarToday = useQuranStore((s) => s.resetAllAdhkarToday);
  const incrementTasbih = useQuranStore((s) => s.incrementTasbih);
  const resetTasbih = useQuranStore((s) => s.resetTasbih);
  const setTasbihPhraseIndex = useQuranStore((s) => s.setTasbihPhraseIndex);

  const [selectedCategory, setSelectedCategory] = useState<string>('morning');
  const [searchQuery, setSearchQuery] = useState('');
  const [showTranslation, setShowTranslation] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const today = getTodayISO();
  const activeCounts = adhkarDate === today ? adhkarCounts : {};

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return ADHKAR_ITEMS.filter(
        (item) =>
          item.arabic.includes(searchQuery.trim()) ||
          item.titleAr.includes(searchQuery.trim()) ||
          item.translationEn.toLowerCase().includes(q)
      );
    }
    if (selectedCategory === 'all') return ADHKAR_ITEMS;
    return ADHKAR_ITEMS.filter((item) => item.categoryId === selectedCategory);
  }, [selectedCategory, searchQuery]);

  const totalCompletedToday = useMemo(() => {
    return ADHKAR_ITEMS.filter((item) => (activeCounts[item.id] ?? 0) >= item.repeatCount).length;
  }, [activeCounts]);

  const handleTapDhikr = (id: string, maxCount: number) => {
    if (navigator.vibrate) {
      navigator.vibrate(18);
    }
    incrementAdhkar(id, maxCount);
  };

  const handleCopyDhikr = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 pb-28 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div dir="rtl" className="text-right sm:text-left" style={{ direction: 'rtl' }}>
          <h1 className="font-quran text-3xl sm:text-4xl font-bold">حصن المسلم والأذكار</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            جميع أذكار الصباح والمساء والصلاة والنوم والكرب والأدعية القرآنية مع عداد تفاعلي ومسبحة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="font-mono-num text-xs" style={{ color: 'var(--accent-emerald)' }}>
            أُنجز اليوم: {totalCompletedToday} / {ADHKAR_ITEMS.length}
          </span>
          <button
            type="button"
            onClick={() => setShowTranslation((v) => !v)}
            className="min-h-[40px] rounded-xl border px-3 text-xs font-medium whitespace-nowrap"
            style={{
              backgroundColor: showTranslation ? 'var(--accent-emerald-soft)' : 'var(--bg-elevated)',
              borderColor: showTranslation ? 'var(--accent-emerald)' : 'var(--border-hairline)',
            }}
          >
            {showTranslation ? 'إخفاء الترجمة' : 'عرض الترجمة'}
          </button>
          <button
            type="button"
            onClick={resetAllAdhkarToday}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            تصفير اليوم
          </button>
        </div>
      </div>

      {/* Interactive Digital Tasbih Bar */}
      <section
        className="rounded-3xl border p-5"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2 flex-1" dir="rtl">
            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--accent-emerald)' }}>
              <Sparkles className="h-4 w-4" />
              <span>المسبحة الإلكترونية</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TASBIH_PHRASES.map((phrase, idx) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => setTasbihPhraseIndex(idx)}
                  className="rounded-xl border px-2.5 py-1.5 font-quran text-sm transition-colors"
                  style={{
                    backgroundColor:
                      tasbihPhraseIndex === idx ? 'var(--accent-emerald)' : 'var(--bg-surface)',
                    borderColor:
                      tasbihPhraseIndex === idx ? 'var(--accent-emerald)' : 'var(--border-hairline)',
                    color: tasbihPhraseIndex === idx ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  {phrase}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={resetTasbih}
              className="flex h-11 w-11 items-center justify-center rounded-2xl border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
              aria-label="Reset Tasbih counter"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (navigator.vibrate) navigator.vibrate(15);
                incrementTasbih();
              }}
              className="flex min-h-[64px] min-w-[140px] flex-col items-center justify-center rounded-2xl px-6 py-2 text-white shadow-md transition-transform active:scale-95"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              <span className="font-mono-num text-2xl font-bold leading-none">
                {tasbihCount}
              </span>
              <span className="text-[11px] opacity-90 mt-1">اضغط للتسبيح</span>
            </button>
          </div>
        </div>
      </section>

      {/* Search & Category Tabs */}
      <div className="space-y-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: 'var(--text-secondary)' }}
          />
          <input
            type="text"
            dir="rtl"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في جميع الأذكار والأدعية…"
            className="h-11 w-full rounded-2xl border pr-10 pl-4 text-sm outline-none"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1" dir="rtl">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className="min-h-[42px] shrink-0 rounded-xl border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors"
            style={{
              backgroundColor:
                selectedCategory === 'all' ? 'var(--accent-emerald)' : 'var(--bg-elevated)',
              borderColor:
                selectedCategory === 'all' ? 'var(--accent-emerald)' : 'var(--border-hairline)',
              color: selectedCategory === 'all' ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            الكل ({ADHKAR_ITEMS.length})
          </button>

          {ADHKAR_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            const catItems = ADHKAR_ITEMS.filter((i) => i.categoryId === cat.id);
            const doneInCat = catItems.filter(
              (i) => (activeCounts[i.id] ?? 0) >= i.repeatCount
            ).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className="min-h-[42px] shrink-0 rounded-xl border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-emerald)' : 'var(--bg-elevated)',
                  borderColor: active ? 'var(--accent-emerald)' : 'var(--border-hairline)',
                  color: active ? '#FFFFFF' : 'var(--text-primary)',
                }}
              >
                {cat.titleAr} ({doneInCat}/{catItems.length})
              </button>
            );
          })}
        </div>
      </div>

      {/* Adhkar Cards List */}
      <div className="grid grid-cols-1 gap-4">
        {filteredItems.map((item) => {
          const current = activeCounts[item.id] ?? 0;
          const remaining = Math.max(0, item.repeatCount - current);
          const done = remaining === 0;
          const pct = Math.min(100, Math.round((current / item.repeatCount) * 100));

          return (
            <article
              key={item.id}
              className="rounded-3xl border p-5 transition-colors"
              style={{
                backgroundColor: done ? 'var(--accent-emerald-soft)' : 'var(--bg-elevated)',
                borderColor: done ? 'var(--accent-emerald)' : 'var(--border-hairline)',
              }}
            >
              {/* Card Header */}
              <div className="flex items-center justify-between gap-3 mb-3" dir="rtl">
                <div className="min-w-0">
                  <h3 className="text-base font-bold" style={{ color: 'var(--accent-emerald)' }}>
                    {item.titleAr}
                  </h3>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {item.reference} · التكرار المطلوب: {toArabicNumerals(item.repeatCount)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyDhikr(item.id, item.arabic)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                    aria-label="Copy dhikr"
                  >
                    {copiedId === item.id ? (
                      <Check className="h-4 w-4" style={{ color: 'var(--accent-emerald)' }} />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                  {current > 0 && (
                    <button
                      type="button"
                      onClick={() => resetAdhkarItem(item.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                      aria-label="Reset count"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Arabic Dhikr Text (tap area to increment counter) */}
              <button
                type="button"
                onClick={() => handleTapDhikr(item.id, item.repeatCount)}
                className="w-full text-right rounded-2xl border p-4 transition-transform active:scale-[0.99]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
                dir="rtl"
              >
                <p className="font-quran text-2xl sm:text-[26px] leading-[2.1] whitespace-pre-line">
                  {item.arabic}
                </p>

                {showTranslation && (
                  <p
                    className="mt-3 text-left text-sm leading-relaxed"
                    dir="ltr"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {item.translationEn}
                  </p>
                )}

                <div className="mt-4 flex items-center justify-between gap-3 pt-3 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {item.virtueAr}
                  </p>

                  <span
                    className="font-mono-num flex min-h-[40px] min-w-[84px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-bold text-white"
                    style={{
                      backgroundColor: done ? 'var(--accent-emerald)' : 'var(--accent-gold)',
                    }}
                  >
                    {done ? (
                      <>
                        <Check className="h-4 w-4" />
                        تم
                      </>
                    ) : (
                      <>
                        {toArabicNumerals(remaining)} / {toArabicNumerals(item.repeatCount)}
                      </>
                    )}
                  </span>
                </div>

                {/* Progress bar */}
                <div
                  className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: 'var(--accent-emerald)',
                    }}
                  />
                </div>
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
};
