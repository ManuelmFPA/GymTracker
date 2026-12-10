package com.gymtracker.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymtracker.dto.push.SubscriptionRequest;
import com.gymtracker.entity.PushSubscription;
import com.gymtracker.entity.User;
import com.gymtracker.repository.PushSubscriptionRepository;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import nl.martijndwars.webpush.Urgency;
import nl.martijndwars.webpush.Utils;
import org.apache.http.HttpResponse;
import org.bouncycastle.jce.ECNamedCurveTable;
import org.bouncycastle.jce.interfaces.ECPrivateKey;
import org.bouncycastle.jce.interfaces.ECPublicKey;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Security;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.*;

/**
 * Alarma de descanso por Web Push: el teléfono avisa aunque la pantalla esté bloqueada
 * (con la pantalla apagada el navegador congela la página y no puede sonar por sí sola).
 * La app pide "avísame en N segundos" y el servidor envía el push a todos los
 * dispositivos suscritos del usuario cuando se cumple el tiempo.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class RestAlarmService {

    private static final int TTL_SECONDS = 120;

    private final PushSubscriptionRepository subscriptionRepository;
    private final CurrentUserService currentUserService;
    private final ObjectMapper objectMapper;

    @Value("${app.push.vapid-public-key:}")
    private String configuredPublicKey;
    @Value("${app.push.vapid-private-key:}")
    private String configuredPrivateKey;
    @Value("${app.push.subject:mailto:gymtracker@example.com}")
    private String subject;

    private PushService pushService;
    private String publicKey;
    private final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(2, r -> {
        Thread t = new Thread(r, "rest-alarm");
        t.setDaemon(true);
        return t;
    });
    /** Una alarma pendiente por usuario: programar otra reemplaza la anterior. */
    private final Map<Long, ScheduledFuture<?>> pending = new ConcurrentHashMap<>();

    @PostConstruct
    void init() {
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
            Security.addProvider(new BouncyCastleProvider());
        }
        try {
            String pub = configuredPublicKey;
            String priv = configuredPrivateKey;
            if (pub.isBlank() || priv.isBlank()) {
                // Sin claves configuradas: se generan unas temporales. Funciona, pero al reiniciar
                // el servidor cambian y cada dispositivo tiene que volver a suscribirse (la app lo
                // hace sola). En producción conviene fijar VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY.
                KeyPairGenerator gen = KeyPairGenerator.getInstance("ECDH", BouncyCastleProvider.PROVIDER_NAME);
                gen.initialize(ECNamedCurveTable.getParameterSpec("prime256v1"));
                KeyPair kp = gen.generateKeyPair();
                pub = b64(Utils.encode((ECPublicKey) kp.getPublic()));
                priv = b64(Utils.encode((ECPrivateKey) kp.getPrivate()));
                log.warn("VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY no configuradas: usando claves temporales "
                        + "(cambian en cada reinicio).");
            }
            pushService = new PushService(pub, priv, subject);
            publicKey = pub;
        } catch (Exception e) {
            log.error("No se pudo iniciar Web Push; la alarma con pantalla bloqueada queda desactivada", e);
        }
    }

    @PreDestroy
    void shutdown() {
        scheduler.shutdownNow();
    }

    public boolean isEnabled() {
        return pushService != null;
    }

    public String getPublicKey() {
        return publicKey;
    }

    @Transactional
    public void subscribe(SubscriptionRequest request) {
        User user = currentUserService.getCurrentUser();
        PushSubscription sub = subscriptionRepository.findByEndpoint(request.endpoint())
                .orElseGet(() -> PushSubscription.builder().endpoint(request.endpoint()).build());
        sub.setUser(user); // el mismo navegador puede pasar a otra cuenta
        sub.setP256dh(request.keys().p256dh());
        sub.setAuth(request.keys().auth());
        subscriptionRepository.save(sub);
    }

    public void unsubscribe(String endpoint) {
        subscriptionRepository.deleteByEndpointAndUserId(endpoint, currentUserService.getCurrentUserId());
    }

    public void scheduleRestEnd(int seconds) {
        Long userId = currentUserService.getCurrentUserId();
        cancel(userId);
        if (!isEnabled()) return;
        ScheduledFuture<?> task = scheduler.schedule(() -> {
            pending.remove(userId);
            sendRestDone(userId);
        }, seconds, TimeUnit.SECONDS);
        pending.put(userId, task);
    }

    public void cancelRestEnd() {
        cancel(currentUserService.getCurrentUserId());
    }

    private void cancel(Long userId) {
        ScheduledFuture<?> old = pending.remove(userId);
        if (old != null) old.cancel(false);
    }

    private void sendRestDone(Long userId) {
        sendToUser(userId, "¡Descanso terminado!", "A por la siguiente serie 💪", "rest-timer", "/entrenar");
    }

    /** Aviso en segundo plano a un usuario (p. ej. "Ana reaccionó a tu entreno"); no bloquea. */
    public void notifyAsync(Long userId, String title, String body, String tag, String url) {
        scheduler.execute(() -> sendToUser(userId, title, body, tag, url));
    }

    /** Envía un aviso push a todos los dispositivos del usuario que lo activaron. */
    private void sendToUser(Long userId, String title, String body, String tag, String url) {
        String payload;
        try {
            payload = objectMapper.writeValueAsString(Map.of(
                    "title", title,
                    "body", body,
                    "tag", tag,
                    "url", url));
        } catch (Exception e) {
            return;
        }
        for (PushSubscription sub : subscriptionRepository.findByUserId(userId)) {
            try {
                Notification notification = new Notification(
                        sub.getEndpoint(),
                        Utils.loadPublicKey(sub.getP256dh()),
                        Base64.getUrlDecoder().decode(sub.getAuth()),
                        payload.getBytes(StandardCharsets.UTF_8),
                        TTL_SECONDS);
                HttpResponse response = pushService.send(notification);
                int status = response.getStatusLine().getStatusCode();
                if (status == 404 || status == 410) {
                    // El navegador anuló la suscripción: ya no sirve.
                    subscriptionRepository.deleteByEndpoint(sub.getEndpoint());
                } else if (status >= 400) {
                    log.warn("Push rechazado ({}) para la suscripción {}", status, sub.getId());
                }
            } catch (Exception e) {
                log.warn("No se pudo enviar el push a la suscripción {}: {}", sub.getId(), e.getMessage());
            }
        }
    }

    private static String b64(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
