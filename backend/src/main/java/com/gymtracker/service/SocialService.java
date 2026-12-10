package com.gymtracker.service;

import com.gymtracker.dto.friend.ChallengesResponse;
import com.gymtracker.dto.friend.ChallengesResponse.Challenge;
import com.gymtracker.dto.friend.ChallengesResponse.Standing;
import com.gymtracker.dto.friend.FeedItem;
import com.gymtracker.entity.Friendship;
import com.gymtracker.entity.User;
import com.gymtracker.entity.Workout;
import com.gymtracker.entity.WorkoutReaction;
import com.gymtracker.entity.enums.WorkoutStatus;
import com.gymtracker.exception.BadRequestException;
import com.gymtracker.exception.ForbiddenException;
import com.gymtracker.exception.ResourceNotFoundException;
import com.gymtracker.repository.FriendshipRepository;
import com.gymtracker.repository.UserRepository;
import com.gymtracker.repository.WorkoutReactionRepository;
import com.gymtracker.repository.WorkoutRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.ToDoubleFunction;

/** Lo social entre amigos: actividad reciente con reacciones y retos semanales. */
@Service
@RequiredArgsConstructor
public class SocialService {

    /** Reacciones permitidas. */
    public static final List<String> EMOJIS = List.of("💪", "🔥", "👏", "🏆");
    private static final int FEED_DAYS = 14;
    private static final int FEED_LIMIT = 40;

    private final FriendshipRepository friendshipRepository;
    private final UserRepository userRepository;
    private final WorkoutRepository workoutRepository;
    private final WorkoutReactionRepository reactionRepository;
    private final CurrentUserService currentUserService;
    private final RestAlarmService pushService;

    /** Tú primero y luego tus amigos (id → nombre). */
    private Map<Long, String> circle(Long myId) {
        Map<Long, String> people = new LinkedHashMap<>();
        userRepository.findById(myId).ifPresent(u -> people.put(u.getId(), u.getName()));
        for (Friendship f : friendshipRepository.findWithFriendByUserId(myId)) {
            people.put(f.getFriend().getId(), f.getFriend().getName());
        }
        return people;
    }

    @Transactional(readOnly = true)
    public List<FeedItem> getFeed() {
        Long myId = currentUserService.getCurrentUserId();
        Map<Long, String> people = circle(myId);
        LocalDateTime now = LocalDateTime.now();
        List<Object[]> rows = workoutRepository.summarizeCompleted(
                people.keySet(), now.minusDays(FEED_DAYS), now.plusDays(1));
        if (rows.size() > FEED_LIMIT) rows = rows.subList(0, FEED_LIMIT);

        List<Long> workoutIds = rows.stream().map(r -> (Long) r[1]).toList();
        Map<Long, List<Object[]>> reactions = new HashMap<>();
        if (!workoutIds.isEmpty()) {
            for (Object[] r : reactionRepository.findForWorkouts(workoutIds)) {
                reactions.computeIfAbsent((Long) r[0], k -> new ArrayList<>()).add(r);
            }
        }

        List<FeedItem> items = new ArrayList<>();
        for (Object[] r : rows) {
            Long userId = (Long) r[0];
            Long workoutId = (Long) r[1];
            items.add(toItem(myId, userId, people.get(userId), workoutId, (LocalDateTime) r[2], (String) r[3],
                    (Long) r[4], ((Number) r[5]).doubleValue(), ((Number) r[6]).longValue(),
                    reactions.getOrDefault(workoutId, List.of()), now));
        }
        return items;
    }

    private FeedItem toItem(Long myId, Long userId, String userName, Long workoutId, LocalDateTime start,
                            String routine, Long duration, double volume, long sets,
                            List<Object[]> reactionRows, LocalDateTime now) {
        Map<String, Long> counts = new LinkedHashMap<>();
        String mine = null;
        List<String> by = new ArrayList<>();
        for (Object[] x : reactionRows) {
            String emoji = (String) x[3];
            counts.merge(emoji, 1L, Long::sum);
            if (myId.equals(x[1])) mine = emoji;
            by.add(x[2] + " " + emoji);
        }
        LocalDateTime finishedAt = duration != null ? start.plusSeconds(duration) : start;
        return new FeedItem(workoutId, userId, userName, userId.equals(myId), routine, start,
                Math.max(0, Duration.between(finishedAt, now).toHours()), duration,
                Math.round(volume * 10.0) / 10.0, sets,
                counts.entrySet().stream().map(e -> new FeedItem.ReactionCount(e.getKey(), e.getValue())).toList(),
                mine, by);
    }

