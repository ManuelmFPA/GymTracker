import { BACK, FRONT, type Shape } from "./BodyMap";
import type { MuscleShape } from "../utils/exerciseMedia";

const PRIMARY = "#ef4444";
const SECONDARY = "#fca5a5";
const IDLE = "#e2e8f0";
const NO_MUSCLE = "#f1f5f9";

interface MuscleMapProps {
  primary?: Set<MuscleShape>;
  secondary?: Set<MuscleShape>;
  /** Color propio por músculo (p. ej. recuperación); manda sobre primary/secondary. */
  colors?: Partial<Record<MuscleShape, string>>;
  className?: string;
}

/** Cuerpo de frente y de espalda con músculos coloreados (los de un ejercicio en rojo, o colores propios). */
export function MuscleMap({ primary, secondary, colors, className }: MuscleMapProps) {
  function fill(shape: Shape): string {
    if (!shape.zone || !shape.name) return NO_MUSCLE;
    const name = shape.name as MuscleShape;
    if (colors) return colors[name] ?? IDLE;
    if (primary?.has(name)) return PRIMARY;
    if (secondary?.has(name)) return SECONDARY;
    return IDLE;
  }

  function body(shapes: Shape[], offsetX: number) {
    // Se dibuja la mitad izquierda y se refleja, igual que en BodyMap.
    const half = (mirrored: boolean) => (
      <g transform={mirrored ? `translate(${offsetX + 200} 0) scale(-1 1)` : `translate(${offsetX} 0)`}>
        {shapes.map((s, i) => (
          <path key={i} d={s.d} fill={fill(s)} stroke="#fff" strokeWidth={1.5} strokeLinejoin="round">
            {s.name && <title>{s.name}</title>}
          </path>
        ))}
      </g>
    );
    return (
      <>
        {half(false)}
        {half(true)}
      </>
    );
  }

  return (
    <svg viewBox="0 0 400 416" className={className} role="img" aria-label="Músculos que trabaja">
      {body(FRONT, 0)}
      {body(BACK, 200)}
    </svg>
  );
}
