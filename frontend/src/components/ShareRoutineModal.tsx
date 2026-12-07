import { useEffect, useRef, useState } from "react";
import { routinesApi } from "../api/routines";
import { ApiRequestError } from "../types/common";
import type { RoutineResponse } from "../types/routine";

interface ShareRoutineModalProps {
  routine: RoutineResponse;
  onClose: () => void;
  // Avisa a la lista cuando cambia el estado de compartir (para mostrar la etiqueta).
  onShareCodeChange: (routineId: number, code: string | null) => void;
}

export function shareLinkFor(code: string): string {
  return `${window.location.origin}/rutinas/compartida/${code}`;
}

// Copia texto al portapapeles. navigator.clipboard solo existe en HTTPS (o
// localhost); por la IP de la red (http) se usa el método antiguo.
async function copyText(text: string, fallbackInput: HTMLInputElement | null): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* sigue con el método antiguo */
  }
  if (!fallbackInput) return false;
  fallbackInput.focus();
  fallbackInput.select();
  fallbackInput.setSelectionRange(0, text.length);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  }
}

export function ShareRoutineModal({ routine, onClose, onShareCodeChange }: ShareRoutineModalProps) {
  const [code, setCode] = useState<string | null>(routine.shareCode);
  const [isLoading, setIsLoading] = useState(!routine.shareCode);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<"link" | "code" | null>(null);
  const linkInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);

  // Al abrir, genera el código si la rutina aún no estaba compartida.
  useEffect(() => {
    if (routine.shareCode) return;
    routinesApi
      .share(routine.id)
      .then((c) => {
        setCode(c);
        onShareCodeChange(routine.id, c);
      })
      .catch((err) =>
        setError(err instanceof ApiRequestError ? err.message : "No se pudo compartir la rutina")
      )
      .finally(() => setIsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routine.id]);

  const link = code ? shareLinkFor(code) : "";
  const canNativeShare = typeof navigator.share === "function";

  async function handleNativeShare() {
    if (!code) return;
    try {
      await navigator.share({
        title: `Rutina: ${routine.name}`,
        text: `Te comparto mi rutina "${routine.name}" de Gym Tracker. Ábrela y guárdala en tus rutinas:`,
        url: link,
      });
    } catch {
      /* el usuario cerró el menú de compartir */
    }
  }

  async function handleCopy(kind: "link" | "code") {
    const ok = await copyText(
      kind === "link" ? link : code ?? "",
      kind === "link" ? linkInput.current : codeInput.current
    );
    if (ok) {
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    }
  }

  async function handleUnshare() {
    if (!confirm("¿Dejar de compartir? El enlace dejará de funcionar. Quien ya la guardó la conserva.")) {
      return;
    }
    try {
      await routinesApi.unshare(routine.id);
      onShareCodeChange(routine.id, null);
      onClose();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "No se pudo dejar de compartir");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label={`Compartir ${routine.name}`}
        className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Compartir rutina</h2>
            <p className="text-sm text-slate-500">{routine.name}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl leading-none" aria-label="Cerrar">
            ×
          </button>
        </div>

        {isLoading && <p className="text-sm text-slate-500">Generando enlace...</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}

        {code && (
          <>
            <p className="text-sm text-slate-600">
              Quien abra el enlace podrá ver la rutina y guardar una copia en sus rutinas. Tus
              cambios posteriores no afectan su copia.
            </p>

            {canNativeShare && (
              <button
                onClick={handleNativeShare}
                className="w-full bg-blue-600 text-white text-sm font-medium py-2.5 rounded-lg hover:bg-blue-700 transition"
              >
                Compartir por WhatsApp, mensaje...
              </button>
            )}

            <div>
              <label className="text-xs text-slate-500">Enlace</label>
              <div className="flex gap-2 mt-1">
                <input
                  ref={linkInput}
                  readOnly
                  value={link}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-w-0 rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-700"
                />
                <button
                  onClick={() => handleCopy("link")}
                  className="shrink-0 bg-slate-100 text-slate-700 text-sm font-medium px-3 rounded-md hover:bg-slate-200"
                >
                  {copied === "link" ? "¡Copiado!" : "Copiar"}
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-500">O dicta el código</label>
              <div className="flex gap-2 mt-1">
                <input
                  ref={codeInput}
                  readOnly
                  value={code}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-w-0 rounded-md border border-slate-300 px-2 py-1.5 text-lg font-mono tracking-widest text-slate-900"
                />
                <button
                  onClick={() => handleCopy("code")}
                  className="shrink-0 bg-slate-100 text-slate-700 text-sm font-medium px-3 rounded-md hover:bg-slate-200"
                >
                  {copied === "code" ? "¡Copiado!" : "Copiar"}
                </button>
              </div>
            </div>

            <button onClick={handleUnshare} className="text-xs text-red-500 hover:underline">
              Dejar de compartir
            </button>
          </>
        )}
      </div>
    </div>
  );
}
