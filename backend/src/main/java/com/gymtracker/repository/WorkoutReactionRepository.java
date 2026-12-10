package com.gymtracker.repository;

import com.gymtracker.entity.WorkoutReaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface WorkoutReactionRepository extends JpaRepository<WorkoutReaction, Long> {

    Optional<WorkoutReaction> findByWorkoutIdAndUserId(Long workoutId, Long userId);

    /** [workoutId, userId, nombre, emoji] de las reacciones a varios entrenos. */
    @Query("""
            SELECT r.workout.id, r.user.id, r.user.name, r.emoji FROM WorkoutReaction r
            WHERE r.workout.id IN :workoutIds
            ORDER BY r.createdAt
            """)
    List<Object[]> findForWorkouts(@Param("workoutIds") Collection<Long> workoutIds);
}
