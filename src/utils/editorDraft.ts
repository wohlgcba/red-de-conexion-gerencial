/** Copia local de una publicación en edición, para recuperarla si se cierra la pestaña antes de guardar. */
export type EditorDraft = {
  title: string
  subtitle: string
  tags: string[]
  section: string
  html: string
  text: string
  savedAt: string
}

type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export const editorDraftKey = (userId: string, publicationId: string | undefined, minor: boolean) =>
  `rcg:editor-draft:${userId}:${publicationId || 'nueva'}${minor ? ':correccion' : ''}`

/** Lee la copia local; ignora datos ausentes, dañados o con otra forma. */
export function readEditorDraft(storage: DraftStorage | undefined, key: string): EditorDraft | null {
  try {
    const value = JSON.parse(storage?.getItem(key) ?? 'null') as Partial<EditorDraft> | null
    if (!value || typeof value !== 'object') return null
    const { title, subtitle, tags, section, html, text, savedAt } = value
    if (![title, subtitle, section, html, text, savedAt].every(field => typeof field === 'string')) return null
    if (!Array.isArray(tags) || !tags.every(tag => typeof tag === 'string')) return null
    return { title, subtitle, tags, section, html, text, savedAt } as EditorDraft
  } catch {
    return null
  }
}

/** Guarda la copia local. Devuelve false si el navegador no permite guardar (modo privado, cuota llena). */
export function writeEditorDraft(storage: DraftStorage | undefined, key: string, draft: EditorDraft) {
  try {
    storage?.setItem(key, JSON.stringify(draft))
    return Boolean(storage)
  } catch {
    return false
  }
}

export function clearEditorDraft(storage: DraftStorage | undefined, key: string) {
  try { storage?.removeItem(key) } catch { /* Sin almacenamiento no hay copia que borrar. */ }
}

/** Indica si la copia local tiene cambios respecto de lo que ya muestra el editor. */
export function draftDiffers(draft: EditorDraft, current: Pick<EditorDraft, 'title' | 'subtitle' | 'tags' | 'text'>) {
  return draft.title !== current.title || draft.subtitle !== current.subtitle
    || draft.text.trim() !== current.text.trim() || draft.tags.join('\n') !== current.tags.join('\n')
}

export const browserStorage = (): DraftStorage | undefined => {
  try { return window.localStorage } catch { return undefined }
}
