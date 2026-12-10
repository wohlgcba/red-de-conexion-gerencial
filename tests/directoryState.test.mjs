import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  directoryKnowledgeMatch, EMPTY_DIRECTORY_FILTERS, getDirectoryResults, readDirectoryState, writeDirectoryState,
} from '../src/components/directory/directoryModel.ts'

const person = (overrides = {}) => ({
  id: 'p1', name: 'Ana Pérez', givenName: 'Ana', familyName: 'Pérez', role: 'Gerenta Operativa', ministry: 'Hacienda',
  secretariat: 'Secretaría de Finanzas', directorate: 'DG Presupuesto', directorateId: null, email: 'ana@example.org',
  phone: '', topics: [], advisoryTopicsRaw: 'Compras públicas; licitaciones y contrataciones', bio: '', avatar: 0,
  newsletterIds: [], ...overrides,
})

test('directory search finds people by their advisory topics and description, ignoring accents', () => {
  const people = [
    person(),
    person({ id: 'p2', name: 'Luis Gómez', givenName: 'Luis', familyName: 'Gómez', advisoryTopicsRaw: '', bio: 'Experiencia en gestión de datos abiertos' }),
  ]
  const ids = query => getDirectoryResults(people, [], EMPTY_DIRECTORY_FILTERS, query, 'az').map(item => item.id)
  assert.deepEqual(ids('licitaciones'), ['p1'])
  assert.deepEqual(ids('datos abiertos'), ['p2'])
  assert.deepEqual(ids('gestion'), ['p2'])
  assert.deepEqual(ids('perez'), ['p1'])
})

test('knowledge match explains topic hits but stays empty when the name or role already matches', () => {
  const ana = person()
  assert.match(directoryKnowledgeMatch(ana, 'licitaciones'), /licitaciones y contrataciones/)
  assert.equal(directoryKnowledgeMatch(ana, 'ana'), '')
  assert.equal(directoryKnowledgeMatch(ana, 'gerenta'), '')
  assert.equal(directoryKnowledgeMatch(ana, 'x'), '')
  assert.equal(directoryKnowledgeMatch(ana, 'astronomía'), '')
})

test('directory state round-trips through the URL and keeps unrelated parameters', () => {
  const state = {
    query: 'compras', sort: 'za', page: 3,
    filters: { ministry: 'Hacienda', secretariat: '', directorate: 'DG Presupuesto', state: 'active' },
  }
  const params = writeDirectoryState(new URLSearchParams('persona=p1'), state)
  assert.equal(params.get('persona'), 'p1')
  assert.equal(params.get('buscar'), 'compras')
  assert.equal(params.has('secretaria'), false)
  assert.deepEqual(readDirectoryState(params), state)
})

test('directory URL omits defaults and rejects invalid values', () => {
  const defaults = { query: '', sort: 'az', page: 1, filters: EMPTY_DIRECTORY_FILTERS }
  assert.equal(writeDirectoryState(new URLSearchParams('buscar=x&pagina=4&orden=za'), defaults).toString(), '')
  assert.deepEqual(readDirectoryState(new URLSearchParams('orden=otro&estado=todos&pagina=-2')), defaults)
  assert.equal(readDirectoryState(new URLSearchParams('pagina=abc')).page, 1)
})
