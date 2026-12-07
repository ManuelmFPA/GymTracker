package com.gymtracker.dto.measurement;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.List;

/** Una sesión de medición: varias zonas medidas el mismo día. Si ya hay una medida ese día, se reemplaza. */
public record MeasurementSessionRequest(
        @NotNull LocalDate date,
        @NotEmpty @Valid List<MeasurementEntry> entries
) {}
