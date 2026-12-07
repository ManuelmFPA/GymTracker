package com.gymtracker.config;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;

/**
 * La clave que firma las sesiones (JWT) tiene un valor de ejemplo en application.yml
 * para poder desarrollar sin configurar nada. En producción eso sería grave: el repo es
 * público, así que cualquiera podría fabricar una sesión válida de otro usuario.
 * Con el perfil "prod", el backend se niega a arrancar si no hay una clave propia.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class JwtSecretGuard {

    static final String EXAMPLE_SECRET = "change-this-super-secret-key-min-32-chars-long-please";
    private static final int MIN_BYTES = 32;

    private final Environment environment;

    @Value("${jwt.secret}")
    private String secret;

    @PostConstruct
    void check() {
        boolean weak = secret == null
                || secret.equals(EXAMPLE_SECRET)
                || secret.getBytes(StandardCharsets.UTF_8).length < MIN_BYTES;
        if (!weak) return;

        if (environment.acceptsProfiles(Profiles.of("prod"))) {
            throw new IllegalStateException(
                    "JWT_SECRET no está configurada (o es la de ejemplo / tiene menos de 32 caracteres). "
                            + "Defínela en las variables de entorno del servidor con una clave larga y aleatoria.");
        }
        log.warn("Usando la clave JWT de ejemplo: está bien en desarrollo, nunca en producción.");
    }
}
