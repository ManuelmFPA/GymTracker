import { create } from "zustand";
import { persist } from "zustand/middleware";
import { workoutsApi } from "../api/workouts";
import { offlineQueue, type QueuedSet } from "../hooks/offlineQueue";
import { unlockAudio } from "../utils/sound";
import { ApiRequestError } from "../types/common";
import type {
  FinishWorkoutRequest,
  SetRequest,
  SetResponse,
  WorkoutResponse,
} from "../types/workout";

function optimisticSet(data: SetRequest, existing?: SetResponse): SetResponse {
  return {
    id: existing?.id ?? -Date.now(),
    setNumber: data.setNumber,
    weight: data.weight ?? null,
    repetitions: data.repetitions ?? null,
    rpe: data.rpe ?? null,
    // Una serie en la cola puede ser "marcar" o "desmarcar para editar".
    status: data.completed === false ? "PENDING" : "COMPLETED",
    completedAt: data.completed === false ? null : new Date().toISOString(),
    notes: data.notes ?? null,
    setType: data.setType ?? "NORMAL",
    isPersonalRecord: false,
    prType: null,
  };
}

// Aplica series locales (aún no confirmadas) encima de un workout.
function applySets(
  workout: WorkoutResponse,
  pending: Pick<QueuedSet, "workoutExerciseId" | "data">[]
): WorkoutResponse {
  if (pending.length === 0) return workout;
  return {
    ...workout,
    exercises: workout.exercises.map((ex) => {
      const mine = pending.filter((p) => p.workoutExerciseId === ex.id);
      if (mine.length === 0) return ex;
      let sets = ex.sets;
      for (const { data } of mine) {
        const idx = sets.findIndex((s) => s.setNumber === data.setNumber);
        sets =
          idx >= 0
            ? sets.map((s, i) => (i === idx ? optimisticSet(data, s) : s))
            : [...sets, optimisticSet(data)];
      }
      return { ...ex, sets };
    }),
  };
}

// Garantiza los campos que la UI usa, aunque el dato venga de una versión
// vieja de la app o de un backend que no los mande (evita pantallas rotas).
function normalize(workout: WorkoutResponse): WorkoutResponse {
  return {
    ...workout,
    exercises: (workout.exercises ?? []).map((ex) => ({
      ...ex,
      sets: (ex.sets ?? []).map((s) => ({ ...s, setType: s.setType ?? "NORMAL" })),
      previousSets: ex.previousSets ?? [],
    })),
  };
}

// La respuesta del servidor solo conoce las series que ya recibió: volvemos
// a poner encima las que siguen en la cola para que no se "desmarquen".
function withPending(workout: WorkoutResponse): WorkoutResponse {
  return applySets(normalize(workout), offlineQueue.pendingFor(workout.id));
}

interface WorkoutState {
  activeWorkout: WorkoutResponse | null;
  isLoading: boolean;
  error: string | null;
  // Descanso: se guarda la HORA en que termina (no un contador), así sigue
  // siendo exacto aunque cambies de página, de app o se apague la pantalla.
  restEndsAt: number | null; // timestamp ms
  restDuration: number | null; // segundos totales (para la barra de progreso)
  newPr: string | null; // mensaje del último récord confirmado por el servidor

  loadActive: () => Promise<void>;
  start: (routineId?: number) => Promise<void>;
  completeSet: (
    workoutExerciseId: number,
    data: SetRequest,
    restSeconds: number | null
  ) => void;
  uncompleteSet: (workoutExerciseId: number, data: SetRequest) => void;
  resume: () => Promise<void>;
  finish: (data?: FinishWorkoutRequest) => Promise<WorkoutResponse | null>;
  cancel: () => Promise<void>;
  startRest: (seconds: number) => void;
  adjustRest: (deltaSeconds: number) => void;
  clearRestTimer: () => void;
  clearNewPr: () => void;
  reset: () => void;
}

