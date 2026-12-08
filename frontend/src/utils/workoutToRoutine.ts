import type { RoutineRequest } from "../types/routine";
import type { WorkoutResponse } from "../types/workout";

/**
 * Convierte un entrenamiento hecho en una rutina: cada ejercicio con al menos una serie
 * completada, con tantas series como hiciste (sin contar calentamiento) y el rango de
 * repeticiones que realmente lograste.
 */
export function workoutToRoutine(workout: WorkoutResponse, name: string): RoutineRequest {
  const exercises = [...workout.exercises]
    .sort((a, b) => a.exerciseOrder - b.exerciseOrder)
    .map((ex) => {
      const done = ex.sets.filter((s) => s.status === "COMPLETED" && s.setType !== "WARMUP");
      const reps = done.map((s) => s.repetitions).filter((r): r is number => r != null && r > 0);
      return {
        exerciseId: ex.exerciseId,
        targetSets: done.length,
        targetRepsMin: reps.length ? Math.min(...reps) : ex.targetRepsMin,
        targetRepsMax: reps.length ? Math.max(...reps) : ex.targetRepsMax,
        restSeconds: ex.restSeconds,
        notes: ex.notes,
      };
    })
    .filter((ex) => ex.targetSets > 0)
    .map((ex, i) => ({ ...ex, exerciseOrder: i }));
  return { name: name.trim(), description: null, exercises };
}

export function countCompletedSets(workout: WorkoutResponse): number {
  return workout.exercises.reduce(
    (acc, ex) => acc + ex.sets.filter((s) => s.status === "COMPLETED" && s.setType !== "WARMUP").length,
    0
  );
}
