import express from 'express';
import { execFile } from 'child_process';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

const execFileAsync = promisify(execFile);

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '15mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Transcribe Arabic Quran recitation audio using Gemini audio transcription
app.post('/api/ai/transcribe-recitation', async (req, res) => {
  try {
    const { audioBase64, mimeType, expectedContext } = req.body as {
      audioBase64?: string;
      mimeType?: string;
      expectedContext?: string;
    };

    if (!audioBase64 || !mimeType) {
      res.status(400).json({ error: 'Missing audioBase64 or mimeType.' });
      return;
    }

    const ai = getGeminiClient();
    const prompt = expectedContext
      ? `Transcribe this Arabic Holy Quran recitation verbatim in standard Arabic script. Context hint (expected passage): ${expectedContext}. Return ONLY the transcribed Arabic words spoken in the audio, without commentary.`
      : 'Transcribe this Arabic Holy Quran recitation verbatim in standard Arabic script. Return ONLY the transcribed Arabic words spoken in the audio, without commentary or punctuation.';

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: audioBase64,
            },
          },
          { text: prompt },
        ],
      },
    });

    res.json({
      transcript: (response.text ?? '').trim(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to transcribe recitation audio.';
    console.error('Transcription error:', message);
    res.status(500).json({ error: message });
  }
});

