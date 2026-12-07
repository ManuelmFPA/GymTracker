import type { GoalResponse, MeasurementResponse } from "./measurement";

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
}
