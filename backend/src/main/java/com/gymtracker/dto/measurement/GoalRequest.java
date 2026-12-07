package com.gymtracker.dto.measurement;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

public record GoalRequest(
        @NotNull @DecimalMin(value = "1.0", message = "La meta debe ser mayor a 1 cm")
        @DecimalMax(value = "300.0", message = "La meta debe ser menor a 300 cm") Double target
) {}
