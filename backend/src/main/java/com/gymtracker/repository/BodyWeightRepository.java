package com.gymtracker.repository;

import com.gymtracker.entity.BodyWeight;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BodyWeightRepository extends JpaRepository<BodyWeight, Long> {
    List<BodyWeight> findByUserIdOrderByDateAsc(Long userId);
    BodyWeight findFirstByUserIdOrderByDateDesc(Long userId);

    /** Último peso registrado de cada usuario de la lista. */
    @org.springframework.data.jpa.repository.Query("""
            SELECT b FROM BodyWeight b
            WHERE b.user.id IN :userIds
            AND b.date = (SELECT MAX(b2.date) FROM BodyWeight b2 WHERE b2.user.id = b.user.id)
            """)
    List<BodyWeight> findLatestForUsers(
            @org.springframework.data.repository.query.Param("userIds") java.util.Collection<Long> userIds);
}
