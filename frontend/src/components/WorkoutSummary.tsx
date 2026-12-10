import { PartyPopper } from "lucide-react";
import type { WorkoutResponse } from "../types/workout";
import { exerciseVisual, type MuscleShape } from "../utils/exerciseMedia";
import { MuscleMap } from "./MuscleMap";

/** Músculos trabajados en el entreno y series efectivas por grupo muscular. */
function workedMuscles(workout: WorkoutResponse) {
  const primary = new Set<MuscleShape>();
  const secondary = new Set<MuscleShape>();
  const byGroup = new Map<string, number>();
  for (const ex of workout.exercises) {
    const done = ex.sets.filter((s) => s.status === "COMPLETED" && s.setType !== "WARMUP").length;
    if (done === 0) continue;
    const v = exerciseVisual(ex.exerciseName, null, ex.muscleGroup);
    v.primary.forEach((m) => primary.add(m));
    v.secondary.forEach((m) => secondary.add(m));
    byGroup.set(ex.muscleGroup, (byGroup.get(ex.muscleGroup) ?? 0) + done);
  }
  primary.forEach((m) => secondary.delete(m));
  const groups = [...byGroup.entries()].sort((a, b) => b[1] - a[1]);
  return { primary, secondary, groups };
}

function countCompletedSets(workout: WorkoutResponse): number {
  return workout.exercises.reduce(
    (acc, ex) => acc + ex.sets.filter((s) => s.status === "COMPLETED" && s.setType !== "WARMUP").length,
    0
  );
}

function formatDuration(seconds: number | null): string {
  if (!seconds) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h === 0 && m === 0) return "< 1 min";
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

/** Resumen al terminar el entrenamiento. */
export function WorkoutSummary({ workout, onDone }: { workout: WorkoutResponse; onDone: () => void }) {
  const sets = countCompletedSets(workout);
  const worked = workedMuscles(workout);

  return (
    <div className="p-4 space-y-4">
      <div className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white rounded-xl p-5 text-center shadow">
        <PartyPopper className="mx-auto mb-2" size={32} />
        <h1 className="text-xl font-bold">¡Entreno terminado!</h1>
        <p className="text-sm opacity-90">{workout.routineName ?? "Entrenamiento libre"}</p>
        <div className="grid grid-cols-3 gap-2 mt-4">
          {[
            ["Duración", formatDuration(workout.durationSeconds)],
            ["Series", String(sets)],
            ["Volumen", workout.totalVolume ? `${Math.round(workout.totalVolume).toLocaleString("es-CO")} kg` : "—"],
          ].map(([label, value]) => (
            <div key={label} className="bg-white/15 rounded-lg py-2">
              <p className="text-lg font-semibold leading-tight">{value}</p>
              <p className="text-[11px] opacity-80">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {worked.groups.length > 0 && (
        <div className="bg-white rounded-xl shadow p-4">
          <p className="font-medium text-slate-900 mb-3">Lo que trabajaste hoy</p>
          <div className="flex items-center gap-4">
            <MuscleMap
              primary={worked.primary}
              secondary={worked.secondary}
              className="w-36 shrink-0 animate-[pop_0.5s_ease-out]"
            />
            <ul className="flex-1 space-y-1.5">
              {worked.groups.map(([group, n]) => (
                <li key={group} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700">{group}</span>
                  <span className="text-xs font-medium text-red-700 bg-red-50 rounded-full px-2 py-0.5">
                    {n} serie{n === 1 ? "" : "s"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <button
        onClick={onDone}
        className="w-full bg-slate-900 text-white text-sm font-medium py-3 rounded-lg hover:bg-slate-800"
      >
        Listo
      </button>
    </div>
  );
}
