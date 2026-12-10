import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Building2, Info, Landmark, Plus, Search, SlidersHorizontal, UsersRound } from 'lucide-react'
import { toast } from 'sonner'
import NumberFlow from '@number-flow/react'
import { useAutoAnimate } from '@formkit/auto-animate/react'
import { useCatalog } from '../app/useCatalog'
import { Button, FilterSelect, Surface } from '../components/common/UI'
import { EmptyState } from '../components/common/EmptyState'
import { Pagination } from '../components/common/Pagination'
import { DirectoryFilters } from '../components/directory/DirectoryFilters'
import { DirectoryDialog } from '../components/directory/DirectoryDialog'
import { ConfirmModal } from '../components/directory/ConfirmModal'
import { DirectoryPersonCard } from '../components/directory/DirectoryPersonCard'
import { DirectoryProfileModal } from '../components/directory/DirectoryProfileModal'
import { PersonEditor } from '../components/directory/PersonEditor'
import {
  changeDirectoryFilter,
  directoryKnowledgeMatch,
  directoryOptions,
  DIRECTORY_PAGE_SIZE,
  EMPTY_DIRECTORY_FILTERS,
  getDirectoryResults,
  readDirectoryState,
  representedDirectorates,
  writeDirectoryState,
} from '../components/directory/directoryModel'
import type { DirectoryFilters as Filters, DirectorySort, DirectoryState } from '../components/directory/directoryModel'
import type { Person } from '../types'
import { recordActivity, recordSearch } from '../services/metrics'
import { scrollToElement } from '../utils/motion'
import '../components/directory/directory.css'