export const useWorkoutStore = create<WorkoutState>()(
  persist(
    (set, get) => ({
      activeWorkout: null,
      isLoading: false,
      error: null,
      restEndsAt: null,
      restDuration: null,
      newPr: null,

      loadActive: async () => {
        set({ isLoading: true, error: null });
        try {
          const workout = await workoutsApi.getActive();
          // Pausado (p. ej. se le olvidó finalizarlo): no dejamos sonar un descanso viejo.
          const paused = workout.status === "PAUSED";
          set({
            activeWorkout: withPending(workout),
            isLoading: false,
            ...(paused ? { restEndsAt: null, restDuration: null } : {}),
          });
        } catch (err) {
          // 404 = no hay entrenamiento en curso, es un estado válido
          if (err instanceof ApiRequestError && err.status === 404) {
            set({ activeWorkout: null, isLoading: false });
          } else {
            set({ isLoading: false, error: "No se pudo cargar el entrenamiento activo" });
          }
        }
      },

      start: async (routineId) => {
        set({ isLoading: true, error: null });
        try {
          const workout = await workoutsApi.start({ routineId: routineId ?? null });
          set({ activeWorkout: normalize(workout), isLoading: false });
        } catch (err) {
          const message =
            err instanceof ApiRequestError ? err.message : "No se pudo iniciar el entrenamiento";
          set({ isLoading: false, error: message });
          throw err;
        }
      },

      // Actualiza la UI al instante (estado local) y encola el envío real.
      // La reconciliación con la respuesta del servidor llega vía offlineQueue.onSync.
      completeSet: (workoutExerciseId, data, restSeconds) => {
        const current = get().activeWorkout;
        if (!current) return;

        const payload = { ...data, completed: true };
        // Estamos dentro del toque del ✓: momento válido para habilitar el sonido.
        unlockAudio();
        set({
          activeWorkout: applySets(current, [{ workoutExerciseId, data: payload }]),
          error: null,
        });
        // Siempre reinicia el descanso, aunque dure lo mismo que el anterior.
        if (restSeconds && restSeconds > 0) get().startRest(restSeconds);

        offlineQueue.enqueue(current.id, workoutExerciseId, payload);
      },

      // Desmarca una serie para corregir peso/reps/tipo. Va por la misma cola
      // (identificada por ejercicio + número de serie), así que si la serie aún
      // no se había enviado, simplemente reemplaza ese envío pendiente.
      uncompleteSet: (workoutExerciseId, data) => {
        const current = get().activeWorkout;
        if (!current) return;

        const payload = { ...data, completed: false };
        set({
          activeWorkout: applySets(current, [{ workoutExerciseId, data: payload }]),
          error: null,
        });

        offlineQueue.enqueue(current.id, workoutExerciseId, payload);
      },

      resume: async () => {
        const current = get().activeWorkout;
        if (!current) return;
        set({ isLoading: true, error: null });
        try {
          const workout = await workoutsApi.setPaused(current.id, false);
          set({ activeWorkout: withPending(workout), isLoading: false });
        } catch (err) {
          const message =
            err instanceof ApiRequestError ? err.message : "No se pudo continuar el entrenamiento";
          set({ isLoading: false, error: message });
        }
      },

      finish: async (data) => {
        const current = get().activeWorkout;
        if (!current) return null;
        set({ isLoading: true, error: null });
        // Nunca cerrar el entrenamiento con series sin guardar: se perderían.
        const synced = await offlineQueue.drain(current.id);
        if (!synced) {
          const pending = offlineQueue.pendingFor(current.id).length;
          const message = `Aún hay ${pending} serie${pending !== 1 ? "s" : ""} sin guardar. Revisa tu conexión e inténtalo de nuevo.`;
          set({ isLoading: false, error: message });
          throw new Error(message);
        }
        try {
          const finished = await workoutsApi.finish(current.id, data);
          set({ activeWorkout: null, isLoading: false, restEndsAt: null, restDuration: null });
          return finished ?? current;
        } catch (err) {
          const message =
            err instanceof ApiRequestError ? err.message : "No se pudo finalizar el entrenamiento";
          set({ isLoading: false, error: message });
          throw err;
        }
      },

      cancel: async () => {
        const current = get().activeWorkout;
        if (!current) return;
        set({ isLoading: true, error: null });
        try {
          await workoutsApi.cancel(current.id);
          set({ activeWorkout: null, isLoading: false, restEndsAt: null, restDuration: null });
        } catch {
          set({ isLoading: false, error: "No se pudo cancelar el entrenamiento" });
        }
      },

      startRest: (seconds) =>
        set({ restEndsAt: Date.now() + seconds * 1000, restDuration: seconds }),
      adjustRest: (delta) => {
        const { restEndsAt, restDuration } = get();
        if (restEndsAt == null) return;
        const ends = Math.max(Date.now(), restEndsAt + delta * 1000);
        set({ restEndsAt: ends, restDuration: Math.max(1, (restDuration ?? 0) + delta) });
      },
      clearRestTimer: () => set({ restEndsAt: null, restDuration: null }),
      clearNewPr: () => set({ newPr: null }),
      // Al iniciar/cerrar sesión: nunca mostrar el entrenamiento guardado de otra sesión.
      reset: () =>
        set({ activeWorkout: null, error: null, restEndsAt: null, restDuration: null, newPr: null }),
    }),
    {
      // Persistimos el entrenamiento activo para que sobreviva un refresh
      // de página a mitad de sesión (punto "offline-first" del plan original).
      name: "gym-tracker:active-workout",
      partialize: (state) => ({
        activeWorkout: state.activeWorkout,
        restEndsAt: state.restEndsAt,
        restDuration: state.restDuration,
      }),
      // Subir la versión descarta lo guardado por versiones anteriores de la app
      // (su forma ya no coincide y rompía la pantalla de Entrenar). El servidor
      // es la fuente de verdad: Entrenar lo vuelve a pedir al abrirse.
      version: 2,
      migrate: () => ({ activeWorkout: null, restEndsAt: null, restDuration: null }),
    }
  )
);

// Cuando la cola offline logra sincronizar una serie, reconciliamos el
// workout local con la versión real del servidor (ids reales, PRs, etc.)
// — pero solo si sigue siendo el mismo entrenamiento activo.
offlineQueue.onSync((serverWorkout) => {
  const current = useWorkoutStore.getState().activeWorkout;
  if (!current || current.id !== serverWorkout.id) return;

  // Antes de reemplazar el estado, comparamos contra lo que había para
  // detectar si el servidor confirmó un récord que la UI aún no mostró
  // (la actualización optimista no puede saber esto de antemano).
  for (const serverEx of serverWorkout.exercises) {
    const localEx = current.exercises.find((e) => e.id === serverEx.id);
    for (const serverSet of serverEx.sets) {
      if (!serverSet.isPersonalRecord) continue;
      const localSet = localEx?.sets.find((s) => s.setNumber === serverSet.setNumber);
      if (localSet && !localSet.isPersonalRecord) {
        useWorkoutStore.setState({
          newPr: `${serverEx.exerciseName}: ${serverSet.weight}kg x ${serverSet.repetitions} (${serverSet.prType})`,
        });
      }
    }
  }

  useWorkoutStore.setState({ activeWorkout: withPending(serverWorkout) });
});

offlineQueue.onError((message) => {
  // Recargamos del servidor para que la UI muestre la verdad (la serie
  // rechazada vuelve a quedar sin marcar) y luego mostramos el error.
  void useWorkoutStore
    .getState()
    .loadActive()
    .then(() => useWorkoutStore.setState({ error: message }));
});
