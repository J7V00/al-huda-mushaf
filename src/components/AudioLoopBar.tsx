import React, { useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Square,
} from 'lucide-react';
import { RECITERS, toArabicNumerals } from '../data/quranMetadata';
import { useQuranStore } from '../store/useQuranStore';
import { AudioLoopConfig, AyahData, Reciter } from '../types/quran';

interface AudioLoopBarProps {
  reciter: Reciter;
  isPlaying: boolean;
  isBuffering: boolean;
  activeAyah: AyahData | null;
  ayahsOnPage: AyahData[];
  currentTime: number;
  duration: number;
  pageProgress: number;
  audioError: string | null;
  audioLoop: AudioLoopConfig;
  onUpdateLoop: (partial: Partial<AudioLoopConfig>) => void;
  onTogglePlay: () => void;
  onSeek: (fraction: number) => void;
  onNext: () => void;
  onPrev: () => void;
  onStop: () => void;
  onDismiss?: () => void;
  onOpenTafsir?: () => void;
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const totalSec = Math.floor(sec);
  const mins = Math.floor(totalSec / 60);
  const rem = totalSec % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export const AudioLoopBar: React.FC<AudioLoopBarProps> = ({
  reciter,
  isPlaying,
  isBuffering,
  activeAyah,
  ayahsOnPage,
  currentTime,
  duration,
  pageProgress,
  audioError,
  audioLoop,
  onUpdateLoop,
  onTogglePlay,
  onSeek,
  onNext,
  onPrev,
  onStop,
  onDismiss,
  onOpenTafsir,
}) => {
  const [expandedLoop, setExpandedLoop] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const setReciterId = useQuranStore((s) => s.setReciterId);

  const fallbackPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const progressPct = Math.min(100, Math.max(0, (pageProgress > 0 ? pageProgress * 100 : fallbackPct)));
  const ayahNumbers = Array.from(new Set(ayahsOnPage.map((a) => a.numberInSurah)));
  const minAyah = ayahNumbers[0] ?? 1;
  const maxAyah = ayahNumbers[ayahNumbers.length - 1] ?? 7;

  const computeFractionFromPointer = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const frac = Math.max(0, Math.min(0.999, (clientX - rect.left) / rect.width));
    onSeek(frac);
  };

