import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clearEditorDraft, draftDiffers, editorDraftKey, readEditorDraft, writeEditorDraft } from '../src/utils/editorDraft.ts'

const memoryStorage = () => {
  const values = new Map()
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key), values }
}
const draft = { title: 'Título', subtitle: 'Bajada', tags: ['Gestión'], section: 'intercambio', html: '<p>Hola</p>', text: 'Hola', savedAt: '2026-12-10T12:00:00.000Z' }

test('editor drafts are kept per user, publication and correction mode', () => {
  assert.equal(editorDraftKey('u1', undefined, false), 'rcg:editor-draft:u1:nueva')
  assert.equal(editorDraftKey('u1', 'n9', true), 'rcg:editor-draft:u1:n9:correccion')
  assert.notEqual(editorDraftKey('u1', 'n9', false), editorDraftKey('u2', 'n9', false))
})

test('editor drafts round-trip and can be cleared', () => {
  const storage = memoryStorage()
  const key = editorDraftKey('u1', 'n1', false)
  assert.equal(writeEditorDraft(storage, key, draft), true)
  assert.deepEqual(readEditorDraft(storage, key), draft)
  clearEditorDraft(storage, key)
  assert.equal(readEditorDraft(storage, key), null)
})

test('damaged, partial or unavailable storage never breaks the editor', () => {
  const storage = memoryStorage()
  storage.setItem('broken', '{not json')
  storage.setItem('partial', JSON.stringify({ title: 'x' }))
  storage.setItem('bad-tags', JSON.stringify({ ...draft, tags: [1] }))
  assert.equal(readEditorDraft(storage, 'broken'), null)
  assert.equal(readEditorDraft(storage, 'partial'), null)
  assert.equal(readEditorDraft(storage, 'bad-tags'), null)
  assert.equal(readEditorDraft(undefined, 'any'), null)
  const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError') }, removeItem: () => { throw new Error('denied') } }
  assert.equal(writeEditorDraft(full, 'k', draft), false)
  assert.equal(writeEditorDraft(undefined, 'k', draft), false)
  assert.doesNotThrow(() => clearEditorDraft(full, 'k'))
})

test('a draft is only offered when it differs from what the editor already shows', () => {
  const current = { title: draft.title, subtitle: draft.subtitle, tags: draft.tags, text: 'Hola\n' }
  assert.equal(draftDiffers(draft, current), false)
  assert.equal(draftDiffers(draft, { ...current, title: 'Otro' }), true)
  assert.equal(draftDiffers(draft, { ...current, tags: ['Gestión', 'Innovación'] }), true)
  assert.equal(draftDiffers(draft, { ...current, text: 'Chau' }), true)
})
