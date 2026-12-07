import { apiClient } from "./client";
import type {
  GoalResponse,
  MeasurementResponse,
  MeasurementSessionRequest,
} from "../types/measurement";

export const measurementsApi = {
  async getAll(): Promise<MeasurementResponse[]> {
    const res = await apiClient.get<MeasurementResponse[]>("/measurements");
    return res.data;
  },

  async saveSession(data: MeasurementSessionRequest): Promise<MeasurementResponse[]> {
    const res = await apiClient.post<MeasurementResponse[]>("/measurements", data);
    return res.data;
  },

  async delete(id: number): Promise<void> {
    await apiClient.delete(`/measurements/${id}`);
  },

  async getGoals(): Promise<GoalResponse[]> {
    const res = await apiClient.get<GoalResponse[]>("/measurements/goals");
    return res.data;
  },

  async setGoal(zone: string, target: number): Promise<GoalResponse> {
    const res = await apiClient.put<GoalResponse>(`/measurements/goals/${zone}`, { target });
    return res.data;
  },

  async deleteGoal(zone: string): Promise<void> {
    await apiClient.delete(`/measurements/goals/${zone}`);
  },
};
