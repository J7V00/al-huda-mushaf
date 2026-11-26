import { AyahData, MushafPageData, SearchHit, SurahMeta } from '../types/quran';
import { normalizeArabic, tokenizeUthmaniAyah } from '../utils/arabicMatching';
import {
  getAllCachedPages,
  getCachedPage,
  getCachedSurahs,
  getCachedSurahStartPage,
  getCachedTafsir,
  setCachedPage,
  setCachedSurahs,
  setCachedSurahStartPage,
  setCachedTafsir,
} from './offlineDb';

const ALQURAN_BASE = 'https://api.alquran.cloud/v1';
const QURAN_COM_BASE = 'https://api.quran.com/api/v4';
const MP3QURAN_TIMING_API = 'https://www.mp3quran.net/api/v3/ayat_timing';

interface RawApiAyah {
  number: number;
  text: string;
  numberInSurah: number;
  juz: number;
  page: number;
  hizbQuarter: number;
  surah: {
    number: number;
    name: string;
    englishName: string;
    englishNameTranslation: string;
    revelationType: string;
    numberOfAyahs: number;
  };
}

function stripLeadingBismillahIfNeeded(
  text: string,
  surahNumber: number,
  numberInSurah: number
): string {
  if (surahNumber === 1 || surahNumber === 9 || numberInSurah !== 1) {
    return text.trim();
  }
  const tokens = text.trim().split(/\s+/);
  if (tokens.length > 4) {
    const firstFourNorm = normalizeArabic(tokens.slice(0, 4).join(' '));
    if (firstFourNorm === 'بسم الله الرحمن الرحيم') {
      return tokens.slice(4).join(' ').trim();
    }
  }
  return text.trim();
}

export async function fetchAllSurahs(): Promise<SurahMeta[]> {
  const cached = await getCachedSurahs();
  if (cached && cached.length === 114) {
    return cached;
  }

  const res = await fetch(`${ALQURAN_BASE}/surah`);
  if (!res.ok) {
    throw new Error('Unable to load Surah directory. Check your connection.');
  }
  const json = (await res.json()) as { data?: SurahMeta[] };
  if (!json.data || !Array.isArray(json.data)) {
    throw new Error('Unexpected response from Quran Surah API.');
  }
  await setCachedSurahs(json.data);
  return json.data;
}

