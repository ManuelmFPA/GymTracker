import type { Side } from "../types/measurement";

export type ZoneCode =
  | "neck" | "shoulders" | "chest" | "waist" | "hips"
  | "arm" | "forearm" | "thigh" | "calf";
export type RefZoneCode = "height" | "wrist" | "ankle";

export interface BodyZone {
  code: ZoneCode;
  label: string;
  /** Se mide en cada lado (izquierdo y derecho). */
  sided: boolean;
  /** Músculos del mapa que pinta esta zona. */
  muscles: string[];
  /** Cómo medir: siempre igual, para que las medidas sean comparables. */
  howTo: string;
  /** Vista del mapa donde mejor se ve. */
  view: "front" | "back";
}

// Orden = orden del modo de medición guiado (de arriba a abajo).
export const BODY_ZONES: BodyZone[] = [
  {
    code: "neck", label: "Cuello", sided: false, view: "front",
    muscles: ["Trapecio", "Esternocleidomastoideo"],
    howTo: "Cinta justo debajo de la nuez, horizontal. Mirada al frente y cuello relajado.",
  },
  {
    code: "shoulders", label: "Hombros", sided: false, view: "front",
    muscles: ["Deltoides"],
    howTo: "Brazos relajados a los lados. Rodea los dos hombros por la parte más ancha (la cinta pasa sobre los deltoides).",
  },
  {
    code: "chest", label: "Pecho y espalda", sided: false, view: "front",
    muscles: ["Pectorales", "Dorsales"],
    howTo: "Cinta a la altura de los pezones y bajo las axilas, pasando por la espalda. Mide al final de una exhalación normal.",
  },
  {
    code: "arm", label: "Brazo", sided: true, view: "front",
    muscles: ["Bíceps", "Tríceps"],
    howTo: "Brazo flexionado y bíceps apretado al máximo. Mide la parte más gruesa.",
  },
  {
    code: "forearm", label: "Antebrazo", sided: true, view: "front",
    muscles: ["Antebrazo"],
    howTo: "Brazo estirado y puño cerrado. Mide la parte más gruesa, cerca del codo.",
  },
  {
    code: "waist", label: "Cintura", sided: false, view: "front",
    muscles: ["Abdomen", "Oblicuos", "Zona lumbar"],
    howTo: "A la altura del ombligo, de pie y relajado, sin meter el abdomen. Mide al final de una exhalación.",
  },
  {
    code: "hips", label: "Cadera y glúteos", sided: false, view: "back",
    muscles: ["Glúteos", "Abductores"],
    howTo: "Pies juntos. Rodea la parte más saliente de los glúteos, con la cinta horizontal.",
  },
  {
    code: "thigh", label: "Muslo", sided: true, view: "front",
    muscles: ["Cuádriceps", "Femorales", "Aductores"],
    howTo: "De pie y con la pierna relajada. Mide justo debajo del glúteo, en la parte más gruesa.",
  },
  {
    code: "calf", label: "Pantorrilla", sided: true, view: "back",
    muscles: ["Gemelos"],
    howTo: "De pie, con el peso repartido en ambas piernas. Mide la parte más gruesa.",
  },
];

export const REFERENCE_ZONES: { code: RefZoneCode; label: string; howTo: string }[] = [
  { code: "height", label: "Estatura", howTo: "Descalzo, de espaldas a la pared." },
  { code: "wrist", label: "Muñeca", howTo: "Justo encima del hueso de la muñeca (entre la mano y el hueso)." },
  { code: "ankle", label: "Tobillo", howTo: "En la parte más delgada, justo encima del hueso del tobillo." },
];

export function zoneByCode(code: string): BodyZone | undefined {
  return BODY_ZONES.find((z) => z.code === code);
}

/** Clave única de una zona medible, p. ej. "arm_R" o "chest". */
export function zoneKey(zone: string, side: Side): string {
  return side === "C" ? zone : `${zone}_${side}`;
}

export function sideLabel(side: Side): string {
  return side === "L" ? "izq." : side === "R" ? "der." : "";
}

export function keyLabel(zone: string, side: Side): string {
  const z = zoneByCode(zone);
  const base = z?.label ?? zone;
  return side === "C" ? base : `${base} ${sideLabel(side)}`;
}

/** Todas las medidas con rango, en el orden de la medición guiada (derecha antes que izquierda). */
export const RANKED_KEYS: { zone: ZoneCode; side: Side }[] = BODY_ZONES.flatMap((z) =>
  z.sided
    ? [{ zone: z.code, side: "R" as Side }, { zone: z.code, side: "L" as Side }]
    : [{ zone: z.code, side: "C" as Side }]
);

export interface ReferenceMeasures {
  height?: number;
  wrist?: number;
  ankle?: number;
}

/**
 * Meta sugerida (cm) a partir de la estructura ósea.
 * Brazo, antebrazo, cuello, pecho, muslo y pantorrilla: fórmulas de potencial muscular
 * natural de Casey Butt (con ~10 % de grasa). Cintura: 45 % de la estatura (relación
 * cintura/estatura saludable). Hombros: proporción áurea (1,618 × cintura sugerida).
 */
export function suggestedGoal(zone: ZoneCode, ref: ReferenceMeasures): number | null {
  const { height: H, wrist: W, ankle: A } = ref;
  let v: number | null = null;
  switch (zone) {
    case "neck": v = W && H ? 1.1424 * W + 0.1236 * H : null; break;
    case "arm": v = W && H ? 1.2033 * W + 0.1236 * H : null; break;
    case "forearm": v = W && H ? 0.95 * W + 0.1041 * H : null; break;
    case "chest": v = W && A && H ? 1.6817 * W + 1.3759 * A + 0.3314 * H : null; break;
    case "thigh": v = A && H ? 1.3868 * A + 0.1748 * H : null; break;
    case "calf": v = A && H ? 0.9298 * A + 0.121 * H : null; break;
    case "waist": v = H ? 0.45 * H : null; break;
    case "shoulders": v = H ? 1.618 * 0.45 * H : null; break;
    case "hips": v = null; break;
  }
  return v == null ? null : Math.round(v * 2) / 2;
}
