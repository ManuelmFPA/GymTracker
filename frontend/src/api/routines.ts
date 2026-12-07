import { apiClient } from "./client";
import type { RoutineRequest, RoutineResponse, SharedRoutineResponse } from "../types/routine";

export const routinesApi = {
  async getAll(): Promise<RoutineResponse[]> {
    const res = await apiClient.get<RoutineResponse[]>("/routines");
    return res.data;
  },

  async getById(id: number): Promise<RoutineResponse> {
    const res = await apiClient.get<RoutineResponse>(`/routines/${id}`);
    return res.data;
  },

  async create(data: RoutineRequest): Promise<RoutineResponse> {
    const res = await apiClient.post<RoutineResponse>("/routines", data);
    return res.data;
  },

  async update(id: number, data: RoutineRequest): Promise<RoutineResponse> {
    const res = await apiClient.put<RoutineResponse>(`/routines/${id}`, data);
    return res.data;
  },

  async delete(id: number): Promise<void> {
    await apiClient.delete(`/routines/${id}`);
  },

  // Genera (o reutiliza) el código para compartir una rutina propia.
  async share(id: number): Promise<string> {
    const res = await apiClient.post<{ code: string }>(`/routines/${id}/share`);
    return res.data.code;
  },

  async unshare(id: number): Promise<void> {
    await apiClient.delete(`/routines/${id}/share`);
  },

  async getShared(code: string): Promise<SharedRoutineResponse> {
    const res = await apiClient.get<SharedRoutineResponse>(
      `/routines/shared/${encodeURIComponent(code)}`
    );
    return res.data;
  },

  // Guarda una copia de la rutina compartida en mis rutinas.
  async importShared(code: string): Promise<RoutineResponse> {
    const res = await apiClient.post<RoutineResponse>(
      `/routines/shared/${encodeURIComponent(code)}/import`
    );
    return res.data;
  },

  async duplicate(id: number): Promise<RoutineResponse> {
    const res = await apiClient.post<RoutineResponse>(`/routines/${id}/duplicate`);
    return res.data;
  },
};
