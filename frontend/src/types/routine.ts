// Refleja com.gymtracker.dto.routine.*
export interface RoutineExerciseRequest {
  exerciseId: number;
  exerciseOrder: number;
  targetSets: number;
  targetRepsMin?: number | null;
  targetRepsMax?: number | null;
  restSeconds?: number | null;
  notes?: string | null;
}

export interface RoutineExerciseResponse {
  id: number;
  exerciseId: number;
  exerciseName: string;
  muscleGroup: string;
  exerciseOrder: number;
  targetSets: number;
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  restSeconds: number | null;
  notes: string | null;
}

export interface RoutineRequest {
  name: string;
  description?: string | null;
  exercises: RoutineExerciseRequest[];
}

export interface RoutineResponse {
  id: number;
  name: string;
  description: string | null;
  createdAt: string; // ISO LocalDateTime
  exercises: RoutineExerciseResponse[];
  shareCode: string | null; // null = no compartida
}

// Vista previa de una rutina compartida por enlace/código.
export interface SharedRoutineResponse {
  code: string;
  name: string;
  description: string | null;
  authorName: string;
  own: boolean; // true si es una rutina mía
  exercises: RoutineExerciseResponse[];
}