export function DirectoryPage() {
  const { people, items, directorates, isAdmin, savePerson, deactivatePerson, restorePerson, user } = useCatalog()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState<Person | 'new' | null>(null)
  const [confirmation, setConfirmation] = useState<{ type: 'edit' | 'delete'; person: Person } | null>(null)
  const [confirmationError, setConfirmationError] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const deleting = useRef(false)
  const searchInput = useRef<HTMLInputElement>(null)
  const listTop = useRef<HTMLDivElement>(null)
  const [gridRef] = useAutoAnimate<HTMLDivElement>({ duration: 220, easing: 'ease-out' })
  const [filtersOpen, setFiltersOpen] = useState(false)
  // La búsqueda, los filtros, el orden y la página viven en la URL: se pueden compartir y sobreviven al botón Atrás.
  const { query, filters, sort, page } = useMemo(() => readDirectoryState(params), [params])
  const options = useMemo(() => directoryOptions(people, filters), [people, filters])
  const filtered = useMemo(
    () => getDirectoryResults(people, items, filters, query, sort),
    [people, items, filters, query, sort],
  )
  const selected = people.find(person => person.id === params.get('persona'))
  const pageCount = Math.max(1, Math.ceil(filtered.length / DIRECTORY_PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const offset = (currentPage - 1) * DIRECTORY_PAGE_SIZE
  const visible = filtered.slice(offset, offset + DIRECTORY_PAGE_SIZE)
  const activeFilters = Object.values(filters).filter(Boolean).length
  const update = useCallback(
    (patch: Partial<DirectoryState>, replace = false) =>
      setParams(previous => writeDirectoryState(previous, { ...readDirectoryState(previous), ...patch }), { replace }),
    [setParams],
  )
  const closeProfile = useCallback(
    () =>
      setParams(
        previous => {
          const next = new URLSearchParams(previous)
          next.delete('persona')
          return next
        },
        { replace: true },
      ),
    [setParams],
  )
  const closeFilters = useCallback(() => setFiltersOpen(false), [])
  const closeEditor = useCallback(() => setEditing(null), [])
  const closeConfirmation = useCallback(() => {
    if (deleting.current) return
    setConfirmation(null)
    setConfirmationError('')
  }, [])
  const selectedId = selected?.id
  const resultCount = filtered.length
  useEffect(() => {
    if (selectedId) recordActivity(user.id, 'profile', selectedId)
  }, [user.id, selectedId])
  // A search counts once the person stops typing.
  useEffect(() => {
    const term = query.trim()
    if (term.length < 2) return
    const timer = window.setTimeout(() => recordSearch(term, resultCount), 1500)
    return () => window.clearTimeout(timer)
  }, [query, resultCount])
  const clear = () => update({ query: '', filters: EMPTY_DIRECTORY_FILTERS, page: 1 })
  const changeFilter = (field: keyof Filters, value: string) =>
    update({ filters: changeDirectoryFilter(people, filters, field, value), page: 1 })
  const changePage = (value: number) => {
    update({ page: value })
    scrollToElement(listTop.current)
  }
  const openProfile = (id: string) =>
    setParams(previous => {
      const next = new URLSearchParams(previous)
      next.set('persona', id)
      return next
    })
  const requestAction = (type: 'edit' | 'delete', person: Person) => {
    if (!isAdmin || deleting.current) return
    setConfirmationError('')
    setConfirmation({ type, person })
  }
  const continueEditing = () => {
    if (!isAdmin || confirmation?.type !== 'edit') return
    const person = confirmation.person
    closeConfirmation()
    setEditing(person)
  }
  const restore = (person: Person) => {
    const pending = toast.loading(`Restableciendo a ${person.name}…`)
    restorePerson(person.id).then(
      () => toast.success(`${person.name} volvió al Directorio.`, { id: pending }),
      cause => {
        console.error('No se pudo deshacer la baja del integrante.', cause)
        toast.error('No pudimos deshacer la baja. Podés reactivarlo desde Administración.', { id: pending })
      },
    )
  }
  const remove = async () => {
    if (!isAdmin || confirmation?.type !== 'delete' || deleting.current) return
    const person = confirmation.person
    deleting.current = true
    setConfirmationError('')
    setDeletingId(person.id)
    try {
      await deactivatePerson(person.id)
      if (selected?.id === person.id) closeProfile()
      setConfirmation(null)
      searchInput.current?.focus()
      toast.success(`${person.name} fue dado de baja del Directorio.`, {
        duration: 10000,
        action: { label: 'Deshacer', onClick: () => restore(person) },
      })
    } catch (cause) {
      console.error('No se pudo dar de baja al integrante del directorio.', cause)
      setConfirmationError(cause instanceof Error && cause.message ? cause.message : 'No pudimos dar de baja al integrante. Intentá nuevamente.')
    } finally {
      deleting.current = false
      setDeletingId(null)
    }
  }

  return (
    <div className="directory-page">
      <Surface className="directory-page-intro">
        <div className="directory-title-block">
          <h1>Directorio de la Red</h1>
          <p>Buscá y conectá con integrantes, áreas y conocimientos de la Red Gerencial y Mandos Medios del GCBA.</p>
        </div>
        <div className="directory-summary">
          <div className="directory-kpis">
            <div>
              <span>
                <UsersRound size={23} />
              </span>
              <p>
                Integrantes
                <strong>
                  <NumberFlow value={people.length} locales="es-AR" />
                </strong>
              </p>
            </div>
            <div>
              <span>
                <Building2 size={23} />
              </span>
              <p>
                Direcciones representadas
                <strong>
                  <NumberFlow value={representedDirectorates(people)} locales="es-AR" />
                </strong>
              </p>
            </div>
            <div>
              <span>
                <Landmark size={23} />
              </span>
              <p>
                Ministerios / Áreas
                <strong>
                  <NumberFlow value={options.ministries.length} locales="es-AR" />
                </strong>
              </p>
            </div>
          </div>
          {isAdmin && (
            <Button variant="yellow" onClick={() => setEditing('new')}>
              <Plus size={17} /> Agregar integrante
            </Button>
          )}
        </div>
      </Surface>
      <div className="directory-layout">
        <aside className="surface directory-sidebar" aria-label="Filtros del directorio">
          <DirectoryFilters filters={filters} options={options} onChange={changeFilter} onClear={clear} />
        </aside>
        <Surface className="directory-listing">
          <div className="directory-toolbar" ref={listTop}>
            <label className="search-input directory-search">
              <Search size={21} aria-hidden="true" />
              <input
                ref={searchInput}
                type="search"
                aria-label="Buscar integrantes"
                value={query}
                onChange={event => update({ query: event.target.value, page: 1 }, true)}
                placeholder="Buscar por nombre, cargo, área o tema de consulta..."
              />
            </label>
            <div className="directory-sort">
              <label htmlFor="directory-sort">Ordenar por</label>
              <FilterSelect
                id="directory-sort"
                value={sort}
                onChange={event => update({ sort: event.target.value as DirectorySort, page: 1 })}
                aria-describedby={sort === 'recent' ? 'directory-sort-help' : undefined}
              >
                <option value="recent">Actividad más reciente</option>
                <option value="az">Apellido A-Z</option>
                <option value="za">Apellido Z-A</option>
              </FilterSelect>
            </div>
            <Button
              className="directory-open-filters"
              aria-haspopup="dialog"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersHorizontal size={17} /> Filtros{activeFilters > 0 && <span>{activeFilters}</span>}
            </Button>
          </div>
          {sort === 'recent' && (
            <p id="directory-sort-help" className="directory-sort-help">
              Según la publicación de newsletters. Sin publicaciones, se ordenan por apellido.
            </p>
          )}
          <div className="directory-results-count" role="status" aria-live="polite">
            {filtered.length
              ? `Mostrando ${offset + 1}–${offset + visible.length} de ${filtered.length.toLocaleString('es-AR')} integrantes`
              : '0 integrantes'}
          </div>
          {visible.length ? (
            <div className="directory-people-grid" ref={gridRef}>
              {visible.map(person => (
                <DirectoryPersonCard
                  key={person.id}
                  person={person}
                  match={directoryKnowledgeMatch(person, query)}
                  selected={selected?.id === person.id}
                  onSelect={() => openProfile(person.id)}
                  onEdit={isAdmin ? () => requestAction('edit', person) : undefined}
                  onDelete={isAdmin ? () => requestAction('delete', person) : undefined}
                  busy={deletingId !== null}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<UsersRound size={30} />}
              title="No encontramos integrantes con estos filtros."
              action={<Button onClick={clear}>Limpiar filtros</Button>}
            >
              Probá con otra búsqueda o limpiá los filtros para ver a toda la Red.
            </EmptyState>
          )}
          <Pagination
            page={currentPage}
            pageCount={pageCount}
            onChange={changePage}
            label="Paginación del directorio"
          />
        </Surface>
      </div>
      {selected && <DirectoryProfileModal person={selected} onClose={closeProfile} />}
      {filtersOpen && (
        <DirectoryDialog
          title="Filtros del directorio"
          className="directory-filter-drawer"
          onClose={closeFilters}
          footer={
            <Button variant="primary" onClick={closeFilters}>
              Ver {filtered.length} integrantes
            </Button>
          }
        >
          <DirectoryFilters
            idPrefix="directory-mobile"
            filters={filters}
            options={options}
            onChange={changeFilter}
            onClear={clear}
          />
        </DirectoryDialog>
      )}
      {editing && isAdmin && (
        <PersonEditor
          key={editing === 'new' ? 'new' : editing.id}
          person={editing === 'new' ? undefined : editing}
          directorates={directorates}
          onSave={savePerson}
          onClose={closeEditor}
        />
      )}
      {confirmation && isAdmin && (
        <ConfirmModal
          title={confirmation.type === 'edit' ? 'Editar datos del integrante' : 'Dar de baja al integrante'}
          variant={confirmation.type === 'edit' ? 'info' : 'danger'}
          confirmLabel={confirmation.type === 'edit' ? 'Continuar edición' : 'Dar de baja'}
          busy={deletingId !== null}
          error={confirmationError}
          onClose={closeConfirmation}
          onConfirm={confirmation.type === 'edit' ? continueEditing : () => void remove()}
        >
          <p>{confirmation.type === 'edit' ? 'Estás por modificar la información de:' : 'Estás por dar de baja a:'}</p>
          <div className="person-confirm-identity">
            <strong>{confirmation.person.name}</strong>
            <span>{confirmation.person.role || 'Cargo no informado'}</span>
          </div>
          {confirmation.type === 'edit' ? (
            <>
              <p>Los cambios que realices pueden afectar la información visible en el Directorio de la Red.</p>
              <p>¿Querés continuar?</p>
            </>
          ) : (
            <>
              <p>
                Dejará de figurar en el Directorio y se suspenderá su acceso a la Red. Sus datos y su historial se
                conservan.
              </p>
              <div className="person-confirm-warning person-confirm-note">
                <Info size={18} aria-hidden="true" />
                <span>Podés deshacerlo desde el aviso que aparece al confirmar o reactivarlo desde Administración.</span>
              </div>
            </>
          )}
        </ConfirmModal>
      )}
    </div>
  )
}
