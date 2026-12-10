package com.gymtracker.dto.progress;

import java.time.LocalDate;

/** Un día del calendario: cuántos entrenos y cuánto volumen. */
public record ActivityDay(LocalDate date, int workouts, double volume) {}
