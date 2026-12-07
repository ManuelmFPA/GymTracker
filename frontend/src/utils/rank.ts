// Sistema de rangos por músculo, al estilo de una clasificatoria:
// tu primera medida es Hierro IV y tu meta es Challenger.

export interface Tier {
  id: string;
  name: string;
  color: string; // color principal
  light: string; // color claro (fondos)
  divided: boolean; // tiene divisiones IV..I
}

export const TIERS: Tier[] = [
  { id: "iron", name: "Hierro", color: "#6b6460", light: "#ece9e7", divided: true },
  { id: "bronze", name: "Bronce", color: "#a5673f", light: "#f6e7dc", divided: true },
  { id: "silver", name: "Plata", color: "#7d8fa3", light: "#eef2f6", divided: true },
  { id: "gold", name: "Oro", color: "#d4a21a", light: "#fbf3d9", divided: true },
  { id: "platinum", name: "Platino", color: "#1fa3a0", light: "#ddf4f3", divided: true },
  { id: "emerald", name: "Esmeralda", color: "#14a05c", light: "#dcf5e8", divided: true },
  { id: "diamond", name: "Diamante", color: "#5b7cf5", light: "#e5ebff", divided: true },
  { id: "master", name: "Maestro", color: "#9c4fd6", light: "#f2e6fb", divided: false },
  { id: "grandmaster", name: "Gran Maestro", color: "#d8343f", light: "#fde4e6", divided: false },
  { id: "challenger", name: "Challenger", color: "#e8b923", light: "#fdf5d6", divided: false },
];

export const UNRANKED_COLOR = "#e5e7eb"; // gris muy claro: "vacío", distinto de Plata
const DIVISIONS = ["IV", "III", "II", "I"];

// Escalones: 7 rangos × 4 divisiones = 28, más Maestro, Gran Maestro y Challenger.
interface Step { tier: number; division: string | null; from: number; to: number }
const DIVIDED_END = 0.85; // Diamante I termina al 85 % del camino (puntaje)
const MASTER_END = 0.93;
const STEPS: Step[] = (() => {
  const steps: Step[] = [];
  const n = 28;
  for (let i = 0; i < n; i++) {
    steps.push({
      tier: Math.floor(i / 4),
      division: DIVISIONS[i % 4],
      from: (i / n) * DIVIDED_END,
      to: ((i + 1) / n) * DIVIDED_END,
    });
  }
  steps.push({ tier: 7, division: null, from: DIVIDED_END, to: MASTER_END });
  steps.push({ tier: 8, division: null, from: MASTER_END, to: 1 });
  steps.push({ tier: 9, division: null, from: 1, to: 1 });
  return steps;
})();

/** Curva: los primeros ascensos llegan rápido, los últimos cuestan más (como en la vida real). */
const CURVE = 0.8;

export interface Rank {
  step: number; // 0 (Hierro IV) .. 30 (Challenger)
  tier: Tier;
  division: string | null;
  lp: number; // 0..99 puntos dentro del escalón
  score: number; // 0..1
  label: string; // "Oro II"
}

export function rankFromScore(score: number): Rank {
  const s = Math.max(0, Math.min(1, score));
  let idx = STEPS.findIndex((st) => s < st.to);
  if (idx === -1) idx = STEPS.length - 1; // s = 1 → Challenger
  const st = STEPS[idx];
  const lp = st.to > st.from ? Math.min(99, Math.floor(((s - st.from) / (st.to - st.from)) * 100)) : 100;
  const tier = TIERS[st.tier];
  return {
    step: idx,
    tier,
    division: st.division,
    lp,
    score: s,
    label: st.division ? `${tier.name} ${st.division}` : tier.name,
  };
}

/** Puntaje donde empieza el escalón siguiente (null si ya es Challenger). */
export function nextStepStart(step: number): { score: number; label: string } | null {
  const next = STEPS[step + 1];
  if (!next) return null;
  const tier = TIERS[next.tier];
  return { score: next.from, label: next.division ? `${tier.name} ${next.division}` : tier.name };
}

/** Avance lineal 0..1 desde la medida inicial hasta la meta (sirve para subir o para bajar, p. ej. cintura). */
export function progressOf(value: number, start: number, goal: number): number {
  if (goal === start) return reached(value, start, goal) ? 1 : 0;
  return Math.max(0, Math.min(1, (value - start) / (goal - start)));
}

