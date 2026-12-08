package com.gymtracker.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Endpoint público y liviano para mantener despierto el servidor.
 * Render (plan gratis) apaga el servicio tras 15 min sin tráfico y despertarlo
 * tarda 1-2 min; KeepAwakeService (y, si está configurada, una tarea de GitHub
 * Actions) lo visita cada 10 min para evitarlo.
 * Hace un "SELECT 1" para que también la conexión a la base de datos siga activa.
 */
@RestController
@RequiredArgsConstructor
public class PingController {

    private final JdbcTemplate jdbcTemplate;

    @GetMapping("/api/ping")
    public Map<String, String> ping() {
        jdbcTemplate.queryForObject("SELECT 1", Integer.class);
        return Map.of("status", "ok");
    }
}
