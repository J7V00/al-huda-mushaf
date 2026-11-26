import React from 'react';
import { toArabicNumerals } from '../data/quranMetadata';

interface SurahHeaderBannerProps {
  surahNumber: number;
  surahName: string;
  surahEnglishName?: string;
  ayahCountInSurah?: number;
  showBismillah: boolean;
}

export const SurahHeaderBanner: React.FC<SurahHeaderBannerProps> = ({
  surahNumber,
  surahName,
  ayahCountInSurah,
  showBismillah,
}) => {
  const numStr = toArabicNumerals(surahNumber);
  const countStr = ayahCountInSurah ? toArabicNumerals(ayahCountInSurah) : '';

  return (
    <div className="mb-2 mt-0.5 select-none">
      {/* Ornate Emerald Green & Gold Islamic Geometric Surah Header Banner */}
      <div
        className="relative flex h-[54px] sm:h-[62px] w-full items-center justify-center overflow-hidden rounded-sm"
        style={{
          backgroundColor: 'var(--mushaf-band)',
          border: '1px solid var(--mushaf-frame-outer)',
          boxShadow: 'inset 0 0 0 1px var(--mushaf-gold)',
        }}
      >
        {/* Intricate Brown + Gold + Ivory Islamic Geometric Arabesque Pattern */}
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 600 72"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <pattern
              id={`arabesque-${surahNumber}`}
              width="36"
              height="36"
              patternUnits="userSpaceOnUse"
            >
              <rect width="36" height="36" fill="var(--mushaf-band)" />
              <path
                d="M18 0 L36 18 L18 36 L0 18 Z"
                fill="none"
                stroke="var(--mushaf-gold)"
                strokeWidth="1.2"
                strokeOpacity="0.85"
              />
              <circle
                cx="18"
                cy="18"
                r="7"
                fill="var(--mushaf-frame-outer)"
                stroke="var(--mushaf-gold)"
                strokeWidth="1"
              />
              <circle cx="18" cy="18" r="2.2" fill="var(--mushaf-paper)" fillOpacity="0.7" />
              <circle cx="0" cy="0" r="4" fill="none" stroke="var(--mushaf-gold)" strokeWidth="0.9" />
              <circle cx="36" cy="0" r="4" fill="none" stroke="var(--mushaf-gold)" strokeWidth="0.9" />
              <circle cx="0" cy="36" r="4" fill="none" stroke="var(--mushaf-gold)" strokeWidth="0.9" />
              <circle cx="36" cy="36" r="4" fill="none" stroke="var(--mushaf-gold)" strokeWidth="0.9" />
            </pattern>
          </defs>

          <rect width="600" height="72" fill={`url(#arabesque-${surahNumber})`} />

          {/* Top & Bottom Gold Inner Rules */}
          <line x1="0" y1="4" x2="600" y2="4" stroke="var(--mushaf-gold)" strokeWidth="1.2" />
          <line x1="0" y1="68" x2="600" y2="68" stroke="var(--mushaf-gold)" strokeWidth="1.2" />

          {/* Left Ornate Circular Medallion */}
          <g transform="translate(86, 36)">
            <circle
              r="24"
              fill="var(--mushaf-paper)"
              stroke="var(--mushaf-frame-outer)"
              strokeWidth="1.8"
            />
            <circle
              r="20"
              fill="none"
              stroke="var(--mushaf-gold)"
              strokeWidth="1.2"
              strokeDasharray="2.5 1.8"
            />
          </g>

          {/* Right Ornate Circular Medallion */}
          <g transform="translate(514, 36)">
            <circle
              r="24"
              fill="var(--mushaf-paper)"
              stroke="var(--mushaf-frame-outer)"
              strokeWidth="1.8"
            />
            <circle
              r="20"
              fill="none"
              stroke="var(--mushaf-gold)"
              strokeWidth="1.2"
              strokeDasharray="2.5 1.8"
            />
          </g>

          {/* Central Ivory Arched Cartouche */}
          <path
            d="M126 36 C138 33 145 20 156 12 C164 6 178 6 196 6 L404 6 C422 6 436 6 444 12 C455 20 462 33 474 36 C462 39 455 52 444 60 C436 66 422 66 404 66 L196 66 C178 66 164 66 156 60 C145 52 138 39 126 36 Z"
            fill="var(--mushaf-paper)"
            stroke="var(--mushaf-frame-outer)"
            strokeWidth="2"
          />
          <path
            d="M134 36 C144 33 150 22 160 15 C167 10 180 10 197 10 L403 10 C420 10 433 10 440 15 C450 22 456 33 466 36 C456 39 450 50 440 57 C433 62 420 62 403 62 L197 62 C180 62 167 62 160 57 C150 50 144 39 134 36 Z"
            fill="none"
            stroke="var(--mushaf-gold)"
            strokeWidth="1.1"
          />
        </svg>

        {/* Left & Right Medallion Micro Labels */}
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-between px-[11.5%] sm:px-[12%]"
          dir="rtl"
        >
          <span
            className="font-quran text-[10px] sm:text-[11px] font-bold leading-none"
            style={{ color: 'var(--mushaf-ink)' }}
          >
            {countStr ? `${countStr} آية` : 'قرآن'}
          </span>
          <span
            className="font-quran text-[10px] sm:text-[11px] font-bold leading-none"
            style={{ color: 'var(--mushaf-ink)' }}
          >
            سورة {numStr}
          </span>
        </div>

        {/* Centered Surah Title in Traditional Calligraphic Weight */}
        <span
          className="font-surah-title relative z-10 flex items-center justify-center px-6 text-[23px] sm:text-[28px] font-bold leading-none"
          dir="rtl"
          style={{ color: 'var(--mushaf-ink)' }}
        >
          {surahName}
        </span>
      </div>

      {/* Bismillah Centered Directly Below Banner with ONLY Allah in Red #C0392B */}
      {showBismillah && (
        <div
          className="font-quran mt-1.5 mb-0.5 text-center text-[23px] sm:text-[27px] leading-[1.9]"
          dir="rtl"
          style={{ color: 'var(--mushaf-ink)' }}
        >
          <span>بِسْمِ </span>
          <span style={{ color: 'var(--lafz-jalalah)' }}>ٱللَّهِ</span>
          <span> ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</span>
        </div>
      )}
    </div>
  );
};
