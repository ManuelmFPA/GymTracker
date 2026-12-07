package com.gymtracker.controller;

import com.gymtracker.dto.friend.AddFriendRequest;
import com.gymtracker.dto.friend.FriendCodeResponse;
import com.gymtracker.dto.friend.FriendResponse;
import com.gymtracker.dto.friend.LeaderboardEntry;
import com.gymtracker.service.FriendService;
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
}
