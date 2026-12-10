import { useRef } from 'react'
import { Maximize2, X } from 'lucide-react'

export function NewsletterCover({ src }: { src: string }) {
  const dialog = useRef<HTMLDialogElement>(null)

  return <>
    <button type="button" className="article-cover-trigger" aria-label="Ver portada a pantalla completa"
      aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      <img className="article-cover" src={src} alt="" />
      <span aria-hidden="true"><Maximize2 size={18} /></span>
    </button>
    <dialog ref={dialog} className="newsletter-cover-dialog" aria-label="Portada a pantalla completa"
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}>
      <button type="button" className="btn newsletter-cover-close" aria-label="Cerrar portada"
        onClick={() => dialog.current?.close()}><X size={22} /></button>
      <img src={src} alt="Portada de la publicación" />
    </dialog>
  </>
}
