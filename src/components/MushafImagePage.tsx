import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toArabicNumerals } from '../data/quranMetadata';
import { MushafPageLayoutData } from '../services/quranApi';
import { AyahData, ThemeMode } from '../types/quran';
import { stripTashkeel } from '../utils/arabicMatching';
import { AyahRosette } from './AyahRosette';
import { SurahHeaderBanner } from './SurahHeaderBanner';

export type MushafFrameColor = 'emerald' | 'brown' | 'gray' | 'original';

interface PageBoxGeometry {
  leftPct: number;
  widthPct: number;
  topPct: number;
  heightPct: number;
}

interface SegmentRect {
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
  lineNumber: number;
}

interface MushafImagePageProps {
  pageNumber: number;
  theme: ThemeMode;
  frameColor: MushafFrameColor;
  layoutData: MushafPageLayoutData | null;
  ayahs: AyahData[];
  focusSurahNumber?: number | null;
  activeAudioAyahKey: string | null;
  activeAudioWordKey: string | null;
  activeVoiceAyahKey: string | null;
  activeVoiceWordKey: string | null;
  focusedAyahKey: string | null;
  selectedAyahKey: string | null;
  onAyahClick: (surahNumber: number, ayahNumber: number) => void;
}

function getCalibratedPageGeometry(pageNumber: number): PageBoxGeometry {
  if (pageNumber === 1 || pageNumber === 2) {
    return {
      leftPct: 21.5,
      widthPct: 57.0,
      topPct: 27.2,
      heightPct: 47.0,
    };
  }
  const isEven = pageNumber % 2 === 0;
  return isEven
    ? {
        leftPct: 18.6,
        widthPct: 70.6,
        topPct: 14.3,
        heightPct: 73.2,
      }
    : {
        leftPct: 14.6,
        widthPct: 70.6,
        topPct: 14.3,
        heightPct: 73.2,
      };
}

