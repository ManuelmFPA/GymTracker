package com.gymtracker.dto.workout;

import java.time.LocalDateTime;
import java.util.List;

public record WorkoutResponse(
        Long id,
        Long routineId,
        String routineName,
        LocalDateTime startTime,
        LocalDateTime endTime,
        Long durationSeconds,
        String status,
        // Tiempo entrenado hasta ahora sin contar pausas (o la duración final si terminó).
        Long activeSeconds,
        String notes,
        Double totalVolume,
        List<WorkoutExerciseResponse> exercises
) {}
