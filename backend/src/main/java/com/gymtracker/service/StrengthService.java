package com.gymtracker.service;

import com.gymtracker.dto.strength.LiftBest;
import com.gymtracker.dto.strength.StrengthResponse;
import com.gymtracker.entity.BodyWeight;
import com.gymtracker.entity.User;
import com.gymtracker.repository.BodyWeightRepository;
import com.gymtracker.repository.SetRepository;
import com.gymtracker.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.*;

/**
 * Mejores marcas en los levantamientos clave para los rangos de fuerza.
 * El 1RM se estima con Epley: peso × (1 + reps / 30), usando series de 1 a 12 repeticiones.
 */
@Service
@RequiredArgsConstructor
public class StrengthService {

    /** Levantamiento → nombres de ejercicio que cuentan (el primero es el principal). */
    public static final Map<String, List<String>> LIFTS = new LinkedHashMap<>();
    static {
        LIFTS.put("bench", List.of("Press banca con barra"));
        LIFTS.put("squat", List.of("Sentadilla"));
        LIFTS.put("deadlift", List.of("Peso muerto", "Peso muerto convencional"));
        LIFTS.put("ohp", List.of("Press militar"));
        LIFTS.put("row", List.of("Remo con barra"));
    }
    private static final Map<String, String> LIFT_BY_NAME = new HashMap<>();
    static {
        LIFTS.forEach((lift, names) -> names.forEach(n -> LIFT_BY_NAME.put(n, lift)));
    }

    private final SetRepository setRepository;
    private final BodyWeightRepository bodyWeightRepository;
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;

    public StrengthResponse getMine() {
        User me = currentUserService.getCurrentUser();
        return forUsers(Map.of(me.getId(), me)).get(me.getId());
    }

    /** Datos de fuerza de varios usuarios con 2 consultas en total. */
    public Map<Long, StrengthResponse> forUsers(Map<Long, User> users) {
        Collection<Long> ids = users.keySet();
        Map<Long, Map<String, LiftBest>> best = new HashMap<>();
        for (Object[] row : setRepository.findStrengthSets(ids, LIFT_BY_NAME.keySet())) {
            Long userId = (Long) row[0];
            String name = (String) row[1];
            double weight = ((Number) row[2]).doubleValue();
            int reps = ((Number) row[3]).intValue();
            LocalDateTime when = (LocalDateTime) row[4];
            double oneRm = Math.round(weight * (1 + reps / 30.0) * 10) / 10.0;
            String lift = LIFT_BY_NAME.get(name);
            best.computeIfAbsent(userId, k -> new HashMap<>()).merge(lift,
                    new LiftBest(lift, name, oneRm, weight, reps, when.toLocalDate()),
                    (a, b) -> b.oneRepMax() > a.oneRepMax() ? b : a);
        }
        Map<Long, Double> bodyWeight = new HashMap<>();
        for (BodyWeight bw : bodyWeightRepository.findLatestForUsers(ids)) {
            bodyWeight.put(bw.getUser().getId(), bw.getWeight());
        }
        Map<Long, StrengthResponse> result = new HashMap<>();
        users.forEach((id, user) -> {
            Map<String, LiftBest> lifts = best.getOrDefault(id, Map.of());
            List<LiftBest> ordered = LIFTS.keySet().stream().map(lifts::get).filter(Objects::nonNull).toList();
            result.put(id, new StrengthResponse(user.getSex(), bodyWeight.get(id), ordered));
        });
        return result;
    }
}
