import { useEffect, useRef, useState } from "react";
import { useWorkoutStore } from "../store/workoutStore";
import { playRestDone, playTick } from "../utils/sound";
import { enableRestAlarm, isRestAlarmOn, restAlarmSupport } from "../utils/restAlarm";

const HINT_DISMISSED = "gym-tracker:rest-alarm-hint";

// Cuánto se muestra el aviso "¡Descanso terminado!" antes de ocultarse.
const DONE_BANNER_MS = 6000;
// Si vuelves a la app mucho después de que terminó, no tiene sentido pitar.
const MAX_LATE_ALERT_MS = 60_000;

const BASE_TITLE = document.title;

// Temporizador de descanso global: vive en el layout (no en la página
// Entrenar), así que sigue visible y contando aunque cambies de pestaña de la
// app. Calcula el tiempo restante a partir de la hora de fin guardada en el
// store, por lo que se mantiene exacto aunque el celular pause la página.
export function RestTimer() {
  const restEndsAt = useWorkoutStore((s) => s.restEndsAt);
  const restDuration = useWorkoutStore((s) => s.restDuration);
  const adjustRest = useWorkoutStore((s) => s.adjustRest);
  const clearRestTimer = useWorkoutStore((s) => s.clearRestTimer);

  const [now, setNow] = useState(() => Date.now());
  const alertedFor = useRef<number | null>(null);
  // Sugerencia para activar la alarma con pantalla bloqueada (una vez, hasta que se active o se descarte).
  const [showHint, setShowHint] = useState(
    () => restAlarmSupport() === "ok" && !isRestAlarmOn() && localStorage.getItem(HINT_DISMISSED) !== "1"
  );
  const [hintError, setHintError] = useState<string | null>(null);
  const lastTick = useRef<number | null>(null);

  // Reloj: refresca varias veces por segundo y al volver a la app.
  useEffect(() => {
    if (restEndsAt == null) return;
    const update = () => setNow(Date.now());
    update();
    const id = setInterval(update, 250);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("focus", update);
    };
  }, [restEndsAt]);

  const remainingMs = restEndsAt != null ? restEndsAt - now : 0;
  const remaining = Math.max(0, Math.ceil(remainingMs / 1000));
  const finished = restEndsAt != null && remainingMs <= 0;

  // Pitidos de cuenta atrás (3, 2, 1) y alarma final, una sola vez por descanso.
  useEffect(() => {
    if (restEndsAt == null) return;
    if (!finished) {
      if (remaining <= 3 && remaining > 0 && lastTick.current !== remaining) {
        lastTick.current = remaining;
        if (document.visibilityState === "visible") playTick();
      }
      return;
    }
    if (alertedFor.current === restEndsAt) return;
    alertedFor.current = restEndsAt;
    lastTick.current = null;
    if (now - restEndsAt < MAX_LATE_ALERT_MS) playRestDone();
  }, [restEndsAt, finished, remaining, now]);

  // Tras terminar, deja el aviso unos segundos y lo oculta solo.
  useEffect(() => {
    if (!finished || restEndsAt == null) return;
    const left = DONE_BANNER_MS - (Date.now() - restEndsAt);
    const t = setTimeout(clearRestTimer, Math.max(0, left));
    return () => clearTimeout(t);
  }, [finished, restEndsAt, clearRestTimer]);

  // Cuenta atrás en el título de la pestaña.
  useEffect(() => {
    if (restEndsAt == null) {
      document.title = BASE_TITLE;
      return;
    }
    document.title = finished ? "¡Descanso terminado!" : `${format(remaining)} · Descanso`;
  }, [restEndsAt, finished, remaining]);
  useEffect(() => () => void (document.title = BASE_TITLE), []);

  if (restEndsAt == null) return null;

  const total = Math.max(1, (restDuration ?? remaining) * 1000);
  const progress = finished ? 1 : Math.min(1, Math.max(0, 1 - remainingMs / total));

  if (finished) {
    return (
      <div
        role="alert"
        className="fixed bottom-16 left-0 right-0 bg-green-600 text-white px-4 py-3 flex items-center justify-between z-40 animate-pulse"
      >
        <p className="text-lg font-semibold">¡Descanso terminado! A por la siguiente serie 💪</p>
        <button
          onClick={clearRestTimer}
          className="bg-white text-green-700 text-sm font-medium px-3 py-2 rounded-lg"
        >
          OK
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-16 left-0 right-0 bg-blue-600 text-white z-40">
      <div
        className="h-1 bg-white/70 transition-[width] duration-200 ease-linear"
        style={{ width: `${progress * 100}%` }}
      />
      {showHint && (
        <div className="px-4 pt-2 flex items-center justify-between gap-2 text-xs">
          <span className="opacity-90">{hintError ?? "🔔 ¿Te avisamos aunque bloquees el teléfono?"}</span>
          <span className="flex gap-1 shrink-0">
            <button
              onClick={async () => {
                try {
                  await enableRestAlarm();
                  setShowHint(false);
                } catch (e) {
                  setHintError(e instanceof Error ? e.message : "No se pudo activar");
                }
              }}
              className="bg-white text-blue-700 font-medium px-2 py-1 rounded"
            >
              Activar
            </button>
            <button
              onClick={() => {
                localStorage.setItem(HINT_DISMISSED, "1");
                setShowHint(false);
              }}
              className="px-2 py-1 rounded hover:bg-blue-500"
              aria-label="No mostrar más"
            >
              ✕
            </button>
          </span>
        </div>
      )}
      <div className="px-4 py-3 flex items-center justify-between">
        <div>
          <p className="text-xs opacity-80">Descanso</p>
          <p className="text-2xl font-semibold tabular-nums" aria-live="polite">
            {format(remaining)}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => adjustRest(-15)}
            className="bg-blue-500 hover:bg-blue-400 text-sm font-medium px-3 py-2 rounded-lg transition"
          >
            −15s
          </button>
          <button
            onClick={() => adjustRest(15)}
            className="bg-blue-500 hover:bg-blue-400 text-sm font-medium px-3 py-2 rounded-lg transition"
          >
            +15s
          </button>
          <button
            onClick={clearRestTimer}
            className="bg-white text-blue-600 text-sm font-medium px-3 py-2 rounded-lg hover:bg-blue-50 transition"
          >
            Saltar
          </button>
        </div>
      </div>
    </div>
  );
}

function format(totalSeconds: number): string {
  const mm = Math.floor(totalSeconds / 60);
  const ss = totalSeconds % 60;
  return `${mm}:${ss.toString().padStart(2, "0")}`;
}
