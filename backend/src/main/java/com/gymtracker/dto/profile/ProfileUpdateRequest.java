package com.gymtracker.dto.profile;

import jakarta.validation.constraints.Pattern;

public record ProfileUpdateRequest(@Pattern(regexp = "[MF]", message = "El sexo debe ser M o F") String sex) {}
