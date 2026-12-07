import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useWorkoutStore } from "../store/workoutStore";
import { useOfflineQueue } from "../hooks/useOfflineQueue";
import { SetTracker } from "../components/SetTracker";
import { PrToast } from "../components/PrToast";
import { WorkoutSummary } from "../components/WorkoutSummary";
import type { WorkoutResponse } from "../types/workout";

export default function Entrenar() {
  const {
    activeWorkout,
    isLoading,
    error,
    newPr,
    loadActive,
    completeSet,
    uncompleteSet,
    finish,
    cancel,
    clearNewPr,
  } = useWorkoutStore();
  const { pendingCount } = useOfflineQueue();
  const navigate = useNavigate();
  const [finished, setFinished] = useState<WorkoutResponse | null>(null);

  // Siempre pedimos el estado real al servidor al abrir la pantalla; mientras
  // llega se muestra la copia local (y las series pendientes se conservan).
  useEffect(() => {
    loadActive();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleFinish() {
    if (!confirm("¿Finalizar el entrenamiento?")) return;
    try {
      const done = await finish();
      if (done) {
        setFinished(done);
        window.scrollTo({ top: 0 });
      } else {
        navigate("/");
      }
    } catch {
      // El error ya se muestra en pantalla (store.error); nos quedamos aquí.
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function handleCancel() {
    if (!confirm("¿Cancelar este entrenamiento? Se perderá el progreso.")) return;
    await cancel();
    navigate("/");
  }

  if (finished) {
    return <WorkoutSummary workout={finished} onDone={() => navigate("/")} />;
  }

  if (isLoading && !activeWorkout) {
    return <p className="p-4 text-sm text-slate-500">Cargando...</p>;
  }

  if (!activeWorkout) {
    return (
      <div className="p-4">
        <h1 className="text-xl font-semibold text-slate-900 mb-2">Entrenar</h1>
        <p className="text-sm text-slate-500">
          No tienes un entrenamiento en curso. Inicia uno desde Rutinas.
        </p>
        {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
      </div>
    );
  }

  return (
    <div className="p-4 space-y-3 pb-24">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {activeWorkout.routineName ?? "Entrenamiento libre"}
          </h1>
          {pendingCount > 0 && (
            <p className="text-xs text-amber-600">
              Sincronizando {pendingCount} serie{pendingCount !== 1 ? "s" : ""}...
            </p>
          )}
        </div>
        <button onClick={handleCancel} className="text-xs text-red-500 hover:underline">
          Cancelar
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {[...activeWorkout.exercises]
        .sort((a, b) => a.exerciseOrder - b.exerciseOrder)
        .map((ex) => (
          <SetTracker
            key={ex.id}
            workoutExercise={ex}
            onCompleteSet={(setNumber, weight, reps, setType) =>
              completeSet(
                ex.id,
                { setNumber, weight, repetitions: reps, setType },
                ex.restSeconds
              )
            }
            onUncompleteSet={(setNumber, weight, reps, setType) =>
              uncompleteSet(ex.id, { setNumber, weight, repetitions: reps, setType })
            }
          />
        ))}

      <button
        onClick={handleFinish}
        disabled={isLoading}
        className="w-full bg-blue-600 text-white text-sm font-medium py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
      >
        Finalizar entrenamiento
      </button>


      {newPr && <PrToast message={newPr} onDismiss={clearNewPr} />}
    </div>
  );
}
