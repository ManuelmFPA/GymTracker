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
    resume,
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
    // Al volver a la app (estaba en segundo plano) revisamos de nuevo: si pasó
    // mucho tiempo sin series, el servidor lo habrá pausado y mostramos el aviso.
    const onVisible = () => {
      if (document.visibilityState === "visible") void loadActive();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleFinish(ask = true) {
    if (ask && !confirm("¿Finalizar el entrenamiento?")) return;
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

  // Se le olvidó finalizarlo: el servidor lo pausó y detuvo el reloj en la última serie.
  if (activeWorkout.status === "PAUSED") {
    const doneSets = activeWorkout.exercises.reduce(
      (n, ex) => n + ex.sets.filter((st) => st.status === "COMPLETED").length,
      0
    );
    const minutes = Math.round((activeWorkout.activeSeconds ?? 0) / 60);
    return (
      <div className="p-4">
        <div className="bg-white rounded-xl border border-amber-200 p-5 space-y-4 shadow-sm">
          <div>
            <p className="text-xs font-medium text-amber-700 uppercase tracking-wide">Entrenamiento en pausa</p>
            <h1 className="text-lg font-semibold text-slate-900 mt-1">
              {activeWorkout.routineName ?? "Entrenamiento libre"}
            </h1>
          </div>
          <p className="text-sm text-slate-600">
            Pasó mucho tiempo sin que registraras series, así que lo pausamos y el tiempo se detuvo en
            tu última serie. ¿Quieres continuar con esta rutina o finalizarla?
          </p>
          <div className="flex gap-3 text-sm">
            <div className="flex-1 bg-slate-50 rounded-lg p-3 text-center">
              <p className="text-lg font-semibold text-slate-900">{doneSets}</p>
              <p className="text-xs text-slate-500">series hechas</p>
            </div>
            <div className="flex-1 bg-slate-50 rounded-lg p-3 text-center">
              <p className="text-lg font-semibold text-slate-900">{minutes} min</p>
              <p className="text-xs text-slate-500">entrenados</p>
            </div>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="space-y-2">
            <button
              onClick={() => void resume()}
              disabled={isLoading}
              className="w-full bg-blue-600 text-white text-sm font-medium py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
            >
              Continuar entrenamiento
            </button>
            <button
              onClick={() => void handleFinish(false)}
              disabled={isLoading}
              className="w-full border border-slate-300 text-slate-800 text-sm font-medium py-3 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition"
            >
              Finalizar y guardar
            </button>
            <button
              onClick={handleCancel}
              disabled={isLoading}
              className="w-full text-xs text-red-500 py-2 hover:underline"
            >
              Descartar entrenamiento
            </button>
          </div>
        </div>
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
        onClick={() => void handleFinish()}
        disabled={isLoading}
        className="w-full bg-blue-600 text-white text-sm font-medium py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
      >
        Finalizar entrenamiento
      </button>


      {newPr && <PrToast message={newPr} onDismiss={clearNewPr} />}
    </div>
  );
}
