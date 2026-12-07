// Alarma de descanso con la pantalla bloqueada (Web Push).
// Con la pantalla apagada el navegador congela la página y no puede sonar, así que
// le pedimos al servidor que nos mande un push cuando termine el descanso; el
// service worker lo muestra como notificación (con sonido/vibración del sistema).
import { apiClient, tokenStorage } from "../api/client";
import { useWorkoutStore } from "../store/workoutStore";

const FLAG = "gym-tracker:rest-alarm";
const TAG = "rest-timer";

export type RestAlarmSupport = "ok" | "needs-install" | "unsupported";

function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** En iPhone las notificaciones web solo funcionan con la app instalada en la pantalla de inicio. */
export function restAlarmSupport(): RestAlarmSupport {
  const apis = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (isIos() && !isStandalone()) return "needs-install";
  return apis ? "ok" : "unsupported";
}

export function isRestAlarmOn(): boolean {
  return (
    restAlarmSupport() === "ok" && localStorage.getItem(FLAG) === "1" && Notification.permission === "granted"
  );
}

let keyPromise: Promise<{ enabled: boolean; publicKey: string | null }> | null = null;
let registeredEndpoint: string | null = null;

function serverKey() {
  keyPromise ??= apiClient
    .get<{ enabled: boolean; publicKey: string | null }>("/push/key")
    .then((r) => r.data)
    .catch((e) => {
      keyPromise = null;
      throw e;
    });
  return keyPromise;
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function sameKey(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a) return false;
  const x = new Uint8Array(a);
  return x.length === b.length && x.every((v, i) => v === b[i]);
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) throw new Error("Abre la app instalada (o recarga la página) para activar las alarmas.");
  return reg;
}

/** Suscribe este dispositivo y lo registra en el servidor (una vez por carga de la app). */
async function ensureSubscribed(): Promise<void> {
  const { enabled, publicKey } = await serverKey();
  if (!enabled || !publicKey) throw new Error("El servidor no tiene las alarmas activadas.");
  const key = base64UrlToBytes(publicKey);
  const reg = await registration();
  let sub = await reg.pushManager.getSubscription();
  // Si el servidor cambió de claves, la suscripción vieja ya no sirve.
  if (sub && !sameKey(sub.options.applicationServerKey, key)) {
    await sub.unsubscribe();
    sub = null;
    registeredEndpoint = null;
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  if (registeredEndpoint === sub.endpoint) return;
  await apiClient.post("/push/subscriptions", sub.toJSON());
  registeredEndpoint = sub.endpoint;
}

/** Pide permiso y activa la alarma. Lanza un Error con un mensaje para mostrar si no se puede. */
export async function enableRestAlarm(): Promise<void> {
  if (restAlarmSupport() !== "ok") throw new Error("Este navegador no permite notificaciones.");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Sin permiso de notificaciones. Actívalo en los ajustes del navegador para esta app.");
  }
  await ensureSubscribed();
  localStorage.setItem(FLAG, "1");
  // Si ya hay un descanso corriendo, prográmalo ya.
  void syncRest(useWorkoutStore.getState().restEndsAt);
}

export async function disableRestAlarm(): Promise<void> {
  localStorage.removeItem(FLAG);
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await apiClient.post("/push/subscriptions/remove", { endpoint: sub.endpoint }).catch(() => {});
      await sub.unsubscribe();
    }
  } finally {
    registeredEndpoint = null;
  }
}

async function syncRest(endsAt: number | null): Promise<void> {
  if (!isRestAlarmOn() || !tokenStorage.get()) return;
  try {
    const left = endsAt == null ? 0 : endsAt - Date.now();
    if (left > 1500) {
      await ensureSubscribed();
      await apiClient.put("/push/rest-alarm", { seconds: Math.round(left / 1000) });
    } else if (endsAt == null) {
      await apiClient.delete("/push/rest-alarm");
    }
  } catch {
    // Sin conexión: queda la alarma dentro de la app.
  }
}

function closeRestNotifications() {
  if (document.visibilityState !== "visible" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    .getRegistration()
    .then((reg) => reg?.getNotifications({ tag: TAG }))
    .then((list) => list?.forEach((n) => n.close()))
    .catch(() => {});
}

let started = false;

/** Programa/cancela el push cada vez que empieza, cambia o se salta un descanso. */
export function initRestAlarm(): void {
  if (started) return;
  started = true;
  let timer: number | undefined;
  useWorkoutStore.subscribe((state, prev) => {
    if (state.restEndsAt === prev.restEndsAt) return;
    window.clearTimeout(timer);
    // Pequeña espera: los botones ±15 s cambian la hora varias veces seguidas.
    timer = window.setTimeout(() => void syncRest(state.restEndsAt), 400);
  });
  // Al volver a la app, la notificación ya no hace falta.
  document.addEventListener("visibilitychange", closeRestNotifications);
  // Si la app se recargó con un descanso en curso (se restaura del almacenamiento), prográmalo.
  void syncRest(useWorkoutStore.getState().restEndsAt);
}

/** Manda una alarma de prueba en unos segundos (para bloquear el teléfono y comprobarla). */
export async function testRestAlarm(seconds = 5): Promise<void> {
  await ensureSubscribed();
  await apiClient.put("/push/rest-alarm", { seconds });
}
