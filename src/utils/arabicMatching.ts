import { WordToken } from '../types/quran';

// Unicode ranges for Arabic Tashkeel, small Quranic annotation marks, and end-of-ayah symbols
const TASHKEEL_REGEX = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/g;
const WAQF_ONLY_REGEX = /^[\u06D6-\u06ED\u06DD\u06DE\u06E9]+$/;

export function stripTashkeel(input: string): string {
  return input.replace(TASHKEEL_REGEX, '');
}

/**
 * Detects Lafz al-Jalalah (الله / لله / بالله / تالله / والله / فالله / اللهم)
 * cleanly without false positives on unrelated words.
 */
export function isLafzAlJalalah(rawToken: string): boolean {
  const stripped = stripTashkeel(rawToken)
    .replace(/\u0640/g, '')
    .replace(/[\u06DD\u06DE\u06E9]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .trim();
  return /^(و|ف|ب|ت|ك|أ|ول|فل|بل|تل|اب|ال)?ا?لله(م)?$|^(و|ف)?لله$/.test(stripped);
}

const DIVINE_HUWA_NEXT_TRIGGERS = new Set([
  'الله',
  'الرحمن',
  'الرحيم',
  'العزيز',
  'الغفور',
  'الحكيم',
  'العليم',
  'السميع',
  'البصير',
  'اللطيف',
  'الخبير',
  'القدير',
  'القادر',
  'المقتدر',
  'الحي',
  'القيوم',
  'العلي',
  'العظيم',
  'الكبير',
  'المتعال',
  'الواحد',
  'الاحد',
  'الصمد',
  'الاول',
  'الاخر',
  'الظاهر',
  'الباطن',
  'التواب',
  'العفو',
  'الرءوف',
  'الودود',
  'المجيد',
  'الشهيد',
  'الوكيل',
  'القوي',
  'المتين',
  'الحميد',
  'المبدئ',
  'المعيد',
  'المحيي',
  'المميت',
  'الغني',
  'المغني',
  'القاهر',
  'الحق',
  'المبين',
  'النور',
  'الهادي',
  'البديع',
  'الباقي',
  'الوارث',
  'الرشيد',
  'الصبور',
  'الفتاح',
  'الرزاق',
  'الخلاق',
  'الخالق',
  'البارئ',
  'المصور',
  'الغفار',
  'الوهاب',
  'الولي',
  'المولى',
  'النصير',
  'الحسيب',
  'الرقيب',
  'المجيب',
  'الواسع',
  'البر',
  'ذو',
  'رب',
  'ربي',
  'ربك',
  'ربكم',
  'ربنا',
  'ربهم',
  'خير',
  'اهون',
  'اقرب',
  'اعلم',
  'احكم',
  'ارحم',
  'على',
  'بكل',
  'معكم',
  'فوق',
  'يحيي',
  'يميت',
  'يغفر',
  'يرزق',
  'يعلم',
  'يبسط',
  'يقضي',
  'يتولى',
  'يكفي',
  'يهدي',
]);

const DIVINE_HUWA_NON_TRIGGERS = new Set([
  'حسير',
  'ظالم',
  'كافر',
  'مؤمن',
  'ملوم',
  'مليم',
  'مكروب',
  'كظيم',
  'خاسر',
  'حزين',
  'نائم',
  'عدو',
  'شيطان',
  'ضال',
  'غافل',
  'مهتدي',
  'فرح',
  'يائس',
]);

export interface DivineWordMatch {
  isDivine: boolean;
  splitWawPrefix: boolean;
}

/**
 * Matches Mushaf Al-Jalalah red-ink words:
 * - Allah (الله / لله / بالله / تالله / والله / فالله / اللهم)
 * - Al-Rahman (الرحمن / والرحمن / للرحمن)
 * - Divine Rabb forms (رب / ربي / ربك / ربهم / بربهم / ربكم / ربنا / ربه)
 * - Divine pronoun Huwa (هو / وهو) ONLY when contextually referring to Allah,
 *   keeping the leading Waw (وَ) black as printed in Mushaf Al-Jalalah.
 */
export function isDivineNameOrReference(words: WordToken[], wordIdx: number): DivineWordMatch {
  const token = words[wordIdx];
  if (!token || token.isWaqfSign) {
    return { isDivine: false, splitWawPrefix: false };
  }

  if (isLafzAlJalalah(token.text)) {
    return { isDivine: true, splitWawPrefix: false };
  }

  const stripped = stripTashkeel(token.text)
    .replace(/\u0640/g, '')
    .replace(/[\u06DD\u06DE\u06E9]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .trim();

  if (/^(و|ف|ب|ل)?الرحم(ن|ان)$/.test(stripped)) {
    return { isDivine: true, splitWawPrefix: false };
  }

  if (/^(و|ف|ب|ل|ك)?رب(ي|ك|كم|كما|هم|هما|هن|نا|ه)?$/.test(stripped)) {
    return { isDivine: true, splitWawPrefix: false };
  }

  if (stripped === 'هو' || stripped === 'وهو') {
    const hasWaw = stripped === 'وهو';
    const nextWords: string[] = [];
    for (let i = wordIdx + 1; i < words.length && nextWords.length < 5; i++) {
      if (!words[i].isWaqfSign && words[i].normalized) {
        nextWords.push(words[i].normalized);
      }
    }
    const prevWords: string[] = [];
    for (let i = wordIdx - 1; i >= 0 && prevWords.length < 3; i--) {
      if (!words[i].isWaqfSign && words[i].normalized) {
        prevWords.unshift(words[i].normalized);
      }
    }

    const prev1 = prevWords[prevWords.length - 1] ?? '';
    const next1 = nextWords[0] ?? '';
    const next2 = nextWords[1] ?? '';
    const next3 = nextWords[2] ?? '';
    const next4 = nextWords[3] ?? '';

    if (DIVINE_HUWA_NON_TRIGGERS.has(next1)) {
      return { isDivine: false, splitWawPrefix: false };
    }

    // Preceding "لا إله إلا هو" / "إله إلا هو"
    if (prev1 === 'الا' && prevWords.includes('اله')) {
      return { isDivine: true, splitWawPrefix: hasWaw };
    }

    // "على كل شيء قدير" / "بكل شيء عليم"
    if (
      (next1 === 'علي' && next2 === 'كل' && next4 === 'قدير') ||
      (next1 === 'بكل' && next2 === 'شيء' && (next3 === 'عليم' || next3 === 'قدير' || next3 === 'محيط'))
    ) {
      return { isDivine: true, splitWawPrefix: hasWaw };
    }

    // "هو الذي خلق/جعل/أنشأكم/ذرأكم/أنزل..."
    if (next1 === 'الذي') {
      const divineCreationVerbs = new Set([
        'خلق',
        'خلقكم',
        'جعل',
        'انزل',
        'ارسل',
        'انشاكم',
        'ذراكم',
        'يسيركم',
        'يصلي',
        'ينزل',
        'يقبل',
        'يحيي',
        'يميت',
        'يكشف',
        'فطر',
        'بدا',
        'مد',
        'سخر',
        'اخرج',
        'فتق',
      ]);
      if (nextWords.some((w) => divineCreationVerbs.has(w))) {
        return { isDivine: true, splitWawPrefix: hasWaw };
      }
    }

    if (DIVINE_HUWA_NEXT_TRIGGERS.has(next1)) {
      return { isDivine: true, splitWawPrefix: hasWaw };
    }
  }

  return { isDivine: false, splitWawPrefix: false };
}

/**
 * Normalizes Uthmani and Imla'ei Arabic into a canonical phonetic-consonantal form
 * for resilient speech-to-text alignment and diacritic-insensitive search.
 */
export function normalizeArabic(input: string): string {
  let text = stripTashkeel(input);
  // Remove tatweel and non-letter Quranic ornaments
  text = text.replace(/\u0640/g, '');
  text = text.replace(/[\u06DD\u06DE\u06E9]/g, '');
  // Normalize Alef forms (أ إ آ ٱ -> ا)
  text = text.replace(/[أإآٱ]/g, 'ا');
  // Normalize Alef Maksura -> Yeh
  text = text.replace(/ى/g, 'ي');
  // Normalize Teh Marbuta -> Heh
  text = text.replace(/ة/g, 'ه');
  // Normalize Hamza carriers (ؤ -> و, ئ -> ي)
  text = text.replace(/ؤ/g, 'و');
  text = text.replace(/ئ/g, 'ي');
  // Remove any remaining punctuation/whitespace
  text = text.replace(/[^\u0621-\u064A0-9\s]/g, '').trim();
  // Collapse small dagger-alef orthographic omissions common between Uthmani & STT:
  // e.g., الرحمن vs الرحمان, ذلك vs ذالك, هذا vs هاذا, الله vs اللة
  text = text.replace(/الرحمان/g, 'الرحمن');
  text = text.replace(/السموات/g, 'السماوات');
  text = text.replace(/الصلوه/g, 'الصلاه');
  text = text.replace(/الزكوه/g, 'الزكاه');
  text = text.replace(/الحيوه/g, 'الحياه');
  return text;
}

export function isWaqfSymbol(token: string): boolean {
  const cleaned = token.trim();
  if (!cleaned) return true;
  if (WAQF_ONLY_REGEX.test(cleaned)) return true;
  return normalizeArabic(cleaned).length === 0;
}

export function tokenizeUthmaniAyah(
  text: string,
  surahNumber: number,
  ayahNumber: number,
  startGlobalIndex: number
): { words: WordToken[]; nextGlobalIndex: number } {
  const rawParts = text.trim().split(/\s+/).filter(Boolean);
  const words: WordToken[] = [];
  let globalIdx = startGlobalIndex;

  rawParts.forEach((raw, idx) => {
    const waqf = isWaqfSymbol(raw);
    const normalized = normalizeArabic(raw);
    words.push({
      id: `${surahNumber}:${ayahNumber}:${idx}`,
      surahNumber,
      ayahNumber,
      wordIndexInAyah: idx,
      globalIndex: waqf ? -1 : globalIdx,
      text: raw,
      normalized,
      isWaqfSign: waqf,
    });
    if (!waqf) {
      globalIdx += 1;
    }
  });

  return { words, nextGlobalIndex: globalIdx };
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

export function arabicWordSimilarity(spokenRaw: string, expectedNormalized: string): number {
  const spoken = normalizeArabic(spokenRaw);
  const expected = expectedNormalized;
  if (!spoken || !expected) return 0;
  if (spoken === expected) return 1;

  // Handle common Uthmani Alef-omission in speech-to-text (e.g., مالك vs ملك, كتاب vs كتب)
  const spokenNoAlef = spoken.replace(/ا/g, '');
  const expectedNoAlef = expected.replace(/ا/g, '');
  if (spokenNoAlef.length >= 2 && spokenNoAlef === expectedNoAlef) {
    return 0.92;
  }

  const dist = levenshteinDistance(spoken, expected);
  const maxLen = Math.max(spoken.length, expected.length);
  return Math.max(0, 1 - dist / maxLen);
}

export interface AlignmentResult {
  newCursorIndex: number;
  matchedIndices: number[];
  mistakeIndices: number[];
  didAdvance: boolean;
  detectedMismatch: boolean;
}

/**
 * Aligns newly spoken Arabic words against the expected sequence of playable words
 * starting from `cursorIndex`, supporting lookahead for skipped words and merged tokens.
 */
export function alignSpokenWords(
  spokenWordsRaw: string[],
  expectedWords: WordToken[],
  cursorIndex: number,
  strictThreshold = 0.62
): AlignmentResult {
  let cursor = cursorIndex;
  const matchedIndices: number[] = [];
  const mistakeIndices: number[] = [];
  let detectedMismatch = false;

  for (const rawSpoken of spokenWordsRaw) {
    const spokenNorm = normalizeArabic(rawSpoken);
    if (!spokenNorm || cursor >= expectedWords.length) continue;

    // 1. Check immediate expected word
    const current = expectedWords[cursor];
    const directScore = arabicWordSimilarity(spokenNorm, current.normalized);

    if (directScore >= strictThreshold) {
      matchedIndices.push(current.globalIndex);
      cursor += 1;
      continue;
    }

    // 2. Check combined 2-word merge (e.g. "ياأيها" spoken as one token vs "يا أيها")
    if (cursor + 1 < expectedWords.length) {
      const mergedExpected = current.normalized + expectedWords[cursor + 1].normalized;
      const mergedScore = arabicWordSimilarity(spokenNorm, mergedExpected);
      if (mergedScore >= strictThreshold) {
        matchedIndices.push(current.globalIndex, expectedWords[cursor + 1].globalIndex);
        cursor += 2;
        continue;
      }
    }

    // 3. Lookahead up to 3 words ahead to detect if user skipped a word
    let lookaheadMatched = -1;
    const maxLookahead = Math.min(expectedWords.length - 1, cursor + 3);
    for (let probe = cursor + 1; probe <= maxLookahead; probe++) {
      const score = arabicWordSimilarity(spokenNorm, expectedWords[probe].normalized);
      if (score >= 0.72) {
        lookaheadMatched = probe;
        break;
      }
    }

    if (lookaheadMatched !== -1) {
      for (let skipped = cursor; skipped < lookaheadMatched; skipped++) {
        mistakeIndices.push(expectedWords[skipped].globalIndex);
      }
      matchedIndices.push(expectedWords[lookaheadMatched].globalIndex);
      detectedMismatch = true;
      cursor = lookaheadMatched + 1;
    } else if (spokenNorm.length >= 2) {
      // Spoken word didn't match cursor or lookahead — flag potential pronunciation mistake
      detectedMismatch = true;
    }
  }

  return {
    newCursorIndex: cursor,
    matchedIndices,
    mistakeIndices,
    didAdvance: cursor > cursorIndex,
    detectedMismatch,
  };
}
