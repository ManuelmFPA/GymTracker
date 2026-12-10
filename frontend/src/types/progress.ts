// Refleja com.gymtracker.dto.progress.*
export interface WeightPointResponse {
  date: string; // ISO LocalDate
  weight: number;
}

export interface ProgressPointResponse {
  date: string; // ISO LocalDate
  maxWeight: number;
  volume: number;
}

export interface DashboardResponse {
  userName: string;
  currentWeight: number | null;
  targetWeight: number | null;
  workoutsThisWeek: number;
  workoutsThisMonth: number;
  weeklyVolume: number;
  monthlyVolume: number;
  lastWorkoutName: string | null;
  lastWorkoutDate: string | null;
  recentPRs: string[];
  weightHistory: WeightPointResponse[];
}

export interface ExerciseProgressResponse {
  exerciseId: number;
  exerciseName: string;
  bestWeight: number | null;
  bestReps: number | null;
  bestVolume: number | null;
  lastWorkoutDate: string | null;
  history: ProgressPointResponse[];
}

/** Un día del calendario de entrenos. */
export interface ActivityDay {
  date: string; // YYYY-MM-DD
  workouts: number;
  volume: number;
}

/** Un ejercicio trabajado en un entreno reciente (para la recuperación). */
export interface MuscleWork {
  exerciseName: string;
  primaryMuscle: string | null;
  muscleGroup: string | null;
  hoursAgo: number;
  sets: number;
}

export interface ActivityResponse {
  weeklyGoal: number;
  workoutsThisWeek: number;
  streakWeeks: number;
  bestStreakWeeks: number;
  weekStart: string;
  days: ActivityDay[];
  recentWork: MuscleWork[];
}
