package com.gymtracker.dto.strength;

import java.util.List;

/** Datos para los rangos de fuerza: el cálculo del rango se hace en el cliente. */
public record StrengthResponse(String sex, Double bodyWeight, List<LiftBest> lifts) {}
