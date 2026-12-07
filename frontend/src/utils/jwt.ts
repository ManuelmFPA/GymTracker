// Lee la fecha de vencimiento ("exp") del JWT guardado, sin verificar la firma
// (eso lo hace el backend). Sirve para no mostrar la app "adentro" con una
// sesión que el servidor ya va a rechazar.

/** Margen: si vence en menos de 1 minuto, se considera vencido. */
const MARGIN_MS = 60_000;

export function tokenExpiresAt(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const exp = JSON.parse(json).exp;
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
  const exp = tokenExpiresAt(token);
  if (exp == null) return true; // token ilegible: mejor volver a iniciar sesión
  return exp - MARGIN_MS <= Date.now();
}
