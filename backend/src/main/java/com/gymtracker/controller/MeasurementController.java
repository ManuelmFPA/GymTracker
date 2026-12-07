package com.gymtracker.controller;

import com.gymtracker.dto.measurement.*;
import com.gymtracker.service.MeasurementService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/measurements")
@RequiredArgsConstructor
public class MeasurementController {

    private final MeasurementService measurementService;

    @GetMapping
    public List<MeasurementResponse> getAll() {
        return measurementService.getAll();
    }

    @PostMapping
    public List<MeasurementResponse> saveSession(@Valid @RequestBody MeasurementSessionRequest request) {
        return measurementService.saveSession(request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        measurementService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/goals")
    public List<GoalResponse> getGoals() {
        return measurementService.getGoals();
    }

    @PutMapping("/goals/{zone}")
    public GoalResponse setGoal(@PathVariable String zone, @Valid @RequestBody GoalRequest request) {
        return measurementService.setGoal(zone, request);
    }

    @DeleteMapping("/goals/{zone}")
    public ResponseEntity<Void> deleteGoal(@PathVariable String zone) {
        measurementService.deleteGoal(zone);
        return ResponseEntity.noContent().build();
    }
}
