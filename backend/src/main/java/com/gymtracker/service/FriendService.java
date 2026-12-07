package com.gymtracker.service;

import com.gymtracker.dto.friend.FriendCodeResponse;
import com.gymtracker.dto.friend.FriendResponse;
import com.gymtracker.dto.friend.LeaderboardEntry;
import com.gymtracker.dto.measurement.GoalResponse;
import com.gymtracker.dto.measurement.MeasurementResponse;
import com.gymtracker.entity.Friendship;
import com.gymtracker.entity.User;
import com.gymtracker.exception.BadRequestException;
import com.gymtracker.exception.ConflictException;
import com.gymtracker.exception.ResourceNotFoundException;
import com.gymtracker.repository.BodyMeasurementRepository;
import com.gymtracker.repository.FriendshipRepository;
import com.gymtracker.repository.MeasurementGoalRepository;
import com.gymtracker.repository.UserRepository;
import com.gymtracker.repository.WorkoutRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Amistades mutuas por código y la clasificación entre amigos.
 * Solo tus amigos (y tú) ven tus medidas de las zonas con rango; las de referencia
 * (altura, muñeca, tobillo) no se comparten.
 */
@Service
@RequiredArgsConstructor
public class FriendService {

    private static final String CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final int CODE_LENGTH = 8;
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final java.util.Set<String> SHARED_ZONES = java.util.Set.of(
            "neck", "shoulders", "chest", "waist", "hips", "arm", "forearm", "thigh", "calf");

    private final FriendshipRepository friendshipRepository;
    private final UserRepository userRepository;
    private final BodyMeasurementRepository measurementRepository;
    private final MeasurementGoalRepository goalRepository;
    private final WorkoutRepository workoutRepository;
    private final StrengthService strengthService;
    private final CurrentUserService currentUserService;

    @Transactional
    public FriendCodeResponse getMyCode() {
        User user = currentUserService.getCurrentUser();
        if (user.getFriendCode() == null) {
            String code;
            do {
                code = randomCode();
            } while (userRepository.existsByFriendCode(code));
            user.setFriendCode(code);
            userRepository.save(user);
        }
        return new FriendCodeResponse(user.getFriendCode());
    }

    public List<FriendResponse> getFriends() {
        return friendshipRepository.findWithFriendByUserId(currentUserService.getCurrentUserId()).stream()
                .map(f -> new FriendResponse(f.getFriend().getId(), f.getFriend().getName()))
                .toList();
    }

    @Transactional
    public FriendResponse addByCode(String rawCode) {
        String code = rawCode.trim().toUpperCase().replaceAll("[^A-Z0-9]", "");
        User me = currentUserService.getCurrentUser();
        User friend = userRepository.findByFriendCode(code)
                .orElseThrow(() -> new ResourceNotFoundException("No hay nadie con ese código"));
        if (friend.getId().equals(me.getId())) {
            throw new BadRequestException("Ese es tu propio código");
        }
        if (friendshipRepository.existsByUserIdAndFriendId(me.getId(), friend.getId())) {
            throw new ConflictException(friend.getName() + " ya es tu amigo");
        }
        friendshipRepository.save(Friendship.builder().user(me).friend(friend).build());
        if (!friendshipRepository.existsByUserIdAndFriendId(friend.getId(), me.getId())) {
            friendshipRepository.save(Friendship.builder().user(friend).friend(me).build());
        }
        return new FriendResponse(friend.getId(), friend.getName());
    }

    @Transactional
    public void remove(Long friendId) {
        int removed = friendshipRepository.deleteBetween(currentUserService.getCurrentUserId(), friendId);
        if (removed == 0) {
            throw new ResourceNotFoundException("Esa persona no está en tus amigos");
        }
    }

    public List<LeaderboardEntry> getLeaderboard() {
        Long myId = currentUserService.getCurrentUserId();
        Map<Long, User> users = new LinkedHashMap<>();
        userRepository.findById(myId).ifPresent(u -> users.put(u.getId(), u));
        for (Friendship f : friendshipRepository.findWithFriendByUserId(myId)) {
            users.put(f.getFriend().getId(), f.getFriend());
        }
        List<Long> ids = new ArrayList<>(users.keySet());

        Map<Long, List<MeasurementResponse>> measurements = measurementRepository.findByUserIdInOrderByDateAsc(ids)
                .stream()
                .filter(m -> SHARED_ZONES.contains(m.getZone()))
                .collect(Collectors.groupingBy(m -> m.getUser().getId(),
                        Collectors.mapping(m -> new MeasurementResponse(
                                m.getId(), m.getZone(), m.getSide(), m.getValue(), m.getDate()), Collectors.toList())));
        Map<Long, List<GoalResponse>> goals = goalRepository.findByUserIdIn(ids).stream()
                .collect(Collectors.groupingBy(g -> g.getUser().getId(),
                        Collectors.mapping(g -> new GoalResponse(g.getZone(), g.getTarget()), Collectors.toList())));
        Map<Long, Long> workouts = new HashMap<>();
        for (Object[] row : workoutRepository.countCompletedSinceByUser(ids, LocalDateTime.now().minusDays(30))) {
            workouts.put((Long) row[0], (Long) row[1]);
        }
        Map<Long, com.gymtracker.dto.strength.StrengthResponse> strength = strengthService.forUsers(users);

        return ids.stream().map(id -> new LeaderboardEntry(
                id,
                users.get(id).getName(),
                id.equals(myId),
                measurements.getOrDefault(id, List.of()),
                goals.getOrDefault(id, List.of()),
                workouts.getOrDefault(id, 0L),
                strength.get(id)
        )).toList();
    }

    private static String randomCode() {
        StringBuilder sb = new StringBuilder(CODE_LENGTH);
        for (int i = 0; i < CODE_LENGTH; i++) {
            sb.append(CODE_ALPHABET.charAt(RANDOM.nextInt(CODE_ALPHABET.length())));
        }
        return sb.toString();
    }
}
