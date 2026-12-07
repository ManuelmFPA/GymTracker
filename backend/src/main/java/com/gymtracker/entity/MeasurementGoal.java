package com.gymtracker.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "measurement_goal")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MeasurementGoal {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 20)
    private String zone;

    @Column(nullable = false)
    private Double target;
}
