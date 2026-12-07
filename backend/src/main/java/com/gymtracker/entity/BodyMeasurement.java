package com.gymtracker.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

@Entity
@Table(name = "body_measurement")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BodyMeasurement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 20)
    private String zone;

    /** 'L', 'R' o 'C' (sin lado). */
    @Column(nullable = false, length = 1, columnDefinition = "bpchar(1)")
    private String side;

    @Column(nullable = false)
    private Double value;

    @Column(nullable = false)
    private LocalDate date;
}