export async function fetchMushafPage(pageNumber: number): Promise<MushafPageData> {
  const safePage = Math.max(1, Math.min(604, pageNumber));
  const cached = await getCachedPage(safePage);
  if (cached && cached.ayahs.length > 0) {
    // التأكد من ترتيب الآيات حسب السورة ورقم الآية لعدم حدوث أي تداخل في الصفحات المشتركة
    const sortedCachedAyahs = [...cached.ayahs].sort((a, b) =>
      a.surahNumber !== b.surahNumber
        ? a.surahNumber - b.surahNumber
        : a.numberInSurah - b.numberInSurah
    );
    return {
      ...cached,
      ayahs: sortedCachedAyahs,
    };
  }

  const [uthmaniRes, enRes, muyassarRes] = await Promise.allSettled([
    fetch(`${ALQURAN_BASE}/page/${safePage}/quran-uthmani`).then((r) => {
      if (!r.ok) throw new Error('Failed to load Mushaf page text');
      return r.json() as Promise<{ data: { ayahs: RawApiAyah[] } }>;
    }),
    fetch(`${ALQURAN_BASE}/page/${safePage}/en.sahih`).then((r) =>
      r.ok ? (r.json() as Promise<{ data: { ayahs: RawApiAyah[] } }>) : null
    ),
    fetch(`${ALQURAN_BASE}/page/${safePage}/ar.muyassar`).then((r) =>
      r.ok ? (r.json() as Promise<{ data: { ayahs: RawApiAyah[] } }>) : null
    ),
  ]);

  if (uthmaniRes.status === 'rejected' || !uthmaniRes.value?.data?.ayahs) {
    throw new Error(`Could not load page ${safePage}. Please check internet access or download pages for offline reading.`);
  }

  const uthmaniAyahs = [...uthmaniRes.value.data.ayahs].sort((a, b) =>
    a.surah.number !== b.surah.number
      ? a.surah.number - b.surah.number
      : a.numberInSurah - b.numberInSurah
  );
  const enAyahs = enRes.status === 'fulfilled' ? enRes.value?.data?.ayahs ?? [] : [];
  const muyassarAyahs =
    muyassarRes.status === 'fulfilled' ? muyassarRes.value?.data?.ayahs ?? [] : [];

  const enMap = new Map<number, string>();
  for (const a of enAyahs) enMap.set(a.number, a.text);

  const muyassarMap = new Map<number, string>();
  for (const a of muyassarAyahs) muyassarMap.set(a.number, a.text);

  let wordCursor = 0;
  const ayahs: AyahData[] = uthmaniAyahs.map((raw) => {
    const cleanUthmani = stripLeadingBismillahIfNeeded(
      raw.text,
      raw.surah.number,
      raw.numberInSurah
    );
    const { words, nextGlobalIndex } = tokenizeUthmaniAyah(
      cleanUthmani,
      raw.surah.number,
      raw.numberInSurah,
      wordCursor
    );
    wordCursor = nextGlobalIndex;

    if (raw.numberInSurah === 1) {
      void setCachedSurahStartPage(raw.surah.number, safePage);
    }

    return {
      number: raw.number,
      numberInSurah: raw.numberInSurah,
      surahNumber: raw.surah.number,
      surahName: raw.surah.name,
      surahEnglishName: raw.surah.englishName,
      juz: raw.juz,
      hizbQuarter: raw.hizbQuarter,
      page: raw.page,
      textUthmani: cleanUthmani,
      translationEn: enMap.get(raw.number) ?? '',
      tafsirMuyassar: muyassarMap.get(raw.number) ?? '',
      words,
    };
  });

  const first = ayahs[0];
  const pageData: MushafPageData = {
    pageNumber: safePage,
    juzNumber: first?.juz ?? 1,
    hizbQuarter: first?.hizbQuarter ?? 1,
    ayahs,
    fetchedAt: Date.now(),
  };

  await setCachedPage(pageData);
  return pageData;
}

export async function fetchAyahLocationPage(
  surahNumber: number,
  ayahNumber = 1
): Promise<number> {
  if (ayahNumber === 1) {
    const cachedStart = await getCachedSurahStartPage(surahNumber);
    if (cachedStart) return cachedStart;
  }

  const res = await fetch(`${ALQURAN_BASE}/ayah/${surahNumber}:${ayahNumber}/quran-uthmani`);
  if (!res.ok) {
    throw new Error(`Unable to locate Surah ${surahNumber}, Ayah ${ayahNumber}.`);
  }
  const json = (await res.json()) as { data?: { page?: number } };
  const page = json.data?.page ?? 1;
  if (ayahNumber === 1) {
    await setCachedSurahStartPage(surahNumber, page);
  }
  return page;
}

