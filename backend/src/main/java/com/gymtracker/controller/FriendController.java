package com.gymtracker.controller;

import com.gymtracker.dto.friend.AddFriendRequest;
import com.gymtracker.dto.friend.ChallengesResponse;
import com.gymtracker.dto.friend.FeedItem;
import com.gymtracker.dto.friend.ReactRequest;
import com.gymtracker.dto.friend.FriendCodeResponse;
import com.gymtracker.dto.friend.FriendResponse;
import com.gymtracker.dto.friend.LeaderboardEntry;
import com.gymtracker.service.FriendService;
import com.gymtracker.service.SocialService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/friends")
@RequiredArgsConstructor
public class FriendController {

    private final FriendService friendService;
    private final SocialService socialService;

    @GetMapping
    public List<FriendResponse> getFriends() {
        return friendService.getFriends();
    }

    @GetMapping("/code")
    public FriendCodeResponse getMyCode() {
        return friendService.getMyCode();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public FriendResponse add(@Valid @RequestBody AddFriendRequest request) {
        return friendService.addByCode(request.code());
    }

    @DeleteMapping("/{friendId}")
    public ResponseEntity<Void> remove(@PathVariable Long friendId) {
        friendService.remove(friendId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/leaderboard")
    public List<LeaderboardEntry> getLeaderboard() {
        return friendService.getLeaderboard();
    }

    /** Entrenos recientes tuyos y de tus amigos, con reacciones. */
    @GetMapping("/feed")
    public List<FeedItem> getFeed() {
        return socialService.getFeed();
    }

    @PutMapping("/feed/{workoutId}/reaction")
    public ResponseEntity<Void> react(@PathVariable Long workoutId, @RequestBody ReactRequest request) {
        socialService.react(workoutId, request.emoji());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/challenges")
    public ChallengesResponse getChallenges() {
        return socialService.getChallenges();
    }
}
