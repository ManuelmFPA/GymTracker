package com.gymtracker.entity;

import com.gymtracker.entity.enums.WorkoutStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "workouts")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Workout {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    /** Kept even if the source routine is later deleted. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "routine_id")
    private WorkoutRoutine routine;

    @Column(name = "routine_name_snapshot", length = 120)
    private String routineNameSnapshot;

    @Column(name = "start_time", nullable = false)
    private LocalDateTime startTime;

    @Column(name = "end_time")
    private LocalDateTime endTime;

    /** Duration in seconds. */
    private Long duration;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private WorkoutStatus status;

    // Desde cuándo está pausado: el reloj del entrenamiento se detuvo en este instante.
    @Column(name = "paused_at")
    private LocalDateTime pausedAt;

    // Segundos que estuvo pausado (no cuentan en la duración final).
    @Builder.Default
    @Column(name = "paused_seconds", nullable = false)
    private Long pausedSeconds = 0L;

    // Última vez que se reanudó: la inactividad se cuenta desde aquí o desde la última serie.
    @Column(name = "resumed_at")
    private LocalDateTime resumedAt;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @OneToMany(mappedBy = "workout", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("exerciseOrder ASC")
    @Builder.Default
    private List<WorkoutExercise> exercises = new ArrayList<>();
}
