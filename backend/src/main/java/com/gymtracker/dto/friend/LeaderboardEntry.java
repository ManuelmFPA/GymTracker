package com.gymtracker.dto.friend;

import com.gymtracker.dto.measurement.GoalResponse;
import com.gymtracker.dto.measurement.MeasurementResponse;
import com.gymtracker.dto.strength.StrengthResponse;

import java.util.List;

/**
 * Datos de una persona para la clasificación entre amigos. Los rangos se calculan en el
 * cliente con la misma lógica que la sección Físico.
 */
public record LeaderboardEntry(
        Long userId,
        String name,
        boolean me,
        List<MeasurementResponse> measurements,
        List<GoalResponse> goals,
        long workoutsLast30Days,
        StrengthResponse strength
) {}
