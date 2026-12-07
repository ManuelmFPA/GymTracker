// Rangos de fuerza: tu 1RM estimado dividido entre tu peso corporal, comparado con
// estándares aproximados por nivel (principiante → élite) y convertido a la misma
// escala de rangos que las medidas (Hierro IV → Challenger).
import { nextStepStart, rankFromScore, type Rank } from "./rank";
import type { LiftBest, StrengthResponse } from "../types/strength";

export type LiftKey = "bench" | "squat" | "deadlift" | "ohp" | "row";
export type Sex = "M" | "F";

export const LIFTS: { key: LiftKey; label: string; exercise: string }[] = [
  { key: "bench", label: "Press banca", exercise: "Press banca con barra" },
  { key: "squat", label: "Sentadilla", exercise: "Sentadilla" },
  { key: "deadlift", label: "Peso muerto", exercise: "Peso muerto" },
  { key: "ohp", label: "Press militar", exercise: "Press militar" },
  { key: "row", label: "Remo con barra", exercise: "Remo con barra" },
];

/** 1RM ÷ peso corporal para principiante, novato, intermedio, avanzado y élite. */
const STANDARDS: Record<Sex, Record<LiftKey, [number, number, number, number, number]>> = {
  M: {
    bench: [0.5, 0.75, 1.0, 1.5, 2.0],
    squat: [0.75, 1.25, 1.5, 2.25, 2.75],
    deadlift: [1.0, 1.5, 2.0, 2.5, 3.0],
    ohp: [0.4, 0.55, 0.8, 1.05, 1.35],
    row: [0.5, 0.75, 1.0, 1.5, 1.75],
  },
  F: {
    bench: [0.25, 0.5, 0.75, 1.0, 1.5],
    squat: [0.5, 0.75, 1.25, 1.5, 2.0],
    deadlift: [0.5, 1.0, 1.25, 1.75, 2.5],
    ohp: [0.2, 0.35, 0.5, 0.75, 1.0],
    row: [0.25, 0.4, 0.65, 0.9, 1.2],
  },
};

const LEVEL_NAMES = ["Principiante", "Novato", "Intermedio", "Avanzado", "Élite"];
// Puntaje (0..1 de la escala de rangos) en cada nivel. Élite = Gran Maestro; +15 % sobre élite = Challenger.
const LEVEL_SCORES = [0.1, 0.3, 0.5, 0.72, 0.93];
const CHALLENGER_FACTOR = 1.15;

function anchors(sex: Sex, lift: LiftKey): [number, number][] {
  const std = STANDARDS[sex][lift];
  return [[0, 0], ...std.map((r, i) => [r, LEVEL_SCORES[i]] as [number, number]), [std[4] * CHALLENGER_FACTOR, 1]];
}

/** Puntaje 0..1 para una relación 1RM/peso corporal (interpolación lineal entre niveles). */
export function strengthScore(ratio: number, sex: Sex, lift: LiftKey): number {
  const pts = anchors(sex, lift);
  if (ratio >= pts[pts.length - 1][0]) return 1;
  for (let i = 1; i < pts.length; i++) {
    const [r0, s0] = pts[i - 1];
    const [r1, s1] = pts[i];
    if (ratio < r1) return s0 + ((ratio - r0) / (r1 - r0)) * (s1 - s0);
  }
  return 1;
}

/** Relación 1RM/peso necesaria para un puntaje (inversa de strengthScore). */
function ratioForScore(score: number, sex: Sex, lift: LiftKey): number {
  const pts = anchors(sex, lift);
  for (let i = 1; i < pts.length; i++) {
    const [r0, s0] = pts[i - 1];
    const [r1, s1] = pts[i];
    if (score <= s1) return r0 + ((score - s0) / (s1 - s0)) * (r1 - r0);
  }
  return pts[pts.length - 1][0];
}

export function levelName(ratio: number, sex: Sex, lift: LiftKey): string {
  const std = STANDARDS[sex][lift];
  let level = "Aprendiz";
  std.forEach((r, i) => {
    if (ratio >= r) level = LEVEL_NAMES[i];
  });
  return level;
}

export interface LiftStatus {
  key: LiftKey;
  label: string;
  best: LiftBest | null;
  ratio: number | null;
  rank: Rank | null;
  level: string | null;
  /** 1RM estimado necesario para el siguiente escalón (kg, redondeado hacia arriba a 0,5). */
  next: { label: string; oneRepMax: number; missing: number } | null;
}

export function liftStatuses(data: StrengthResponse | null | undefined): LiftStatus[] {
  const sex: Sex = data?.sex === "F" ? "F" : "M";
  const bw = data?.bodyWeight ?? null;
  return LIFTS.map(({ key, label }) => {
    const best = data?.lifts.find((l) => l.lift === key) ?? null;
    if (!best || !bw) return { key, label, best, ratio: null, rank: null, level: null, next: null };
    const ratio = best.oneRepMax / bw;
    const rank = rankFromScore(strengthScore(ratio, sex, key));
    let next: LiftStatus["next"] = null;
    const target = nextStepStart(rank.step);
    if (target) {
      const needed = Math.ceil(ratioForScore(target.score, sex, key) * bw * 2 - 1e-9) / 2;
      next = { label: target.label, oneRepMax: needed, missing: Math.max(0.5, Math.ceil((needed - best.oneRepMax) * 2 - 1e-9) / 2) };
    }
    return { key, label, best, ratio, rank, level: levelName(ratio, sex, key), next };
  });
}

/** Rango general de fuerza: promedio de los levantamientos con marca. */
export function overallStrength(statuses: LiftStatus[]): Rank | null {
  const ranked = statuses.filter((s) => s.rank);
  if (ranked.length === 0) return null;
  return rankFromScore(ranked.reduce((acc, s) => acc + s.rank!.score, 0) / ranked.length);
}

export function formatKg(v: number): string {
  return `${v.toLocaleString("es-CO", { maximumFractionDigits: 1 })} kg`;
}
