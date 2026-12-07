package com.gymtracker.repository;

import com.gymtracker.entity.BodyMeasurement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface BodyMeasurementRepository extends JpaRepository<BodyMeasurement, Long> {
    List<BodyMeasurement> findByUserIdOrderByDateAsc(Long userId);
    Optional<BodyMeasurement> findByUserIdAndZoneAndSideAndDate(Long userId, String zone, String side, LocalDate date);
    List<BodyMeasurement> findByUserIdAndDate(Long userId, LocalDate date);
    List<BodyMeasurement> findByUserIdInOrderByDateAsc(java.util.Collection<Long> userIds);
}
