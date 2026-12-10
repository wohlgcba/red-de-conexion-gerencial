/** Esqueleto de carga para pantallas completas o secciones que se cargan bajo demanda. */
export function PageLoading({ label, compact = false }: { label: string; compact?: boolean }) {
  return <div className={`page-loading ${compact ? 'page-loading-compact' : ''}`} aria-busy="true">
    <p className="sr-only" role="status">{label}</p>
    <div aria-hidden="true">
      {!compact && <div className="skeleton page-loading-heading" />}
      <div className="skeleton page-loading-line" />
      <div className="skeleton page-loading-line" />
      <div className="skeleton page-loading-line short" />
    </div>
  </div>
}
