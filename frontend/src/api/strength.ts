import { apiClient } from "./client";
import type { ProfileResponse, StrengthResponse } from "../types/strength";

export const strengthApi = {
  async get(): Promise<StrengthResponse> {
    const res = await apiClient.get<StrengthResponse>("/progress/strength");
    return res.data;
  },

  async setSex(sex: "M" | "F"): Promise<ProfileResponse> {
    const res = await apiClient.put<ProfileResponse>("/profile", { sex });
    return res.data;
  },
};
