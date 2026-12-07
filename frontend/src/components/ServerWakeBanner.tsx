import { useEffect, useState } from "react";
import { isServerSlow, onServerSlowChange } from "../api/client";

// Aviso global cuando el servidor tarda (normalmente porque estaba dormido).
export function ServerWakeBanner() {
  const [slow, setSlow] = useState(isServerSlow());
  useEffect(() => onServerSlowChange(() => setSlow(isServerSlow())), []);

  if (!slow) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[70] flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-sm font-medium text-white shadow"
      style={{ paddingTop: "calc(0.5rem + env(safe-area-inset-top))" }}
    >
      <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white border-t-transparent" />
      <span>Conectando con el servidor… la primera vez puede tardar hasta 1 minuto.</span>
    </div>
  );
}
