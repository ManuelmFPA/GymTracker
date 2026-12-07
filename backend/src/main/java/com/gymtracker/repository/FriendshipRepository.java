package com.gymtracker.repository;

import com.gymtracker.entity.Friendship;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface FriendshipRepository extends JpaRepository<Friendship, Long> {

    @Query("SELECT f FROM Friendship f JOIN FETCH f.friend WHERE f.user.id = :userId ORDER BY f.friend.name")
    List<Friendship> findWithFriendByUserId(@Param("userId") Long userId);

    boolean existsByUserIdAndFriendId(Long userId, Long friendId);

    @Modifying
    @Query("""
            DELETE FROM Friendship f
            WHERE (f.user.id = :a AND f.friend.id = :b) OR (f.user.id = :b AND f.friend.id = :a)
            """)
    int deleteBetween(@Param("a") Long a, @Param("b") Long b);
}
