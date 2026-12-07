import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { routinesApi } from "../api/routines";
import { useWorkoutStore } from "../store/workoutStore";
import type { RoutineResponse } from "../types/routine";
import { ApiRequestError } from "../types/common";
import { ShareRoutineModal } from "../components/ShareRoutineModal";

export default function Rutinas() {
  const [routines, setRoutines] = useState<RoutineResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [startingId, setStartingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [sharing, setSharing] = useState<RoutineResponse | null>(null);
  const [codeInput, setCodeInput] = useState("");

  const { activeWorkout, start, loadActive } = useWorkoutStore();
  const navigate = useNavigate();
  const location = useLocation();
  // Nombre de la rutina recién guardada desde un enlace compartido (aviso verde).
  const importedState = location.state as { imported?: string; missing?: string[] } | null;
  const importedName = importedState?.imported;
  const importedMissing = importedState?.missing ?? [];

  function handleShareCodeChange(routineId: number, code: string | null) {
    setRoutines((prev) => prev.map((r) => (r.id === routineId ? { ...r, shareCode: code } : r)));
  }

  // Acepta el código solo o el enlace completo pegado.
  function handleOpenCode() {
    const raw = codeInput.trim();
    const code = (raw.split("/").filter(Boolean).pop() ?? "").toUpperCase();
    if (code) navigate(`/rutinas/compartida/${encodeURIComponent(code)}`);
  }

  useEffect(() => {
    setIsLoading(true);
    setLoadError(null);
    routinesApi
      .getAll()
      .then(setRoutines)
      .catch((err) =>
        setLoadError(
          err instanceof ApiRequestError ? err.message : "No se pudieron cargar tus rutinas"
        )
      )
      .finally(() => setIsLoading(false));
  }, [reloadKey]);

  async function handleStart(routineId: number) {
    if (activeWorkout) {
      // Ya hay un entrenamiento en curso (posiblemente de otra rutina):
      // no iniciamos uno nuevo encima, lo mandamos a continuar el actual.
      navigate("/entrenar");
      return;
    }
    setStartingId(routineId);
    setActionError(null);
    try {
      await start(routineId);
      navigate("/entrenar");
    } catch (err) {
      // 409 = ya hay un entrenamiento abierto en el servidor (aunque este
      // dispositivo no lo supiera): lo cargamos y lo continuamos.
      if (err instanceof ApiRequestError && err.status === 409) {
        await loadActive();
        if (useWorkoutStore.getState().activeWorkout) {
          navigate("/entrenar");
          return;
        }
      }
      setActionError(
        err instanceof ApiRequestError ? err.message : "No se pudo iniciar el entrenamiento"
      );
    } finally {
      setStartingId(null);
    }
  }

  async function handleDelete(routine: RoutineResponse) {
    const confirmed = window.confirm(
      `¿Eliminar la rutina "${routine.name}"? Esta acción no se puede deshacer.`
    );
    if (!confirmed) return;

    setDeletingId(routine.id);
    setActionError(null);
    try {
      await routinesApi.delete(routine.id);
      setRoutines((prev) => prev.filter((r) => r.id !== routine.id));
    } catch (err) {
      setActionError(
        err instanceof ApiRequestError ? err.message : "No se pudo eliminar la rutina"
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold text-slate-900">Rutinas</h1>
        <Link to="/ejercicios" className="text-sm text-blue-600 hover:underline">
          Ver ejercicios
        </Link>
      </div>

      <Link
        to="/rutinas/nueva"
        className="block w-full text-center bg-blue-600 text-white text-sm font-medium py-2.5 rounded-lg hover:bg-blue-700 transition mb-4"
      >
        + Nueva rutina
      </Link>

      <Link
        to="/rutinas/plantillas"
        className="block w-full text-center border border-blue-200 text-blue-700 text-sm font-medium py-2.5 rounded-lg hover:bg-blue-50 transition mb-4 -mt-2"
      >
        Usar una plantilla (Push/Pull/Legs, Torso/Pierna...)
      </Link>

      {importedName && (
        <p className="text-sm text-green-700 bg-green-50 rounded-lg p-3 mb-3">
          ✓ {importedName.includes(",") ? `Se guardaron: ${importedName}.` : `"${importedName}" se guardó en tus rutinas.`}
          {importedMissing.length > 0 && (
            <span className="block text-amber-700 mt-1">
              Se omitieron ejercicios que no están en tu lista: {importedMissing.join(", ")}.
            </span>
          )}
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleOpenCode();
        }}
        className="flex gap-2 mb-4"
      >
        <input
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          placeholder="¿Te pasaron un código o enlace?"
          autoCapitalize="characters"
          className="flex-1 min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={!codeInput.trim()}
          className="shrink-0 bg-slate-100 text-slate-700 text-sm font-medium px-3 rounded-lg hover:bg-slate-200 disabled:opacity-50"
        >
          Abrir
        </button>
      </form>

      {isLoading && <p className="text-sm text-slate-500">Cargando...</p>}

      {!isLoading && loadError && (
        <div className="bg-red-50 rounded-lg p-4 mb-3">
          <p className="text-sm text-red-600 mb-2">{loadError}</p>
          <button
            onClick={() => setReloadKey((k) => k + 1)}
            className="text-sm font-medium text-red-700 hover:underline"
          >
            Reintentar
          </button>
        </div>
      )}

      {actionError && <p className="text-sm text-red-600 mb-2">{actionError}</p>}

      {!isLoading && !loadError && routines.length === 0 && (
        <p className="text-sm text-slate-500">
          Todavía no tienes rutinas creadas. Usa el botón de arriba para crear la primera.
        </p>
      )}

      <ul className="space-y-2">
        {routines.map((r) => (
          <li key={r.id} className="bg-white rounded-lg shadow p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-medium text-slate-900">{r.name}</p>
                {r.description && <p className="text-sm text-slate-500">{r.description}</p>}
                <p className="text-xs text-slate-400 mt-1">
                  {r.exercises.length} ejercicio{r.exercises.length !== 1 ? "s" : ""}
                  {r.shareCode && <span className="ml-2 text-blue-500">· Compartida</span>}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-2">
                <button
                  onClick={() => setSharing(r)}
                  className="text-xs font-medium text-blue-600 hover:text-blue-800"
                >
                  Compartir
                </button>
                <Link
                  to={`/rutinas/${r.id}/editar`}
                  className="text-xs font-medium text-slate-500 hover:text-blue-600"
                >
                  Editar
                </Link>
                <button
                  onClick={() => handleDelete(r)}
                  disabled={deletingId === r.id}
                  className="text-xs font-medium text-red-500 hover:text-red-700 disabled:opacity-50"
                >
                  {deletingId === r.id ? "Eliminando..." : "Eliminar"}
                </button>
              </div>
            </div>

            <button
              onClick={() => handleStart(r.id)}
              disabled={startingId === r.id}
              className="w-full mt-3 bg-blue-600 text-white text-sm font-medium py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {startingId === r.id ? "Iniciando..." : "Iniciar entrenamiento"}
            </button>
          </li>
        ))}
      </ul>
      {sharing && (
        <ShareRoutineModal
          routine={sharing}
          onClose={() => setSharing(null)}
          onShareCodeChange={handleShareCodeChange}
        />
      )}
    </div>
  );
}
