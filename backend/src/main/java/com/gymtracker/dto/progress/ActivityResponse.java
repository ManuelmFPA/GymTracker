package com.gymtracker.dto.progress;

import java.time.LocalDate;
import java.util.List;

/**
 * Actividad del usuario: meta y racha semanal, calendario del último año y el trabajo
 * muscular de los últimos días (recuperación).
 */
public record ActivityResponse(
        int weeklyGoal,
        int workoutsThisWeek,
        /** Semanas seguidas cumpliendo la meta (incluye la actual si ya la cumplió). */
        int streakWeeks,
        int bestStreakWeeks,
        LocalDate weekStart,
        List<ActivityDay> days,
        List<MuscleWork> recentWork
) {}
