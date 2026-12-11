import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Eye, History, PencilLine, Send, UploadCloud, X } from 'lucide-react'
import { Avatar } from '../components/common/Avatar'
import { Button, FilterSelect, PageHeading, Surface } from '../components/common/UI'
import { NewsletterTags } from '../components/newsletters/NewsletterParts'
import { useCatalog } from '../app/useCatalog'
import type { Newsletter } from '../types'
import { formatDate } from '../utils/format'
import { PageLoading } from '../components/common/PageLoading'
import {
  browserStorage,
  clearEditorDraft,
  draftDiffers,
  editorDraftKey,
  readEditorDraft,
  writeEditorDraft,
} from '../utils/editorDraft'
import type { EditorDraft } from '../utils/editorDraft'
import { getNewsletterAuthor, isOwnNewsletter } from '../utils/newsletterAuthor'
import { useObjectUrl } from '../app/useObjectUrl'
import { validateImageFile } from '../utils/imageCrop'
import {
  legacyNewsletterHtml,
  NEWSLETTER_TEXT_LIMIT,
  NEWSLETTER_HTML_LIMIT,
  sanitizeNewsletterHtml,
} from '../utils/newsletterContent'
import './newsletter-editor.css'
import { getEditorialDetail, saveEditorialNewsletter } from '../services/editorial'
import { useAdminQuery } from '../components/admin/useAdminQuery'
import { AdminLoadState } from '../components/admin/AdminPrimitives'
import { COMMUNITY_SECTION, PORTAL_SECTIONS, PORTAL_TOPICS, publicationTags } from '../config/portal'
import type { PortalSection } from '../config/portal'
import { PortalAttachmentEditor } from '../components/newsletters/PortalAttachmentEditor'
import {
  attachmentFileType,
  needsPdfPreview,
  removeUnattachedFiles,
  uploadAttachments,
} from '../services/portalAttachments'
import type { AttachmentUpload } from '../services/portalAttachments'

const NewsletterRichTextEditor = lazy(() => import('../components/newsletters/NewsletterRichTextEditor'))
const ImageCropDialog = lazy(() => import('../components/common/ImageCropDialog'))
const NewsletterPreviewDialog = lazy(() => import('../components/newsletters/NewsletterPreviewDialog'))

const topics: string[] = PORTAL_TOPICS.map(({ title }) => title)

