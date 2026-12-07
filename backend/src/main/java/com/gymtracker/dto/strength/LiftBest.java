package com.gymtracker.dto.strength;

import java.time.LocalDate;

/** Mejor 1RM estimado (fórmula de Epley) de un levantamiento clave. */
public record LiftBest(String lift, String exerciseName, double oneRepMax, double weight, int reps, LocalDate date) {}
