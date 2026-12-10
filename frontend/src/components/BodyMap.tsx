import type { Side } from "../types/measurement";
import type { ZoneCode } from "../data/bodyZones";

// Mapa 2D del cuerpo (frente y espalda), dibujado como SVG simétrico.
// Cada forma es un músculo y pertenece a una zona de medida; se pinta con el color
// del rango de esa zona. Se dibuja la mitad izquierda de la imagen y se refleja.

type View = "front" | "back";

export interface Shape {
  zone: ZoneCode | null; // null = parte sin músculo (cabeza, manos, rodillas...)
  d: string;
  name?: string;
}

// Mitad izquierda de la imagen (x < 100). En la vista frontal es el lado DERECHO del
// cuerpo (la persona te mira); en la espalda es el lado IZQUIERDO.
export const FRONT: Shape[] = [
  { zone: null, d: "M100,10 C88,10 82,20 82,32 C82,44 88,54 100,56 Z" },
  { zone: "neck", name: "Cuello", d: "M90,50 C90,58 87,64 76,70 L96,72 C98,66 99,60 99,56 Z" },
  { zone: "shoulders", name: "Deltoides", d: "M74,71 C58,71 49,80 47,99 C52,103 58,100 62,93 C65,85 69,79 76,76 Z" },
  { zone: "chest", name: "Pectoral", d: "M99,76 L78,76 C68,82 64,95 67,108 C76,118 92,118 99,112 Z" },
  { zone: "arm", name: "Bíceps", d: "M47,104 C43,118 41,134 43,148 C49,152 55,149 58,137 C60,123 61,110 60,99 C56,104 51,105 47,104 Z" },
  { zone: "forearm", name: "Antebrazo", d: "M43,153 C37,170 33,190 31,214 C35,218 40,218 43,214 C49,196 55,176 57,153 C52,156 47,156 43,153 Z" },
  { zone: null, d: "M31,218 C26,226 26,240 32,248 C38,250 42,242 42,232 C42,226 41,220 40,218 Z" },
  { zone: "waist", name: "Oblicuo", d: "M82,119 L70,113 C66,135 67,160 72,181 L84,190 C81,166 80,142 82,119 Z" },
  { zone: "waist", name: "Abdomen", d: "M99,118 L85,118 C83,141 83,166 86,190 L99,197 Z" },
  { zone: "hips", name: "Abductor", d: "M72,184 L85,193 L86,212 L69,207 C68,198 69,190 72,184 Z" },
  { zone: "thigh", name: "Cuádriceps", d: "M69,210 C63,240 65,275 74,301 L92,301 C96,272 97,244 95,218 L87,214 Z" },
  { zone: "thigh", name: "Aductor", d: "M97,218 L99,222 L99,262 C97,272 96,282 94,292 C97,262 98,240 97,218 Z" },
  { zone: null, d: "M74,303 C72,309 74,315 77,317 L90,317 C93,313 93,307 92,303 Z" },
  { zone: "calf", name: "Gemelo", d: "M76,319 C70,342 72,366 78,388 L88,388 C93,366 94,342 91,319 Z" },
  { zone: null, d: "M78,391 C74,398 72,404 74,408 L92,408 C92,402 90,396 88,391 Z" },
];

