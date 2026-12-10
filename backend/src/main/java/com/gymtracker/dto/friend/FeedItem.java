package com.gymtracker.dto.friend;

import java.time.LocalDateTime;
import java.util.List;

/** Un entreno terminado (tuyo o de un amigo) en la actividad, con sus reacciones. */
public record FeedItem(
        Long workoutId,
        Long userId,
        String userName,
        boolean me,
        String routineName,
        LocalDateTime startTime,
        long hoursAgo,
        Long durationSeconds,
        double volume,
        long sets,
        List<ReactionCount> reactions,
        String myReaction,
        List<String> reactedBy
) {
    public record ReactionCount(String emoji, long count) {}
}
