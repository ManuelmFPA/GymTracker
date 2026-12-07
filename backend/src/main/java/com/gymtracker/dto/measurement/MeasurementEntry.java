package com.gymtracker.dto.measurement;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record MeasurementEntry(
        @NotBlank String zone,
        String side,
        @NotNull @DecimalMin(value = "1.0", message = "La medida debe ser mayor a 1 cm")
        @DecimalMax(value = "300.0", message = "La medida debe ser menor a 300 cm") Double value
) {}
