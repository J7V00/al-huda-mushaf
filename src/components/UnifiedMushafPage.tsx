import React, { useMemo } from 'react';
import { toArabicNumerals } from '../data/quranMetadata';
import { AyahData, ThemeMode } from '../types/quran';
import { AyahRosette } from './AyahRosette';
import { SurahHeaderBanner } from './SurahHeaderBanner';

interface UnifiedMushafPageProps {
  pageNumber: number;
  ayahs: AyahData[];
  theme: ThemeMode;
  fontSizePx: number;
  activeAudioAyahKey: string | null;
  activeVoiceAyahKey: string | null;
  focusedAyahKey: string | null;
  selectedAyahKey: string | null;
  bookmarksIds?: Set<string>;
  surahAyahCounts?: Map<number, number>;
  onAyahClick: (surahNumber: number, ayahNumber: number) => void;
}

interface SurahGroupInPage {
  surahNumber: number;
  surahName: string;
  surahEnglishName?: string;
  startsOnThisPage: boolean;
  ayahs: AyahData[];
}

export const UnifiedMushafPage: React.FC<UnifiedMushafPageProps> = ({
  pageNumber,
  ayahs,
  theme,
  fontSizePx,
  activeAudioAyahKey,
  activeVoiceAyahKey,
  focusedAyahKey,
  selectedAyahKey,
  bookmarksIds,
  surahAyahCounts,
  onAyahClick,
}) => {
  // تجميع كل السور الموجودة في نفس الصفحة بالترتيب الصحيح دون فصل أو حذف أي سورة
  const groups = useMemo<SurahGroupInPage[]>(() => {
    const sorted = [...ayahs].sort((a, b) =>
      a.surahNumber !== b.surahNumber
        ? a.surahNumber - b.surahNumber
        : a.numberInSurah - b.numberInSurah
    );

    const result: SurahGroupInPage[] = [];
    for (const ayah of sorted) {
      const last = result[result.length - 1];
      if (!last || last.surahNumber !== ayah.surahNumber) {
        result.push({
          surahNumber: ayah.surahNumber,
          surahName: ayah.surahName,
          surahEnglishName: ayah.surahEnglishName,
          startsOnThisPage: ayah.numberInSurah === 1,
          ayahs: [ayah],
        });
      } else {
        last.ayahs.push(ayah);
      }
    }
    return result;
  }, [ayahs]);

  const isDark = theme === 'dark';

  return (
    <article
      dir="rtl"
      data-mushaf-page={pageNumber}
      data-page-surahs={groups.map((g) => g.surahNumber).join(',')}
      className="mx-auto w-full max-w-[680px] rounded-2xl border-2 p-3 sm:p-6 shadow-md transition-colors"
      style={{
        backgroundColor: isDark ? '#141917' : '#FFFDF7',
        borderColor: isDark ? '#1F3A32' : '#0F5132',
        color: isDark ? '#F3F4F6' : '#1A1A1A',
      }}
    >
      <div className="rounded-xl border p-3 sm:p-5 space-y-5"
        style={{
          borderColor: isDark ? '#26463C' : '#C7A252',
          backgroundColor: isDark ? '#101513' : '#FAF6EE',
        }}
      >
        {groups.map((group) => (
          <section
            key={`${pageNumber}-${group.surahNumber}`}
            data-surah={group.surahNumber}
            className="space-y-2"
          >
            {group.startsOnThisPage && (
              <div dir="ltr" onClick={(e) => e.stopPropagation()}>
                <SurahHeaderBanner
                  surahNumber={group.surahNumber}
                  surahName={group.surahName}
                  surahEnglishName={group.surahEnglishName}
                  ayahCountInSurah={surahAyahCounts?.get(group.surahNumber)}
                  showBismillah={group.surahNumber !== 1 && group.surahNumber !== 9}
                />
              </div>
            )}

            <div
              className="font-quran text-justify"
              style={{
                fontSize: `clamp(1.38rem, 4.8vw, ${Math.max(24, fontSizePx)}px)`,
                lineHeight: 2.35,
                textAlignLast: 'center',
              }}
            >
              {group.ayahs.map((ayah) => {
                const ayahKey = `${ayah.surahNumber}:${ayah.numberInSurah}`;
                const isActive =
                  activeAudioAyahKey === ayahKey ||
                  activeVoiceAyahKey === ayahKey ||
                  focusedAyahKey === ayahKey ||
                  selectedAyahKey === ayahKey;
                const isBookmarked = bookmarksIds?.has(ayahKey) ?? false;

                return (
                  <span
                    key={ayah.number}
                    id={`ayah-${ayahKey}`}
                    data-ayah-key={ayahKey}
                    data-surah-number={ayah.surahNumber}
                    data-ayah-number={ayah.numberInSurah}
                    onClick={(e) => {
                      e.stopPropagation();
                      onAyahClick(ayah.surahNumber, ayah.numberInSurah);
                    }}
                    className="inline cursor-pointer rounded-md px-0.5 transition-colors"
                    style={{
                      backgroundColor: isActive
                        ? 'rgba(16, 185, 129, 0.18)'
                        : 'transparent',
                    }}
                  >
                    <span>{ayah.textUthmani} </span>
                    <AyahRosette
                      ayahNumber={ayah.numberInSurah}
                      sizePx={Math.max(22, Math.round(fontSizePx * 0.9))}
                      isBookmarked={isBookmarked}
                      onClick={(e) => {
                        e.stopPropagation();
                        onAyahClick(ayah.surahNumber, ayah.numberInSurah);
                      }}
                      ariaLabel={`${ayah.surahName} آية ${toArabicNumerals(ayah.numberInSurah)}`}
                    />{' '}
                  </span>
                );
              })}
            </div>
          </section>
        ))}

        <div
          className="pt-2 text-center font-quran text-base font-bold border-t"
          style={{
            borderColor: isDark ? '#26463C' : 'rgba(199, 162, 82, 0.45)',
            color: isDark ? '#A7F3D0' : '#0F5132',
          }}
        >
          {toArabicNumerals(pageNumber)}
        </div>
      </div>
    </article>
  );
};