function reached(value: number, start: number, goal: number): boolean {
  return goal >= start ? value >= goal : value <= goal;
}

export function scoreOf(value: number, start: number, goal: number): number {
  return Math.pow(progressOf(value, start, goal), CURVE);
}

/** Medida necesaria para alcanzar un puntaje dado. */
export function valueForScore(score: number, start: number, goal: number): number {
  return start + Math.pow(score, 1 / CURVE) * (goal - start);
}

/** Margen de error típico de la cinta. Bajar menos que esto no te quita rango. */
export const NOISE_CM = 0.5;

export interface Point { date: string; value: number; id?: number }

export interface ZoneStatus {
  start: number;
  latest: number;
  previous: number | null;
  delta: number | null; // latest − previous
  goal: number | null;
  direction: "up" | "down";
  rank: Rank | null;
  prevRank: Rank | null;
  /** La última medida fue algo peor que la anterior, pero dentro del margen de error. */
  protectedDrop: boolean;
  /** Siguiente escalón y cuánto falta (cm, siempre positivo). */
  next: { label: string; missing: number; value: number } | null;
  progressPct: number; // 0..100 del camino inicial → meta
}

/** Valor que cuenta para el rango en la posición i, aplicando la protección por margen de error. */
function effectiveAt(points: Point[], i: number, direction: "up" | "down"): { value: number; protectedDrop: boolean } {
  const v = points[i].value;
  if (i === 0) return { value: v, protectedDrop: false };
  const prev = effectiveAt(points, i - 1, direction).value;
  const worse = direction === "up" ? prev - v : v - prev;
  if (worse > 0 && worse < NOISE_CM) return { value: prev, protectedDrop: true };
  return { value: v, protectedDrop: false };
}

export function zoneStatus(points: Point[], goal: number | null): ZoneStatus | null {
  if (points.length === 0) return null;
  const start = points[0].value;
  const latest = points[points.length - 1].value;
  const previous = points.length > 1 ? points[points.length - 2].value : null;
  const direction: "up" | "down" = goal != null && goal < start ? "down" : "up";
  const base = {
    start,
    latest,
    previous,
    delta: previous == null ? null : Math.round((latest - previous) * 10) / 10,
    goal,
    direction,
  };
  if (goal == null) {
    return { ...base, rank: null, prevRank: null, protectedDrop: false, next: null, progressPct: 0 };
  }
  const last = effectiveAt(points, points.length - 1, direction);
  const rank = rankFromScore(scoreOf(last.value, start, goal));
  const prevRank =
    points.length > 1
      ? rankFromScore(scoreOf(effectiveAt(points, points.length - 2, direction).value, start, goal))
      : null;

  let next: ZoneStatus["next"] = null;
  if (rank.step < STEPS.length - 1) {
    const nextStep = STEPS[rank.step + 1];
    const needed = valueForScore(nextStep.from, start, goal);
    const tier = TIERS[nextStep.tier];
    // Redondeo hacia la meta: la medida mostrada sí alcanza el siguiente escalón.
    const value = direction === "up" ? Math.ceil(needed * 10 - 1e-9) / 10 : Math.floor(needed * 10 + 1e-9) / 10;
    next = {
      label: nextStep.division ? `${tier.name} ${nextStep.division}` : tier.name,
      value,
      missing: Math.max(0.1, Math.round(Math.abs(value - latest) * 10) / 10),
    };
  }
  return {
    ...base,
    rank,
    prevRank,
    protectedDrop: last.protectedDrop,
    next,
    progressPct: Math.round(progressOf(last.value, start, goal) * 100),
  };
}

/** Rango general: promedio de los puntajes de todas las zonas con meta. */
export function overallRank(statuses: (ZoneStatus | null)[]): Rank | null {
  const ranked = statuses.filter((s): s is ZoneStatus => !!s?.rank);
  if (ranked.length === 0) return null;
  const avg = ranked.reduce((acc, s) => acc + s.rank!.score, 0) / ranked.length;
  return rankFromScore(avg);
}

export function formatCm(v: number): string {
  return `${v.toLocaleString("es-CO", { maximumFractionDigits: 1 })} cm`;
}
