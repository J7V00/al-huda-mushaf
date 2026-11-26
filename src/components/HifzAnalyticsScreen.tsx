import React, { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCircle2, Flame, Target } from 'lucide-react';
import { getTodayISO, JUZ_LIST } from '../data/quranMetadata';
import { fetchAllSurahs } from '../services/quranApi';
import { useQuranStore } from '../store/useQuranStore';
import { SurahMeta } from '../types/quran';

function getPastDates(days: number): string[] {
  const result: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    result.push(`${y}-${m}-${day}`);
  }
  return result;
}

export const HifzAnalyticsScreen: React.FC = () => {
  const dailyGoalAyahs = useQuranStore((s) => s.dailyGoalAyahs);
  const dailyLogs = useQuranStore((s) => s.dailyLogs);
  const completedPages = useQuranStore((s) => s.completedPages);
  const masteredSurahs = useQuranStore((s) => s.masteredSurahs);
  const reminderEnabled = useQuranStore((s) => s.reminderEnabled);
  const reminderTime = useQuranStore((s) => s.reminderTime);

  const setDailyGoalAyahs = useQuranStore((s) => s.setDailyGoalAyahs);
  const toggleSurahMastered = useQuranStore((s) => s.toggleSurahMastered);
  const setReminder = useQuranStore((s) => s.setReminder);
  const setCurrentPage = useQuranStore((s) => s.setCurrentPage);
  const setActiveTab = useQuranStore((s) => s.setActiveTab);

  const [surahs, setSurahs] = useState<SurahMeta[]>([]);

  useEffect(() => {
    fetchAllSurahs()
      .then(setSurahs)
      .catch(() => setSurahs([]));
  }, []);

  const todayKey = getTodayISO();
  const todayEntry = dailyLogs[todayKey] ?? {
    date: todayKey,
    ayahsRecited: 0,
    minutesPracticed: 0,
    pagesRead: [],
  };

  const goalPct = Math.min(100, Math.round((todayEntry.ayahsRecited / dailyGoalAyahs) * 100));
  const ringRadius = 38;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (goalPct / 100) * ringCirc;

  const streakDays = useMemo(() => {
    let streak = 0;
    const now = new Date();
    for (let offset = 0; offset < 365; offset++) {
      const d = new Date(now);
      d.setDate(now.getDate() - offset);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const entry = dailyLogs[iso];
      if (entry && (entry.ayahsRecited > 0 || entry.pagesRead.length > 0)) {
        streak += 1;
      } else if (offset > 0) {
        break;
      }
    }
    return streak;
  }, [dailyLogs]);

  const last7Days = useMemo(() => getPastDates(7), []);
  const max7DayAyahs = useMemo(() => {
    return Math.max(
      dailyGoalAyahs,
      ...last7Days.map((d) => dailyLogs[d]?.ayahsRecited ?? 0)
    );
  }, [dailyGoalAyahs, dailyLogs, last7Days]);

  const khatmahPct = Math.round((completedPages.length / 604) * 100);

  const handleToggleReminder = async () => {
    if (!reminderEnabled && 'Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore permission prompt restrictions
      }
    }
    setReminder(!reminderEnabled, reminderTime);
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 pb-28 space-y-7">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Khatmah &amp; Hifz Progress
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Daily recitation consistency, Juz completion heatmap, and Surah memorization tracker.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <span>Daily Goal:</span>
          <select
            value={dailyGoalAyahs}
            onChange={(e) => setDailyGoalAyahs(Number(e.target.value))}
            className="h-9 rounded-xl border px-2.5 font-mono-num font-medium"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            {[10, 20, 30, 50, 100, 200].map((val) => (
              <option key={val} value={val}>
                {val} Ayat / day
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Top Metrics Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {/* Daily Goal Progress Ring Card */}
        <div
          className="flex items-center justify-between rounded-3xl border p-5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="space-y-1">
            <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Recited Today
            </p>
            <p className="font-mono-num text-2xl font-bold">
              {todayEntry.ayahsRecited}{' '}
              <span className="text-sm font-normal" style={{ color: 'var(--text-secondary)' }}>
                / {dailyGoalAyahs} Ayat
              </span>
            </p>
            <p className="font-mono-num text-xs" style={{ color: 'var(--accent-emerald)' }}>
              {Math.round(todayEntry.minutesPracticed)} min practiced
            </p>
          </div>

          <svg width="92" height="92" viewBox="0 0 92 92" className="shrink-0 -rotate-90">
            <circle
              cx="46"
              cy="46"
              r={ringRadius}
              fill="none"
              stroke="var(--bg-surface)"
              strokeWidth="8"
            />
            <circle
              cx="46"
              cy="46"
              r={ringRadius}
              fill="none"
              stroke="var(--accent-emerald)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={ringCirc}
              strokeDashoffset={ringOffset}
            />
          </svg>
        </div>

        {/* Streak Card */}
        <div
          className="flex items-center justify-between rounded-3xl border p-5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="space-y-1">
            <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Active Streak
            </p>
            <p className="font-mono-num text-2xl font-bold">
              {streakDays} {streakDays === 1 ? 'Day' : 'Days'}
            </p>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Consistency builds lasting Hifz
            </p>
          </div>
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold)' }}
          >
            <Flame className="h-6 w-6" />
          </div>
        </div>

        {/* Khatmah Pages Completed */}
        <div
          className="flex items-center justify-between rounded-3xl border p-5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="space-y-1">
            <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Khatmah Completion
            </p>
            <p className="font-mono-num text-2xl font-bold">
              {completedPages.length}{' '}
              <span className="text-sm font-normal" style={{ color: 'var(--text-secondary)' }}>
                / 604 pages
              </span>
            </p>
            <p className="font-mono-num text-xs" style={{ color: 'var(--accent-emerald)' }}>
              {khatmahPct}% · {masteredSurahs.length}/114 Surahs memorized
            </p>
          </div>
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--accent-emerald-soft)',
              color: 'var(--accent-emerald)',
            }}
          >
            <Target className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* 7-Day Activity & Smart Daily Reminder */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div
          className="rounded-3xl border p-5 lg:col-span-2 space-y-4"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Last 7 Days Recitation</h2>
            <span className="font-mono-num text-xs" style={{ color: 'var(--text-secondary)' }}>
              Target: {dailyGoalAyahs} Ayat/day
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 pt-2 items-end h-36">
            {last7Days.map((iso) => {
              const count = dailyLogs[iso]?.ayahsRecited ?? 0;
              const pct = Math.max(6, Math.round((count / max7DayAyahs) * 100));
              const dayLabel = new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, {
                weekday: 'short',
              });
              const metGoal = count >= dailyGoalAyahs;
              return (
                <div key={iso} className="flex h-full flex-col items-center justify-end gap-1.5">
                  <span className="font-mono-num text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                    {count}
                  </span>
                  <div
                    className="w-full max-w-[32px] rounded-t-lg transition-all"
                    style={{
                      height: `${pct}%`,
                      backgroundColor: metGoal
                        ? 'var(--accent-emerald)'
                        : count > 0
                        ? 'var(--accent-gold)'
                        : 'var(--bg-surface)',
                    }}
                  />
                  <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    {dayLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Daily Reminder Card */}
        <div
          className="flex flex-col justify-between rounded-3xl border p-5 space-y-4"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4" style={{ color: 'var(--accent-gold)' }} />
              <h2 className="text-sm font-semibold">Smart Daily Reminder</h2>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Set a quiet daily window for your Wird and Hifz revision.
            </p>
          </div>

          <div className="space-y-3">
            <label className="flex items-center justify-between text-xs font-medium">
              <span>Reminder Time</span>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminder(reminderEnabled, e.target.value)}
                className="h-9 rounded-xl border px-2.5 font-mono-num"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </label>

            <button
              type="button"
              onClick={() => void handleToggleReminder()}
              className="w-full min-h-[44px] rounded-xl text-xs font-semibold transition-colors"
              style={{
                backgroundColor: reminderEnabled
                  ? 'var(--accent-emerald)'
                  : 'var(--bg-surface)',
                color: reminderEnabled ? '#FFFFFF' : 'var(--text-primary)',
              }}
            >
              {reminderEnabled ? `Reminder Active (${reminderTime})` : 'Enable Daily Reminder'}
            </button>
          </div>
        </div>
      </div>

      {/* 30-Juz Interactive Completion Heatmap */}
      <div
        className="rounded-3xl border p-5 space-y-4"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">30-Juz Khatmah Heatmap</h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Tap any Juz to jump directly to its opening page in the Mushaf.
            </p>
          </div>
          <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Intensity reflects completed pages per Juz
          </span>
        </div>

        <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 md:grid-cols-10">
          {JUZ_LIST.map((j, idx) => {
            const nextStart = JUZ_LIST[idx + 1]?.startPage ?? 605;
            const totalInJuz = Math.max(1, nextStart - j.startPage);
            const doneInJuz = completedPages.filter(
              (p) => p >= j.startPage && p < nextStart
            ).length;
            const ratio = doneInJuz / totalInJuz;

            let bg = 'var(--bg-surface)';
            let fg = 'var(--text-primary)';
            if (ratio >= 0.8) {
              bg = 'var(--accent-emerald)';
              fg = '#FFFFFF';
            } else if (ratio > 0) {
              bg = 'var(--accent-emerald-soft)';
              fg = 'var(--accent-emerald)';
            }

            return (
              <button
                key={j.juz}
                type="button"
                onClick={() => {
                  setCurrentPage(j.startPage, `${j.startSurah}:${j.startAyah}`);
                  setActiveTab('mushaf');
                }}
                className="flex min-h-[54px] flex-col items-center justify-center rounded-xl border p-1.5 transition-transform active:scale-95"
                style={{
                  backgroundColor: bg,
                  borderColor: 'var(--border-hairline)',
                  color: fg,
                }}
                title={`Juz ${j.juz} (${j.name}) — ${doneInJuz}/${totalInJuz} pages`}
              >
                <span className="font-mono-num text-xs font-semibold">J{j.juz}</span>
                <span className="font-mono-num text-[10px] opacity-80">
                  {Math.round(ratio * 100)}%
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Surah Memorization Mastery Checklist */}
      <div
        className="rounded-3xl border p-5 space-y-4"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Surah Memorization Mastery</h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Mark Surahs you have memorized to track your Hifz journey.
            </p>
          </div>
          <span className="font-mono-num text-xs font-semibold" style={{ color: 'var(--accent-emerald)' }}>
            {masteredSurahs.length} / 114
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 max-h-80 overflow-y-auto pr-1">
          {surahs.map((s) => {
            const mastered = masteredSurahs.includes(s.number);
            return (
              <button
                key={s.number}
                type="button"
                onClick={() => toggleSurahMastered(s.number)}
                className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors"
                style={{
                  backgroundColor: mastered
                    ? 'var(--accent-emerald-soft)'
                    : 'var(--bg-surface)',
                  borderColor: mastered ? 'var(--accent-emerald)' : 'var(--border-hairline)',
                }}
              >
                <span className="truncate font-medium">
                  {s.number}. {s.englishName}
                </span>
                <CheckCircle2
                  className="h-4 w-4 shrink-0"
                  style={{
                    color: mastered ? 'var(--accent-emerald)' : 'var(--text-secondary)',
                    opacity: mastered ? 1 : 0.35,
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
