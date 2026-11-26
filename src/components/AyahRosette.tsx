import React from 'react';
import { toArabicNumerals } from '../data/quranMetadata';

interface AyahRosetteProps {
  ayahNumber: number;
  sizePx: number;
  isBookmarked?: boolean;
  onClick: (e: React.MouseEvent) => void;
  ariaLabel: string;
}

export const AyahRosette: React.FC<AyahRosetteProps> = ({
  ayahNumber,
  sizePx,
  isBookmarked = false,
  onClick,
  ariaLabel,
}) => {
  const numStr = toArabicNumerals(ayahNumber);
  const diameter = Math.max(25, Math.round(sizePx * 0.96));
  const numFontSize = numStr.length >= 3 ? 9.5 : numStr.length === 2 ? 12 : 14;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      title={`آية ${numStr} — استماع`}
      className="mx-1 inline-flex cursor-pointer items-center justify-center align-middle transition-transform hover:scale-110 active:scale-95"
      style={{
        width: `${diameter}px`,
        height: `${diameter}px`,
        verticalAlign: 'middle',
      }}
    >
      <svg
        viewBox="0 0 40 40"
        width={diameter}
        height={diameter}
        className="overflow-visible"
        aria-hidden="true"
      >
        {/* Outer 8-Pointed Scalloped Emerald & Gold Islamic Star Medallion */}
        <polygon
          points="20,1.5 24.5,6 31.5,5.5 32.5,12.5 38.5,16.5 35.5,23 38.5,29.5 32.5,33.5 29,37.5 20,38.5 11,37.5 7.5,33.5 1.5,29.5 4.5,23 1.5,16.5 7.5,12.5 8.5,5.5 15.5,6"
          fill={isBookmarked ? 'var(--mushaf-gold)' : 'var(--mushaf-rosette)'}
          stroke="var(--mushaf-frame-outer)"
          strokeWidth="1.1"
        />
        {/* Inner Gold Accent Ring */}
        <circle
          cx="20"
          cy="20"
          r="13.2"
          fill="none"
          stroke="var(--mushaf-gold)"
          strokeWidth="1.2"
        />
        {/* Crisp Ivory Center Circle */}
        <circle
          cx="20"
          cy="20"
          r="10.4"
          fill="var(--mushaf-paper)"
          stroke="var(--mushaf-frame-inner)"
          strokeWidth="0.7"
        />
        {/* Arabic-Indic Ayah Numeral Only */}
        <text
          x="20"
          y="20.6"
          textAnchor="middle"
          dominantBaseline="central"
          fill="var(--mushaf-ink)"
          style={{
            fontFamily: "'Amiri Quran', 'Scheherazade New', serif",
            fontSize: `${numFontSize}px`,
            fontWeight: 700,
          }}
        >
          {numStr}
        </text>
      </svg>
    </button>
  );
};
