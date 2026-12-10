package com.gymtracker.dto.friend;

import java.time.LocalDate;
import java.util.List;

/** Retos de la semana (lunes a domingo) entre tú y tus amigos. */
public record ChallengesResponse(LocalDate weekStart, LocalDate weekEnd, List<Challenge> challenges) {

    public record Challenge(String key, String title, String unit, List<Standing> standings, Standing lastWeekWinner) {}

    public record Standing(Long userId, String name, boolean me, double value) {}
}