// Identify Surah & Ayah from spoken audio or Arabic transcript (Voice Search)
app.post('/api/ai/voice-search', async (req, res) => {
  try {
    const { audioBase64, mimeType, transcriptText } = req.body as {
      audioBase64?: string;
      mimeType?: string;
      transcriptText?: string;
    };

    if (!audioBase64 && !transcriptText) {
      res.status(400).json({ error: 'Provide either audioBase64 or transcriptText.' });
      return;
    }

    const ai = getGeminiClient();
    let spokenArabic = (transcriptText ?? '').trim();

    if (audioBase64 && mimeType) {
      const transcribeRes = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: 'Transcribe the recited Arabic Quranic words accurately in Arabic script. Return ONLY the Arabic words.',
            },
          ],
        },
      });
      spokenArabic = (transcribeRes.text ?? '').trim();
    }

    if (!spokenArabic) {
      res.status(422).json({ error: 'No Arabic speech was detected in the recording.' });
      return;
    }

    const identifyRes = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Identify the exact Surah and Ayah in the Holy Quran that matches or contains this recited Arabic phrase: "${spokenArabic}". Return the top up to 3 most likely matches.`,
      config: {
        systemInstruction:
          'You are a precise Quranic verse locator. Given a short Arabic recitation snippet (possibly with minor transcription variation), identify the exact Surah number (1-114) and Ayah number.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transcript: { type: Type.STRING },
            matches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  surahNumber: { type: Type.INTEGER },
                  ayahNumber: { type: Type.INTEGER },
                  surahName: { type: Type.STRING },
                  arabicSnippet: { type: Type.STRING },
                  confidence: { type: Type.NUMBER },
                },
                required: ['surahNumber', 'ayahNumber', 'surahName', 'arabicSnippet', 'confidence'],
              },
            },
          },
          required: ['transcript', 'matches'],
        },
      },
    });

    const parsed = JSON.parse((identifyRes.text ?? '{}').trim());
    res.json({
      transcript: parsed.transcript || spokenArabic,
      matches: Array.isArray(parsed.matches) ? parsed.matches : [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Voice search failed.';
    console.error('Voice search error:', message);
    res.status(500).json({ error: message });
  }
});

// Subtle Arabic word pronunciation hint via Gemini TTS for Hifz mode
app.post('/api/ai/hint-tts', async (req, res) => {
  try {
    const { arabicWord } = req.body as { arabicWord?: string };
    if (!arabicWord) {
      res.status(400).json({ error: 'Missing arabicWord.' });
      return;
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: arabicWord,
              speechMetadata: {
                style: 'Calm, gentle, clear Arabic Quranic word hint',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Charon' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(500).json({ error: 'No audio returned from TTS.' });
      return;
    }
    res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Hint TTS failed.';
    console.error('Hint TTS error:', message);
    res.status(500).json({ error: message });
  }
});

interface AyahTimingSpan {
  ayah: number;
  startSec: number;
  endSec: number;
}

const surahTimingCache = new Map<
  string,
  { durationSec: number; source: 'official' | 'acoustic' | 'estimated'; timings: AyahTimingSpan[] }
>();

function parseFfmpegSilenceOutput(stderr: string): {
  durationSec: number;
  gaps: Array<{ start: number; end: number; mid: number; dur: number }>;
} {
  let durationSec = 0;
  const durMatch = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (durMatch) {
    durationSec =
      Number(durMatch[1]) * 3600 + Number(durMatch[2]) * 60 + Number(durMatch[3]);
  }

  const gaps: Array<{ start: number; end: number; mid: number; dur: number }> = [];
  const lineRegex = /silence_end:\s*([\d.]+)\s*\|\s*silence_duration:\s*([\d.]+)/g;
  let m: RegExpExecArray | null;
  while ((m = lineRegex.exec(stderr)) !== null) {
    const end = Number(m[1]);
    const dur = Number(m[2]);
    const start = Math.max(0, end - dur);
    gaps.push({ start, end, mid: (start + end) / 2, dur });
  }
  return { durationSec, gaps };
}

function alignAyahsToSilenceGaps(
  ayahTexts: string[],
  surahNumber: number,
  durationSec: number,
  rawGaps: Array<{ start: number; end: number; mid: number; dur: number }>
): AyahTimingSpan[] {
  const n = ayahTexts.length;
  if (n === 0 || durationSec <= 0) return [];

  const hasBismillah = surahNumber !== 1 && surahNumber !== 9;
  const endPaddingGap = rawGaps.find((g) => g.start > durationSec - 5);
  const contentEndSec = endPaddingGap ? Math.max(2, endPaddingGap.start) : durationSec;

  let contentStartSec = 0.6;
  const initialSilence = rawGaps.find((g) => g.start <= 0.25 && g.end < 2.2);
  if (initialSilence) contentStartSec = initialSilence.end;

  if (hasBismillah) {
    const bismillahGap = rawGaps.find((g) => g.end >= 2.3 && g.end <= 10.5);
    if (bismillahGap) {
      contentStartSec = bismillahGap.end;
    } else {
      contentStartSec = Math.min(4.5, contentEndSec * 0.05);
    }
  }

  const internalGaps = rawGaps.filter(
    (g) => g.start > contentStartSec + 1.2 && g.end < contentEndSec - 0.8
  );

  const weights = ayahTexts.map((t) => Math.max(10, t.length + 12));
  const totalW = weights.reduce((a, b) => a + b, 0);

  const boundaries = new Array<number>(n + 1);
  boundaries[0] = contentStartSec;
  boundaries[n] = contentEndSec;

  let minGapIdx = 0;
  let remainingWeight = totalW;
  for (let k = 1; k < n; k++) {
    remainingWeight = Math.max(1, remainingWeight - weights[k - 1]);
    const prevWeight = weights[k - 1];
    const remainingSpan = Math.max(0.6 * (n - k + 1), contentEndSec - boundaries[k - 1]);
    const expectedStep = (prevWeight / (prevWeight + remainingWeight)) * remainingSpan;
    const expectedSec = boundaries[k - 1] + expectedStep;
    const maxAllowedWindow = Math.max(6, Math.min(28, expectedStep * 1.45 + 5));

    let bestIdx = -1;
    let bestCost = Infinity;
    for (let gIdx = minGapIdx; gIdx < internalGaps.length; gIdx++) {
      const gap = internalGaps[gIdx];
      if (gap.mid <= boundaries[k - 1] + 0.5) continue;
      const diff = Math.abs(gap.mid - expectedSec);
      if (diff <= maxAllowedWindow) {
        const cost = diff - Math.min(0.7, gap.dur * 0.55);
        if (cost < bestCost) {
          bestCost = cost;
          bestIdx = gIdx;
        }
      }
      if (gap.mid > expectedSec + maxAllowedWindow) break;
    }

    if (bestIdx >= 0) {
      boundaries[k] = internalGaps[bestIdx].mid;
      minGapIdx = bestIdx + 1;
    } else {
      boundaries[k] = expectedSec;
    }
  }

  for (let k = 1; k < n; k++) {
    if (boundaries[k] <= boundaries[k - 1] + 0.4) {
      let nextAnchor = n;
      for (let m = k + 1; m < n; m++) {
        if (boundaries[m] > boundaries[k - 1] + (m - k + 1) * 0.6) {
          nextAnchor = m;
          break;
        }
      }
      const subW = weights.slice(k - 1, nextAnchor);
      const subTotal = subW.reduce((a, b) => a + b, 0);
      const span = Math.max(0.5 * (nextAnchor - k + 1), boundaries[nextAnchor] - boundaries[k - 1]);
      let subAcc = 0;
      for (let m = k; m < nextAnchor; m++) {
        subAcc += subW[m - k];
        boundaries[m] = boundaries[k - 1] + (subAcc / subTotal) * span;
      }
    }
  }

  return ayahTexts.map((_, i) => ({
    ayah: i + 1,
    startSec: Number(boundaries[i].toFixed(2)),
    endSec: Number(boundaries[i + 1].toFixed(2)),
  }));
}

app.get('/api/audio/surah-timings', async (req, res) => {
  try {
    const surah = Number(req.query.surah);
    const readId = Number(req.query.readId) || 0;
    const mp3Server = String(req.query.mp3Server || '');

    if (!Number.isInteger(surah) || surah < 1 || surah > 114) {
      res.status(400).json({ error: 'Invalid surah number.' });
      return;
    }

    const padded = String(surah).padStart(3, '0');
    const mp3Url = `${mp3Server}${padded}.mp3`;
    let isAllowedHost = false;
    try {
      const parsed = new URL(mp3Url);
      isAllowedHost =
        parsed.protocol === 'https:' &&
        (parsed.hostname === 'mp3quran.net' || parsed.hostname.endsWith('.mp3quran.net')) &&
        parsed.pathname.endsWith('.mp3');
    } catch {
      isAllowedHost = false;
    }

    if (!isAllowedHost) {
      res.status(400).json({ error: 'Unsupported audio server.' });
      return;
    }

    const cacheKey = `${readId || mp3Server}:${surah}`;
    const cached = surahTimingCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    if (readId > 0) {
      try {
        const timingRes = await fetch(
          `https://www.mp3quran.net/api/v3/ayat_timing?surah=${surah}&read=${readId}`
        );
        if (timingRes.ok) {
          const rawJson = await timingRes.json();
          const rows = Array.isArray(rawJson)
            ? rawJson
            : Array.isArray((rawJson as { ayat_timing?: unknown[] })?.ayat_timing)
            ? (rawJson as { ayat_timing: unknown[] }).ayat_timing
            : [];

          if (rows.length > 0) {
            const validRows = (
              rows as Array<{
                ayah?: number | string;
                start_time?: number | string;
                end_time?: number | string;
              }>
            )
              .map((r) => ({
                ayah: Number(r.ayah),
                start_time: Number(r.start_time),
                end_time: Number(r.end_time),
              }))
              .filter(
                (r) =>
                  Number.isFinite(r.ayah) &&
                  r.ayah > 0 &&
                  Number.isFinite(r.start_time) &&
                  Number.isFinite(r.end_time) &&
                  r.end_time > r.start_time
              )
              .sort((a, b) => a.ayah - b.ayah);

            if (validRows.length > 0) {
              const timings: AyahTimingSpan[] = validRows.map((r) => ({
                ayah: r.ayah,
                startSec: Number((r.start_time / 1000).toFixed(3)),
                endSec: Number((r.end_time / 1000).toFixed(3)),
              }));
              const durationSec = timings[timings.length - 1].endSec;
              const payload = { durationSec, source: 'official' as const, timings };
              surahTimingCache.set(cacheKey, payload);
              res.json(payload);
              return;
            }
          }
        }
      } catch {
        // Fallback to acoustic alignment below
      }
    }

    const [surahRes, ffRes] = await Promise.allSettled([
      fetch(`https://api.alquran.cloud/v1/surah/${surah}/quran-simple-clean`).then((r) =>
        r.json() as Promise<{ data?: { ayahs?: Array<{ text: string }> } }>
      ),
      execFileAsync(
        'ffmpeg',
        [
          '-hide_banner',
          '-nostats',
          '-loglevel',
          'info',
          '-vn',
          '-i',
          mp3Url,
          '-af',
          'silencedetect=noise=-20dB:d=0.35',
          '-f',
          'null',
          '-',
        ],
        { timeout: 60000, maxBuffer: 16 * 1024 * 1024 }
      ),
    ]);

    const ayahTexts =
      surahRes.status === 'fulfilled'
        ? (surahRes.value.data?.ayahs ?? []).map((a) => a.text)
        : [];

    if (ayahTexts.length > 0 && ffRes.status === 'fulfilled') {
      const ffOutput = `${ffRes.value.stdout}\n${ffRes.value.stderr}`;
      const { durationSec, gaps } = parseFfmpegSilenceOutput(ffOutput);
      if (durationSec > 0) {
        const timings = alignAyahsToSilenceGaps(ayahTexts, surah, durationSec, gaps);
        const payload = { durationSec, source: 'acoustic' as const, timings };
        surahTimingCache.set(cacheKey, payload);
        res.json(payload);
        return;
      }
    }

    res.json({ durationSec: 0, source: 'estimated' as const, timings: [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to compute ayah timings.';
    console.error('Surah timings error:', message);
    res.json({ durationSec: 0, source: 'estimated' as const, timings: [] });
  }
});

