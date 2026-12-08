package com.gymtracker.service;

import com.gymtracker.dto.workout.*;
import com.gymtracker.entity.*;
import com.gymtracker.entity.enums.SetStatus;
import com.gymtracker.entity.enums.SetType;
import com.gymtracker.entity.enums.WorkoutStatus;
import com.gymtracker.exception.BadRequestException;
import com.gymtracker.exception.ConflictException;
import com.gymtracker.exception.ForbiddenException;
import com.gymtracker.exception.ResourceNotFoundException;
import com.gymtracker.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class WorkoutService {

    private final WorkoutRepository workoutRepository;
    private final WorkoutRoutineRepository routineRepository;
    private final WorkoutExerciseRepository workoutExerciseRepository;
    private final SetRepository setRepository;
    private final CurrentUserService currentUserService;

    /** Tiempo sin registrar series tras el cual un entrenamiento se pausa solo. */
    static final Duration INACTIVITY_LIMIT = Duration.ofMinutes(60);

    @Transactional
    public WorkoutResponse start(StartWorkoutRequest request) {
        User user = currentUserService.getCurrentUser();

        // Solo un entrenamiento abierto a la vez: antes se podía iniciar otro
        // encima y el anterior quedaba "en curso" para siempre.
        if (workoutRepository.existsByUserIdAndStatusIn(
                user.getId(), List.of(WorkoutStatus.IN_PROGRESS, WorkoutStatus.PAUSED))) {
            throw new ConflictException(
                    "Ya tienes un entrenamiento en curso. Termínalo o cancélalo antes de empezar otro.");
        }

        Workout workout = Workout.builder()
                .user(user)
                .startTime(LocalDateTime.now())
                .status(WorkoutStatus.IN_PROGRESS)
                .build();

        if (request.routineId() != null) {
            WorkoutRoutine routine = routineRepository.findById(request.routineId())
                    .orElseThrow(() -> new ResourceNotFoundException("Rutina no encontrada"));
            if (!routine.getUser().getId().equals(user.getId())) {
                throw new ForbiddenException("No puedes usar una rutina de otro usuario");
            }
            workout.setRoutine(routine);
            workout.setRoutineNameSnapshot(routine.getName());

            routine.getExercises().stream()
                    .sorted(Comparator.comparing(RoutineExercise::getExerciseOrder))
                    .forEach(re -> workout.getExercises().add(
                            WorkoutExercise.builder()
                                    .workout(workout)
                                    .exercise(re.getExercise())
                                    .exerciseOrder(re.getExerciseOrder())
                                    .routineExerciseId(re.getId())
                                    .targetSets(re.getTargetSets())
                                    .targetRepsMin(re.getTargetRepsMin())
                                    .targetRepsMax(re.getTargetRepsMax())
                                    .restSeconds(re.getRestSeconds())
                                    .notes(re.getNotes())
                                    .build()
                    ));
        } else {
            workout.setRoutineNameSnapshot("Entrenamiento libre");
        }

        return toResponse(workoutRepository.save(workout));
    }

    @Transactional
    public WorkoutResponse getActive() {
        Long userId = currentUserService.getCurrentUserId();
        Workout workout = workoutRepository
                // Incluye pausados: si no, uno pausado bloquearía iniciar otro sin poder verse.
                .findFirstByUserIdAndStatusInOrderByStartTimeDesc(
                        userId, List.of(WorkoutStatus.IN_PROGRESS, WorkoutStatus.PAUSED))
                .orElseThrow(() -> new ResourceNotFoundException("No hay entrenamiento activo"));
        // Si se le olvidó finalizarlo, lo pausamos con el reloj detenido en la última serie.
        if (autoPauseIfIdle(workout, LocalDateTime.now())) {
            workoutRepository.save(workout);
        }
        return toResponse(workout);
    }

    /** Último momento en que el usuario hizo algo: su última serie, la última vez que continuó o el inicio. */
    static LocalDateTime lastActivity(Workout workout) {
        LocalDateTime last = workout.getStartTime();
        if (workout.getResumedAt() != null && workout.getResumedAt().isAfter(last)) {
            last = workout.getResumedAt();
        }
        for (WorkoutExercise we : workout.getExercises()) {
            for (Set s : we.getSets()) {
                if (s.getCompletedAt() != null && s.getCompletedAt().isAfter(last)) {
                    last = s.getCompletedAt();
                }
            }
        }
        return last;
    }

    /**
     * Pausa un entrenamiento en curso que lleva más de {@link #INACTIVITY_LIMIT} sin series.
     * El reloj se detiene en la última actividad, así el tiempo olvidado no cuenta.
     */
    static boolean autoPauseIfIdle(Workout workout, LocalDateTime now) {
        if (workout.getStatus() != WorkoutStatus.IN_PROGRESS) return false;
        LocalDateTime last = lastActivity(workout);
        if (Duration.between(last, now).compareTo(INACTIVITY_LIMIT) < 0) return false;
        workout.setStatus(WorkoutStatus.PAUSED);
        workout.setPausedAt(last);
        return true;
    }

    /** Reanuda un entrenamiento pausado; el tiempo que estuvo pausado no cuenta. */
    static void resume(Workout workout, LocalDateTime now) {
        if (workout.getPausedAt() != null) {
            long gap = Math.max(0, Duration.between(workout.getPausedAt(), now).getSeconds());
            long before = workout.getPausedSeconds() != null ? workout.getPausedSeconds() : 0L;
            workout.setPausedSeconds(before + gap);
            workout.setPausedAt(null);
        }
        workout.setResumedAt(now);
        workout.setStatus(WorkoutStatus.IN_PROGRESS);
    }

    /** Segundos entrenados sin contar pausas, hasta {@code end} (o hasta la pausa actual). */
    static long activeSeconds(Workout workout, LocalDateTime end) {
        LocalDateTime until = workout.getPausedAt() != null ? workout.getPausedAt() : end;
        long paused = workout.getPausedSeconds() != null ? workout.getPausedSeconds() : 0L;
        return Math.max(0, Duration.between(workout.getStartTime(), until).getSeconds() - paused);
    }

    @Transactional(readOnly = true)
    public WorkoutResponse getById(Long id) {
        return toResponse(findOwned(id));
    }

    @Transactional(readOnly = true)
    public List<WorkoutResponse> getHistory() {
        Long userId = currentUserService.getCurrentUserId();
        return workoutRepository.findByUserIdOrderByStartTimeDesc(userId)
                .stream().filter(w -> w.getStatus() == WorkoutStatus.COMPLETED)
                .map(this::toResponse).toList();
    }

    @Transactional
    public WorkoutResponse addOrUpdateExercise(Long workoutId, Long exerciseId, Integer order,
                                                Integer targetSets, Integer targetRepsMin,
                                                Integer targetRepsMax, Integer restSeconds, Exercise exercise) {
        Workout workout = findOwned(workoutId);
        WorkoutExercise we = WorkoutExercise.builder()
                .workout(workout).exercise(exercise).exerciseOrder(order)
                .targetSets(targetSets).targetRepsMin(targetRepsMin)
                .targetRepsMax(targetRepsMax).restSeconds(restSeconds)
                .build();
        workout.getExercises().add(we);
        return toResponse(workoutRepository.save(workout));
    }

    @Transactional
    public WorkoutResponse upsertSet(Long workoutId, Long workoutExerciseId, SetRequest request) {
        Workout workout = findOwned(workoutId);
        WorkoutExercise we = workout.getExercises().stream()
                .filter(x -> x.getId().equals(workoutExerciseId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Ejercicio no encontrado en este entrenamiento"));

        if (request.repetitions() != null && request.repetitions() < 0) {
            throw new BadRequestException("Las repeticiones no pueden ser negativas");
        }
        if (request.weight() != null && request.weight() < 0) {
            throw new BadRequestException("El peso no puede ser negativo");
        }
        // Registrar una serie en un entrenamiento pausado lo reanuda.
        if (workout.getStatus() == WorkoutStatus.PAUSED) {
            resume(workout, LocalDateTime.now());
        }

        Optional<Set> existing = we.getSets().stream()
                .filter(s -> s.getSetNumber().equals(request.setNumber())).findFirst();

        Set set = existing.orElseGet(() -> {
            Set s = Set.builder().workoutExercise(we).setNumber(request.setNumber()).build();
            we.getSets().add(s);
            return s;
        });

        set.setWeight(request.weight());
        set.setRepetitions(request.repetitions());
        set.setRpe(request.rpe());
        set.setNotes(request.notes());

        if (request.setType() != null) {
            try {
                set.setSetType(SetType.valueOf(request.setType()));
            } catch (IllegalArgumentException ex) {
                throw new BadRequestException("Tipo de serie inválido: " + request.setType());
            }
        } else if (set.getSetType() == null) {
            set.setSetType(SetType.NORMAL);
        }

        if (Boolean.TRUE.equals(request.completed())) {
            set.setStatus(SetStatus.COMPLETED);
            set.setCompletedAt(LocalDateTime.now());
        } else if (Boolean.FALSE.equals(request.completed())) {
            // Desmarcar para corregir: la serie deja de contar (volumen, PRs)
            // pero conserva el peso y las reps para editarlos.
            set.setStatus(SetStatus.PENDING);
            set.setCompletedAt(null);
        } else if (set.getStatus() == null) {
            set.setStatus(SetStatus.PENDING);
        }

        return toResponse(workoutRepository.save(workout));
    }

    @Transactional
    public WorkoutResponse undoSet(Long workoutId, Long workoutExerciseId, Long setId) {
        Workout workout = findOwned(workoutId);
        WorkoutExercise we = workout.getExercises().stream()
                .filter(x -> x.getId().equals(workoutExerciseId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Ejercicio no encontrado"));
        Set set = we.getSets().stream().filter(s -> s.getId().equals(setId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Serie no encontrada"));
        set.setStatus(SetStatus.PENDING);
        set.setCompletedAt(null);
        return toResponse(workoutRepository.save(workout));
    }

    @Transactional
    public WorkoutResponse finish(Long workoutId, FinishWorkoutRequest request) {
        Workout workout = findOwned(workoutId);
        if (workout.getStatus() != WorkoutStatus.IN_PROGRESS && workout.getStatus() != WorkoutStatus.PAUSED) {
            throw new BadRequestException("El entrenamiento ya fue finalizado o cancelado");
        }
        LocalDateTime now = LocalDateTime.now();
        autoPauseIfIdle(workout, now);
        // Si estaba pausado, el entrenamiento terminó cuando se detuvo el reloj.
        workout.setEndTime(workout.getPausedAt() != null ? workout.getPausedAt() : now);
        workout.setDuration(activeSeconds(workout, now));
        workout.setPausedAt(null);
        workout.setStatus(WorkoutStatus.COMPLETED);
        workout.setNotes(request != null ? request.notes() : null);
        return toResponse(workoutRepository.save(workout));
    }

    @Transactional
    public WorkoutResponse cancel(Long workoutId) {
        Workout workout = findOwned(workoutId);
        workout.setStatus(WorkoutStatus.CANCELLED);
        workout.setEndTime(LocalDateTime.now());
        return toResponse(workoutRepository.save(workout));
    }

    @Transactional
    public WorkoutResponse setPaused(Long workoutId, boolean paused) {
        Workout workout = findOwned(workoutId);
        if (workout.getStatus() != WorkoutStatus.IN_PROGRESS && workout.getStatus() != WorkoutStatus.PAUSED) {
            throw new BadRequestException("El entrenamiento ya fue finalizado o cancelado");
        }
        LocalDateTime now = LocalDateTime.now();
        if (paused && workout.getPausedAt() == null) {
            workout.setPausedAt(now);
            workout.setStatus(WorkoutStatus.PAUSED);
        } else if (!paused) {
            resume(workout, now);
        }
        return toResponse(workoutRepository.save(workout));
    }

    private Workout findOwned(Long id) {
        Workout workout = workoutRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Entrenamiento no encontrado"));
        if (!workout.getUser().getId().equals(currentUserService.getCurrentUserId())) {
            throw new ForbiddenException("No puedes acceder a entrenamientos de otro usuario");
        }
        return workout;
    }

    double volumeOf(Workout workout) {
        return workout.getExercises().stream()
                .flatMap(we -> we.getSets().stream())
                .filter(s -> s.getStatus() == SetStatus.COMPLETED && s.getWeight() != null && s.getRepetitions() != null)
                .filter(s -> s.getSetType() != SetType.WARMUP)
                .mapToDouble(s -> s.getWeight() * s.getRepetitions())
                .sum();
    }

    private WorkoutResponse toResponse(Workout workout) {
        List<WorkoutExerciseResponse> exercises = workout.getExercises().stream()
                .sorted(Comparator.comparing(WorkoutExercise::getExerciseOrder))
                .map(we -> {
                    // Una sola consulta del historial por ejercicio (antes eran dos).
                    List<Set> history = setRepository.findAllCompletedForExercise(
                            workout.getUser().getId(), we.getExercise().getId());
                    java.util.Map<Long, String> prTypeBySetId = computePrTypes(history);

                    List<SetResponse> sets = we.getSets().stream()
                            .sorted(Comparator.comparing(Set::getSetNumber))
                            .map(s -> toSetResponse(s, prTypeBySetId)).toList();

                    List<SetResponse> previous = workoutExerciseRepository
                            .findLastForExercise(workout.getUser().getId(), we.getExercise().getId())
                            .filter(prev -> !prev.getId().equals(we.getId()))
                            .map(prev -> prev.getSets().stream()
                                    .filter(s -> s.getStatus() == SetStatus.COMPLETED)
                                    .sorted(Comparator.comparing(Set::getSetNumber))
                                    .map(s -> toSetResponse(s, prTypeBySetId)).toList())
                            .orElse(List.of());

                    String best = history.stream().filter(s -> s.getWeight() != null && s.getSetType() != SetType.WARMUP)
                            .max(Comparator.comparingDouble(Set::getWeight))
                            .map(s -> s.getWeight() + " kg x " + s.getRepetitions())
                            .orElse(null);

                    return new WorkoutExerciseResponse(
                            we.getId(), we.getExercise().getId(), we.getExercise().getName(),
                            we.getExercise().getMuscleGroup(), we.getExerciseOrder(), we.getTargetSets(),
                            we.getTargetRepsMin(), we.getTargetRepsMax(), we.getRestSeconds(), we.getNotes(),
                            sets, previous, best
                    );
                }).toList();

        return new WorkoutResponse(
                workout.getId(),
                workout.getRoutine() != null ? workout.getRoutine().getId() : null,
                workout.getRoutineNameSnapshot(),
                workout.getStartTime(), workout.getEndTime(), workout.getDuration(),
                workout.getStatus().name(),
                workout.getDuration() != null ? workout.getDuration() : activeSeconds(workout, LocalDateTime.now()),
                workout.getNotes(),
                volumeOf(workout), exercises
        );
    }

    // Escanea todas las series completadas (no calentamiento) de un ejercicio, en orden
    // cronológico (por id), y marca cada una que haya superado el mejor peso o el mejor
    // 1RM estimado (fórmula de Epley) visto hasta ese momento. No se persiste: se recalcula
    // en cada lectura, igual que el resto de estadísticas de progreso de esta app.
    // Paquete-visible (no private) para que ProgressService reutilice la misma lógica al
    // armar los "récords recientes" del dashboard, en vez de duplicarla.
    static java.util.Map<Long, String> computePrTypes(List<Set> completedSetsForExercise) {
        java.util.Map<Long, String> result = new java.util.HashMap<>();
        double maxWeight = 0;
        double maxEst1RM = 0;

        List<Set> chronological = completedSetsForExercise.stream()
                .filter(s -> s.getSetType() != SetType.WARMUP)
                .sorted(Comparator.comparing(Set::getId))
                .toList();

        for (Set s : chronological) {
            Double weight = s.getWeight();
            Integer reps = s.getRepetitions();
            if (weight == null) continue;

            Double est1RM = (reps != null && reps > 0) ? weight * (1 + reps / 30.0) : null;

            boolean isWeightPr = weight > maxWeight;
            boolean is1RMPr = est1RM != null && est1RM > maxEst1RM;

            if (isWeightPr) {
                result.put(s.getId(), "Peso máximo");
            } else if (is1RMPr) {
                result.put(s.getId(), "1RM estimado");
            }

            maxWeight = Math.max(maxWeight, weight);
            if (est1RM != null) maxEst1RM = Math.max(maxEst1RM, est1RM);
        }

        return result;
    }

    private SetResponse toSetResponse(Set s, java.util.Map<Long, String> prTypeBySetId) {
        String prType = prTypeBySetId.get(s.getId());
        return new SetResponse(s.getId(), s.getSetNumber(), s.getWeight(), s.getRepetitions(),
                s.getRpe(), s.getStatus().name(), s.getCompletedAt(), s.getNotes(), s.getSetType().name(),
                prType != null, prType);
    }
}
