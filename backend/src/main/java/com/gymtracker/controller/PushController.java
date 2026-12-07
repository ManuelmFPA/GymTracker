package com.gymtracker.controller;

import com.gymtracker.dto.push.PushKeyResponse;
import com.gymtracker.dto.push.RestAlarmRequest;
import com.gymtracker.dto.push.SubscriptionRequest;
import com.gymtracker.dto.push.UnsubscribeRequest;
import com.gymtracker.service.RestAlarmService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/push")
@RequiredArgsConstructor
public class PushController {

    private final RestAlarmService restAlarmService;

    @GetMapping("/key")
    public PushKeyResponse getKey() {
        return new PushKeyResponse(restAlarmService.isEnabled(), restAlarmService.getPublicKey());
    }

    @PostMapping("/subscriptions")
    public ResponseEntity<Void> subscribe(@Valid @RequestBody SubscriptionRequest request) {
        restAlarmService.subscribe(request);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/subscriptions/remove")
    public ResponseEntity<Void> unsubscribe(@Valid @RequestBody UnsubscribeRequest request) {
        restAlarmService.unsubscribe(request.endpoint());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/rest-alarm")
    public ResponseEntity<Void> schedule(@Valid @RequestBody RestAlarmRequest request) {
        restAlarmService.scheduleRestEnd(request.seconds());
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/rest-alarm")
    public ResponseEntity<Void> cancel() {
        restAlarmService.cancelRestEnd();
        return ResponseEntity.noContent().build();
    }
}
