import { useEffect, useId, useRef, useState } from 'react'
import { Download, FileText, Maximize2, X } from 'lucide-react'
import { Button } from '../common/UI'
import { getAttachmentUrl, needsPdfPreview } from '../../services/portalAttachments'
import type { PortalAttachment } from '../../services/portalAttachments'
import './portal-attachments.css'

export function PortalAttachments({ files }: { files: PortalAttachment[] }) {
  if (!files.length) return null
  return <section className="portal-attachments"><h2>Archivos adjuntos</h2>
    {files.map(file => <Attachment key={file.previewPath ? file.path + ':' + file.previewPath : file.path} file={file} />)}
  </section>
}

function Attachment({ file }: { file: PortalAttachment }) {
  const canPreview = Boolean(file.previewPath) || !needsPdfPreview(file.mime)
  const [previewOpen, setPreviewOpen] = useState(canPreview)
  const [expanded, setExpanded] = useState(false)
  const [downloadUrl, setDownloadUrl] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  function openFullscreen() {
    dialog.current?.showModal()
    setExpanded(true)
  }

  async function download() {
    setBusy(true)
    setError('')
    try {
      const url = await getAttachmentUrl(file, true)
      setDownloadUrl(url)
      const link = document.createElement('a')
      link.href = url
      link.click()
    } catch (cause) { setError((cause as Error).message) }
    finally { setBusy(false) }
  }

  return <div className="portal-attachment">
    <div className="portal-attachment-row">
      {canPreview ? <button type="button" className="portal-attachment-name" aria-haspopup="dialog" onClick={openFullscreen}>
        <FileText size={19} aria-hidden="true" />{file.name}
      </button> : <span><FileText size={19} aria-hidden="true" />{file.name}</span>}
      {canPreview && <Button onClick={() => setPreviewOpen(open => !open)} aria-expanded={previewOpen}>{previewOpen ? 'Cerrar vista previa' : 'Ver archivo'}</Button>}
      {canPreview && <Button type="button" aria-haspopup="dialog" onClick={openFullscreen}><Maximize2 size={16} aria-hidden="true" /> Pantalla completa</Button>}
      <Button disabled={busy} onClick={() => void download()}><Download size={16} /> Descargar original</Button>
    </div>
    {error && <p role="alert" className="form-error">{error}</p>}
    {canPreview && previewOpen && <AttachmentPreview file={file} onExpandImage={openFullscreen} />}
    {downloadUrl && <a className="portal-file-link" href={downloadUrl}>Volver a descargar</a>}
    {canPreview && <dialog ref={dialog} className="portal-attachment-dialog" aria-labelledby={titleId} onClose={() => setExpanded(false)}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.currentTarget.close()
        }
      }}>
      <div className="portal-attachment-dialog-header">
        <strong id={titleId}>{file.name}</strong>
        <Button type="button" onClick={() => dialog.current?.close()}><X size={18} aria-hidden="true" /> Cerrar pantalla completa</Button>
      </div>
      {expanded && <div className="portal-attachment-dialog-content"><AttachmentPreview file={file} /></div>}
    </dialog>}
  </div>
}

function AttachmentPreview({ file, onExpandImage }: { file: PortalAttachment; onExpandImage?: () => void }) {
  const [previewUrl, setPreviewUrl] = useState('')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    getAttachmentUrl(file, false).then(url => {
      if (active) setPreviewUrl(url)
    }).catch(() => {
      if (active) setError('No se pudo cargar la vista previa.')
    })
    return () => { active = false }
  }, [file, attempt])

  if (error) return <div className="portal-attachment-row">
    <p role="alert" className="form-error">{error}</p>
    <Button onClick={() => {
      setPreviewUrl('')
      setError('')
      setAttempt(value => value + 1)
    }}>Reintentar vista previa</Button>
  </div>
  if (!previewUrl) return <p role="status">Cargando vista previa…</p>
  if (file.mime.startsWith('image/') && !file.previewPath) {
    const image = <img className="portal-attachment-image" src={previewUrl} alt={file.name} onError={() => setError('No se pudo mostrar la imagen.')} />
    return onExpandImage ? <button type="button" className="portal-attachment-image-trigger" aria-haspopup="dialog"
      aria-label={`Ver ${file.name} a pantalla completa`} onClick={onExpandImage}>{image}</button> : image
  }
  return <>
    <iframe className="portal-attachment-pdf" src={previewUrl} title={`Vista previa de ${file.name}`} />
    <a className="portal-file-link" href={previewUrl} target="_blank" rel="noreferrer">Abrir PDF en otra pestaña</a>
  </>
}