export function NewsletterEditorPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { isAdmin } = useCatalog()
  if (params.get('editorial') === 'minor')
    return isAdmin && id ? (
      <MinorEditor key={id} id={id} />
    ) : (
      <Surface>
        <h1>Acceso no autorizado</h1>
      </Surface>
    )
  return <NewsletterEditorForm key={id ?? 'new'} />
}
function MinorEditor({ id }: { id: string }) {
  const load = useCallback(() => getEditorialDetail(id), [id])
  const query = useAdminQuery(load)
  if (!query.data)
    return (
      <AdminLoadState
        loading={query.loading}
        error={query.error}
        retry={query.reload}
        loadingTitle="Cargando versión editorial…"
      />
    )
  const data = query.data
  const version =
    data.versions.find(item => item.id === data.workingRevision) ??
    data.versions.find(item => item.id === data.publishedRevision) ??
    data.versions[0]
  return (
    <NewsletterEditorForm
      key={`${id}-${data.item.version}`}
      editorialItem={{ ...version.item, version: data.item.version }}
      minor
    />
  )
}
function NewsletterEditorForm({ editorialItem, minor = false }: { editorialItem?: Newsletter; minor?: boolean }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { items, upsert, uploadCover, removeCover, people, currentPersonId, isAdmin, portalReady, user, refresh } =
    useCatalog()
  const own = items.find(item => item.id === id && isOwnNewsletter(item, currentPersonId, user.id))
  const existing = editorialItem ?? own?.workingCopy ?? own
  const author = getNewsletterAuthor(existing ?? { authorId: currentPersonId ?? '' }, people)
  const [minorNote, setMinorNote] = useState('')
  const [title, setTitle] = useState(existing?.title ?? '')
  const [subtitle, setSubtitle] = useState(existing?.subtitle ?? '')
  const [section, setSection] = useState<PortalSection>(() =>
    existing
      ? (existing.section ?? COMMUNITY_SECTION)
      : !isAdmin || !portalReady
        ? COMMUNITY_SECTION
        : (PORTAL_SECTIONS.find(entry => entry.id === params.get('seccion'))?.id ?? PORTAL_SECTIONS[0].id),
  )
  const inheritedTags = existing ? publicationTags(existing) : []
  const [tags, setTags] = useState<string[]>(() =>
    existing || section === COMMUNITY_SECTION
      ? inheritedTags
      : PORTAL_SECTIONS.filter(entry => entry.id === section).map(entry => entry.title),
  )
  const availableTags = [...new Set([...topics, ...inheritedTags])]
  const topic = tags[0] ?? ''
  const [savedAttachments, setSavedAttachments] = useState(existing?.attachments ?? [])
  const [pendingAttachments, setPendingAttachments] = useState<AttachmentUpload[]>([])
  const [content, setContent] = useState(existing?.body.join('\n\n') ?? '')
  const [initialContent, setInitialContent] = useState(() =>
    existing?.bodyHtml ? sanitizeNewsletterHtml(existing.bodyHtml) : legacyNewsletterHtml(existing?.body ?? []),
  )
  const [contentHtml, setContentHtml] = useState(initialContent)
  const [image, setImage] = useState(existing?.image ?? '')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [cropFile, setCropFile] = useState<File | null>(null)
  const [sourceFile, setSourceFile] = useState<File | null>(null)
  const croppedImage = useObjectUrl(imageFile)
  const displayedImage = croppedImage || image
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const fileInput = useRef<HTMLInputElement>(null)
  // Copia local: protege lo escrito si se cierra la pestaña o se sale sin guardar.
  const draftKey = editorDraftKey(user.id, existing?.id ?? id, minor)
  const [baseline] = useState(() => ({ title, subtitle, tags, section }))
  const [contentEdited, setContentEdited] = useState(false)
  const [editorKey, setEditorKey] = useState(0)
  const [lastLocalSave, setLastLocalSave] = useState<string | null>(null)
  const [storedDraft, setStoredDraft] = useState<EditorDraft | null>(() => {
    const draft = readEditorDraft(browserStorage(), draftKey)
    const current = { title, subtitle, tags, text: existing?.body.join('\n\n') ?? '' }
    return draft && draftDiffers(draft, current) ? draft : null
  })
  const finished = useRef(false)
  const dirty =
    contentEdited ||
    title !== baseline.title ||
    subtitle !== baseline.subtitle ||
    section !== baseline.section ||
    tags.join('\n') !== baseline.tags.join('\n')
  const unsavedFiles = Boolean(imageFile) || pendingAttachments.length > 0 || image !== (existing?.image ?? '')
  useEffect(() => {
    // Mientras se ofrece recuperar una copia anterior no se la sobrescribe.
    if (!dirty || storedDraft) return
    const timer = window.setTimeout(() => {
      const savedAt = new Date().toISOString()
      const draft = { title, subtitle, tags, section, html: contentHtml, text: content, savedAt }
      if (writeEditorDraft(browserStorage(), draftKey, draft)) setLastLocalSave(savedAt)
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [dirty, storedDraft, title, subtitle, tags, section, contentHtml, content, draftKey])
  useEffect(() => {
    if (!dirty && !unsavedFiles) return
    const warn = (event: BeforeUnloadEvent) => {
      if (finished.current) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, unsavedFiles])
  const restoreDraft = () => {
    if (!storedDraft) return
    setTitle(storedDraft.title)
    setSubtitle(storedDraft.subtitle)
    setTags(storedDraft.tags)
    if (isAdmin && portalReady && !minor && PORTAL_SECTIONS.some(entry => entry.id === storedDraft.section))
      setSection(storedDraft.section as PortalSection)
    const html = sanitizeNewsletterHtml(storedDraft.html)
    setInitialContent(html)
    setContentHtml(html)
    setContent(storedDraft.text)
    setContentEdited(true)
    setEditorKey(key => key + 1)
    setStoredDraft(null)
  }
  const discardDraft = () => {
    clearEditorDraft(browserStorage(), draftKey)
    setStoredDraft(null)
  }

  const loadFile = (file?: File) => {
    if (!file || busy) return
    try {
      validateImageFile(file)
      setCropFile(file)
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos abrir la imagen.')
    }
  }
  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    loadFile(event.target.files?.[0])
    event.target.value = ''
  }
  const onDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    loadFile(event.dataTransfer.files[0])
  }
  const save = async (status: 'borrador' | 'pendiente' | 'publicado') => {
    if (busy) return
    if (minor && minorNote.trim().length < 10) {
      setError('Justificá la corrección con al menos 10 caracteres.')
      return
    }
    if (content.length > NEWSLETTER_TEXT_LIMIT) {
      setError('El contenido admite hasta 5000 caracteres.')
      return
    }
    if (contentHtml.length > NEWSLETTER_HTML_LIMIT) {
      setError('El contenido tiene demasiado formato. Simplificá el texto antes de guardar.')
      return
    }
    if (!currentPersonId && !isAdmin) {
      setError('Necesitás un perfil del directorio para publicar.')
      return
    }
    if (
      status !== 'borrador' &&
      (!title.trim() || !topic || (!content.trim() && !savedAttachments.length && !pendingAttachments.length))
    ) {
      setError('Completá el título y elegí al menos una etiqueta. Agregá contenido o adjuntá un archivo.')
      return
    }
    if (pendingAttachments.some(({ file, preview }) => needsPdfPreview(attachmentFileType(file).mime) && !preview)) {
      setError('Adjuntá una copia en PDF para cada archivo de Word o PowerPoint.')
      return
    }
    setBusy(true)
    setError('')
    let uploadedPath: string | null = null
    const uploadedAttachments: string[] = []
    try {
      uploadedPath = imageFile ? await uploadCover(imageFile) : null
      const imagePath = uploadedPath ?? (displayedImage ? (existing?.imagePath ?? null) : null)
      const attachments = [
        ...savedAttachments,
        ...(await uploadAttachments(user.id, pendingAttachments, uploadedAttachments)),
      ]
      const item: Newsletter = {
        section: portalReady ? section : undefined,
        attachments,
        id: existing?.id ?? '',
        title: title.trim() || 'Publicación sin título',
        subtitle: subtitle.trim(),
        topic: topic || 'Sin temática',
        image: displayedImage || '/assets/newsletter-placeholder.svg',
        imagePath,
        authorId: existing?.authorId ?? currentPersonId ?? '',
        authorUserId: existing?.authorUserId ?? user.id,
        date: existing?.date ?? today,
        updatedAt: today,
        readingMinutes: Math.max(1, Math.ceil(content.trim().split(/\s+/).length / 180)),
        featured: false,
        status,
        summary: subtitle.trim(),
        body: content.split(/\n\s*\n/).filter(Boolean),
        bodyHtml: content.trim() ? contentHtml : null,
        tags,
        version: existing?.version,
      }
      const savedId = minor ? await saveEditorialNewsletter(item, 'minor', minorNote.trim()) : await upsert(item)
      finished.current = true
      clearEditorDraft(browserStorage(), draftKey)
      if (minor) await refresh()
      if (existing?.imagePath && existing.imagePath !== imagePath)
        await removeCover(existing.imagePath).catch(() => undefined)
      navigate(
        minor
          ? '/administracion?seccion=newsletters'
          : status === 'publicado'
            ? `/portal/${savedId}`
            : '/mis-publicaciones',
      )
    } catch (cause) {
      if (uploadedPath) await removeCover(uploadedPath).catch(() => undefined)
      await removeUnattachedFiles(uploadedAttachments).catch(() => undefined)
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar la publicación.')
    } finally {
      setBusy(false)
    }
  }

  if (id && (!existing || (!minor && !['borrador', 'cambios', 'publicado'].includes(existing.status))))
    return (
      <Surface className="not-found">
        <h1>No podés editar esta publicación</h1>
        <Link to="/mis-publicaciones">Volver</Link>
      </Surface>
    )
  if (!isAdmin && section !== COMMUNITY_SECTION)
    return (
      <Surface className="not-found">
        <h1>Esta publicación se edita desde Administración</h1>
        <Link to="/portal">Volver al Portal</Link>
      </Surface>
    )
  if (!currentPersonId && !isAdmin)
    return (
      <Surface className="not-found">
        <h1>Tu cuenta no tiene perfil de autor en el directorio</h1>
        <Link to="/portal">Volver</Link>
      </Surface>
    )

  const preview = (
    <div className="quick-preview-card">
      <NewsletterTags tags={tags} />
      <img src={displayedImage || '/assets/newsletter-placeholder.svg'} alt="Vista previa de portada" />
      <h3>{title || 'El título de tu publicación'}</h3>
      <p>{subtitle || 'El subtítulo aparecerá aquí cuando lo completes.'}</p>
      <div className="quick-author">
        <Avatar name={author?.name} photoUrl={author.photoUrl} size={36} />
        <span>
          <strong>{author?.name}</strong>
          <small>
            {author?.role}
            <br />
            {author?.ministry}
          </small>
        </span>
      </div>
      <div className="quick-footer">
        <span>{formatDate(today)}</span>
        <span className="btn btn-outline">Leer publicación</span>
      </div>
    </div>
  )

  return (
    <div className="page-stack">
      <Surface className="editor-surface">
        <PageHeading
          title={minor ? 'Corregir publicación' : existing ? 'Editar publicación' : 'Crear mi publicación'}
          subtitle="Compartí una experiencia, proyecto o aprendizaje con la Red Gerencial."
          actions={
            <>
              <Link
                className="btn btn-outline"
                to={minor ? '/administracion?seccion=newsletters' : '/mis-publicaciones'}
              >
                Cancelar
              </Link>
              <Button variant="yellow" disabled={busy} onClick={() => setPreviewOpen(true)}>
                <Eye size={20} /> Vista previa
              </Button>
            </>
          }
        />
        {storedDraft && (
          <div className="editor-draft-banner" role="status">
            <History size={20} aria-hidden="true" />
            <p>
              <strong>Encontramos cambios sin guardar de esta publicación.</strong>
              <span>
                Copia local del {new Date(storedDraft.savedAt).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' })}.
                La portada y los adjuntos nuevos no se conservan en la copia.
              </span>
            </p>
            <Button variant="primary" onClick={restoreDraft}>
              Recuperar cambios
            </Button>
            <Button variant="ghost" onClick={discardDraft}>
              Descartar
            </Button>
          </div>
        )}
        <div className="editor-columns">
          <div className="editor-main">
            <section className="editor-section">
              <div className="section-title">
                <b>1</b>
                <span>
                  <strong>Portada</strong>
                  <small>Subí una imagen que represente tu publicación.</small>
                </span>
              </div>
              <div className="upload-row">
                <button
                  className="upload-zone"
                  onClick={() => fileInput.current?.click()}
                  onDragOver={event => event.preventDefault()}
                  onDrop={onDrop}
                >
                  <UploadCloud size={40} />
                  <strong>Arrastrá una imagen acá o hacé clic para seleccionar</strong>
                  <span>
                    Formatos: JPG, PNG o WebP. Peso máximo: 5 MB.
                    <br />
                    Formato recomendado: 16:9 (ej. 1200 × 675 px).
                  </span>
                </button>
                <div className="uploaded-image">
                  {sourceFile && (
                    <Button className="cover-reframe" disabled={busy} onClick={() => setCropFile(sourceFile)}>
                      Ajustar encuadre
                    </Button>
                  )}
                  <img src={displayedImage || '/assets/newsletter-placeholder.svg'} alt="Portada seleccionada" />
                  {displayedImage && (
                    <button
                      aria-label="Quitar imagen"
                      onClick={() => {
                        setImage('')
                        setImageFile(null)
                        setSourceFile(null)
                      }}
                    >
                      <X size={17} />
                    </button>
                  )}
                </div>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={onFileChange}
                  hidden
                />
              </div>
            </section>
            <section className="editor-section">
              <div className="section-title">
                <b>2</b>
                <span>
                  <strong>Datos principales</strong>
                  <small>Completá la información básica de tu publicación.</small>
                </span>
              </div>
              <div className="editor-fields">
                {isAdmin && portalReady ? (
                  <label>
                    Sección <em>*</em>
                    <FilterSelect
                      value={section}
                      disabled={minor || busy}
                      onChange={event => setSection(event.target.value as PortalSection)}
                    >
                      {PORTAL_SECTIONS.map(entry => (
                        <option value={entry.id} key={entry.id}>
                          {entry.title}
                        </option>
                      ))}
                    </FilterSelect>
                  </label>
                ) : (
                  <p>
                    <strong>Sección</strong> · {PORTAL_SECTIONS.find(entry => entry.id === section)?.title}
                  </p>
                )}
                <label>
                  Título <em>*</em>
                  <input
                    value={title}
                    onChange={event => setTitle(event.target.value.slice(0, 100))}
                    placeholder="Simplificar procesos también es transformar"
                  />
                  <small>{title.length}/100</small>
                </label>
                <label>
                  Subtítulo
                  <textarea
                    value={subtitle}
                    onChange={event => setSubtitle(event.target.value.slice(0, 160))}
                    placeholder="Una experiencia de articulación entre equipos."
                    rows={2}
                  />
                  <small>{subtitle.length}/160</small>
                </label>
                <fieldset className="portal-tag-picker" disabled={busy}>
                  <legend>Ejes temáticos</legend>
                  <p>Elegí una o más etiquetas.</p>
                  <div className="portal-tag-options">
                    {availableTags.map(label => (
                      <label key={label} className="portal-tag">
                        <input
                          type="checkbox"
                          checked={tags.includes(label)}
                          onChange={event => {
                            const checked = event.target.checked
                            setTags(previous =>
                              checked ? [...previous, label] : previous.filter(tag => tag !== label),
                            )
                          }}
                        />
                        #{label}
                      </label>
                    ))}
                  </div>
                  <details>
                    <summary>Guía de etiquetas</summary>
                    {PORTAL_TOPICS.map(({ title, description, content, examples }) => (
                      <div key={title}>
                        <strong>{title}</strong>
                        <p>
                          {description} {content}
                        </p>
                        {!!examples.length && (
                          <ul>
                            {examples.map(example => (
                              <li key={example}>{example}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </details>
                </fieldset>
              </div>
            </section>
            <section className="editor-section">
              <div className="section-title">
                <b>3</b>
                <span>
                  <strong>Contenido</strong>
                  <small>
                    Contá tu experiencia o usá Insertar enlace para compartir un recurso. Los enlaces de YouTube se
                    pueden reproducir dentro del Portal.
                  </small>
                </span>
              </div>
              <Suspense fallback={<PageLoading compact label="Cargando editor de texto…" />}>
                <NewsletterRichTextEditor
                  key={editorKey}
                  initialContent={initialContent}
                  disabled={busy}
                  onChange={({ html, text }, edited) => {
                    setContentHtml(html)
                    setContent(text)
                    if (edited) setContentEdited(true)
                  }}
                />
              </Suspense>
            </section>
            {portalReady ? (
              <PortalAttachmentEditor
                saved={savedAttachments}
                pending={pendingAttachments}
                setSaved={setSavedAttachments}
                setPending={setPendingAttachments}
                setError={setError}
                disabled={busy}
              />
            ) : (
              <p className="auth-message">Los adjuntos se habilitarán cuando se actualice Supabase.</p>
            )}
          </div>
          <div className="editor-side">
            <section className="editor-section">
              <div className="section-title">
                <b>4</b>
                <span>
                  <strong>Autoría</strong>
                  <small>
                    {isAdmin && !currentPersonId
                      ? 'Publicación institucional de la Administración de la Red.'
                      : 'Tu información se mostrará de forma automática.'}
                  </small>
                </span>
              </div>
              <div className="editor-author">
                <Avatar name={author?.name} photoUrl={author.photoUrl} size={72} />
                <span>
                  <strong>{author?.name}</strong>
                  <small>
                    {author?.role}
                    <br />
                    {author?.ministry}
                  </small>
                </span>
              </div>
            </section>
            <section className="editor-section">
              <div className="section-title">
                <b>5</b>
                <span>
                  <strong>Vista rápida</strong>
                  <small>Así se verá tu publicación en el Portal.</small>
                </span>
              </div>
              {preview}
            </section>
          </div>
        </div>
        {existing?.status === 'publicado' && !minor && (
          <p className="auth-message">La versión publicada seguirá visible hasta aprobar esta nueva versión.</p>
        )}
        {minor && (
          <label className="admin-note">
            Motivo de la corrección (obligatorio)
            <textarea
              rows={2}
              maxLength={1000}
              value={minorNote}
              onChange={event => setMinorNote(event.target.value)}
              placeholder="Indicá qué error menor corregiste."
            />
          </label>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {lastLocalSave && !storedDraft && (
          <p className="editor-local-save" role="status">
            Copia local guardada en este dispositivo a las{' '}
            {new Date(lastLocalSave).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}.
          </p>
        )}
        <div className="editor-bottom">
          <Button disabled={busy} onClick={() => setPreviewOpen(true)}>
            <Eye size={20} /> Vista previa
          </Button>
          <Link className="btn btn-outline" to={minor ? '/administracion?seccion=newsletters' : '/portal'}>
            Volver
          </Link>
          {!minor && (
            <Button onClick={() => void save('borrador')} disabled={busy}>
              <PencilLine size={18} /> Guardar borrador
            </Button>
          )}
          <Button variant="primary" onClick={() => void save(isAdmin ? 'publicado' : 'pendiente')} disabled={busy}>
            <Send size={18} /> {minor ? 'Guardar corrección' : isAdmin ? 'Publicar' : 'Enviar a revisión'}
          </Button>
        </div>
      </Surface>
      <Suspense fallback={<p role="status">Cargando herramientas de imagen y vista previa...</p>}>
        {cropFile && (
          <ImageCropDialog
            file={cropFile}
            kind="cover"
            onClose={() => setCropFile(null)}
            onConfirm={file => {
              setImageFile(file)
              setSourceFile(cropFile)
              setCropFile(null)
              setError('')
            }}
          />
        )}
        {previewOpen && (
          <NewsletterPreviewDialog
            item={{
              section,
              attachments: savedAttachments,
              id: existing?.id ?? '',
              title: title || 'El título de tu publicación',
              subtitle,
              topic: topic || 'Sin tem\u00e1tica',
              image: displayedImage || '/assets/newsletter-placeholder.svg',
              authorId: currentPersonId ?? '',
              date: today,
              updatedAt: today,
              readingMinutes: Math.max(1, Math.ceil(content.trim().split(/\s+/).length / 180)),
              featured: false,
              status: 'borrador',
              summary: subtitle,
              body: content
                ? content.split(/\n\s*\n/).filter(Boolean)
                : ['El contenido aparecer\u00e1 ac\u00e1 cuando lo completes.'],
              tags,
              bodyHtml: content.trim() ? contentHtml : null,
            }}
            author={author}
            isAdmin={isAdmin}
            minor={minor}
            busy={busy}
            error={error}
            onClose={() => setPreviewOpen(false)}
            onSave={status => void save(status)}
          />
        )}
      </Suspense>
    </div>
  )
}