// Disk + memory cache for complete merged Mushaf pages (1-604)
const MUSHAF_PDF_DIR = path.resolve(__dirname, 'mushaf-pdfs');
const MUSHAF_IMAGE_CACHE_DIR = path.resolve(__dirname, '.cache/mushaf-images-v2');
const mushafImageMemoryCache = new Map<number, { buf: Buffer; mime: string }>();
const mushafLayoutMemoryCache = new Map<number, unknown>();

function resolveMergedPdfLocation(page: number): { fileName: string; pdfPage: number } {
  if (page === 1) {
    return { fileName: '001.pdf', pdfPage: 1 };
  }
  if (page >= 2 && page <= 293) {
    return {
      fileName: 'Mushaf_Part1_Pages_002_to_293_Complete.pdf',
      pdfPage: page - 1,
    };
  }
  if (page >= 294 && page <= 561) {
    return {
      fileName: 'Mushaf_Part2_Pages_294_to_597_Complete.pdf',
      pdfPage: page - 293,
    };
  }
  return {
    fileName: 'Mushaf_Part3_Pages_562_to_604_Complete.pdf',
    pdfPage: page - 561,
  };
}

async function renderPageFromMergedPdf(
  page: number
): Promise<{ buf: Buffer; mime: string } | null> {
  const { fileName, pdfPage } = resolveMergedPdfLocation(page);
  const pdfPath = path.join(MUSHAF_PDF_DIR, fileName);

  try {
    await fs.access(pdfPath);
  } catch {
    return null;
  }

  const tmpPrefix = path.join(os.tmpdir(), `mushaf_pg_${page}_${Date.now()}`);
  try {
    // 1) Try pdftoppm (Poppler) if installed on macOS/Linux
    await execFileAsync('pdftoppm', [
      '-png',
      '-r',
      '150',
      '-f',
      String(pdfPage),
      '-l',
      String(pdfPage),
      '-singlefile',
      pdfPath,
      tmpPrefix,
    ]);
    const pngPath = `${tmpPrefix}.png`;
    const buf = await fs.readFile(pngPath);
    await fs.unlink(pngPath).catch(() => {});
    return { buf, mime: 'image/png' };
  } catch {
    // Fallback to Python PyMuPDF / pdfimages or macOS Swift PDFKit
  }

  try {
    // 2) Python PyMuPDF (fitz) or pypdf fallback if available
    const pyScript = `
import sys
pdf_path, page_num, out_path = sys.argv[1], int(sys.argv[2]), sys.argv[3]
try:
    import fitz
    doc = fitz.open(pdf_path)
    pix = doc[page_num - 1].get_pixmap(dpi=150)
    pix.save(out_path)
except Exception:
    from pypdf import PdfReader
    r = PdfReader(pdf_path)
    imgs = list(r.pages[page_num - 1].images)
    with open(out_path, "wb") as f:
        f.write(imgs[0].data)
`;
    const outImgPath = `${tmpPrefix}.png`;
    await execFileAsync('python3', ['-c', pyScript, pdfPath, String(pdfPage), outImgPath]);
    const buf = await fs.readFile(outImgPath);
    await fs.unlink(outImgPath).catch(() => {});
    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8;
    return { buf, mime: isJpeg ? 'image/jpeg' : 'image/png' };
  } catch {
    return null;
  }
}