    /**
     * Pone, cambia o quita tu reacción a un entreno de un amigo. Mismo emoji (o vacío) = quitarla.
     * Al poner una nueva, el dueño del entreno recibe un aviso si activó las notificaciones.
     */
    @Transactional
    public void react(Long workoutId, String rawEmoji) {
        User me = currentUserService.getCurrentUser();
        Workout workout = workoutRepository.findById(workoutId)
                .orElseThrow(() -> new ResourceNotFoundException("Entrenamiento no encontrado"));
        Long ownerId = workout.getUser().getId();
        if (ownerId.equals(me.getId())) {
            throw new BadRequestException("No puedes reaccionar a tu propio entreno");
        }
        if (!friendshipRepository.existsByUserIdAndFriendId(me.getId(), ownerId)) {
            throw new ForbiddenException("Solo puedes reaccionar a entrenos de tus amigos");
        }
        if (workout.getStatus() != WorkoutStatus.COMPLETED) {
            throw new BadRequestException("Ese entrenamiento aún no ha terminado");
        }
        String emoji = rawEmoji == null ? "" : rawEmoji.trim();
        if (!emoji.isEmpty() && !EMOJIS.contains(emoji)) {
            throw new BadRequestException("Reacción no válida");
        }

        Optional<WorkoutReaction> existing = reactionRepository.findByWorkoutIdAndUserId(workoutId, me.getId());
        if (emoji.isEmpty() || existing.map(r -> r.getEmoji().equals(emoji)).orElse(false)) {
            existing.ifPresent(reactionRepository::delete);
            return;
        }
        if (existing.isPresent()) {
            existing.get().setEmoji(emoji);
            reactionRepository.save(existing.get());
            return;
        }
        reactionRepository.save(WorkoutReaction.builder().workout(workout).user(me).emoji(emoji).build());
        String routine = workout.getRoutineNameSnapshot() != null ? workout.getRoutineNameSnapshot() : "tu entreno";
        pushService.notifyAsync(ownerId, me.getName() + " reaccionó " + emoji,
                "A tu entreno «" + routine + "»", "reaction-" + workoutId, "/amigos");
    }

    @Transactional(readOnly = true)
    public ChallengesResponse getChallenges() {
        Long myId = currentUserService.getCurrentUserId();
        Map<Long, String> people = circle(myId);
        LocalDate monday = ActivityService.weekStart(LocalDate.now());
        LocalDateTime thisWeek = monday.atStartOfDay();
        LocalDateTime lastWeek = monday.minusWeeks(1).atStartOfDay();

        Map<Long, double[]> now = totals(people.keySet(), thisWeek, thisWeek.plusWeeks(1));
        Map<Long, double[]> before = totals(people.keySet(), lastWeek, thisWeek);

        List<Challenge> challenges = List.of(
                challenge("volume", "Más volumen", "kg", people, myId, now, before, t -> t[0]),
                challenge("workouts", "Más entrenos", "entrenos", people, myId, now, before, t -> t[1]),
                challenge("sets", "Más series", "series", people, myId, now, before, t -> t[2]));
        return new ChallengesResponse(monday, monday.plusDays(6), challenges);
    }

    /** Por usuario: [volumen, entrenos, series] en el rango. */
    private Map<Long, double[]> totals(Collection<Long> ids, LocalDateTime from, LocalDateTime to) {
        Map<Long, double[]> out = new HashMap<>();
        for (Object[] r : workoutRepository.summarizeCompleted(ids, from, to)) {
            double[] t = out.computeIfAbsent((Long) r[0], k -> new double[3]);
            t[0] += ((Number) r[5]).doubleValue();
            t[1] += 1;
            t[2] += ((Number) r[6]).doubleValue();
        }
        return out;
    }

    private Challenge challenge(String key, String title, String unit, Map<Long, String> people, Long myId,
                                Map<Long, double[]> now, Map<Long, double[]> before,
                                ToDoubleFunction<double[]> metric) {
        List<Standing> standings = people.entrySet().stream()
                .map(p -> new Standing(p.getKey(), p.getValue(), p.getKey().equals(myId),
                        Math.round(metric.applyAsDouble(now.getOrDefault(p.getKey(), new double[3]))) * 1.0))
                .sorted(Comparator.comparingDouble(Standing::value).reversed()
                        .thenComparing(Standing::name, String.CASE_INSENSITIVE_ORDER))
                .toList();
        Standing winner = people.entrySet().stream()
                .map(p -> new Standing(p.getKey(), p.getValue(), p.getKey().equals(myId),
                        Math.round(metric.applyAsDouble(before.getOrDefault(p.getKey(), new double[3]))) * 1.0))
                .filter(s -> s.value() > 0)
                .max(Comparator.comparingDouble(Standing::value))
                .orElse(null);
        return new Challenge(key, title, unit, standings, winner);
    }
}