  return (
    <div
      className="mx-auto w-full max-w-xl rounded-2xl border shadow-md backdrop-blur-md transition-all"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 95%, transparent)',
        borderColor: 'var(--border-hairline)',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Interactive Scrubbable Page Audio Track */}
      <div className="px-3 pt-1.5 pb-0">
        <div
          ref={trackRef}
          dir="ltr"
          role="slider"
          aria-label="شريط تقديم وتأخير التلاوة"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressPct)}
          tabIndex={0}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setIsDragging(true);
            computeFractionFromPointer(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!isDragging) return;
            computeFractionFromPointer(e.clientX);
          }}
          onPointerUp={() => setIsDragging(false)}
          onPointerCancel={() => setIsDragging(false)}
          className="group relative flex h-3 w-full cursor-pointer items-center touch-none select-none"
        >
          <div
            className="h-1 w-full overflow-hidden rounded-full transition-all group-hover:h-1.5"
            style={{ backgroundColor: 'var(--bg-surface)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-75"
              style={{
                width: `${progressPct}%`,
                backgroundColor: 'var(--accent-emerald)',
              }}
            />
          </div>
          <span
            className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow transition-transform group-hover:scale-110"
            style={{
              left: `${progressPct}%`,
              backgroundColor: 'var(--accent-gold)',
            }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-3 pb-1.5 pt-0.5">
        <div className="min-w-0 flex-1" dir="rtl">
          <p className="truncate text-[11px] font-bold leading-tight">
            {activeAyah
              ? `${activeAyah.surahName} · آية ${toArabicNumerals(activeAyah.numberInSurah)}`
              : reciter.arabicName}
          </p>
          <p className="truncate text-[10px] leading-tight" style={{ color: 'var(--text-secondary)' }}>
            {audioError
              ? audioError
              : isBuffering
              ? 'جاري تحميل التلاوة…'
              : `${reciter.arabicName} · ${audioLoop.playbackRate}×${
                  duration > 0 ? ` · ${formatClock(currentTime)}` : ''
                }`}
          </p>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onPrev}
            className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:opacity-80"
            aria-label="الآية السابقة"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            className="flex h-8 w-8 items-center justify-center rounded-full text-white transition-transform active:scale-95"
            style={{ backgroundColor: 'var(--accent-emerald)' }}
            aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل التلاوة'}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={onNext}
            className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:opacity-80"
            aria-label="الآية التالية"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setExpandedLoop((v) => !v)}
            className="flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium whitespace-nowrap"
            style={{
              backgroundColor: audioLoop.enabled ? 'var(--accent-emerald-soft)' : 'transparent',
              borderColor: audioLoop.enabled ? 'var(--accent-emerald)' : 'var(--border-hairline)',
              color: audioLoop.enabled ? 'var(--accent-emerald)' : 'var(--text-primary)',
            }}
            aria-label="خيارات القارئ والتكرار والسرعة"
          >
            <Repeat className="h-3 w-3" />
            {expandedLoop ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronUp className="h-3 w-3" />
            )}
          </button>

          {activeAyah && onOpenTafsir && (
            <button
              type="button"
              onClick={onOpenTafsir}
              className="flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold whitespace-nowrap transition-colors hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
              aria-label="عرض التفسير والخيارات"
              title="التفسير والخيارات"
            >
              <BookOpen className="h-3 w-3" />
              <span>التفسير</span>
            </button>
          )}

          {activeAyah && (
            <button
              type="button"
              onClick={onStop}
              className="flex h-8 w-7 items-center justify-center rounded-lg transition-colors hover:opacity-80"
              aria-label="إيقاف التلاوة"
              title="إيقاف"
            >
              <Square className="h-3 w-3" />
            </button>
          )}

          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="flex h-8 w-7 items-center justify-center rounded-lg transition-colors hover:opacity-80"
              aria-label="تصغير شريط الصوت"
              title="إخفاء الشريط"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {expandedLoop && (
        <div
          className="border-t px-4 py-3 text-xs space-y-3"
          style={{ borderColor: 'var(--border-hairline)' }}
          dir="rtl"
        >
          {/* Qari Switcher + Speed */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              value={reciter.id}
              onChange={(e) => setReciterId(e.target.value)}
              className="h-9 max-w-[220px] rounded-xl border px-2.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
              aria-label="تغيير القارئ"
            >
              {RECITERS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.arabicName} ({r.style})
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1" dir="ltr">
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => onUpdateLoop({ playbackRate: rate })}
                  className="rounded-lg px-2 py-1 font-mono-num text-[11px] font-medium whitespace-nowrap"
                  style={{
                    backgroundColor:
                      audioLoop.playbackRate === rate
                        ? 'var(--accent-emerald)'
                        : 'var(--bg-surface)',
                    color: audioLoop.playbackRate === rate ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  {rate}×
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={audioLoop.enabled}
                onChange={(e) =>
                  onUpdateLoop({
                    enabled: e.target.checked,
                    fromAyah: Math.max(minAyah, Math.min(maxAyah, audioLoop.fromAyah)),
                    toAyah: Math.max(minAyah, Math.min(maxAyah, audioLoop.toAyah)),
                  })
                }
                className="h-4 w-4 accent-[#0F5132]"
              />
              <span>تفعيل تكرار الحفظ</span>
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="flex flex-col gap-1">
              <span style={{ color: 'var(--text-secondary)' }}>من آية</span>
              <input
                type="number"
                min={minAyah}
                max={maxAyah}
                value={audioLoop.fromAyah}
                onChange={(e) =>
                  onUpdateLoop({ fromAyah: Math.max(minAyah, Number(e.target.value) || minAyah) })
                }
                className="h-9 rounded-lg border px-2.5 font-mono-num"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span style={{ color: 'var(--text-secondary)' }}>إلى آية</span>
              <input
                type="number"
                min={minAyah}
                max={maxAyah}
                value={audioLoop.toAyah}
                onChange={(e) =>
                  onUpdateLoop({ toAyah: Math.min(maxAyah, Number(e.target.value) || maxAyah) })
                }
                className="h-9 rounded-lg border px-2.5 font-mono-num"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span style={{ color: 'var(--text-secondary)' }}>تكرار الآية</span>
              <select
                value={audioLoop.repeatAyahCount}
                onChange={(e) => onUpdateLoop({ repeatAyahCount: Number(e.target.value) })}
                className="h-9 rounded-lg border px-2 font-mono-num"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                {[1, 2, 3, 5, 7, 10, 999].map((n) => (
                  <option key={n} value={n}>
                    {n >= 999 ? 'مستمر ∞' : `${n}×`}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span style={{ color: 'var(--text-secondary)' }}>تكرار المقطع</span>
              <select
                value={audioLoop.repeatRangeCount}
                onChange={(e) => onUpdateLoop({ repeatRangeCount: Number(e.target.value) })}
                className="h-9 rounded-lg border px-2 font-mono-num"
                style={{
                  backgroundColor: 'var(--bg-surface)',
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
        </div>
      )}
    </div>
  );
};
