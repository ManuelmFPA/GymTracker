import { PartyPopper } from "lucide-react";
import type { WorkoutResponse } from "../types/workout";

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

      <button
        onClick={onDone}
        className="w-full bg-slate-900 text-white text-sm font-medium py-3 rounded-lg hover:bg-slate-800"
      >
        Listo
      </button>
    </div>
  );
}
