import { useEffect, useState } from "react";
import { CheckCircle2, Download, Share, SquarePlus } from "lucide-react";
import { canPromptInstall, isIOS, isStandalone, onInstallChange, promptInstall } from "../utils/installPrompt";

// Tarjeta en Perfil para instalar la app en la pantalla de inicio.
export function InstallAppCard() {
  const [, force] = useState(0);
  useEffect(() => onInstallChange(() => force((n) => n + 1)), []);

  if (isStandalone()) {
    return (
      <div className="bg-white rounded-lg shadow p-4 mb-4 flex items-center gap-3">
        <CheckCircle2 className="text-emerald-600 shrink-0" size={22} />
        <p className="text-sm text-slate-700">Estás usando la app instalada.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-4 mb-4 space-y-3">
      <div className="flex items-center gap-3">
        <img src="/pwa-192.png" alt="" className="w-12 h-12 rounded-xl" />
        <div>
          <p className="font-medium text-slate-900">Instala GymTracker</p>
          <p className="text-xs text-slate-500">Ábrela desde tu pantalla de inicio, a pantalla completa y cargando al instante.</p>
        </div>
      </div>

      {canPromptInstall() ? (
        <button
          type="button"
          onClick={() => void promptInstall()}
          className="w-full inline-flex items-center justify-center gap-2 bg-blue-600 text-white text-sm font-medium py-2.5 rounded-lg hover:bg-blue-700"
        >
          <Download size={16} /> Instalar app
        </button>
      ) : isIOS() ? (
        <ol className="text-sm text-slate-700 space-y-1.5">
          <li className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-slate-100 text-xs grid place-items-center">1</span>
            Abre esta página en <b>Safari</b> y toca <Share size={16} className="text-blue-600" /> <b>Compartir</b>.
          </li>
          <li className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-slate-100 text-xs grid place-items-center">2</span>
            Elige <SquarePlus size={16} className="text-slate-600" /> <b>Agregar a inicio</b>.
          </li>
        </ol>
      ) : (
        <p className="text-sm text-slate-600">
          En el menú del navegador elige <b>“Instalar app”</b> o <b>“Agregar a la pantalla de inicio”</b>.
        </p>
      )}
    </div>
  );
}
