package com.gymtracker.controller;

import com.gymtracker.dto.profile.ProfileResponse;
import com.gymtracker.dto.profile.ProfileUpdateRequest;
import com.gymtracker.entity.User;
import com.gymtracker.repository.UserRepository;
import com.gymtracker.service.CurrentUserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/profile")
@RequiredArgsConstructor
public class ProfileController {

    private final CurrentUserService currentUserService;
    private final UserRepository userRepository;

    @GetMapping
    public ProfileResponse get() {
        return toResponse(currentUserService.getCurrentUser());
    }

    @PutMapping
    @Transactional
    public ProfileResponse update(@Valid @RequestBody ProfileUpdateRequest request) {
        User user = currentUserService.getCurrentUser();
        user.setSex(request.sex());
        return toResponse(userRepository.save(user));
    }

    private static ProfileResponse toResponse(User u) {
        return new ProfileResponse(u.getId(), u.getName(), u.getEmail(), u.getSex());
    }
}
