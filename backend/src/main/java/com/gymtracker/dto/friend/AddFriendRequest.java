package com.gymtracker.dto.friend;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AddFriendRequest(@NotBlank @Size(max = 12) String code) {}
