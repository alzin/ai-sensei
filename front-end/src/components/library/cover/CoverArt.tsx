import type { ReactNode } from "react";
import type { CoverColors, CoverMotif } from "@/lib/coverDesign";

const TEETH = Array.from({ length: 8 }, (_, index) => index * 45);
const COLUMN_STARTS = [50, 72, 93, 114];

const DRAWINGS: Record<CoverMotif, (colors: CoverColors) => ReactNode> = {
  gear: ({ art }) => (
    <g stroke={art} fill="none" strokeLinecap="round">
      <circle cx="104" cy="152" r="45" strokeWidth="13" />
      <circle cx="104" cy="152" r="14" strokeWidth="9" />
      {TEETH.map((angle) => (
        <path key={angle} d="M104 92v-7" strokeWidth="15" transform={`rotate(${angle} 104 152)`} />
      ))}
    </g>
  ),
  letters: ({ art, detail }) => (
    <>
      <text x="24" y="192" fontFamily="Georgia, serif" fontSize="92" fontWeight="700" fill={art}>
        Aa
      </text>
      <path d="M26 206h114" stroke={detail} strokeWidth="3" />
    </>
  ),
  arches: ({ art, detail }) => (
    <>
      <g fill={art}>
        <path d="M26 220v-72a27 27 0 0 1 54 0v72z" />
        <path d="M90 220v-72a27 27 0 0 1 54 0v72z" opacity=".62" />
        <path d="M58 126v-8a27 27 0 0 1 54 0v8z" opacity=".82" />
      </g>
      <g fill={detail}>
        <path d="M41 220v-68a12 12 0 0 1 24 0v68z" />
        <path d="M105 220v-68a12 12 0 0 1 24 0v68z" />
      </g>
    </>
  ),
  shield: ({ art, detail }) => (
    <>
      <path d="M86 86l52 18v40c0 34-24 53-52 64-28-11-52-30-52-64v-40z" fill={art} />
      <circle cx="86" cy="138" r="14" fill={detail} />
      <path d="M79 142h14l6 34H73z" fill={detail} />
    </>
  ),
  speech: ({ art, detail }) => (
    <>
      <path
        d="M36 88h98a10 10 0 0 1 10 10v62a10 10 0 0 1-10 10H88l-26 26v-26H36a10 10 0 0 1-10-10V98a10 10 0 0 1 10-10z"
        fill={art}
        stroke={detail}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <g fill={detail}>
        <circle cx="62" cy="129" r="8" />
        <circle cx="85" cy="129" r="8" />
        <circle cx="108" cy="129" r="8" />
      </g>
    </>
  ),
  cell: ({ art, detail }) => (
    <>
      <path d="M30 160c-4-40 26-72 66-70s62 32 56 70-34 52-66 50-52-16-56-50z" fill={art} />
      <g fill={detail}>
        <circle cx="98" cy="146" r="25" />
        <g opacity=".6">
          <ellipse cx="55" cy="168" rx="13" ry="7" transform="rotate(-30 55 168)" />
          <ellipse cx="96" cy="191" rx="14" ry="7" />
          <ellipse cx="62" cy="124" rx="11" ry="6" transform="rotate(38 62 124)" />
          <circle cx="134" cy="172" r="6" />
        </g>
      </g>
      <circle cx="105" cy="139" r="8" fill={art} />
    </>
  ),
  columns: ({ art, detail }) => (
    <>
      <circle cx="86" cy="140" r="45" fill={detail} />
      <g fill={art}>
        <path d="M44 118h84l-42-26z" />
        {COLUMN_STARTS.map((x) => (
          <path key={x} d={`M${x} 124h11v62h-11z`} />
        ))}
        <path d="M42 186h90v9H42z" />
      </g>
    </>
  ),
  curve: ({ art, detail }) => (
    <>
      <path d="M0 204c50 0 50-98 86-98s34 98 74 98v16H0z" fill={art} />
      <path d="M86 112v92" stroke={detail} strokeWidth="4" strokeDasharray="3 9" strokeLinecap="round" />
    </>
  ),
  hills: ({ art, detail }) => (
    <>
      <circle cx="112" cy="122" r="22" fill={art} />
      <path d="M0 184c30-34 58-34 88-6s50 20 72-4v46H0z" fill={art} opacity=".6" />
      <path d="M0 204c36-26 66-18 92-4s46 8 68-6v26H0z" fill={detail} />
    </>
  ),
  rings: ({ art, detail }) => (
    <g fill="none" strokeWidth="11">
      <circle cx="118" cy="184" r="22" stroke={detail} />
      <circle cx="118" cy="184" r="46" stroke={art} />
      <circle cx="118" cy="184" r="70" stroke={art} opacity=".55" />
    </g>
  ),
  waves: ({ art, detail }) => (
    <g fill="none" strokeWidth="10" strokeLinecap="round">
      <path d="M8 146c19-18 38-18 57 0s38 18 57 0 38-18 57 0" stroke={art} />
      <path d="M8 172c19-18 38-18 57 0s38 18 57 0 38-18 57 0" stroke={art} opacity=".62" />
      <path d="M8 198c19-18 38-18 57 0s38 18 57 0 38-18 57 0" stroke={detail} />
    </g>
  )
};

interface CoverArtProps {
  motif: CoverMotif;
  colors: CoverColors;
}

export function CoverArt({ motif, colors }: CoverArtProps) {
  return (
    <svg
      viewBox="0 0 160 220"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 h-full w-full"
      aria-hidden
    >
      {DRAWINGS[motif](colors)}
    </svg>
  );
}
