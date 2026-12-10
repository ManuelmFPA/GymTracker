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

export interface FeedItem {
  workoutId: number;
  userId: number;
  userName: string;
  me: boolean;
  routineName: string | null;
  startTime: string;
  hoursAgo: number;
  durationSeconds: number | null;
  volume: number;
  sets: number;
  reactions: { emoji: string; count: number }[];
  myReaction: string | null;
  reactedBy: string[];
}

export interface ChallengeStanding {
  userId: number;
  name: string;
  me: boolean;
  value: number;
}

export interface Challenge {
  key: "volume" | "workouts" | "sets";
  title: string;
  unit: string;
  standings: ChallengeStanding[];
  lastWeekWinner: ChallengeStanding | null;
}

export interface ChallengesResponse {
  weekStart: string;
  weekEnd: string;
  challenges: Challenge[];
}

export const REACTION_EMOJIS = ["💪", "🔥", "👏", "🏆"] as const;
