package com.gymtracker.service;

import com.gymtracker.dto.measurement.*;
import com.gymtracker.entity.BodyMeasurement;
import com.gymtracker.entity.MeasurementGoal;
import com.gymtracker.entity.User;
import com.gymtracker.exception.BadRequestException;
import com.gymtracker.exception.ForbiddenException;
import com.gymtracker.exception.ResourceNotFoundException;
import com.gymtracker.repository.BodyMeasurementRepository;
import com.gymtracker.repository.MeasurementGoalRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Medidas corporales con cinta y metas por zona. El cálculo de rangos se hace en el
 * cliente a partir de estos datos (medida inicial = primera registrada de cada zona/lado).
 */
@Service
@RequiredArgsConstructor
public class MeasurementService {

    /** Zonas medibles; true = se mide en cada lado (izquierdo/derecho). */
    private static final Map<String, Boolean> ZONES = Map.ofEntries(
            Map.entry("neck", false),
            Map.entry("shoulders", false),
            Map.entry("chest", false),
            Map.entry("waist", false),
            Map.entry("hips", false),
            Map.entry("arm", true),
            Map.entry("forearm", true),
            Map.entry("thigh", true),
            Map.entry("calf", true),
            // Medidas de referencia (sin rango), para sugerir metas realistas.
            Map.entry("height", false),
            Map.entry("wrist", false),
            Map.entry("ankle", false)
    );
    private static final Set<String> RANKED = Set.of(
            "neck", "shoulders", "chest", "waist", "hips", "arm", "forearm", "thigh", "calf");

    private final BodyMeasurementRepository measurementRepository;
    private final MeasurementGoalRepository goalRepository;
    private final CurrentUserService currentUserService;

    public List<MeasurementResponse> getAll() {
        return measurementRepository.findByUserIdOrderByDateAsc(currentUserService.getCurrentUserId())
                .stream().map(this::toResponse).toList();
    }

    @Transactional
    public List<MeasurementResponse> saveSession(MeasurementSessionRequest request) {
        if (request.date().isAfter(LocalDate.now().plusDays(1))) {
            throw new BadRequestException("La fecha no puede ser futura");
        }
        User user = currentUserService.getCurrentUser();
        for (MeasurementEntry entry : request.entries()) {
            String zone = entry.zone().trim().toLowerCase();
            String side = normalizeSide(zone, entry.side());
            BodyMeasurement m = measurementRepository
                    .findByUserIdAndZoneAndSideAndDate(user.getId(), zone, side, request.date())
                    .orElseGet(() -> BodyMeasurement.builder()
                            .user(user).zone(zone).side(side).date(request.date()).build());
            m.setValue(round1(entry.value()));
            measurementRepository.save(m);
        }
        return measurementRepository.findByUserIdAndDate(user.getId(), request.date())
                .stream().map(this::toResponse).toList();
    }

    public void delete(Long id) {
        BodyMeasurement m = measurementRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Medida no encontrada"));
        if (!m.getUser().getId().equals(currentUserService.getCurrentUserId())) {
            throw new ForbiddenException("No puedes borrar medidas de otro usuario");
        }
        measurementRepository.delete(m);
    }

    public List<GoalResponse> getGoals() {
        return goalRepository.findByUserId(currentUserService.getCurrentUserId())
                .stream().map(g -> new GoalResponse(g.getZone(), g.getTarget())).toList();
    }

    @Transactional
    public GoalResponse setGoal(String zoneParam, GoalRequest request) {
        String zone = zoneParam.trim().toLowerCase();
        if (!RANKED.contains(zone)) {
            throw new BadRequestException("Zona no válida para metas: " + zoneParam);
        }
        User user = currentUserService.getCurrentUser();
        MeasurementGoal goal = goalRepository.findByUserIdAndZone(user.getId(), zone)
                .orElseGet(() -> MeasurementGoal.builder().user(user).zone(zone).build());
        goal.setTarget(round1(request.target()));
        goalRepository.save(goal);
        return new GoalResponse(goal.getZone(), goal.getTarget());
    }

    @Transactional
    public void deleteGoal(String zone) {
        goalRepository.findByUserIdAndZone(currentUserService.getCurrentUserId(), zone.trim().toLowerCase())
                .ifPresent(goalRepository::delete);
    }

    private String normalizeSide(String zone, String side) {
        Boolean sided = ZONES.get(zone);
        if (sided == null) {
            throw new BadRequestException("Zona desconocida: " + zone);
        }
        if (!sided) return "C";
        String s = side == null ? "" : side.trim().toUpperCase();
        if (!s.equals("L") && !s.equals("R")) {
            throw new BadRequestException("La zona " + zone + " necesita lado (L o R)");
        }
        return s;
    }

    private static double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    private MeasurementResponse toResponse(BodyMeasurement m) {
        return new MeasurementResponse(m.getId(), m.getZone(), m.getSide(), m.getValue(), m.getDate());
    }
}