app.get('/api/mushaf-image/:page', async (req, res) => {
  try {
    const page = Number(req.params.page);
    if (!Number.isInteger(page) || page < 1 || page > 604) {
      res.status(400).json({ error: 'Invalid Mushaf page number (1-604).' });
      return;
    }

    const memHit = mushafImageMemoryCache.get(page);
    if (memHit) {
      res.setHeader('Content-Type', memHit.mime);
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.send(memHit.buf);
      return;
    }

    const diskPngPath = path.join(MUSHAF_IMAGE_CACHE_DIR, `pg_${String(page).padStart(3, '0')}.png`);
    const diskWebpPath = path.join(MUSHAF_IMAGE_CACHE_DIR, `pg_${String(page).padStart(3, '0')}.webp`);

    for (const [candidatePath, mime] of [
      [diskPngPath, 'image/png'],
      [diskWebpPath, 'image/webp'],
    ] as const) {
      try {
        const diskBuf = await fs.readFile(candidatePath);
        if (mushafImageMemoryCache.size > 60) {
          const firstKey = mushafImageMemoryCache.keys().next().value;
          if (firstKey !== undefined) mushafImageMemoryCache.delete(firstKey);
        }
        mushafImageMemoryCache.set(page, { buf: diskBuf, mime });
        res.setHeader('Content-Type', mime);
        res.setHeader('Cache-Control', 'public, max-age=604800');
        res.send(diskBuf);
        return;
      } catch {
        // Not cached on disk yet
      }
    }

    // 1) Render from our complete merged Mushaf PDFs in ./mushaf-pdfs
    const rendered = await renderPageFromMergedPdf(page);
    if (rendered) {
      await fs.mkdir(MUSHAF_IMAGE_CACHE_DIR, { recursive: true });
      await fs.writeFile(diskPngPath, rendered.buf).catch(() => {});
      if (mushafImageMemoryCache.size > 60) {
        const firstKey = mushafImageMemoryCache.keys().next().value;
        if (firstKey !== undefined) mushafImageMemoryCache.delete(firstKey);
      }
      mushafImageMemoryCache.set(page, rendered);
      res.setHeader('Content-Type', rendered.mime);
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.send(rendered.buf);
      return;
    }

    // 2) Fallback to remote archive if merged PDFs are not placed in ./mushaf-pdfs yet
    const fahdPage = page + 3;
    const remoteUrl = `https://www.nourelquran.com/quranforall/fahd/source/pg_${String(fahdPage).padStart(4, '0')}.webp`;
    const upstream = await fetch(remoteUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });

    if (!upstream.ok) {
      res.status(upstream.status).json({ error: `Failed to fetch Mushaf page ${page}.` });
      return;
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    await fs.mkdir(MUSHAF_IMAGE_CACHE_DIR, { recursive: true });
    await fs.writeFile(diskWebpPath, buf).catch(() => {});

    if (mushafImageMemoryCache.size > 60) {
      const firstKey = mushafImageMemoryCache.keys().next().value;
      if (firstKey !== undefined) mushafImageMemoryCache.delete(firstKey);
    }
    mushafImageMemoryCache.set(page, { buf, mime: 'image/webp' });

    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(buf);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load Mushaf page image.';
    res.status(500).json({ error: message });
  }
});

