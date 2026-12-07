package com.gymtracker.controller;

import com.gymtracker.dto.progress.DashboardResponse;
import com.gymtracker.dto.progress.ExerciseProgressResponse;
import com.gymtracker.dto.strength.StrengthResponse;
import com.gymtracker.service.ProgressService;
import com.gymtracker.service.StrengthService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/progress")
@RequiredArgsConstructor
public class ProgressController {

    private final ProgressService progressService;
    private final StrengthService strengthService;

    @GetMapping
    public DashboardResponse getDashboard() {
        return progressService.getDashboard();
    }

    @GetMapping("/exercises/{id}")
    public ExerciseProgressResponse getExerciseProgress(@PathVariable("id") Long exerciseId) {
        return progressService.getExerciseProgress(exerciseId);
    }

    @GetMapping("/strength")
    public StrengthResponse getStrength() {
        return strengthService.getMine();
    }
}
