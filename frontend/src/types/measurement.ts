export type Side = "L" | "R" | "C";

export interface MeasurementResponse {
  id: number;
  zone: string;
  side: Side;
  value: number;
  date: string; // yyyy-MM-dd
}

export interface MeasurementEntry {
  zone: string;
  side: Side;
  value: number;
}

export interface MeasurementSessionRequest {
  date: string;
  entries: MeasurementEntry[];
}

export interface GoalResponse {
  zone: string;
  target: number;
}
