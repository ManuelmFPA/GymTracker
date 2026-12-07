// Indicador mientras se descarga una página (carga diferida).
export function PageLoader() {
  return (
    <div className="flex justify-center py-16" role="status" aria-label="Cargando">
      <span className="h-7 w-7 animate-spin rounded-full border-[3px] border-blue-600 border-t-transparent" />
    </div>
  );
}