function stripHtmlCleanly(html: string): string {
  return html
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function fetchTafsirByResource(
  resourceId: 14 | 16 | 91 | 169,
  surahNumber: number,
  ayahNumber: number
): Promise<string> {
  const cacheKey = `tafsir:${resourceId}:${surahNumber}:${ayahNumber}`;
  const cached = await getCachedTafsir(cacheKey);
  if (cached) return cached;

  const res = await fetch(
    `${QURAN_COM_BASE}/tafsirs/${resourceId}/by_ayah/${surahNumber}:${ayahNumber}`
  );
  if (!res.ok) {
    throw new Error('تعذر تحميل التفسير في الوقت الحالي.');
  }
  const json = (await res.json()) as { tafsir?: { text?: string } };
  const rawHtml = json.tafsir?.text ?? '';
  const cleaned = stripHtmlCleanly(rawHtml);
  if (cleaned) {
    await setCachedTafsir(cacheKey, cleaned);
  }
  return cleaned || 'التفسير غير متوفر لهذه الآية.';
}

export async function fetchIbnKathirTafsir(
  surahNumber: number,
  ayahNumber: number
): Promise<string> {
  return fetchTafsirByResource(169, surahNumber, ayahNumber);
}

export interface SurahAyahTiming {
  ayah: number;
  startSec?: number;
  endSec?: number;
  startFrac: number;
  endFrac: number;
}

const surahTimingsClientCache = new Map<string, SurahAyahTiming[]>();

export async function fetchSurahAyahTimings(
  surahNumber: number,
  mp3quranServer?: string,
  mp3quranReadId?: number
): Promise<SurahAyahTiming[]> {
  const key = `${mp3quranReadId ?? mp3quranServer ?? 'est'}:${surahNumber}`;
  const cached = surahTimingsClientCache.get(key);
  if (cached) return cached;

  if (mp3quranReadId) {
    try {
      const officialRes = await fetch(
        `${MP3QURAN_TIMING_API}?surah=${surahNumber}&read=${mp3quranReadId}`
      );
      if (officialRes.ok) {
        const rows = (await officialRes.json()) as Array<{
          ayah: number;
          start_time: number;
          end_time: number;
        }>;
        if (Array.isArray(rows) && rows.length > 0) {
          const validRows = rows
            .filter((r) => Number(r.ayah) >= 1 && Number(r.end_time) > Number(r.start_time))
            .sort((a, b) => Number(a.ayah) - Number(b.ayah));

          if (validRows.length > 0) {
            const totalDurationSec = Number(validRows[validRows.length - 1].end_time) / 1000;
            const mapped: SurahAyahTiming[] = validRows.map((r) => {
              const startSec = Number(r.start_time) / 1000;
              const endSec = Number(r.end_time) / 1000;
              return {
                ayah: Number(r.ayah),
                startSec,
                endSec,
                startFrac: totalDurationSec > 0 ? Math.max(0, startSec / totalDurationSec) : 0,
                endFrac: totalDurationSec > 0 ? Math.min(1, endSec / totalDurationSec) : 1,
              };
            });
            surahTimingsClientCache.set(key, mapped);
            return mapped;
          }
        }
      }
    } catch {
      // Try backend endpoint next
    }
  }

  if (mp3quranServer) {
    try {
      const qs = new URLSearchParams({
        surah: String(surahNumber),
        mp3Server: mp3quranServer,
      });
      if (mp3quranReadId) qs.set('readId', String(mp3quranReadId));

      const res = await fetch(`/api/audio/surah-timings?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          durationSec?: number;
          timings?: Array<{ ayah: number; startSec: number; endSec: number }>;
        };
        if (data.timings && data.timings.length > 0 && (data.durationSec ?? 0) > 0) {
          const dur = data.durationSec!;
          const mapped: SurahAyahTiming[] = data.timings.map((t) => ({
            ayah: t.ayah,
            startSec: t.startSec,
            endSec: t.endSec,
            startFrac: Math.max(0, t.startSec / dur),
            endFrac: Math.min(1, t.endSec / dur),
          }));
          surahTimingsClientCache.set(key, mapped);
          return mapped;
        }
      }
    } catch {
      // Fallback below
    }
  }

  const fallback = await fetchSurahAyahWeights(surahNumber);
  const mappedFallback: SurahAyahTiming[] = fallback.map((w, idx) => ({
    ayah: idx + 1,
    startFrac: w.startFrac,
    endFrac: w.endFrac,
  }));
  surahTimingsClientCache.set(key, mappedFallback);
  return mappedFallback;
}

const surahWeightsCache = new Map<number, Array<{ startFrac: number; endFrac: number }>>();

export async function fetchSurahAyahWeights(
  surahNumber: number
): Promise<Array<{ startFrac: number; endFrac: number }>> {
  const cached = surahWeightsCache.get(surahNumber);
  if (cached) return cached;

  try {
    const res = await fetch(`${ALQURAN_BASE}/surah/${surahNumber}/quran-simple-clean`);
    if (!res.ok) throw new Error('Failed to fetch surah ayahs');
    const json = (await res.json()) as {
      data?: { ayahs?: Array<{ numberInSurah: number; text: string }> };
    };
    const ayahs = json.data?.ayahs ?? [];
    if (ayahs.length === 0) return [];

    const hasBismillahLead = surahNumber !== 1 && surahNumber !== 9;
    const bismillahLead = hasBismillahLead ? 38 : 0;
    const weights = ayahs.map((a) => Math.max(12, a.text.length + 14));
    const total = bismillahLead + weights.reduce((acc, w) => acc + w, 0);
    let acc = bismillahLead;
    const ranges = weights.map((w) => {
      const startFrac = acc / total;
      acc += w;
      const endFrac = acc / total;
      return { startFrac, endFrac };
    });
    surahWeightsCache.set(surahNumber, ranges);
    return ranges;
  } catch {
    return [];
  }
}

export async function searchQuranText(rawQuery: string): Promise<SearchHit[]> {
  const trimmed = rawQuery.trim();
  if (!trimmed || trimmed.length < 2) return [];

  const isArabic = /[\u0600-\u06FF]/.test(trimmed);
  const queryTerm = isArabic ? normalizeArabic(trimmed) : trimmed;
  const edition = isArabic ? 'quran-simple-clean' : 'en.sahih';

  try {
    const res = await fetch(
      `${ALQURAN_BASE}/search/${encodeURIComponent(queryTerm)}/all/${edition}`
    );
    if (res.ok) {
      const json = (await res.json()) as {
        data?: {
          matches?: Array<{
            numberInSurah: number;
            text: string;
            surah: { number: number; name: string; englishName: string };
          }>;
        };
      };
      const matches = json.data?.matches ?? [];
      if (matches.length > 0) {
        return matches.slice(0, 40).map((m) => ({
          surahNumber: m.surah.number,
          ayahNumber: m.numberInSurah,
          surahName: m.surah.name,
          surahEnglishName: m.surah.englishName,
          text: m.text,
        }));
      }
    }
  } catch {
    // Fall back to offline cached search below
  }

  const cachedPages = await getAllCachedPages();
  const hits: SearchHit[] = [];
  const lowerQuery = trimmed.toLowerCase();

  for (const page of cachedPages) {
    for (const ayah of page.ayahs) {
      const target = isArabic
        ? normalizeArabic(ayah.textUthmani)
        : ayah.translationEn.toLowerCase();
      if (target.includes(isArabic ? queryTerm : lowerQuery)) {
        hits.push({
          surahNumber: ayah.surahNumber,
          ayahNumber: ayah.numberInSurah,
          surahName: ayah.surahName,
          surahEnglishName: ayah.surahEnglishName,
          text: isArabic ? ayah.textUthmani : ayah.translationEn,
          page: ayah.page,
        });
      }
      if (hits.length >= 40) return hits;
    }
  }

  return hits;
}

export async function downloadPagesBatch(
  fromPage: number,
  toPage: number,
  onProgress: (done: number, total: number) => void,
  signal?: AbortSignal
): Promise<number> {
  const start = Math.max(1, fromPage);
  const end = Math.min(604, toPage);
  const total = end - start + 1;
  let completed = 0;

  for (let p = start; p <= end; p++) {
    if (signal?.aborted) break;
    await fetchMushafPage(p);
    completed += 1;
    onProgress(completed, total);
  }

  return completed;
}

export interface PageLineToken {
  surahNumber: number;
  ayahNumber: number;
  wordIndexInAyah: number;
  charType: 'word' | 'end';
  text: string;
}

export interface PageLineLayout {
  lineNumber: number;
  tokens: PageLineToken[];
}

export interface MushafPageLayoutData {
  page: number;
  lines: PageLineLayout[];
}

const mushafPageLayoutClientCache = new Map<number, MushafPageLayoutData>();

/**
 * بناء تخطيط أسطر احتياطي من آيات الصفحة يضمن شمول جميع السور المشتركة في الصفحة
 */
export function buildFallbackPageLayout(
  pageNumber: number,
  ayahs: AyahData[]
): MushafPageLayoutData {
  const lines: PageLineLayout[] = [];
  let currentLine = 1;
  let currentTokens: PageLineToken[] = [];
  let currentChars = 0;
  const maxCharsPerLine = pageNumber <= 2 ? 32 : 44;

  for (let i = 0; i < ayahs.length; i++) {
    const ayah = ayahs[i];
    // إذا بدأت سورة جديدة في منتصف الصفحة، ابدأ سطراً جديداً لها
    if (ayah.numberInSurah === 1 && currentTokens.length > 0) {
      lines.push({ lineNumber: currentLine++, tokens: currentTokens });
      currentTokens = [];
      currentChars = 0;
    }

    let wordIdx = 0;
    for (const w of ayah.words) {
      const len = w.text.length + 1;
      if (currentChars + len > maxCharsPerLine && currentTokens.length > 0) {
        lines.push({ lineNumber: currentLine++, tokens: currentTokens });
        currentTokens = [];
        currentChars = 0;
      }
      currentTokens.push({
        surahNumber: ayah.surahNumber,
        ayahNumber: ayah.numberInSurah,
        wordIndexInAyah: w.isWaqfSign ? -1 : wordIdx++,
        charType: 'word',
        text: w.text,
      });
      currentChars += len;
    }

    currentTokens.push({
      surahNumber: ayah.surahNumber,
      ayahNumber: ayah.numberInSurah,
      wordIndexInAyah: -1,
      charType: 'end',
      text: String(ayah.numberInSurah),
    });
    currentChars += 3;
  }

  if (currentTokens.length > 0) {
    lines.push({ lineNumber: currentLine, tokens: currentTokens });
  }

  return { page: pageNumber, lines };
}

export async function fetchMushafPageLayout(
  pageNumber: number,
  fallbackAyahs?: AyahData[]
): Promise<MushafPageLayoutData> {
  const safePage = Math.max(1, Math.min(604, Math.floor(pageNumber)));
  const hit = mushafPageLayoutClientCache.get(safePage);
  if (hit) return hit;

  try {
    const res = await fetch(`/api/mushaf-page-layout/${safePage}`);
    if (res.ok) {
      const data = (await res.json()) as MushafPageLayoutData;
      // تحقق أن التخطيط القادم من السيرفر يغطي جميع السور الموجودة في الصفحة (مثل 112 و113 و114 في صفحة 604)
      if (data && Array.isArray(data.lines) && data.lines.length > 0) {
        if (fallbackAyahs && fallbackAyahs.length > 0) {
          const expectedSurahs = new Set(fallbackAyahs.map((a) => a.surahNumber));
          const layoutSurahs = new Set<number>();
          for (const l of data.lines) {
            for (const t of l.tokens) layoutSurahs.add(t.surahNumber);
          }
          const coversAllSurahs = Array.from(expectedSurahs).every((s) =>
            layoutSurahs.has(s)
          );
          if (coversAllSurahs) {
            mushafPageLayoutClientCache.set(safePage, data);
            return data;
          }
        } else {
          mushafPageLayoutClientCache.set(safePage, data);
          return data;
        }
      }
    }
  } catch {
    // الانتقال إلى التخطيط الاحتياطي المولّد من آيات الصفحة
  }

  if (fallbackAyahs && fallbackAyahs.length > 0) {
    const generated = buildFallbackPageLayout(safePage, fallbackAyahs);
    mushafPageLayoutClientCache.set(safePage, generated);
    return generated;
  }

  throw new Error(`Unable to load layout for page ${safePage}.`);
}