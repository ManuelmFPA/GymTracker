// Refleja com.gymtracker.dto.strength.*
export interface LiftBest {
  lift: string;
  exerciseName: string;
  oneRepMax: number;
  weight: number;
  reps: number;
  date: string;
}

export interface StrengthResponse {
  sex: "M" | "F" | null;
  bodyWeight: number | null;
  lifts: LiftBest[];
}

export interface ProfileResponse {
  id: number;
  name: string;
  email: string;
  sex: "M" | "F" | null;
}