interface QuranComWord {
  id: number;
  position: number;
  line_number: number;
  text_uthmani?: string;
  char_type_name?: string;
}

interface QuranComVerse {
  verse_key: string;
  words: QuranComWord[];
}

app.get('/api/mushaf-page-layout/:page', async (req, res) => {
  try {
    const page = Number(req.params.page);
    if (!Number.isInteger(page) || page < 1 || page > 604) {
      res.status(400).json({ error: 'Invalid Mushaf page number (1-604).' });
      return;
    }

    const cached = mushafLayoutMemoryCache.get(page);
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.json(cached);
      return;
    }

    const upstream = await fetch(
      `https://api.quran.com/api/v4/verses/by_page/${page}?words=true&word_fields=line_number,position,text_uthmani,char_type_name&per_page=50`
    );
    if (!upstream.ok) {
      res.status(upstream.status).json({ error: 'Failed to load Mushaf page layout.' });
      return;
    }

    const json = (await upstream.json()) as { verses?: QuranComVerse[] };
    const lineMap = new Map<
      number,
      Array<{
        surahNumber: number;
        ayahNumber: number;
        wordIndexInAyah: number;
        charType: 'word' | 'end';
        text: string;
      }>
    >();

    for (const v of json.verses ?? []) {
      const [sStr, aStr] = (v.verse_key || '').split(':');
      const surahNumber = Number(sStr);
      const ayahNumber = Number(aStr);
      if (!surahNumber || !ayahNumber) continue;

      let wordCursor = 0;
      for (const w of v.words ?? []) {
        const lineNum = w.line_number || 1;
        const isEnd = w.char_type_name === 'end';
        const list = lineMap.get(lineNum) ?? [];
        list.push({
          surahNumber,
          ayahNumber,
          wordIndexInAyah: isEnd ? -1 : wordCursor,
          charType: isEnd ? 'end' : 'word',
          text: w.text_uthmani ?? '',
        });
        if (!isEnd) wordCursor += 1;
        lineMap.set(lineNum, list);
      }
    }

    const lines = Array.from(lineMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([lineNumber, tokens]) => ({ lineNumber, tokens }));

    const payload = { page, lines };
    if (mushafLayoutMemoryCache.size > 120) {
      const firstKey = mushafLayoutMemoryCache.keys().next().value;
      if (firstKey !== undefined) mushafLayoutMemoryCache.delete(firstKey);
    }
    mushafLayoutMemoryCache.set(page, payload);

    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to build Mushaf page layout.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();