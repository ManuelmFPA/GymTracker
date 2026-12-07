import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import type { ApiError } from "../types/common";
import { ApiRequestError } from "../types/common";

// El backend expone todo bajo /api (ver @RequestMapping de los controllers)
const baseURL = import.meta.env.VITE_API_URL ?? "http://localhost:8080/api";

const TOKEN_KEY = "gym-tracker:token";
const AUTH_STORE_KEY = "gym-tracker:auth"; // clave persistida por authStore (Zustand)

export const tokenStorage = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (token: string): void => localStorage.setItem(TOKEN_KEY, token),
  clear: (): void => localStorage.removeItem(TOKEN_KEY),
};

export const apiClient = axios.create({
  baseURL,
  headers: { "Content-Type": "application/json" },
});

// ---------------------------------------------------------------------------
// Servidor "despertando": en el plan gratis de Render el backend se apaga tras
// 15 min sin uso y tarda 30-60 s en volver. Si una petición pasa de 4 s se avisa
// (ServerWakeBanner) y las lecturas que fallen por eso (502/503/504 o sin
// respuesta) se reintentan solas durante ~1 minuto.
// ---------------------------------------------------------------------------
const SLOW_AFTER_MS = 4000;
const MAX_RETRIES = 8; // esperas 2+4+6+8+10+10+10+10 s ≈ 1 minuto
let slowCount = 0;
const slowListeners = new Set<() => void>();

function changeSlow(delta: number) {
  slowCount = Math.max(0, slowCount + delta);
  slowListeners.forEach((l) => l());
}
export function isServerSlow(): boolean {
  return slowCount > 0;
}
export function onServerSlowChange(listener: () => void): () => void {
  slowListeners.add(listener);
  return () => {
    slowListeners.delete(listener);
  };
}

type TrackedConfig = InternalAxiosRequestConfig & {
  _slowTimer?: ReturnType<typeof setTimeout>;
  _slow?: boolean;
  _retries?: number;
};

function finishTracking(config?: TrackedConfig) {
  if (!config) return;
  clearTimeout(config._slowTimer);
  if (config._slow) {
    config._slow = false;
    changeSlow(-1);
  }
}

// Adjunta el JWT en cada request (el backend nunca debe recibir el userId por otra vía)
apiClient.interceptors.request.use((config: TrackedConfig) => {
  const token = tokenStorage.get();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config._slowTimer = setTimeout(() => {
    config._slow = true;
    changeSlow(1);
  }, SLOW_AFTER_MS);
  return config;
});

function isAuthEndpoint(url?: string): boolean {
  return !!url && (url.includes("/auth/login") || url.includes("/auth/register"));
}

// Normaliza los errores del backend (ApiError) a ApiRequestError.
// Si el token expiró o es inválido (401/403 en cualquier endpoint que NO sea
// login/register), cerramos la sesión de verdad y mandamos a /login en vez de
// dejar la app "colgada" mostrando errores en cada pantalla.
apiClient.interceptors.response.use(
  (response) => {
    finishTracking(response.config as TrackedConfig);
    return response;
  },
  async (error: AxiosError<ApiError>) => {
    const config = error.config as TrackedConfig | undefined;
    finishTracking(config);

    // Reintento mientras el servidor despierta: solo lecturas (GET) y el login,
    // que se pueden repetir sin riesgo. Sin internet no se reintenta (las series
    // van a la cola offline).
    // "Despertando": sin respuesta, o un 5xx que no viene de nuestro backend
    // (Render/proxy responden vacío o con HTML; nuestros errores traen ApiError).
    const status = error.response?.status ?? 0;
    const body = error.response?.data as Partial<ApiError> | undefined;
    const fromOurBackend = typeof body === "object" && body !== null && !!body.message;
    const wakingUp = !error.response || (status >= 500 && !fromOurBackend);
    const repeatable = config?.method?.toLowerCase() === "get" || isAuthEndpoint(config?.url);
    if (
      config && wakingUp && repeatable && navigator.onLine &&
      error.code !== "ERR_CANCELED" && (config._retries ?? 0) < MAX_RETRIES
    ) {
      config._retries = (config._retries ?? 0) + 1;
      changeSlow(1); // mantener el aviso visible durante la espera
      await new Promise((r) => setTimeout(r, Math.min(2000 * config._retries!, 10000)));
      changeSlow(-1);
      return apiClient(config);
    }

    if (error.response) {
      const isSessionExpired =
        (error.response.status === 401 || error.response.status === 403) &&
        !isAuthEndpoint(error.config?.url);

      if (isSessionExpired) {
        tokenStorage.clear();
        localStorage.removeItem(AUTH_STORE_KEY);
        localStorage.removeItem("gym-tracker:active-workout");
        // Redirección dura (no client-side) para garantizar un estado limpio,
        // sin depender de que algún componente siga montado para reaccionar.
        if (!window.location.pathname.startsWith("/login")) {
          window.location.href = "/login?sesion=expirada";
        }
      }

      // Respuesta con el formato ApiError del backend → su mensaje.
      // Cualquier otra cosa (texto plano, HTML de un proxy, cuerpo vacío)
      // → mensaje genérico con el código, en vez de un error sin texto que
      // deja la pantalla "sin hacer nada".
      const data = error.response.data as Partial<ApiError> | string | undefined;
      const status = error.response.status;
      const isApiError = typeof data === "object" && data !== null && !!data.message;
      return Promise.reject(
        new ApiRequestError(
          isApiError
            ? { ...(data as ApiError), status: (data as ApiError).status ?? status }
            : {
                timestamp: new Date().toISOString(),
                status,
                error: "Error",
                message: `El servidor respondió con un error (${status}). Inténtalo de nuevo.`,
              }
        )
      );
    }
    return Promise.reject(error);
  }
);
