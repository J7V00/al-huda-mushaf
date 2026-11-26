import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, ChevronRight, Search, Trash2 } from 'lucide-react';
import { JUZ_LIST } from '../data/quranMetadata';
import {
  fetchAllSurahs,
  fetchAyahLocationPage,
  searchQuranText,
} from '../services/quranApi';
import { useQuranStore } from '../store/useQuranStore';
import { SearchHit, SurahMeta } from '../types/quran';

type DirectoryTab = 'surahs' | 'juz' | 'bookmarks' | 'search';

export const SurahsDirectoryScreen: React.FC = () => {
  const setCurrentPage = useQuranStore((s) => s.setCurrentPage);
  const setActiveTab = useQuranStore((s) => s.setActiveTab);
  const bookmarks = useQuranStore((s) => s.bookmarks);
  const toggleBookmark = useQuranStore((s) => s.toggleBookmark);

  const [tab, setTab] = useState<DirectoryTab>('surahs');
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [loadingSurahs, setLoadingSurahs] = useState(true);
  const [filterText, setFilterText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    fetchAllSurahs()
      .then(setSurahs)
      .catch(() => setSurahs([]))
      .finally(() => setLoadingSurahs(false));
  }, []);

  const filteredSurahs = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.englishName.toLowerCase().includes(q) ||
        s.englishNameTranslation.toLowerCase().includes(q) ||
        s.name.includes(q) ||
        String(s.number) === q
    );
  }, [surahs, filterText]);

  const handleOpenSurah = async (surahNumber: number) => {
    try {
      const page = await fetchAyahLocationPage(surahNumber, 1);
      setCurrentPage(page, `${surahNumber}:1`);
      setActiveTab('mushaf');
    } catch {
      setCurrentPage(1);
      setActiveTab('mushaf');
    }
  };

  const handleOpenAyah = async (surahNumber: number, ayahNumber: number, knownPage?: number) => {
    const page = knownPage ?? (await fetchAyahLocationPage(surahNumber, ayahNumber));
    setCurrentPage(page, `${surahNumber}:${ayahNumber}`);
    setActiveTab('mushaf');
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    try {
      const hits = await searchQuranText(searchQuery);
      setSearchResults(hits);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 pb-28 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Quran Index &amp; Search
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Browse all 114 Surahs, 30 Juz, saved bookmarks, or search Arabic text without diacritics.
          </p>
        </div>

        {/* Segmented Filter Bar */}
        <div
          className="grid grid-cols-4 gap-1 rounded-xl border p-1"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {(
            [
              { id: 'surahs', label: 'Surahs' },
              { id: 'juz', label: 'Juz' },
              { id: 'bookmarks', label: `Saved (${bookmarks.length})` },
              { id: 'search', label: 'Search' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className="min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap"
              style={{
                backgroundColor: tab === item.id ? 'var(--bg-elevated)' : 'transparent',
                color: tab === item.id ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'surahs' && (
        <div className="space-y-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-secondary)' }}
            />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter by Surah name, English meaning, or number…"
              className="h-11 w-full rounded-2xl border pl-10 pr-4 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            />
          </div>

          {loadingSurahs ? (
            <p className="py-12 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
              Loading 114 Surahs…
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSurahs.map((s) => (
                <button
                  key={s.number}
                  type="button"
                  onClick={() => void handleOpenSurah(s.number)}
                  className="flex min-h-[72px] items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="font-mono-num flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--accent-emerald-soft)',
                        color: 'var(--accent-emerald)',
                      }}
                    >
                      {s.number}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{s.englishName}</p>
                      <p className="truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {s.englishNameTranslation} · {s.revelationType} · {s.numberOfAyahs} Ayat
                      </p>
                    </div>
                  </div>
                  <span className="font-quran shrink-0 text-xl" dir="rtl">
                    {s.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'juz' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {JUZ_LIST.map((j) => (
            <button
              key={j.juz}
              type="button"
              onClick={() => {
                setCurrentPage(j.startPage, `${j.startSurah}:${j.startAyah}`);
                setActiveTab('mushaf');
              }}
              className="flex min-h-[68px] items-center justify-between rounded-2xl border px-4 py-3 text-left transition-colors hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center gap-3">
                <span
                  className="font-mono-num flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-gold-soft)',
                    color: 'var(--accent-gold)',
                  }}
                >
                  {j.juz}
                </span>
                <div>
                  <p className="text-sm font-semibold">{j.name}</p>
                  <p className="font-mono-num text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Starts Page {j.startPage} · Surah {j.startSurah}:{j.startAyah}
                  </p>
                </div>
              </div>
              <span className="font-quran text-xl" dir="rtl">
                {j.arabicName}
              </span>
            </button>
          ))}
        </div>
      )}

      {tab === 'bookmarks' && (
        <div className="space-y-3">
          {bookmarks.length === 0 ? (
            <div
              className="rounded-3xl border p-10 text-center space-y-2"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <Bookmark className="mx-auto h-7 w-7" style={{ color: 'var(--accent-gold)' }} />
              <p className="text-sm font-medium">No saved bookmarks yet</p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Tap any verse in the Mushaf to bookmark it for quick revision.
              </p>
            </div>
          ) : (
            bookmarks.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-3 rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <button
                  type="button"
                  onClick={() => void handleOpenAyah(b.surahNumber, b.ayahNumber, b.page)}
                  className="flex-1 text-right space-y-1.5 min-w-0"
                >
                  <div className="flex items-center justify-between text-xs" dir="ltr">
                    <span className="font-semibold">
                      {b.surahEnglishName} · Ayah {b.ayahNumber}
                    </span>
                    <span className="font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                      Page {b.page}
                    </span>
                  </div>
                  <p className="font-quran truncate text-xl" dir="rtl">
                    {b.textUthmani}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => toggleBookmark(b)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border hover:opacity-80"
                  style={{ borderColor: 'var(--border-hairline)', color: 'var(--accent-danger)' }}
                  aria-label="Remove bookmark"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'search' && (
        <div className="space-y-4">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Arabic (e.g. الرحمن) or English (e.g. mercy)…"
              className="h-11 flex-1 rounded-2xl border px-4 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            />
            <button
              type="submit"
              disabled={searching}
              className="h-11 rounded-2xl px-5 text-xs font-semibold text-white whitespace-nowrap"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              {searching ? 'Searching…' : 'Search Quran'}
            </button>
          </form>

          <div className="space-y-2.5">
            {searchResults.map((hit, idx) => (
              <button
                key={`${hit.surahNumber}-${hit.ayahNumber}-${idx}`}
                type="button"
                onClick={() => void handleOpenAyah(hit.surahNumber, hit.ayahNumber, hit.page)}
                className="flex w-full items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-colors hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-semibold" style={{ color: 'var(--accent-emerald)' }}>
                    {hit.surahEnglishName} · {hit.surahNumber}:{hit.ayahNumber}
                  </p>
                  <p
                    className={`text-sm leading-relaxed ${
                      /[\u0600-\u06FF]/.test(hit.text) ? 'font-quran text-xl text-right' : ''
                    }`}
                    dir={/[\u0600-\u06FF]/.test(hit.text) ? 'rtl' : 'ltr'}
                  >
                    {hit.text}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0" style={{ color: 'var(--text-secondary)' }} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
