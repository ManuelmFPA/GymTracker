import { useState } from "react";
import { Check, PartyPopper } from "lucide-react";
import { routinesApi } from "../api/routines";
import { ApiRequestError } from "../types/common";
import type { WorkoutResponse } from "../types/workout";
import { countCompletedSets, workoutToRoutine } from "../utils/workoutToRoutine";

function formatDuration(seconds: number | null): string {
  if (!seconds) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h === 0 && m === 0) return "< 1 min";
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

function defaultName(workout: WorkoutResponse): string {
  if (workout.routineName) return `${workout.routineName} (mi versión)`;
  const date = new Date(workout.startTime).toLocaleDateString("es-CO", { day: "numeric", month: "short" });
  return `Entreno del ${date}`;
}

/** Resumen al terminar, con la opción de guardar lo que hiciste como rutina. */
export function WorkoutSummary({ workout, onDone }: { workout: WorkoutResponse; onDone: () => void }) {
  const sets = countCompletedSets(workout);
  const exercisesDone = workout.exercises.filter((ex) => ex.sets.some((s) => s.status === "COMPLETED")).length;
  const [name, setName] = useState(() => defaultName(workout));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const request = workoutToRoutine(workout, name);
    if (!request.name) return setError("Ponle un nombre a la rutina");
    if (request.exercises.length === 0) return setError("No completaste ninguna serie para guardar");
    setSaving(true);
    setError(null);
    try {
      const routine = await routinesApi.create(request);
      setSaved(routine.name);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "No se pudo guardar la rutina");
    } finally {
      setSaving(false);
    }
  }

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

      {exercisesDone > 0 && (
        <form onSubmit={save} className="bg-white rounded-xl shadow p-4 space-y-3">
          <div>
            <p className="font-medium text-slate-900">Guardar como rutina</p>
            <p className="text-xs text-slate-500">
              {exercisesDone === 1 ? "Con el ejercicio que hiciste" : `Con los ${exercisesDone} ejercicios que hiciste`}, tus
              series y las repeticiones que lograste.
            </p>
          </div>
          {saved ? (
            <p className="text-sm text-green-700 flex items-center gap-1.5">
              <Check size={16} /> Guardada como «{saved}». La encuentras en Rutinas.
            </p>
          ) : (
            <div className="flex gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={120}
                aria-label="Nombre de la rutina"
                className="flex-1 min-w-0 border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={saving}
                className="bg-blue-600 text-white text-sm font-medium px-3 py-2 rounded-lg disabled:opacity-50"
              >
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </form>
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
