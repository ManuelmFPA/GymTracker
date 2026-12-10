package com.gymtracker.repository;

import com.gymtracker.entity.Set;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface SetRepository extends JpaRepository<Set, Long> {

    List<Set> findByWorkoutExerciseId(Long workoutExerciseId);

    // JOIN FETCH: trae el entrenamiento de cada serie en la misma consulta
    // (antes se pedía uno por uno al leer la fecha → N+1 consultas).
    @Query("""
            SELECT s FROM Set s
            JOIN FETCH s.workoutExercise we
            JOIN FETCH we.workout w
            WHERE we.exercise.id = :exerciseId
            AND w.user.id = :userId
            AND s.status = 'COMPLETED'
            """)
    List<Set> findAllCompletedForExercise(@Param("userId") Long userId, @Param("exerciseId") Long exerciseId);

    /** Series completadas de varios ejercicios, con entrenamiento y ejercicio en la misma consulta. */
    @Query("""
            SELECT s FROM Set s
            JOIN FETCH s.workoutExercise we
            JOIN FETCH we.workout w
            JOIN FETCH we.exercise e
            WHERE w.user.id = :userId
            AND e.id IN :exerciseIds
            AND s.status = 'COMPLETED'
            """)
    List<Set> findAllCompletedForExercises(@Param("userId") Long userId,
                                           @Param("exerciseIds") Collection<Long> exerciseIds);

    /** Ejercicios con alguna serie completada desde una fecha (para buscar récords recientes). */
    @Query("""
            SELECT DISTINCT we.exercise.id FROM Set s
            JOIN s.workoutExercise we
            JOIN we.workout w
            WHERE w.user.id = :userId
            AND s.status = 'COMPLETED'
            AND w.startTime > :from
            """)
    List<Long> findExerciseIdsTrainedSince(@Param("userId") Long userId, @Param("from") LocalDateTime from);

    /** Volumen (peso × reps) de series efectivas en entrenamientos completados desde una fecha. */
    @Query("""
            SELECT COALESCE(SUM(s.weight * s.repetitions), 0) FROM Set s
            JOIN s.workoutExercise we
            JOIN we.workout w
            WHERE w.user.id = :userId
            AND w.status = 'COMPLETED'
            AND w.startTime >= :from
            AND s.status = 'COMPLETED'
            AND s.setType <> 'WARMUP'
            AND s.weight IS NOT NULL
            AND s.repetitions IS NOT NULL
            """)
    double sumVolumeSince(@Param("userId") Long userId, @Param("from") LocalDateTime from);

    @Query("""
            SELECT s FROM Set s
            WHERE s.workoutExercise.workout.user.id = :userId
            AND s.status = 'COMPLETED'
            """)
    List<Set> findAllCompletedForUser(@Param("userId") Long userId);

    @Query("""
            SELECT s FROM Set s
            WHERE s.workoutExercise.workout.id = :workoutId
            AND s.status = 'COMPLETED'
            """)
    List<Set> findCompletedByWorkoutId(@Param("workoutId") Long workoutId);

    /**
     * Series efectivas (1–12 reps, sin calentamiento) de ejercicios por nombre, para varios usuarios:
     * [userId, nombreEjercicio, peso, reps, fecha del entreno]. Sirve para estimar el 1RM.
     */
    @Query("""
            SELECT w.user.id, e.name, s.weight, s.repetitions, w.startTime FROM Set s
            JOIN s.workoutExercise we
            JOIN we.workout w
            JOIN we.exercise e
            WHERE w.user.id IN :userIds
            AND e.name IN :names
            AND s.status = 'COMPLETED'
            AND s.setType <> 'WARMUP'
            AND s.weight > 0
            AND s.repetitions BETWEEN 1 AND 12
            """)
    List<Object[]> findStrengthSets(@Param("userIds") Collection<Long> userIds,
                                    @Param("names") Collection<String> names);

    /**
     * Ejercicios trabajados por entreno desde una fecha (para la recuperación muscular):
     * [nombre, músculo principal, grupo, último momento de la serie, series efectivas].
     */
    @Query("""
            SELECT e.name, e.primaryMuscle, e.muscleGroup, MAX(COALESCE(s.completedAt, w.startTime)), COUNT(s)
            FROM Set s
            JOIN s.workoutExercise we
            JOIN we.workout w
            JOIN we.exercise e
            WHERE w.user.id = :userId
            AND w.status = 'COMPLETED'
            AND w.startTime >= :from
            AND s.status = 'COMPLETED'
            AND s.setType <> 'WARMUP'
            GROUP BY e.name, e.primaryMuscle, e.muscleGroup, w.id
            """)
    List<Object[]> findMuscleWorkSince(@Param("userId") Long userId, @Param("from") LocalDateTime from);
}
