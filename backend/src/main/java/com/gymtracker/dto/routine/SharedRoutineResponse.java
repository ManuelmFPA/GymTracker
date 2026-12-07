package com.gymtracker.dto.routine;

import java.util.List;

// Vista previa de una rutina compartida: lo que ve quien abre el enlace.
// No expone ids internos de la rutina ni datos del autor más allá del nombre.
public record SharedRoutineResponse(
        String code,
        String name,
        String description,
        String authorName,
        boolean own,
        List<RoutineExerciseResponse> exercises
) {}
