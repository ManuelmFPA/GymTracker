package com.gymtracker.service;

import com.gymtracker.dto.progress.ActivityDay;
import com.gymtracker.dto.progress.ActivityResponse;
import com.gymtracker.dto.progress.MuscleWork;
import com.gymtracker.entity.User;
import com.gymtracker.repository.SetRepository;
import com.gymtracker.repository.UserRepository;
import com.gymtracker.repository.WorkoutRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.*;

/** Calendario de entrenos, meta y racha semanal, y trabajo muscular reciente. */
@Service
@RequiredArgsConstructor
public class ActivityService {

    /** Días del calendario (un año y una semana, para llenar 53 columnas). */
    private static final int CALENDAR_DAYS = 371;
    /** Trabajo muscular que se tiene en cuenta para la recuperación. */
    private static final int RECOVERY_DAYS = 7;

    private final WorkoutRepository workoutRepository;
    private final SetRepository setRepository;
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;

    /** Lunes de la semana de una fecha. */
    static LocalDate weekStart(LocalDate date) {
        return date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    @Transactional(readOnly = true)
    public ActivityResponse getActivity() {
        User user = currentUserService.getCurrentUser();
        LocalDateTime now = LocalDateTime.now();
        LocalDate today = now.toLocalDate();
        LocalDate from = today.minusDays(CALENDAR_DAYS - 1);

        // Entrenos del último año, agrupados por día.
        Map<LocalDate, int[]> count = new TreeMap<>();
        Map<LocalDate, Double> volume = new HashMap<>();
        for (Object[] row : workoutRepository.summarizeCompleted(
                List.of(user.getId()), from.atStartOfDay(), now.plusDays(1))) {
            LocalDate day = ((LocalDateTime) row[2]).toLocalDate();
            count.computeIfAbsent(day, d -> new int[1])[0]++;
            volume.merge(day, ((Number) row[5]).doubleValue(), Double::sum);
        }
        List<ActivityDay> days = count.entrySet().stream()
                .map(e -> new ActivityDay(e.getKey(), e.getValue()[0], round(volume.getOrDefault(e.getKey(), 0.0))))
                .toList();

        // Entrenos por semana (lunes) para la meta y la racha.
        Map<LocalDate, Integer> perWeek = new HashMap<>();
        count.forEach((day, c) -> perWeek.merge(weekStart(day), c[0], Integer::sum));
        int goal = user.getWeeklyGoal() != null ? user.getWeeklyGoal() : 3;
        LocalDate thisWeek = weekStart(today);
        int thisWeekCount = perWeek.getOrDefault(thisWeek, 0);

        // Racha actual: la semana en curso solo suma si ya cumplió (si no, aún puede cumplirla).
        int streak = thisWeekCount >= goal ? 1 : 0;
        for (LocalDate w = thisWeek.minusWeeks(1); perWeek.getOrDefault(w, 0) >= goal; w = w.minusWeeks(1)) {
            streak++;
        }
        // Mejor racha del último año.
        int best = 0;
        int run = 0;
        for (LocalDate w = weekStart(from); !w.isAfter(thisWeek); w = w.plusWeeks(1)) {
            if (perWeek.getOrDefault(w, 0) >= goal) {
                best = Math.max(best, ++run);
            } else if (!w.equals(thisWeek)) {
                run = 0;
            }
        }

        // Trabajo muscular reciente: se manda "hace cuántas horas" para no depender de zonas horarias.
        List<MuscleWork> recent = new ArrayList<>();
        for (Object[] row : setRepository.findMuscleWorkSince(user.getId(), now.minusDays(RECOVERY_DAYS))) {
            LocalDateTime at = (LocalDateTime) row[3];
            long hours = Math.max(0, Duration.between(at, now).toHours());
            recent.add(new MuscleWork((String) row[0], (String) row[1], (String) row[2], hours, ((Number) row[4]).longValue()));
        }

        return new ActivityResponse(goal, thisWeekCount, streak, Math.max(best, streak), thisWeek, days, recent);
    }

    @Transactional
    public ActivityResponse setWeeklyGoal(int goal) {
        User user = currentUserService.getCurrentUser();
        user.setWeeklyGoal(goal);
        userRepository.save(user);
        return getActivity();
    }

    private static double round(double value) {
        return Math.round(value * 10.0) / 10.0;
    }
}
