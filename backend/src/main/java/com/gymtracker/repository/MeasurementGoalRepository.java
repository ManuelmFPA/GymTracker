package com.gymtracker.repository;

import com.gymtracker.entity.MeasurementGoal;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MeasurementGoalRepository extends JpaRepository<MeasurementGoal, Long> {
    List<MeasurementGoal> findByUserId(Long userId);
    List<MeasurementGoal> findByUserIdIn(java.util.Collection<Long> userIds);
    Optional<MeasurementGoal> findByUserIdAndZone(Long userId, String zone);
}
