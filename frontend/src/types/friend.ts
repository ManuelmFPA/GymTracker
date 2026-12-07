import type { GoalResponse, MeasurementResponse } from "./measurement";
import type { StrengthResponse } from "./strength";

export interface FriendResponse {
  id: number;
  name: string;
}

export interface LeaderboardEntry {
  userId: number;
  name: string;
  me: boolean;
  measurements: MeasurementResponse[];
  goals: GoalResponse[];
  workoutsLast30Days: number;
  strength: StrengthResponse | null;
}
