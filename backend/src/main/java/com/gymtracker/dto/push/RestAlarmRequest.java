package com.gymtracker.dto.push;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/** Segundos que faltan para que termine el descanso (se cuenta desde que llega la petición). */
public record RestAlarmRequest(@Min(1) @Max(1800) int seconds) {}