export const BACK: Shape[] = [
  { zone: null, d: "M100,10 C88,10 82,20 82,32 C82,44 88,54 100,56 Z" },
  { zone: "neck", name: "Trapecio", d: "M99,52 L90,54 C88,62 82,68 72,72 C82,80 92,96 99,118 Z" },
  { zone: "shoulders", name: "Deltoides post.", d: "M72,72 C57,73 49,81 47,99 C52,103 58,100 62,93 C65,86 68,80 76,77 Z" },
  { zone: "chest", name: "Dorsal", d: "M77,80 C70,88 66,100 68,118 C72,140 78,158 86,170 L99,160 L99,124 C92,104 85,90 77,80 Z" },
  { zone: "arm", name: "Tríceps", d: "M47,104 C43,118 41,134 43,148 C49,152 55,149 58,137 C60,123 61,110 60,99 C56,104 51,105 47,104 Z" },
  { zone: "forearm", name: "Antebrazo", d: "M43,153 C37,170 33,190 31,214 C35,218 40,218 43,214 C49,196 55,176 57,153 C52,156 47,156 43,153 Z" },
  { zone: null, d: "M31,218 C26,226 26,240 32,248 C38,250 42,242 42,232 C42,226 41,220 40,218 Z" },
  { zone: "waist", name: "Lumbar", d: "M99,164 L87,173 C85,181 85,189 86,196 L99,199 Z" },
  { zone: "waist", name: "Oblicuo", d: "M68,122 C67,145 70,165 74,182 L85,190 C84,182 84,175 85,171 C77,159 71,142 68,122 Z" },
  { zone: "hips", name: "Glúteo", d: "M99,201 L86,198 C73,198 67,212 70,230 C78,240 93,239 99,233 Z" },
  { zone: "thigh", name: "Femoral", d: "M70,234 C66,260 70,284 76,301 L93,301 C96,282 97,260 98,238 C90,242 78,242 70,234 Z" },
  { zone: null, d: "M75,303 C73,309 75,315 78,317 L91,317 C93,313 93,307 92,303 Z" },
  { zone: "calf", name: "Gemelo", d: "M77,319 C68,334 69,352 77,370 L90,370 C97,352 97,334 91,319 Z" },
  { zone: "calf", name: "Sóleo", d: "M78,372 C77,378 78,384 80,388 L88,388 C90,384 90,378 89,372 Z" },
  { zone: null, d: "M79,391 C76,397 75,403 77,408 L91,408 C91,402 90,396 88,391 Z" },
];

const SIDED: ZoneCode[] = ["arm", "forearm", "thigh", "calf"];

export interface BodyMapProps {
  view: View;
  /** Color de relleno de una zona/lado. */
  colorFor: (zone: ZoneCode, side: Side) => string;
  selected?: { zone: ZoneCode; side: Side } | null;
  /** Solo esta zona se ve resaltada (las demás atenuadas). Para la medición guiada. */
  focus?: { zone: ZoneCode; side: Side } | null;
  onSelect?: (zone: ZoneCode, side: Side) => void;
  className?: string;
}

export function BodyMap({ view, colorFor, selected, focus, onSelect, className }: BodyMapProps) {
  const shapes = view === "front" ? FRONT : BACK;
  // Lado del cuerpo de cada mitad de la imagen.
  const leftHalfSide: Side = view === "front" ? "R" : "L";
  const rightHalfSide: Side = view === "front" ? "L" : "R";

  function renderHalf(side: Side, mirrored: boolean) {
    return (
      <g transform={mirrored ? "translate(200 0) scale(-1 1)" : undefined}>
        {shapes.map((s, i) => {
          if (!s.zone) {
            return <path key={i} d={s.d} fill="#f1f5f9" stroke="#e2e8f0" strokeWidth="1" />;
          }
          const zone = s.zone;
          const realSide: Side = SIDED.includes(zone) ? side : "C";
          const isSel = selected && selected.zone === zone && selected.side === realSide;
          const dimmed = focus && !(focus.zone === zone && focus.side === realSide);
          const isFocus = focus && !dimmed;
          return (
            <path
              key={i}
              d={s.d}
              fill={colorFor(zone, realSide)}
              stroke={isSel || isFocus ? "#0f172a" : "#fff"}
              strokeWidth={isSel || isFocus ? 2.5 : 1.5}
              strokeLinejoin="round"
              opacity={dimmed ? 0.25 : 1}
              className={`${onSelect ? "cursor-pointer" : ""} transition-[opacity,fill] duration-300 ${isFocus ? "animate-pulse" : ""}`}
              onClick={onSelect ? () => onSelect(zone, realSide) : undefined}
            >
              {s.name && <title>{s.name}</title>}
            </path>
          );
        })}
      </g>
    );
  }

  return (
    <svg viewBox="0 0 200 416" className={className} role="img" aria-label={view === "front" ? "Cuerpo de frente" : "Cuerpo de espalda"}>
      {renderHalf(leftHalfSide, false)}
      {renderHalf(rightHalfSide, true)}
      <text x="8" y="14" fontSize="9" fill="#94a3b8">{leftHalfSide === "R" ? "Der." : "Izq."}</text>
      <text x="192" y="14" fontSize="9" fill="#94a3b8" textAnchor="end">{rightHalfSide === "R" ? "Der." : "Izq."}</text>
    </svg>
  );
}
