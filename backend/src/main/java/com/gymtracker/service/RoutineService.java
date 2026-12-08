package com.gymtracker.service;

import java.security.SecureRandom;

import com.gymtracker.dto.routine.*;
import com.gymtracker.entity.Exercise;
import com.gymtracker.entity.RoutineExercise;
import com.gymtracker.entity.User;
import com.gymtracker.entity.WorkoutRoutine;
import com.gymtracker.exception.ForbiddenException;
import com.gymtracker.exception.ResourceNotFoundException;
import com.gymtracker.repository.ExerciseRepository;
import com.gymtracker.repository.WorkoutRoutineRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class RoutineService {

    private final WorkoutRoutineRepository routineRepository;
    private final ExerciseRepository exerciseRepository;
    private final CurrentUserService currentUserService;

    @Transactional(readOnly = true)
    public List<RoutineResponse> getMyRoutines() {
        Long userId = currentUserService.getCurrentUserId();
        return routineRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public RoutineResponse getById(Long id) {
        return toResponse(findOwned(id));
    }

    @Transactional
    public RoutineResponse create(RoutineRequest request) {
        User user = currentUserService.getCurrentUser();

        WorkoutRoutine routine = WorkoutRoutine.builder()
                .user(user)
                .name(request.name())
                .description(request.description())
                .build();

        applyExercises(routine, request.exercises());

        return toResponse(routineRepository.save(routine));
    }

    @Transactional
    public RoutineResponse update(Long id, RoutineRequest request) {
        WorkoutRoutine routine = findOwned(id);
        routine.setName(request.name());
        routine.setDescription(request.description());
        routine.getExercises().clear();
        applyExercises(routine, request.exercises());
        return toResponse(routineRepository.save(routine));
    }

    public void delete(Long id) {
        WorkoutRoutine routine = findOwned(id);
        routineRepository.delete(routine);
    }

    @Transactional
    public RoutineResponse duplicate(Long id) {
        WorkoutRoutine original = findOwned(id);
        return toResponse(routineRepository.save(
                copyFor(original, original.getUser(), original.getName() + " (copia)")));
    }

    // ---------- Compartir rutinas entre usuarios ----------

    // Sin 0/O, 1/I/L: el código se puede dictar o escribir a mano sin confusiones.
    private static final String CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final int CODE_LENGTH = 8;
    private static final SecureRandom RANDOM = new SecureRandom();

    // Genera (o reutiliza) el código para compartir una rutina propia.
    @Transactional
    public ShareCodeResponse share(Long id) {
        WorkoutRoutine routine = findOwned(id);
        if (routine.getShareCode() == null) {
            String code;
            do {
                code = randomCode();
            } while (routineRepository.existsByShareCode(code));
            routine.setShareCode(code);
            routineRepository.save(routine);
        }
        return new ShareCodeResponse(routine.getShareCode());
    }

    // Deja de compartir: el enlace deja de funcionar (las copias ya importadas se quedan).
    @Transactional
    public void unshare(Long id) {
        WorkoutRoutine routine = findOwned(id);
        routine.setShareCode(null);
        routineRepository.save(routine);
    }

    @Transactional(readOnly = true)
    public SharedRoutineResponse getShared(String code) {
        WorkoutRoutine routine = findShared(code);
        boolean own = routine.getUser().getId().equals(currentUserService.getCurrentUserId());
        return new SharedRoutineResponse(routine.getShareCode(), routine.getName(),
                routine.getDescription(), routine.getUser().getName(), own,
                toExerciseResponses(routine));
    }

    // Guarda en mis rutinas una copia independiente de la rutina compartida.
    @Transactional
    public RoutineResponse importShared(String code) {
        WorkoutRoutine original = findShared(code);
        User me = currentUserService.getCurrentUser();
        String name = original.getUser().getId().equals(me.getId())
                ? original.getName() + " (copia)"
                : original.getName();
        return toResponse(routineRepository.save(copyFor(original, me, name)));
    }

    private WorkoutRoutine findShared(String code) {
        String normalized = code == null ? "" : code.trim().toUpperCase();
        return routineRepository.findByShareCode(normalized)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Esta rutina ya no está compartida o el código no es válido"));
    }

    private static String randomCode() {
        StringBuilder sb = new StringBuilder(CODE_LENGTH);
        for (int i = 0; i < CODE_LENGTH; i++) {
            sb.append(CODE_ALPHABET.charAt(RANDOM.nextInt(CODE_ALPHABET.length())));
        }
        return sb.toString();
    }

    // Copia profunda (rutina + ejercicios) para otro dueño. La copia nunca
    // hereda el código de compartir.
    private WorkoutRoutine copyFor(WorkoutRoutine original, User owner, String name) {
        WorkoutRoutine copy = WorkoutRoutine.builder()
                .user(owner)
                .name(name.length() > 120 ? name.substring(0, 120) : name)
                .description(original.getDescription())
                .build();

        original.getExercises().forEach(re -> copy.getExercises().add(
                RoutineExercise.builder()
                        .routine(copy)
                        .exercise(re.getExercise())
                        .exerciseOrder(re.getExerciseOrder())
                        .targetSets(re.getTargetSets())
                        .targetRepsMin(re.getTargetRepsMin())
                        .targetRepsMax(re.getTargetRepsMax())
                        .restSeconds(re.getRestSeconds())
                        .notes(re.getNotes())
                        .build()
        ));
        return copy;
    }

    private void applyExercises(WorkoutRoutine routine, List<RoutineExerciseRequest> requests) {
        for (RoutineExerciseRequest r : requests) {
            Exercise exercise = exerciseRepository.findById(r.exerciseId())
                    .orElseThrow(() -> new ResourceNotFoundException("Ejercicio no encontrado: " + r.exerciseId()));

            routine.getExercises().add(RoutineExercise.builder()
                    .routine(routine)
                    .exercise(exercise)
                    .exerciseOrder(r.exerciseOrder())
                    .targetSets(r.targetSets())
                    .targetRepsMin(r.targetRepsMin())
                    .targetRepsMax(r.targetRepsMax())
                    .restSeconds(r.restSeconds() != null ? r.restSeconds() : 90)
                    .notes(r.notes() == null || r.notes().isBlank() ? null : r.notes().trim())
                    .build());
        }
    }

    private WorkoutRoutine findOwned(Long id) {
        WorkoutRoutine routine = routineRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Rutina no encontrada"));
        if (!routine.getUser().getId().equals(currentUserService.getCurrentUserId())) {
            throw new ForbiddenException("No puedes acceder a rutinas de otro usuario");
        }
        return routine;
    }

    private RoutineResponse toResponse(WorkoutRoutine routine) {
        return new RoutineResponse(routine.getId(), routine.getName(), routine.getDescription(),
                routine.getCreatedAt(), toExerciseResponses(routine), routine.getShareCode());
    }

    private List<RoutineExerciseResponse> toExerciseResponses(WorkoutRoutine routine) {
        return routine.getExercises().stream()
                .map(re -> new RoutineExerciseResponse(
                        re.getId(), re.getExercise().getId(), re.getExercise().getName(),
                        re.getExercise().getMuscleGroup(), re.getExerciseOrder(), re.getTargetSets(),
                        re.getTargetRepsMin(), re.getTargetRepsMax(), re.getRestSeconds(), re.getNotes()
                )).toList();
    }
}
