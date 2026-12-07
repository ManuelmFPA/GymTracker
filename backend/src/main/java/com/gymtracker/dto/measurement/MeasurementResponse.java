package com.gymtracker.dto.measurement;

import java.time.LocalDate;

public record MeasurementResponse(Long id, String zone, String side, Double value, LocalDate date) {}
