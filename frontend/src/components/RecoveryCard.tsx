import type { MuscleWork } from "../types/progress";
import { exerciseVisual, type MuscleShape } from "../utils/exerciseMedia";
import { MuscleMap } from "./MuscleMap";

// Un músculo grande trabajado como principal tarda ~72 h en recuperarse; como
// secundario se cuenta como si hubiera sido un día antes (se cansa menos).
const SECONDARY_BONUS_HOURS = 24;

const LEVELS = [
  { maxHours: 24, color: "#ef4444", label: "Recién entrenado" },
  { maxHours: 48, color: "#f97316", label: "Recuperándose" },
  { maxHours: 72, color: "#facc15", label: "Casi listo" },
] as const;
const READY = { color: "#4ade80", label: "Listo" };

// Nombres para mostrar de cada forma del dibujo.
const SHAPE_LABEL: Record<MuscleShape, string> = {
  Cuello: "Cuello", Deltoides: "Hombros", "Deltoides post.": "Hombro posterior", Pectoral: "Pecho",
  Bíceps: "Bíceps", Tríceps: "Tríceps", Antebrazo: "Antebrazos", Oblicuo: "Oblicuos", Abdomen: "Abdomen",
  Abductor: "Abductores", Aductor: "Aductores", Cuádriceps: "Cuádriceps", Femoral: "Femorales",
  Glúteo: "Glúteos", Gemelo: "Gemelos", Sóleo: "Sóleo", Trapecio: "Trapecio", Dorsal: "Espalda",
  Lumbar: "Lumbar",
};

/** Horas "efectivas" desde que se trabajó cada músculo en los últimos días. */
export function recoveryHours(work: MuscleWork[]): Map<MuscleShape, number> {
  const hours = new Map<MuscleShape, number>();
  const note = (shape: MuscleShape, h: number) => hours.set(shape, Math.min(hours.get(shape) ?? Infinity, h));
  for (const w of work) {
    const v = exerciseVisual(w.exerciseName, w.primaryMuscle, w.muscleGroup);
    v.primary.forEach((m) => note(m, w.hoursAgo));
    v.secondary.forEach((m) => note(m, w.hoursAgo + SECONDARY_BONUS_HOURS));
  }
  return hours;
}

function levelOf(h: number | undefined) {
  if (h == null) return READY;
  return LEVELS.find((l) => h < l.maxHours) ?? READY;
}

/** Cuerpo coloreado según cuánto descanso lleva cada músculo, y qué conviene entrenar hoy. */
export function RecoveryCard({ work }: { work: MuscleWork[] }) {
  const hours = recoveryHours(work);
  const colors: Partial<Record<MuscleShape, string>> = {};
  (Object.keys(SHAPE_LABEL) as MuscleShape[]).forEach((m) => {
    colors[m] = levelOf(hours.get(m)).color;
  });

  const namesWhere = (test: (h: number) => boolean) => [
    ...new Set(
      [...hours.entries()]
        .filter(([, h]) => test(h))
        .sort((a, b) => a[1] - b[1])
        .map(([m]) => SHAPE_LABEL[m])
    ),
  ];
  const tired = namesWhere((h) => h < 48);
  const almost = namesWhere((h) => h >= 48 && h < 72).filter((n) => !tired.includes(n));
  const message =
    tired.length > 0
      ? `Dale descanso a: ${tired.join(", ")}.${almost.length ? ` Casi listos: ${almost.join(", ")}.` : ""}`
      : almost.length > 0
        ? `Casi todo recuperado. ${almost.join(", ")} ya casi está${almost.length > 1 ? "n" : ""} listo${almost.length > 1 ? "s" : ""}.`
        : "Todo tu cuerpo está recuperado: puedes entrenar lo que quieras. 💪";

  return (
    <div className="bg-white rounded-xl shadow p-4">
      <p className="font-medium text-slate-900">Recuperación muscular</p>
      <p className="text-xs text-slate-500 mb-3">Según lo que entrenaste en los últimos días.</p>
      <div className="flex items-center gap-4">
        <MuscleMap colors={colors} className="w-40 shrink-0" />
        <div className="flex-1 space-y-2 text-sm">
          {[...LEVELS, READY].map((l) => (
            <p key={l.label} className="flex items-center gap-2 text-slate-600">
              <span className="inline-block w-3 h-3 rounded-sm shrink-0" style={{ background: l.color }} />
              {l.label}
            </p>
          ))}
        </div>
      </div>
      <p className="text-sm text-slate-700 mt-3">{message}</p>
    </div>
  );
}
