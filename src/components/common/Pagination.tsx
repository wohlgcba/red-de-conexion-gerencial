import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './UI'
import './pagination.css'

/** Paginación numerada con un máximo de cinco páginas visibles alrededor de la actual. */
export function Pagination({ page, pageCount, onChange, label }: {
  page: number; pageCount: number; onChange: (page: number) => void; label: string
}) {
  if (pageCount <= 1) return null
  const first = Math.max(1, Math.min(page - 2, pageCount - 4))
  const pages = Array.from({ length: Math.min(5, pageCount) }, (_, index) => first + index)
  const last = pages[pages.length - 1]
  const pageButton = (value: number) => <button type="button" key={value} aria-label={`Página ${value}`}
    aria-current={value === page ? 'page' : undefined} onClick={() => onChange(value)}>{value}</button>
  return <nav className="pagination" aria-label={label}>
    <Button disabled={page === 1} onClick={() => onChange(page - 1)} aria-label="Página anterior"><ChevronLeft size={17} /><span>Anterior</span></Button>
    <div>
      {first > 1 && <>{pageButton(1)}{first > 2 && <span>…</span>}</>}
      {pages.map(pageButton)}
      {last < pageCount && <>{last < pageCount - 1 && <span>…</span>}{pageButton(pageCount)}</>}
    </div>
    <Button disabled={page === pageCount} onClick={() => onChange(page + 1)} aria-label="Página siguiente"><span>Siguiente</span><ChevronRight size={17} /></Button>
  </nav>
}
