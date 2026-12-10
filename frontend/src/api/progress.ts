import { apiClient } from "./client";
import type { ActivityResponse, DashboardResponse, ExerciseProgressResponse } from "../types/progress";

export const progressApi = {
  async getDashboard(): Promise<DashboardResponse> {
    const res = await apiClient.get<DashboardResponse>("/progress");
    return res.data;
  },

  async getExerciseProgress(exerciseId: number): Promise<ExerciseProgressResponse> {
    const res = await apiClient.get<ExerciseProgressResponse>(
      `/progress/exercises/${exerciseId}`
    );
    return res.data;
  },

  async getActivity(): Promise<ActivityResponse> {
    const res = await apiClient.get<ActivityResponse>("/progress/activity");
    return res.data;
  },

  async setWeeklyGoal(goal: number): Promise<ActivityResponse> {
    const res = await apiClient.put<ActivityResponse>("/progress/weekly-goal", { goal });
    return res.data;
  },
};
