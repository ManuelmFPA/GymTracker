package com.gymtracker.dto.progress;

/** Un ejercicio trabajado en un entreno reciente, para calcular la recuperación de cada músculo. */
public record MuscleWork(String exerciseName, String primaryMuscle, String muscleGroup, long hoursAgo, long sets) {}
