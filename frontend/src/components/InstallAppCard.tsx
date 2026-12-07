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
        <IosSteps />
      ) : (
        <p className="text-sm text-slate-600">
          En el menú del navegador elige <b>“Instalar app”</b> o <b>“Agregar a la pantalla de inicio”</b>.
        </p>
      )}
    </div>
  );
}

/** En iPhone no se puede instalar con un botón: se hace desde el menú Compartir del navegador. */
function IosSteps() {
  const ua = navigator.userAgent;
  // Chrome, Firefox y Edge en iPhone tienen el botón Compartir arriba, en la barra de dirección.
  const otherBrowser = /CriOS|FxiOS|EdgiOS/.test(ua);
  const icon = "inline-block align-[-3px] mx-0.5";
  const steps = [
    <>
      Toca el botón <b>Compartir</b> <Share size={16} className={`${icon} text-blue-600`} /> del navegador
      {otherBrowser ? " (arriba, junto a la dirección de la página)." : " (en la barra de abajo de Safari)."}
    </>,
    <>
      Desliza el menú hacia arriba y elige <b>Agregar a inicio</b>{" "}
      <SquarePlus size={16} className={`${icon} text-slate-600`} />.
    </>,
    <>
      Toca <b>Agregar</b> y abre GymTracker desde el ícono nuevo en tu pantalla.
    </>,
  ];
  return (
    <div className="space-y-2">
      <ol className="text-sm text-slate-700 space-y-2">
        {steps.map((text, i) => (
          <li key={i} className="flex gap-2">
            <span className="shrink-0 w-5 h-5 mt-px rounded-full bg-blue-50 text-blue-700 text-xs font-semibold grid place-items-center">
              {i + 1}
            </span>
            <span className="leading-snug">{text}</span>
          </li>
        ))}
      </ol>
      <p className="text-xs text-slate-500">
        El botón Compartir es el del navegador (un cuadrado con una flecha hacia arriba), no está dentro de la app.
        {!otherBrowser && " Si no ves la barra de abajo, toca la parte inferior de la pantalla o desliza un poco hacia arriba."}
      </p>
    </div>
  );
}
