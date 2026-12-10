package com.gymtracker.repository;

import com.gymtracker.entity.Workout;
import com.gymtracker.entity.enums.WorkoutStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface WorkoutRepository extends JpaRepository<Workout, Long> {

    List<Workout> findByUserIdOrderByStartTimeDesc(Long userId);

    Optional<Workout> findFirstByUserIdAndStatusOrderByStartTimeDesc(Long userId, WorkoutStatus status);

    Optional<Workout> findFirstByUserIdAndStatusInOrderByStartTimeDesc(Long userId, java.util.Collection<WorkoutStatus> statuses);

    boolean existsByUserIdAndStatusIn(Long userId, java.util.Collection<WorkoutStatus> statuses);

    @Query("""
            SELECT w FROM Workout w
            WHERE w.user.id = :userId AND w.status = 'COMPLETED'
            AND w.startTime >= :from
            """)
    List<Workout> findCompletedSince(@Param("userId") Long userId, @Param("from") LocalDateTime from);

    long countByUserIdAndStatusAndStartTimeAfter(Long userId, WorkoutStatus status, LocalDateTime after);

    /** [userId, cantidad] de entrenos completados desde una fecha, para varios usuarios. */
    @Query("""
            SELECT w.user.id, COUNT(w) FROM Workout w
            WHERE w.user.id IN :userIds AND w.status = 'COMPLETED' AND w.startTime >= :from
            GROUP BY w.user.id
            """)
    List<Object[]> countCompletedSinceByUser(@Param("userIds") java.util.Collection<Long> userIds,
                                             @Param("from") LocalDateTime from);

    /**
     * Resumen de entrenos completados de varios usuarios en un rango:
     * [userId, workoutId, inicio, nombre de la rutina, duración (s), volumen, series efectivas].
     * Volumen y series cuentan solo series completadas que no son de calentamiento.
     */
    @Query("""
            SELECT w.user.id, w.id, w.startTime, w.routineNameSnapshot, w.duration,
                   COALESCE(SUM(CASE WHEN s.status = 'COMPLETED' AND s.setType <> 'WARMUP'
                                     AND s.weight IS NOT NULL AND s.repetitions IS NOT NULL
                                THEN s.weight * s.repetitions ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN s.status = 'COMPLETED' AND s.setType <> 'WARMUP' THEN 1 ELSE 0 END), 0)
            FROM Workout w
            LEFT JOIN w.exercises we
            LEFT JOIN we.sets s
            WHERE w.user.id IN :userIds AND w.status = 'COMPLETED'
            AND w.startTime >= :from AND w.startTime < :to
            GROUP BY w.user.id, w.id, w.startTime, w.routineNameSnapshot, w.duration
            ORDER BY w.startTime DESC
            """)
    List<Object[]> summarizeCompleted(@Param("userIds") java.util.Collection<Long> userIds,
                                      @Param("from") LocalDateTime from,
                                      @Param("to") LocalDateTime to);
}
