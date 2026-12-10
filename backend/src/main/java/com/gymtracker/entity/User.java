package com.gymtracker.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, unique = true, length = 180)
    private String email;

    @Column(nullable = false)
    private String password;

    private Double height;

    @Column(name = "target_weight")
    private Double targetWeight;

    @Column(name = "profile_image_url")
    private String profileImageUrl;

    private Integer age;

    private String goal;

    /** Código para que otros te agreguen como amigo (se genera la primera vez que se pide). */
    @Column(name = "friend_code", unique = true, length = 12)
    private String friendCode;

    /** 'M' o 'F': elige la tabla de estándares de fuerza. */
    @Column(length = 1)
    private String sex;

    // Entrenos por semana que el usuario se propone (para la racha).
    @Builder.Default
    @Column(name = "weekly_goal", nullable = false)
    private Integer weeklyGoal = 3;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}
