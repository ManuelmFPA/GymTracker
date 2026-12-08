import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { routinesApi } from "../api/routines";
import { ApiRequestError } from "../types/common";
import type { SharedRoutineResponse } from "../types/routine";

// Lo que ve quien abre el enlace de una rutina compartida: vista previa y
// botón para guardar una copia en sus rutinas.
export default function RutinaCompartida() {
  const { code = "" } = useParams();
  const navigate = useNavigate();

  const [routine, setRoutine] = useState<SharedRoutineResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setIsLoading(true);
    setError(null);
    routinesApi
      .getShared(code)
      .then(setRoutine)
      .catch((err) =>
        setError(
          err instanceof ApiRequestError ? err.message : "No se pudo cargar la rutina compartida"
        )
      )
      .finally(() => setIsLoading(false));
  }, [code]);

  async function handleSave() {
    setIsSaving(true);
    setError(null);
    try {
      await routinesApi.importShared(code);
      navigate("/rutinas", { replace: true, state: { imported: routine?.name } });
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "No se pudo guardar la rutina");
      setIsSaving(false);
    }
  }

  if (isLoading) return <p className="p-4 text-sm text-slate-500">Cargando rutina...</p>;

  if (!routine) {
    return (
      <div className="p-4 space-y-3">
        <h1 className="text-xl font-semibold text-slate-900">Rutina compartida</h1>
        <p className="text-sm text-red-600">{error}</p>
        <Link to="/rutinas" className="text-sm text-blue-600 hover:underline">
          Ir a mis rutinas
        </Link>
      </div>
    );
  }

  const exercises = [...routine.exercises].sort((a, b) => a.exerciseOrder - b.exerciseOrder);

  return (
    <div className="p-4 space-y-4 pb-24">
      <div>
        <p className="text-xs text-slate-400">
          {routine.own ? "Tu rutina compartida" : `Compartida por ${routine.authorName}`}
        </p>
        <h1 className="text-xl font-semibold text-slate-900">{routine.name}</h1>
        {routine.description && <p className="text-sm text-slate-500">{routine.description}</p>}
      </div>

      <ul className="bg-white rounded-lg shadow divide-y divide-slate-100">
        {exercises.map((ex, i) => (
          <li key={ex.id} className="p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900">
                {i + 1}. {ex.exerciseName}
              </p>
              <p className="text-xs text-slate-400">{ex.muscleGroup}</p>
            </div>
            <div className="text-right text-xs text-slate-500 shrink-0">
              <p>
                {ex.targetSets} series
                {ex.targetRepsMin || ex.targetRepsMax
                  ? ` × ${[ex.targetRepsMin, ex.targetRepsMax].filter(Boolean).join("-")} reps`
                  : ""}
              </p>
              {ex.restSeconds ? <p>{ex.restSeconds}s descanso</p> : null}
              {ex.notes ? <p className="text-amber-700">{ex.notes}</p> : null}
            </div>
          </li>
        ))}
      </ul>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        onClick={handleSave}
        disabled={isSaving}
        className="w-full bg-blue-600 text-white text-sm font-medium py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
      >
        {isSaving ? "Guardando..." : routine.own ? "Guardar una copia" : "Guardar en mis rutinas"}
      </button>
      <p className="text-xs text-slate-400 text-center">
        Se guarda una copia tuya: puedes editarla sin afectar la original.
      </p>
    </div>
  );
}
