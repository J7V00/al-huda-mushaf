import { AyahData } from '../types/quran';
import { toArabicNumerals } from '../data/quranMetadata';

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function generateVerseCardDataUrl(
  ayah: AyahData,
  variant: 'emerald' | 'parchment' = 'emerald'
): Promise<string> {
  const width = 1080;
  const paddingX = 96;
  const contentWidth = width - paddingX * 2;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable');

  // Measure Arabic and English blocks first
  ctx.font = '500 54px "Amiri Quran", "Scheherazade New", serif';
  const arabicWithNum = `${ayah.textUthmani} ﴿${toArabicNumerals(ayah.numberInSurah)}﴾`;
  const arabicLines = wrapLines(ctx, arabicWithNum, contentWidth);

  ctx.font = '400 28px "Plus Jakarta Sans", sans-serif';
  const enLines = ayah.translationEn
    ? wrapLines(ctx, `"${ayah.translationEn}"`, contentWidth - 40)
    : [];

  const arabicHeight = arabicLines.length * 96;
  const enHeight = enLines.length * 44;
  const height = Math.max(760, 320 + arabicHeight + enHeight + 160);

  canvas.width = width;
  canvas.height = height;

  const isEmerald = variant === 'emerald';
  const bg = isEmerald ? '#0D3824' : '#FAF8F5';
  const surface = isEmerald ? '#0F442C' : '#F2EDE2';
  const gold = isEmerald ? '#D4AF37' : '#B08716';
  const textMain = isEmerald ? '#F7F4EB' : '#18221D';
  const textMuted = isEmerald ? 'rgba(247, 244, 235, 0.78)' : '#536059';

  // Background fill
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle inner card frame
  ctx.fillStyle = surface;
  ctx.fillRect(48, 48, width - 96, height - 96);

  // Double gold hairline border
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, width - 96, height - 96);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.5;
  ctx.strokeRect(62, 62, width - 124, height - 124);
  ctx.globalAlpha = 1;

  // Header citation
  ctx.fillStyle = gold;
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${ayah.surahEnglishName.toUpperCase()}  ·  SURAH ${ayah.surahNumber} : AYAH ${ayah.numberInSurah}`,
    width / 2,
    132
  );

  // Ornamental divider
  ctx.strokeStyle = gold;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 90, 158);
  ctx.lineTo(width / 2 + 90, 158);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Arabic Quranic text
  ctx.fillStyle = textMain;
  ctx.font = '500 54px "Amiri Quran", "Scheherazade New", serif';
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  let y = 248;
  for (const line of arabicLines) {
    ctx.fillText(line, width / 2, y);
    y += 96;
  }

  // English Translation
  if (enLines.length > 0) {
    y += 28;
    ctx.direction = 'ltr';
    ctx.fillStyle = textMuted;
    ctx.font = '400 28px "Plus Jakarta Sans", sans-serif';
    for (const line of enLines) {
      ctx.fillText(line, width / 2, y);
      y += 44;
    }
  }

  // Quiet footer
  ctx.direction = 'ltr';
  ctx.fillStyle = gold;
  ctx.font = '500 20px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Bayaan · Holy Quran & Hifz Companion', width / 2, height - 92);

  return canvas.toDataURL('image/png');
}
