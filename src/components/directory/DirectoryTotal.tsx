import NumberFlow from '@number-flow/react'

/** Total de integrantes a la vista. La línea muestra qué parte de la Red quedó al buscar o filtrar. */
export function DirectoryTotal({ count, total }: { count: number; total: number }) {
  return <div className="directory-total" aria-hidden="true">
    <p className="directory-total-figure"><strong><NumberFlow value={count} locales="es-AR" /></strong> {count === 1 ? 'integrante' : 'integrantes'}</p>
    <div className="directory-total-line"><span style={{ transform: `scaleX(${total ? count / total : 0})` }} /></div>
    <p className="directory-total-note">{count === total ? 'forman parte de la Red' : `de los ${total.toLocaleString('es-AR')} que forman la Red`}</p>
  </div>
}
