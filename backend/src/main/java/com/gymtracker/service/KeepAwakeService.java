package com.gymtracker.service;

import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import java.net.HttpURLConnection;
import java.net.URI;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Evita que Render (plan gratis) apague el servidor tras 15 min sin tráfico.
 * El propio servidor visita su dirección pública cada 10 min; como la visita
 * entra por Internet, Render la cuenta como tráfico real.
 * Render pone la dirección en RENDER_EXTERNAL_URL; fuera de Render no hace nada.
 */
@Slf4j
@Service
public class KeepAwakeService {

    private final String baseUrl;
    private ScheduledExecutorService scheduler;

    public KeepAwakeService(@Value("${app.keep-awake-url:}") String baseUrl) {
        this.baseUrl = baseUrl == null ? "" : baseUrl.trim().replaceAll("/+$", "");
    }

    @EventListener(ApplicationReadyEvent.class)
    public void start() {
        if (baseUrl.isEmpty()) {
            return;
        }
        scheduler = Executors.newSingleThreadScheduledExecutor(r -> {
            Thread t = new Thread(r, "keep-awake");
            t.setDaemon(true);
            return t;
        });
        scheduler.scheduleAtFixedRate(this::ping, 1, 10, TimeUnit.MINUTES);
        log.info("Auto-visita cada 10 min activada para {}", baseUrl);
    }

    private void ping() {
        try {
            HttpURLConnection con = (HttpURLConnection) URI.create(baseUrl + "/api/ping").toURL().openConnection();
            con.setConnectTimeout(20_000);
            con.setReadTimeout(30_000);
            int status = con.getResponseCode();
            con.getInputStream().close();
            con.disconnect();
            if (status != 200) {
                log.warn("Auto-visita respondió {}", status);
            } else {
                log.debug("Auto-visita OK");
            }
        } catch (Exception e) {
            log.warn("Auto-visita falló: {}", e.getMessage());
        }
    }

    @PreDestroy
    public void stop() {
        if (scheduler != null) {
            scheduler.shutdownNow();
        }
    }
}
