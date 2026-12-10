package com.gymtracker.controller;

import com.gymtracker.dto.progress.ActivityResponse;
import com.gymtracker.dto.progress.DashboardResponse;
import com.gymtracker.dto.progress.WeeklyGoalRequest;
import com.gymtracker.dto.progress.ExerciseProgressResponse;
import com.gymtracker.dto.strength.StrengthResponse;
import com.gymtracker.service.ActivityService;
import com.gymtracker.service.ProgressService;
import com.gymtracker.service.StrengthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/progress")
@RequiredArgsConstructor
public class ProgressController {

    private final ProgressService progressService;
    private final StrengthService strengthService;
    private final ActivityService activityService;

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

    /** Calendario, meta y racha semanal, y trabajo muscular reciente. */
    @GetMapping("/activity")
    public ActivityResponse getActivity() {
        return activityService.getActivity();
    }

    @PutMapping("/weekly-goal")
    public ActivityResponse setWeeklyGoal(@Valid @RequestBody WeeklyGoalRequest request) {
        return activityService.setWeeklyGoal(request.goal());
    }
}
