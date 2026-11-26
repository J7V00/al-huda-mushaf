import React, { useCallback, useEffect, useMemo, useState } from "react";

/**
 * بيانات السورة وامتدادها في صفحات المصحف (1 - 604)
 */
export interface SurahMeta {
  number: number;
  nameArabic: string;
  startPage: number;
  endPage: number;
  totalVerses?: number;
}

/**
 * مقطع سورة داخل صفحة مصحف محددة
 * يضمن عدم فصل السور المشتركة في نفس الصفحة (مثل 112، 113، 114 في صفحة 604)
 */
export interface PageSurahSegment {
  surahNumber: number;
  startVerse?: number;
  endVerse?: number;
  startsNewSurah?: boolean;
}

/**
 * بيانات آية أو وحدة نصية داخل الصفحة
 */
export interface MushafVerseItem {
  surahNumber: number;
  verseNumber: number;
  text: string;
  bismillah?: string;
}

/**
 * بيانات صفحة المصحف الكاملة
 */
export interface MushafPageData {
  pageNumber: number;
  juzNumber?: number;
  hizbNumber?: number;
  surahs: SurahMeta[];
  segments: PageSurahSegment[];
  verses?: MushafVerseItem[];
  imageUrl?: string;
}

export const TOTAL_MUSHAF_PAGES = 604;

/**
 * ضبط رقم الصفحة ليبقى دائماً ضمن نطاق المصحف (1 إلى 604)
 */
export function clampMushafPage(page: number): number {
  if (typeof page !== "number" || Number.isNaN(page)) return 1;
  return Math.min(TOTAL_MUSHAF_PAGES, Math.max(1, Math.floor(page)));
}

/**
 * خريطة الصفحات المشتركة (ويمكن توسيعها لأي صفحة في المصحف)
 * الفكرة الأساسية: الصفحة (pageNumber) هي الحاوية، وكل ما فيها من سور يُعرض معاً في نفس الصفحة.
 */
export const MUSHAF_SHARED_PAGE_SEGMENTS: Record<number, PageSurahSegment[]> = {
  // صفحة 293: نهاية الإسراء (17) وبداية الكهف (18)
  293: [
    { surahNumber: 17, startsNewSurah: false },
    { surahNumber: 18, startsNewSurah: true },
  ],
  // صفحة 520: نهاية ق (50) وبداية الذاريات (51)
  520: [
    { surahNumber: 50, startsNewSurah: false },
    { surahNumber: 51, startsNewSurah: true },
  ],
  // صفحة 564: نهاية الملك (67) وبداية القلم (68)
  564: [
    { surahNumber: 67, startsNewSurah: false },
    { surahNumber: 68, startsNewSurah: true },
  ],
  // صفحة 575: نهاية المزمل (73) وبداية المدثر (74)
  575: [
    { surahNumber: 73, startsNewSurah: false },
    { surahNumber: 74, startsNewSurah: true },
  ],
  // صفحة 577: نهاية المدثر (74) وبداية القيامة (75)
  577: [
    { surahNumber: 74, startsNewSurah: false },
    { surahNumber: 75, startsNewSurah: true },
  ],
  // صفحة 578: نهاية القيامة (75) وبداية الإنسان (76)
  578: [
    { surahNumber: 75, startsNewSurah: false },
    { surahNumber: 76, startsNewSurah: true },
  ],
  // صفحة 580: نهاية الإنسان (76) وبداية المرسلات (77)
  580: [
    { surahNumber: 76, startsNewSurah: false },
    { surahNumber: 77, startsNewSurah: true },
  ],
  // صفحة 581: نهاية المرسلات (77) وبداية النبأ (78)
  581: [
    { surahNumber: 77, startsNewSurah: false },
    { surahNumber: 78, startsNewSurah: true },
  ],
  // صفحة 595: البلد (90)، الشمس (91)، بداية الليل (92)
  595: [
    { surahNumber: 90, startsNewSurah: false },
    { surahNumber: 91, startsNewSurah: true },
    { surahNumber: 92, startsNewSurah: true },
  ],
  // صفحة 596: نهاية الليل (92)، الضحى (93)، بداية الشرح (94)
  596: [
    { surahNumber: 92, startsNewSurah: false },
    { surahNumber: 93, startsNewSurah: true },
    { surahNumber: 94, startsNewSurah: true },
  ],
  // صفحة 597: نهاية الشرح (94) وبداية التين (95)
  597: [
    { surahNumber: 94, startsNewSurah: false },
    { surahNumber: 95, startsNewSurah: true },
  ],
  // صفحة 604: الإخلاص (112)، الفلق (113)، الناس (114) في صفحة واحدة متكاملة
  604: [
    { surahNumber: 112, startsNewSurah: true },
    { surahNumber: 113, startsNewSurah: true },
    { surahNumber: 114, startsNewSurah: true },
  ],
};

