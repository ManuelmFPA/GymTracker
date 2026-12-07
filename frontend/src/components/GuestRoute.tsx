import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

// Inverso de ProtectedRoute: para /login y /register, si ya hay sesión
// activa no tiene sentido mostrar el formulario, mandamos al dashboard.
export function GuestRoute() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (isAuthenticated) {
    // Respeta el destino original (p. ej. el enlace de una rutina compartida).
    const from = (location.state as { from?: Location })?.from?.pathname ?? "/";
    return <Navigate to={from} replace />;
  }

  return <Outlet />;
}
