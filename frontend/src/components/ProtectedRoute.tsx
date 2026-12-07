import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { tokenStorage } from "../api/client";
import { isTokenExpired } from "../utils/jwt";

// Envuelve rutas privadas: si no hay sesión (o el JWT ya venció), redirige a
// /login guardando la ruta original para volver ahí después de iniciar sesión.
export function ProtectedRoute() {
  const { isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const [, recheck] = useState(0);

  // La app puede quedar abierta en segundo plano por días (PWA): al volver a
  // ella se revisa otra vez si la sesión sigue vigente.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") recheck((n) => n + 1);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const expired = isAuthenticated && isTokenExpired(tokenStorage.get());
  useEffect(() => {
    if (expired) logout();
  }, [expired, logout]);

  if (!isAuthenticated || expired) {
    return <Navigate to="/login" replace state={{ from: location, expired }} />;
  }

  return <Outlet />;
}
