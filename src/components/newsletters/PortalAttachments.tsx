import { useEffect, useState } from 'react'
import { Download, FileText } from 'lucide-react'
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
  const [downloadUrl, setDownloadUrl] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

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
      <span><FileText size={19} aria-hidden="true" />{file.name}</span>
      {canPreview && <Button onClick={() => setPreviewOpen(open => !open)} aria-expanded={previewOpen}>{previewOpen ? 'Cerrar vista previa' : 'Ver archivo'}</Button>}
      <Button disabled={busy} onClick={() => void download()}><Download size={16} /> Descargar original</Button>
    </div>
    {error && <p role="alert" className="form-error">{error}</p>}
    {canPreview && previewOpen && <AttachmentPreview file={file} />}
    {downloadUrl && <a className="portal-file-link" href={downloadUrl}>Volver a descargar</a>}
  </div>
}

function AttachmentPreview({ file }: { file: PortalAttachment }) {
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
  if (file.mime.startsWith('image/') && !file.previewPath) return <img className="portal-attachment-image"
    src={previewUrl} alt={file.name} onError={() => setError('No se pudo mostrar la imagen.')} />
  return <>
    <iframe className="portal-attachment-pdf" src={previewUrl} title={`Vista previa de ${file.name}`} />
    <a className="portal-file-link" href={previewUrl} target="_blank" rel="noreferrer">Abrir PDF en otra pestaña</a>
  </>
}