/**
 * استخراج جميع مقاطع السور الموجودة في صفحة معينة بالترتيب الصحيح للمصحف
 */
export function getSegmentsForPage(
  pageNumber: number,
  surahs: SurahMeta[],
  fallbackSurahNumber?: number
): PageSurahSegment[] {
  const safePage = clampMushafPage(pageNumber);
  const explicit = MUSHAF_SHARED_PAGE_SEGMENTS[safePage];

  if (explicit && explicit.length > 0) {
    return explicit;
  }

  const overlappingSurahs = surahs
    .filter((s) => safePage >= s.startPage && safePage <= s.endPage)
    .sort((a, b) => a.number - b.number);

  if (overlappingSurahs.length > 0) {
    return overlappingSurahs.map((s) => ({
      surahNumber: s.number,
      startsNewSurah: s.startPage === safePage,
    }));
  }

  if (fallbackSurahNumber) {
    return [{ surahNumber: fallbackSurahNumber, startsNewSurah: false }];
  }

  return surahs[0] ? [{ surahNumber: surahs[0].number, startsNewSurah: false }] : [];
}

/**
 * استخراج جميع بيانات السور الموجودة في صفحة معينة بدون حذف أو فصل أي سورة
 */
export function getSurahsOnPage(
  pageNumber: number,
  surahs: SurahMeta[],
  fallbackSurahNumber?: number
): SurahMeta[] {
  const segments = getSegmentsForPage(pageNumber, surahs, fallbackSurahNumber);
  const uniqueNumbers = Array.from(new Set(segments.map((seg) => seg.surahNumber)));

  const resolved = uniqueNumbers
    .map((num) => surahs.find((s) => s.number === num))
    .filter((s): s is SurahMeta => Boolean(s));

  if (resolved.length > 0) return resolved;

  if (fallbackSurahNumber) {
    const fallback = surahs.find((s) => s.number === fallbackSurahNumber);
    if (fallback) return [fallback];
  }

  return [];
}

/**
 * بناء كائن الصفحة الكامل (Page-First) متضمناً كل السور المشتركة فيها
 */
export function buildMushafPageData(params: {
  pageNumber: number;
  surahs: SurahMeta[];
  verses?: MushafVerseItem[];
  imageUrl?: string;
  activeSurahNumber?: number;
  juzNumber?: number;
  hizbNumber?: number;
}): MushafPageData {
  const safePage = clampMushafPage(params.pageNumber);
  const segments = getSegmentsForPage(
    safePage,
    params.surahs,
    params.activeSurahNumber
  );
  const pageSurahs = getSurahsOnPage(
    safePage,
    params.surahs,
    params.activeSurahNumber
  );

  // نرتب الآيات حسب ترتيب المصحف ونبقي كل آيات الصفحة مهما تعددت سورها (مثلاً 112، 113، 114 في 604)
  const orderedVerses = params.verses
    ? [...params.verses].sort((a, b) =>
        a.surahNumber !== b.surahNumber
          ? a.surahNumber - b.surahNumber
          : a.verseNumber - b.verseNumber
      )
    : undefined;

  return {
    pageNumber: safePage,
    juzNumber: params.juzNumber,
    hizbNumber: params.hizbNumber,
    surahs: pageSurahs,
    segments,
    verses: orderedVerses,
    imageUrl: params.imageUrl,
  };
}

/**
 * مكون عرض صفحة المصحف: يعرض جميع السور المشتركة في نفس الصفحة كوحدة واحدة مترابطة
 */
export interface MushafImagePageProps {
  pageNumber: number;
  surahs: SurahMeta[];
  verses?: MushafVerseItem[];
  imageUrl?: string;
  activeSurahNumber?: number;
  highlightActiveSurah?: boolean;
  onSelectSurah?: (surahNumber: number) => void;
}

