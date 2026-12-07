import { useId } from "react";
import type { Rank } from "../utils/rank";
import { UNRANKED_COLOR } from "../utils/rank";

interface Props {
  rank: Rank | null;
  size?: number;
  /** Muestra la división (IV..I) debajo del emblema. */
  showDivision?: boolean;
}

// Emblema propio: escudo con el color del rango, gema central y,
// desde Maestro, alas y corona. El número romano es la división.
export function RankBadge({ rank, size = 40, showDivision = true }: Props) {
  const uid = useId().replace(/:/g, "");
  const color = rank?.tier.color ?? UNRANKED_COLOR;
  const tierIdx = rank ? ["iron", "bronze", "silver", "gold", "platinum", "emerald", "diamond", "master", "grandmaster", "challenger"].indexOf(rank.tier.id) : -1;
  const apex = tierIdx >= 7;
  const gemSides = tierIdx >= 6 ? 6 : tierIdx >= 3 ? 4 : 3;
  const gem = polygon(50, 52, tierIdx >= 6 ? 13 : 11, gemSides);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={rank ? rank.label : "Sin rango"}
      className="shrink-0"
    >
      <defs>
        <linearGradient id={`g${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lighten(color, 0.45)} />
          <stop offset="0.55" stopColor={color} />
          <stop offset="1" stopColor={darken(color, 0.35)} />
        </linearGradient>
        <linearGradient id={`s${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.1" />
        </linearGradient>
      </defs>

      {apex && (
        <g fill={darken(color, 0.15)} opacity="0.9">
          <path d="M22 40 C6 36 2 22 4 14 C12 24 18 26 26 28 Z" />
          <path d="M78 40 C94 36 98 22 96 14 C88 24 82 26 74 28 Z" />
        </g>
      )}
      {/* escudo */}
      <path
        d="M50 8 L82 20 L80 56 C78 74 64 86 50 94 C36 86 22 74 20 56 L18 20 Z"
        fill={`url(#g${uid})`}
        stroke={darken(color, 0.45)}
        strokeWidth="3"
      />
      <path
        d="M50 16 L74 25 L72 55 C70 69 60 79 50 85 C40 79 30 69 28 55 L26 25 Z"
        fill="none"
        stroke={lighten(color, 0.6)}
        strokeOpacity="0.7"
        strokeWidth="2"
      />
      {/* gema */}
      {rank ? (
        <polygon points={gem} fill={`url(#s${uid})`} stroke="#fff" strokeOpacity="0.8" strokeWidth="1.5" />
      ) : (
        <text x="50" y="62" textAnchor="middle" fontSize="30" fontWeight="700" fill="#fff">?</text>
      )}
      {apex && (
        <path d="M34 12 L40 0 L46 9 L50 -2 L54 9 L60 0 L66 12 Z" fill="#facc15" stroke="#a16207" strokeWidth="1.5" transform="translate(0 6)" />
      )}
      {showDivision && rank?.division && (
        <g>
          <rect x="30" y="70" width="40" height="20" rx="6" fill={darken(color, 0.5)} />
          <text x="50" y="85" textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff" fontFamily="Georgia, serif">
            {rank.division}
          </text>
        </g>
      )}
    </svg>
  );
}

function polygon(cx: number, cy: number, r: number, sides: number): string {
  return Array.from({ length: sides }, (_, i) => {
    const a = (Math.PI * 2 * i) / sides - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

function mix(hex: string, target: number, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (target - c) * amount));
  return `#${ch.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}
export function lighten(hex: string, amount: number) {
  return mix(hex, 255, amount);
}
export function darken(hex: string, amount: number) {
  return mix(hex, 0, amount);
}
