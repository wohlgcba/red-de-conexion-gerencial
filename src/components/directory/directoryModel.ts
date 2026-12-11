import type { Newsletter, Person } from '../../types'
import { norm } from '../../utils/format.ts'

export type DirectoryFilters = { ministry: string; secretariat: string; directorate: string; state: string }
export type DirectorySort = 'recent' | 'az' | 'za'
export const EMPTY_DIRECTORY_FILTERS: DirectoryFilters = { ministry: '', secretariat: '', directorate: '', state: '' }
export const DIRECTORY_PAGE_SIZE = 12
const collator = new Intl.Collator('es-AR', { sensitivity: 'base', numeric: true })

export function directoryName(person: Pick<Person, 'familyName' | 'givenName' | 'name'>) {
  return [person.familyName.trim(), person.givenName.trim()].filter(Boolean).join(', ') || person.name.trim()
}

/** Texto en el que busca el Directorio: identidad, dependencia y temas de consulta. */
export function directorySearchText(person: Person) {
  return [
    person.name, directoryName(person), person.familyName + ' ' + person.givenName, person.role,
    person.ministry, person.secretariat, person.directorate, person.advisoryTopicsRaw ?? '', person.bio ?? '',
  ].join(' ')
}

/** Devuelve el fragmento de los temas de consulta o la descripción que coincide con la búsqueda. */
export function directoryKnowledgeMatch(person: Person, query: string) {
  const search = norm(query.trim())
  if (search.length < 2) return ''
  const identity = norm([person.name, directoryName(person), person.familyName + ' ' + person.givenName, person.role, person.ministry, person.secretariat, person.directorate].join(' '))
  if (identity.includes(search)) return ''
  for (const source of [person.advisoryTopicsRaw ?? '', person.bio ?? '']) {
    const at = norm(source).indexOf(search)
    if (at < 0) continue
    const start = Math.max(0, at - 40)
    const end = Math.min(source.length, at + search.length + 60)
    return `${start > 0 ? '…' : ''}${source.slice(start, end).replace(/\s+/g, ' ').trim()}${end < source.length ? '…' : ''}`
  }
  return ''
}

export type DirectoryState = { query: string; filters: DirectoryFilters; sort: DirectorySort; page: number }
const URL_KEYS = { query: 'buscar', ministry: 'ministerio', secretariat: 'secretaria', directorate: 'direccion', state: 'estado', sort: 'orden', page: 'pagina' } as const

/** Lee la búsqueda, los filtros, el orden y la página desde la URL del Directorio. */
export function readDirectoryState(params: URLSearchParams): DirectoryState {
  const sort = params.get(URL_KEYS.sort)
  const state = params.get(URL_KEYS.state)
  const page = Number.parseInt(params.get(URL_KEYS.page) ?? '', 10)
  return {
    query: params.get(URL_KEYS.query) ?? '',
    filters: {
      ministry: params.get(URL_KEYS.ministry) ?? '',
      secretariat: params.get(URL_KEYS.secretariat) ?? '',
      directorate: params.get(URL_KEYS.directorate) ?? '',
      state: state === 'active' || state === 'inactive' ? state : '',
    },
    sort: sort === 'recent' || sort === 'za' ? sort : 'az',
    page: Number.isFinite(page) && page > 1 ? page : 1,
  }
}

/** Escribe el estado del Directorio en la URL, sin valores por defecto y conservando otros parámetros. */
export function writeDirectoryState(params: URLSearchParams, state: DirectoryState) {
  const next = new URLSearchParams(params)
  const values: Record<keyof typeof URL_KEYS, string> = {
    query: state.query, ministry: state.filters.ministry, secretariat: state.filters.secretariat,
    directorate: state.filters.directorate, state: state.filters.state,
    sort: state.sort === 'az' ? '' : state.sort, page: state.page > 1 ? String(state.page) : '',
  }
  for (const [field, key] of Object.entries(URL_KEYS) as [keyof typeof URL_KEYS, string][]) {
    if (values[field]) next.set(key, values[field])
    else next.delete(key)
  }
  return next
}

export function directoryOptions(people: Person[], filters: DirectoryFilters) {
  // Las opciones salen solo de los nombres oficiales de Dotación: un valor escrito a mano que no
  // coincide con ninguno ("Otro", "Cuenta de prueba") no se ofrece como filtro, aunque la persona
  // siga apareciendo en el listado. Sin datos de Dotación se usan todos los valores.
  const official = people.some(person => person.orgSource === 'dotacion') ? people.filter(person => person.orgSource === 'dotacion') : people
  const allowed = (field: 'ministry' | 'secretariat' | 'directorate') => new Set(official.map(person => person[field]))
  const unique = (values: string[], valid: Set<string>) => [...new Set(values.filter(value => value.trim() && valid.has(value)))].sort(collator.compare)
  const inMinistry = people.filter(person => !filters.ministry || person.ministry === filters.ministry)
  const inSecretariat = inMinistry.filter(person => !filters.secretariat || person.secretariat === filters.secretariat)
  return {
    ministries: unique(people.map(person => person.ministry), allowed('ministry')),
    secretariats: unique(inMinistry.map(person => person.secretariat), allowed('secretariat')),
    directorates: unique(inSecretariat.map(person => person.directorate), allowed('directorate')),
  }
}

export function changeDirectoryFilter(people: Person[], filters: DirectoryFilters, field: keyof DirectoryFilters, value: string): DirectoryFilters {
  const next = { ...filters, [field]: value }
  if (field === 'ministry' && !directoryOptions(people, next).secretariats.includes(next.secretariat)) next.secretariat = ''
  if ((field === 'ministry' || field === 'secretariat') && !directoryOptions(people, next).directorates.includes(next.directorate)) next.directorate = ''
  return next
}

export function getDirectoryResults(people: Person[], newsletters: Newsletter[], filters: DirectoryFilters, query: string, sort: DirectorySort) {
  const search = norm(query.trim())
  // El servicio existente entrega únicamente personas activas. No inferir otros estados.
  const matches = people.filter(person =>
    (!filters.state || (filters.state === 'active' ? person.hasEnteredPortal === true : person.hasEnteredPortal === false)) &&
    (!filters.ministry || person.ministry === filters.ministry) &&
    (!filters.secretariat || person.secretariat === filters.secretariat) &&
    (!filters.directorate || person.directorate === filters.directorate) &&
    (!search || norm(directorySearchText(person)).includes(search)),
  )
  const activity = new Map<string, string>()
  if (sort === 'recent') {
    for (const item of newsletters) {
      if (item.status === 'publicado' && item.date > (activity.get(item.authorId) ?? '')) activity.set(item.authorId, item.date)
    }
  }
  return matches.sort((a, b) => {
    if (sort === 'recent') {
      const byActivity = (activity.get(b.id) ?? '').localeCompare(activity.get(a.id) ?? '')
      if (byActivity) return byActivity
    }
    const alphabetical = collator.compare(a.familyName.trim(), b.familyName.trim())
      || collator.compare(a.givenName.trim(), b.givenName.trim())
      || collator.compare(a.name, b.name)
    return alphabetical * (sort === 'za' ? -1 : 1)
  })
}

export function representedDirectorates(people: Person[]) {
  return new Set(people.map(person => person.directorateId || norm(person.directorate.trim())).filter(Boolean)).size
}
