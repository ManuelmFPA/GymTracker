import { apiClient } from "./client";
import type {
  ChallengesResponse,
  FeedItem, FriendResponse, LeaderboardEntry } from "../types/friend";

export const friendsApi = {
  async getAll(): Promise<FriendResponse[]> {
    const res = await apiClient.get<FriendResponse[]>("/friends");
    return res.data;
  },

  async getMyCode(): Promise<string> {
    const res = await apiClient.get<{ code: string }>("/friends/code");
    return res.data.code;
  },

  async add(code: string): Promise<FriendResponse> {
    const res = await apiClient.post<FriendResponse>("/friends", { code });
    return res.data;
  },

  async remove(friendId: number): Promise<void> {
    await apiClient.delete(`/friends/${friendId}`);
  },

  async getLeaderboard(): Promise<LeaderboardEntry[]> {
    const res = await apiClient.get<LeaderboardEntry[]>("/friends/leaderboard");
    return res.data;
  },

  async getFeed(): Promise<FeedItem[]> {
    const res = await apiClient.get<FeedItem[]>("/friends/feed");
    return res.data;
  },

  /** Mismo emoji que ya tenías (o vacío) quita la reacción. */
  async react(workoutId: number, emoji: string): Promise<void> {
    await apiClient.put(`/friends/feed/${workoutId}/reaction`, { emoji });
  },

  async getChallenges(): Promise<ChallengesResponse> {
    const res = await apiClient.get<ChallengesResponse>("/friends/challenges");
    return res.data;
  },
};
