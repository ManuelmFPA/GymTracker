import { useRegisterSW } from "virtual:pwa-register/react";
import { RefreshCw } from "lucide-react";

// Registra el service worker y avisa cuando hay una versión nueva publicada.
// No recarga sola: el usuario decide (por si está a mitad de un entrenamiento;
// igual el entrenamiento activo se conserva al recargar).
export function PwaUpdater() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Revisar si hay versión nueva cada hora mientras la app está abierta.
      if (registration) setInterval(() => void registration.update(), 60 * 60 * 1000);
    },
  });

  if (!needRefresh) return null;

  return (
    <div
      className="fixed inset-x-3 z-[60] flex items-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-white shadow-lg"
      style={{ bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
      role="status"
    >
      <RefreshCw size={18} className="shrink-0 text-blue-300" />
      <p className="flex-1 text-sm">Hay una versión nueva de la app.</p>
      <button type="button" onClick={() => setNeedRefresh(false)} className="text-sm text-slate-300">
        Luego
      </button>
      <button
        type="button"
        onClick={() => void updateServiceWorker(true)}
        className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium"
      >
        Actualizar
      </button>
    </div>
  );
}
