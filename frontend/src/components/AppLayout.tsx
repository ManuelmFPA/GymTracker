import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import { PageLoader } from "./PageLoader";
import { BottomNavigation } from "./BottomNavigation";
import { RestTimer } from "./RestTimer";

// Layout de las páginas privadas: contenido arriba, tabs fijos abajo.
// pb-16 deja espacio para que la nav inferior no tape el contenido.
export function AppLayout() {
  return (
    <div className="min-h-screen bg-slate-50">
      <main className="pb-16">
        {/* La barra inferior sigue visible mientras se descarga la página. */}
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>
      {/* Global: el descanso sigue visible aunque cambies de página. */}
      <RestTimer />
      <BottomNavigation />
    </div>
  );
}
