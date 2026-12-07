import { useState } from "react";
import { BellRing, BellOff } from "lucide-react";
import {
  disableRestAlarm,
  enableRestAlarm,
  isRestAlarmOn,
  restAlarmSupport,
  testRestAlarm,
} from "../utils/restAlarm";

/** Ajuste para recibir la alarma de descanso aunque el teléfono esté bloqueado. */
export function RestAlarmCard() {
  const support = restAlarmSupport();
  const [on, setOn] = useState(isRestAlarmOn);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  async function toggle() {
    setBusy(true);
    setMessage(null);
    try {
      if (on) {
        await disableRestAlarm();
        setOn(false);
      } else {
        await enableRestAlarm();
        setOn(true);
        setMessage({ text: "¡Listo! Toca «Probar» y bloquea el teléfono.", ok: true });
      }
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : "No se pudo activar", ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    setMessage(null);
    try {
      await testRestAlarm(5);
      setMessage({ text: "En 5 segundos te llega la alarma: bloquea el teléfono ahora.", ok: true });
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : "No se pudo enviar la prueba", ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white rounded-lg shadow p-4 mb-4 space-y-3">
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-lg ${on ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"}`}>
          {on ? <BellRing size={20} /> : <BellOff size={20} />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-slate-900">Alarma con pantalla bloqueada</p>
          <p className="text-sm text-slate-500">
            {support === "needs-install"
              ? "En iPhone primero instala la app (Compartir → Agregar a inicio) y ábrela desde su ícono."
              : support === "unsupported"
                ? "Este navegador no permite notificaciones."
                : "Te avisa cuando termina el descanso aunque tengas el teléfono bloqueado."}
          </p>
        </div>
      </div>
      {support === "ok" && (
        <div className="flex gap-2">
          <button
            onClick={toggle}
            disabled={busy}
            className={`flex-1 text-sm font-medium py-2 rounded-lg disabled:opacity-50 ${
              on ? "bg-slate-100 text-slate-700" : "bg-blue-600 text-white"
            }`}
          >
            {on ? "Desactivar" : "Activar"}
          </button>
          {on && (
            <button
              onClick={test}
              disabled={busy}
              className="flex-1 text-sm font-medium py-2 rounded-lg border border-slate-200 text-slate-700 disabled:opacity-50"
            >
              Probar
            </button>
          )}
        </div>
      )}
      {message && <p className={`text-sm ${message.ok ? "text-green-700" : "text-red-600"}`}>{message.text}</p>}
    </div>
  );
}
