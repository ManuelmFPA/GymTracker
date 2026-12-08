package com.gymtracker.dto.routine;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record RoutineExerciseRequest(
        @NotNull(message = "El ejercicio es obligatorio") Long exerciseId,
        @NotNull @Min(0) Integer exerciseOrder,
        @NotNull @Min(1) Integer targetSets,
        Integer targetRepsMin,
        Integer targetRepsMax,
        Integer restSeconds,
        @jakarta.validation.constraints.Size(max = 200, message = "La nota puede tener hasta 200 caracteres") String notes
) {}