export const MushafImagePage: React.FC<MushafImagePageProps> = ({
  pageNumber,
  theme,
  frameColor,
  layoutData,
  ayahs,
  focusSurahNumber = null,
  activeAudioAyahKey,
  activeVoiceAyahKey,
  activeVoiceWordKey,
  focusedAyahKey,
  selectedAyahKey,
  onAyahClick,
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);

  const geometry = useMemo(() => getCalibratedPageGeometry(pageNumber), [pageNumber]);

  const pageAyahs = useMemo(() => {
    return [...ayahs].sort((a, b) =>
      a.surahNumber !== b.surahNumber
        ? a.surahNumber - b.surahNumber
        : a.numberInSurah - b.numberInSurah
    );
  }, [ayahs]);

  const ayahMetaByKey = useMemo(() => {
    const map = new Map<string, AyahData>();
    for (const a of pageAyahs) {
      map.set(`${a.surahNumber}:${a.numberInSurah}`, a);
    }
    return map;
  }, [pageAyahs]);

  const allowedAyahKeys = useMemo(() => {
    return new Set(ayahMetaByKey.keys());
  }, [ayahMetaByKey]);

  const pageSurahNumbers = useMemo(() => {
    return Array.from(new Set(pageAyahs.map((a) => a.surahNumber)));
  }, [pageAyahs]);

  const groupedSurahs = useMemo(() => {
    const groups: Array<{
      surahNumber: number;
      surahName: string;
      surahEnglishName: string;
      startsHere: boolean;
      ayahs: AyahData[];
    }> = [];

    for (const ayah of pageAyahs) {
      const last = groups[groups.length - 1];
      if (!last || last.surahNumber !== ayah.surahNumber) {
        groups.push({
          surahNumber: ayah.surahNumber,
          surahName: ayah.surahName,
          surahEnglishName: ayah.surahEnglishName,
          startsHere: ayah.numberInSurah === 1,
          ayahs: [ayah],
        });
      } else {
        last.ayahs.push(ayah);
      }
    }
    return groups;
  }, [pageAyahs]);

  useEffect(() => {
    setImgLoaded(false);
    setImgError(false);
  }, [pageNumber]);

  useEffect(() => {
    if (!activeAudioAyahKey || !allowedAyahKeys.has(activeAudioAyahKey)) return;
    const targetEl =
      containerRef.current?.querySelector<HTMLElement>(
        `[data-ayah-key="${activeAudioAyahKey}"]`
      ) ?? document.getElementById(`ayah-${activeAudioAyahKey}`);

    if (targetEl) {
      targetEl.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeAudioAyahKey, allowedAyahKeys, imgLoaded]);

  const { ayahSegmentsMap, wordRectsMap } = useMemo(() => {
    const ayahMap = new Map<string, SegmentRect[]>();
    const wordMap = new Map<string, SegmentRect>();

    if (!layoutData || layoutData.lines.length === 0) {
      const totalChars =
        pageAyahs.reduce((sum, a) => sum + Math.max(15, a.textUthmani.length), 0) || 1;
      let acc = 0;
      for (const ayah of pageAyahs) {
        const w = Math.max(15, ayah.textUthmani.length);
        const startFrac = acc / totalChars;
        acc += w;
        const endFrac = acc / totalChars;
        const key = `${ayah.surahNumber}:${ayah.numberInSurah}`;
        ayahMap.set(key, [
          {
            lineNumber: 1,
            leftPct: geometry.leftPct + 1,
            widthPct: Math.max(10, geometry.widthPct - 2),
            topPct: geometry.topPct + startFrac * geometry.heightPct,
            heightPct: Math.max(4.5, (endFrac - startFrac) * geometry.heightPct),
          },
        ]);
      }
      return { ayahSegmentsMap: ayahMap, wordRectsMap: wordMap };
    }

    const totalGridRows = pageNumber <= 2 ? Math.max(7, layoutData.lines.length) : 15;
    const minLineNum =
      pageNumber <= 2
        ? Math.min(...layoutData.lines.map((l) => l.lineNumber))
        : 1;
    const rowH = geometry.heightPct / totalGridRows;

    const scopedLineNumbers = new Set<number>();
    for (const line of layoutData.lines) {
      if (
        line.tokens.some((t) => allowedAyahKeys.has(`${t.surahNumber}:${t.ayahNumber}`))
      ) {
        scopedLineNumbers.add(line.lineNumber);
      }
    }

    for (const line of layoutData.lines) {
      if (!scopedLineNumbers.has(line.lineNumber)) continue;

      const lineTokens = line.tokens.filter((t) =>
        allowedAyahKeys.has(`${t.surahNumber}:${t.ayahNumber}`)
      );
      if (lineTokens.length === 0) continue;

      const rowIndex = pageNumber <= 2 ? line.lineNumber - minLineNum : line.lineNumber - 1;
      if (rowIndex < 0 || rowIndex >= totalGridRows) continue;

      const rowTopPct = geometry.topPct + rowIndex * rowH + rowH * 0.08;
      const rowHeightPct = rowH * 0.84;

      const weights = lineTokens.map((t) =>
        t.charType === 'end'
          ? 3.8
          : Math.max(2.0, stripTashkeel(t.text).length * 1.05 + 1.2)
      );
      const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;

      const strippedLineChars = lineTokens
        .filter((t) => t.charType === 'word')
        .map((t) => stripTashkeel(t.text))
        .join('').length;

      const isShortCentered = pageNumber > 2 && strippedLineChars < 22 && lineTokens.length <= 6;
      const lineSpanWidth = isShortCentered
        ? Math.min(0.92, Math.max(0.28, totalWeight / 44))
        : 1.0;
      const lineRtlOffset = (1 - lineSpanWidth) / 2;

      const tokenSpans: Array<{ startFrac: number; endFrac: number }> = [];
      let wAcc = 0;
      for (let i = 0; i < lineTokens.length; i++) {
        const startFrac = lineRtlOffset + (wAcc / totalWeight) * lineSpanWidth;
        wAcc += weights[i];
        const endFrac = lineRtlOffset + (wAcc / totalWeight) * lineSpanWidth;
        tokenSpans.push({ startFrac, endFrac });
      }

      let groupKey = '';
      let groupStartFrac = 0;
      let groupEndFrac = 0;

      const flushGroup = () => {
        if (!groupKey || !allowedAyahKeys.has(groupKey)) return;
        const leftFrac = Math.max(0, 1 - groupEndFrac);
        const widthFrac = Math.max(0.025, groupEndFrac - groupStartFrac);
        const list = ayahMap.get(groupKey) ?? [];
        list.push({
          lineNumber: line.lineNumber,
          leftPct: geometry.leftPct + leftFrac * geometry.widthPct,
          widthPct: widthFrac * geometry.widthPct,
          topPct: rowTopPct,
          heightPct: rowHeightPct,
        });
        ayahMap.set(groupKey, list);
      };

      for (let i = 0; i < lineTokens.length; i++) {
        const tok = lineTokens[i];
        const span = tokenSpans[i];
        const ayahKey = `${tok.surahNumber}:${tok.ayahNumber}`;

        if (!allowedAyahKeys.has(ayahKey)) continue;

        if (tok.charType === 'word' && tok.wordIndexInAyah >= 0) {
          const wLeftFrac = Math.max(0, 1 - span.endFrac);
          const wWidthFrac = Math.max(0.015, span.endFrac - span.startFrac);
          wordMap.set(`${ayahKey}:${tok.wordIndexInAyah}`, {
            lineNumber: line.lineNumber,
            leftPct: geometry.leftPct + wLeftFrac * geometry.widthPct,
            widthPct: wWidthFrac * geometry.widthPct,
            topPct: rowTopPct,
            heightPct: rowHeightPct,
          });
        }

        if (ayahKey !== groupKey) {
          flushGroup();
          groupKey = ayahKey;
          groupStartFrac = span.startFrac;
          groupEndFrac = span.endFrac;
        } else {
          groupEndFrac = span.endFrac;
        }
      }
      flushGroup();
    }

    return { ayahSegmentsMap: ayahMap, wordRectsMap: wordMap };
  }, [allowedAyahKeys, geometry, layoutData, pageNumber, pageAyahs]);

  const activeVoiceWordRect =
    activeVoiceWordKey &&
    allowedAyahKeys.has(activeVoiceWordKey.split(':').slice(0, 2).join(':'))
      ? wordRectsMap.get(activeVoiceWordKey) ?? null
      : null;

  // حساب فلتر الألوان: أخضر زمردي، بني مذهب، رمادي أنيق، أو الأزرق الأصلي
  const imgFilter = useMemo(() => {
    if (theme === 'dark') {
      return 'invert(0.92) hue-rotate(130deg) contrast(1.06)';
    }
    if (frameColor === 'emerald') {
      return 'hue-rotate(-52deg) saturate(0.95) contrast(1.04)';
    }
    if (frameColor === 'brown') {
      return 'hue-rotate(165deg) saturate(0.75) brightness(0.96) contrast(1.06)';
    }
    if (frameColor === 'gray') {
      return 'grayscale(100%) contrast(0.92) brightness(1.08)';
    }
    return 'contrast(1.03)';
  }, [theme, frameColor]);

  const borderColorStyle = useMemo(() => {
    if (frameColor === 'emerald') return 'rgba(6, 78, 59, 0.35)';
    if (frameColor === 'brown') return 'rgba(120, 53, 15, 0.38)';
    if (frameColor === 'gray') return 'rgba(107, 114, 128, 0.45)';
    return 'var(--border-hairline)';
  }, [frameColor]);

  if (imgError) {
    return (
      <article
        ref={containerRef}
        dir="rtl"
        data-page-number={pageNumber}
        data-page-surahs={pageSurahNumbers.join(',')}
        className="mushaf-double-frame flex w-full flex-col shadow-sm"
      >
        <div className="mushaf-double-frame-inner relative z-10 flex flex-1 flex-col justify-center px-3 py-3 sm:px-6 sm:py-5">
          <div
            className="font-quran text-justify"
            style={{
              fontSize: 'clamp(1.38rem, 4.8vw, 25px)',
              lineHeight: 2.35,
              textAlignLast: 'center',
              color: 'var(--mushaf-ink)',
            }}
          >
            {groupedSurahs.map((group) => (
              <React.Fragment key={`${pageNumber}-${group.surahNumber}`}>
                {group.startsHere && (
                  <div dir="ltr" onClick={(e) => e.stopPropagation()}>
                    <SurahHeaderBanner
                      surahNumber={group.surahNumber}
                      surahName={group.surahName}
                      surahEnglishName={group.surahEnglishName}
                      showBismillah={group.surahNumber !== 1 && group.surahNumber !== 9}
                    />
                  </div>
                )}

                {group.ayahs.map((ayah) => {
                  const ayahKey = `${ayah.surahNumber}:${ayah.numberInSurah}`;
                  const isPlayingAyah = activeAudioAyahKey === ayahKey;
                  const isVoiceAyah = activeVoiceAyahKey === ayahKey;
                  const isSoftSurahFocus =
                    focusSurahNumber != null && focusSurahNumber === ayah.surahNumber;
                  const isFocusedOrSelected =
                    focusedAyahKey === ayahKey ||
                    selectedAyahKey === ayahKey ||
                    isSoftSurahFocus;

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
                      className={`inline cursor-pointer rounded-md px-0.5 transition-colors ${
                        isPlayingAyah
                          ? 'active-ayah'
                          : isVoiceAyah || isFocusedOrSelected
                          ? 'ayah-highlight-box'
                          : ''
                      }`}
                    >
                      <span>{ayah.textUthmani} </span>
                      <AyahRosette
                        ayahNumber={ayah.numberInSurah}
                        sizePx={23}
                        onClick={(e) => {
                          e.stopPropagation();
                          onAyahClick(ayah.surahNumber, ayah.numberInSurah);
                        }}
                        ariaLabel={`تشغيل ${ayah.surahName} آية ${toArabicNumerals(ayah.numberInSurah)}`}
                      />{' '}
                    </span>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      </article>
    );
  }

  return (
    <div
      ref={containerRef}
      dir="ltr"
      data-page-number={pageNumber}
      data-page-surahs={pageSurahNumbers.join(',')}
      className="relative mx-auto w-full overflow-hidden rounded-xl border shadow-md select-none"
      style={{
        aspectRatio: '781 / 1119',
        backgroundColor: theme === 'dark' ? '#121514' : '#FAF6EE',
        borderColor: borderColorStyle,
      }}
    >
      {!imgLoaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs">
          <div
            className="h-7 w-7 animate-spin rounded-full border-2 border-t-transparent"
            style={{ borderColor: 'var(--accent-emerald)', borderTopColor: 'transparent' }}
          />
          <span style={{ color: 'var(--text-secondary)' }}>
            جاري تحميل صفحة {toArabicNumerals(pageNumber)} بجودة عالية…
          </span>
        </div>
      )}

      <img
        ref={imgRef}
        src={`/api/mushaf-image/${pageNumber}`}
        alt={`صفحة ${toArabicNumerals(pageNumber)} من مصحف المدينة النبوية`}
        draggable={false}
        decoding="async"
        onLoad={() => {
          setImgLoaded(true);
          setImgError(false);
        }}
        onError={() => setImgError(true)}
        className="pointer-events-none block h-full w-full select-none object-contain"
        style={{
          filter: imgFilter,
          mixBlendMode: theme === 'dark' ? 'normal' : 'multiply',
        }}
      />

      {imgLoaded &&
        Array.from(ayahSegmentsMap.entries()).map(([ayahKey, segments]) => {
          if (!allowedAyahKeys.has(ayahKey)) return null;
          const [sStr, aStr] = ayahKey.split(':');
          const surahNum = Number(sStr);
          const ayahNum = Number(aStr);
          const ayahInfo = ayahMetaByKey.get(ayahKey);
          const isPlayingAyah = activeAudioAyahKey === ayahKey;
          const isVoiceAyah = activeVoiceAyahKey === ayahKey;
          const isFocusedOrSelected =
            focusedAyahKey === ayahKey || selectedAyahKey === ayahKey;
          const isSoftSurahFocus =
            focusSurahNumber != null && focusSurahNumber === surahNum;

          const highlightBg = isPlayingAyah
            ? 'rgba(16, 185, 129, 0.22)'
            : isVoiceAyah
            ? 'rgba(217, 119, 6, 0.20)'
            : isFocusedOrSelected
            ? 'rgba(217, 119, 6, 0.14)'
            : isSoftSurahFocus
            ? 'rgba(16, 185, 129, 0.06)'
            : 'transparent';

          const surahLabel = ayahInfo?.surahName ?? `سورة ${toArabicNumerals(surahNum)}`;

          return segments.map((rect, segIdx) => (
            <button
              key={`${ayahKey}-${rect.lineNumber}-${segIdx}`}
              id={segIdx === 0 ? `ayah-${ayahKey}` : undefined}
              data-ayah-key={ayahKey}
              data-surah-number={surahNum}
              data-ayah-number={ayahNum}
              data-active={isPlayingAyah ? 'true' : 'false'}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAyahClick(surahNum, ayahNum);
              }}
              aria-label={`تشغيل ${surahLabel} آية ${toArabicNumerals(ayahNum)}`}
              title={`${surahLabel} · آية ${toArabicNumerals(ayahNum)} — اضغط للتلاوة والتتبع`}
              className="absolute cursor-pointer rounded-[5px] transition-colors duration-150 focus:outline-none hover:bg-[#10B981]/10"
              style={{
                left: `${rect.leftPct}%`,
                top: `${rect.topPct}%`,
                width: `${rect.widthPct}%`,
                height: `${rect.heightPct}%`,
                backgroundColor: highlightBg,
                borderBottom: isPlayingAyah
                  ? '2px solid rgba(5, 150, 105, 0.75)'
                  : isVoiceAyah
                  ? '2px solid rgba(217, 119, 6, 0.75)'
                  : 'none',
              }}
            />
          ));
        })}

      {imgLoaded && activeVoiceWordRect && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-[4px] transition-all duration-100 ease-out"
          style={{
            left: `${activeVoiceWordRect.leftPct}%`,
            top: `${activeVoiceWordRect.topPct}%`,
            width: `${activeVoiceWordRect.widthPct}%`,
            height: `${activeVoiceWordRect.heightPct}%`,
            backgroundColor: 'rgba(217, 119, 6, 0.22)',
            borderBottom: '2.5px solid #D97706',
          }}
        />
      )}
    </div>
  );
};