export const MushafImagePage: React.FC<MushafImagePageProps> = ({
  pageNumber,
  surahs,
  verses,
  imageUrl,
  activeSurahNumber,
  highlightActiveSurah = false,
  onSelectSurah,
}) => {
  const pageData = useMemo(
    () =>
      buildMushafPageData({
        pageNumber,
        surahs,
        verses,
        imageUrl,
        activeSurahNumber,
      }),
    [pageNumber, surahs, verses, imageUrl, activeSurahNumber]
  );

  return (
    <article
      dir="rtl"
      data-page-number={pageData.pageNumber}
      data-page-surahs={pageData.surahs.map((s) => s.number).join(",")}
      className="mushaf-page relative mx-auto w-full max-w-3xl rounded-xl border border-amber-200/70 bg-[#FFFDF7] p-4 shadow-sm"
    >
      {/* شريط علوي يوضح رقم الصفحة وجميع السور المشتركة فيها */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/60 pb-2 text-sm text-stone-700">
        <div className="flex flex-wrap items-center gap-1.5">
          {pageData.surahs.map((surah, idx) => {
            const isActive =
              highlightActiveSurah && activeSurahNumber === surah.number;
            return (
              <React.Fragment key={surah.number}>
                {idx > 0 && <span className="text-amber-500">•</span>}
                <button
                  type="button"
                  onClick={() => onSelectSurah?.(surah.number)}
                  className={`rounded-md px-2 py-0.5 font-semibold transition ${
                    isActive
                      ? "bg-amber-600 text-white"
                      : "bg-amber-100/70 text-stone-800 hover:bg-amber-200/80"
                  }`}
                >
                  سورة {surah.nameArabic}
                </button>
              </React.Fragment>
            );
          })}
        </div>
        <span className="font-medium text-amber-900">
          صفحة {pageData.pageNumber} / {TOTAL_MUSHAF_PAGES}
        </span>
      </div>

      {/* في حال وجود صورة صفحة مصحف كاملة، تُعرض كاملة دون قص أو فصل */}
      {pageData.imageUrl && (
        <div className="mb-4 overflow-hidden rounded-lg border border-stone-200 bg-white">
          <img
            src={pageData.imageUrl}
            alt={`صفحة ${pageData.pageNumber} من المصحف`}
            className="h-auto w-full object-contain"
          />
        </div>
      )}

      {/* عرض آيات الصفحة ومقاطع السور متتابعة داخل نفس الصفحة */}
      {pageData.verses && pageData.verses.length > 0 ? (
        <div className="space-y-4 leading-[2.35] text-stone-900">
          {pageData.segments.map((seg) => {
            const surahInfo = surahs.find((s) => s.number === seg.surahNumber);
            const segVerses = pageData.verses!.filter(
              (v) => v.surahNumber === seg.surahNumber
            );
            const isActive =
              highlightActiveSurah && activeSurahNumber === seg.surahNumber;

            return (
              <div
                key={`${pageData.pageNumber}-${seg.surahNumber}`}
                data-surah-number={seg.surahNumber}
                className={`rounded-lg p-2 transition ${
                  isActive ? "bg-amber-100/60 ring-1 ring-amber-400" : ""
                }`}
              >
                {seg.startsNewSurah && surahInfo && (
                  <div className="my-2 rounded-md border border-amber-300 bg-amber-50 py-1.5 text-center font-bold text-amber-950">
                    سُورَةُ {surahInfo.nameArabic}
                  </div>
                )}

                <p className="text-justify text-xl">
                  {segVerses.map((v) => (
                    <span
                      key={`${v.surahNumber}-${v.verseNumber}`}
                      className="inline"
                    >
                      {v.bismillah && (
                        <span className="my-1 block text-center text-lg font-semibold text-amber-900">
                          {v.bismillah}
                        </span>
                      )}
                      <span>{v.text} </span>
                      <span className="mx-0.5 inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-amber-400/80 px-1 text-xs font-semibold text-amber-900">
                        {v.verseNumber}
                      </span>{" "}
                    </span>
                  ))}
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        /* عرض تجميع السور المشتركة في الصفحة حتى لو لم تُمرر آيات نصية بعد */
        <div className="space-y-2 rounded-lg bg-amber-50/40 p-3 text-stone-800">
          <p className="text-sm font-medium text-amber-950">
            محتوى الصفحة {pageData.pageNumber} يضم السور التالية متتابعة في نفس الصفحة:
          </p>
          <ul className="list-inside list-disc space-y-1 text-sm">
            {pageData.segments.map((seg) => {
              const info = surahs.find((s) => s.number === seg.surahNumber);
              return (
                <li key={`${pageData.pageNumber}-${seg.surahNumber}`}>
                  <strong>{info?.nameArabic ?? `سورة ${seg.surahNumber}`}</strong>{" "}
                  ({seg.startsNewSurah ? "بداية / سورة كاملة في الصفحة" : "تكملة سورة في الصفحة"})
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </article>
  );
};

/**
 * شاشة المصحف الرئيسية: تنقل بين الصفحات (1..604) والانتقال لأي سورة إلى صفحتها الصحيحة
 */
export interface MushafScreenProps {
  surahs: SurahMeta[];
  versesByPage?: Record<number, MushafVerseItem[]>;
  imagesByPage?: Record<number, string>;
  initialPage?: number;
  initialSurahNumber?: number;
}

export const MushafScreen: React.FC<MushafScreenProps> = ({
  surahs,
  versesByPage = {},
  imagesByPage = {},
  initialPage = 1,
  initialSurahNumber,
}) => {
  const resolveStartPage = useCallback(() => {
    if (initialSurahNumber) {
      const found = surahs.find((s) => s.number === initialSurahNumber);
      if (found) return clampMushafPage(found.startPage);
    }
    return clampMushafPage(initialPage);
  }, [initialPage, initialSurahNumber, surahs]);

  const [currentPage, setCurrentPage] = useState<number>(resolveStartPage);
  const [activeSurahNumber, setActiveSurahNumber] = useState<number | undefined>(
    initialSurahNumber
  );

  useEffect(() => {
    if (initialSurahNumber) {
      const found = surahs.find((s) => s.number === initialSurahNumber);
      if (found) {
        setActiveSurahNumber(found.number);
        setCurrentPage(clampMushafPage(found.startPage));
        return;
      }
    }
    setCurrentPage(clampMushafPage(initialPage));
  }, [initialPage, initialSurahNumber, surahs]);

  const goToPage = useCallback(
    (targetPage: number) => {
      const nextPage = clampMushafPage(targetPage);
      setCurrentPage(nextPage);
      const surahsOnNext = getSurahsOnPage(nextPage, surahs);
      if (surahsOnNext.length > 0) {
        setActiveSurahNumber((prev) =>
          prev && surahsOnNext.some((s) => s.number === prev)
            ? prev
            : surahsOnNext[0].number
        );
      }
    },
    [surahs]
  );

  const goToSurah = useCallback(
    (surahNumber: number) => {
      const target = surahs.find((s) => s.number === surahNumber);
      if (!target) return;
      setActiveSurahNumber(target.number);
      setCurrentPage(clampMushafPage(target.startPage));
    },
    [surahs]
  );

  return (
    <div dir="rtl" className="mx-auto w-full max-w-4xl space-y-4 p-3">
      {/* شريط التحكم بالصفحات والسور */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-3 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage <= 1}
            className="rounded-lg bg-stone-100 px-3 py-1.5 text-sm font-medium text-stone-800 hover:bg-stone-200 disabled:opacity-40"
          >
            السابقة
          </button>
          <button
            type="button"
            onClick={() => goToPage(currentPage + 1)}
            disabled={currentPage >= TOTAL_MUSHAF_PAGES}
            className="rounded-lg bg-stone-100 px-3 py-1.5 text-sm font-medium text-stone-800 hover:bg-stone-200 disabled:opacity-40"
          >
            التالية
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="surah-jump" className="text-sm font-medium text-stone-700">
            انتقال إلى سورة:
          </label>
          <select
            id="surah-jump"
            value={activeSurahNumber ?? ""}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (val) goToSurah(val);
            }}
            className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900"
          >
            <option value="" disabled>
              اختر سورة
            </option>
            {surahs.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.nameArabic} (صـ {s.startPage})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="page-jump" className="text-sm font-medium text-stone-700">
            صفحة:
          </label>
          <input
            id="page-jump"
            type="number"
            min={1}
            max={TOTAL_MUSHAF_PAGES}
            value={currentPage}
            onChange={(e) => goToPage(Number(e.target.value))}
            className="w-20 rounded-lg border border-stone-300 px-2 py-1 text-center text-sm"
          />
        </div>
      </div>

      {/* عرض الصفحة كاملة بكافة السور الموجودة فيها */}
      <MushafImagePage
        pageNumber={currentPage}
        surahs={surahs}
        verses={versesByPage[currentPage]}
        imageUrl={imagesByPage[currentPage]}
        activeSurahNumber={activeSurahNumber}
        highlightActiveSurah={Boolean(activeSurahNumber)}
        onSelectSurah={(surahNum) => setActiveSurahNumber(surahNum)}
      />
    </div>
  );
};