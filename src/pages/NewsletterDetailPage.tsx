import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Home, Share2 } from 'lucide-react'
import { useCatalog } from '../app/useCatalog'
import { Button, Surface } from '../components/common/UI'
import { DirectoryProfileModal } from '../components/directory/DirectoryProfileModal'
import { formatDate } from '../utils/format'
import { getNewsletterAuthor, isOwnNewsletter } from '../utils/newsletterAuthor'
import { NewsletterArticle } from '../components/newsletters/NewsletterArticle'
import { NewsletterReactions } from '../components/newsletters/NewsletterReactions'
import { recordActivity } from '../services/metrics'
import { primaryPortalSection, portalTagKey, publicationTags } from '../config/portal'

export function NewsletterDetailPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { items, people, currentPersonId, isAdmin, user } = useCatalog()
  const [shared, setShared] = useState(false)
  const [authorProfileArticle, setAuthorProfileArticle] = useState<string | null>(null)
  const closeAuthorProfile = useCallback(() => setAuthorProfileArticle(null), [])
  const published = items.find(entry => entry.id === id)
  const publicId = published?.status === 'publicado' ? published.id : undefined
  useEffect(() => { if (publicId) recordActivity(user.id, 'newsletter', publicId) }, [user.id, publicId])
  const item = published && params.get('version') === 'propuesta' && isOwnNewsletter(published, currentPersonId, user.id) ? published.workingCopy ?? published : published
  if (!item || item.status !== 'publicado' && !isOwnNewsletter(item, currentPersonId, user.id) && !isAdmin) return <Surface className="not-found"><h1>Publicación no encontrada</h1><Link to="/portal">Volver al Portal</Link></Surface>
  const author = getNewsletterAuthor(item, people)
  const canOpenAuthor = Boolean(author.id || !item.authorId)
  const section = primaryPortalSection(item)
  const tagKeys = new Set(publicationTags(item).map(portalTagKey))
  const related = items.filter(entry => entry.id !== item.id && entry.status === 'publicado'
    && publicationTags(entry).some(tag => tagKeys.has(portalTagKey(tag)))).slice(0, 5)
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: item.title, url: window.location.href })
      else { await navigator.clipboard.writeText(window.location.href); setShared(true) }
    } catch { setShared(false) }
  }
  return <div className="page-stack detail-page">
    <div className="breadcrumbs">
      <Link to="/directorio" aria-label="Directorio"><Home size={16} /></Link>
      <span>›</span><Link to="/portal">Portal</Link>
      {section && <><span>/</span><Link to={`/portal?seccion=${section.id}`}>{section.title}</Link></>}
    </div>
    <NewsletterArticle item={item} author={author} onOpenAuthor={canOpenAuthor ? () => setAuthorProfileArticle(item.id) : undefined} linkTags expandCover footer={<>
      {item.status === 'publicado' && <NewsletterReactions newsletterId={item.id} />}
      <div className="article-actions">
        <Link className="btn btn-outline" to="/portal"><ArrowLeft size={18} /> Volver al Portal</Link>
        <div><Button onClick={() => void share()}><Share2 size={18} /> {shared ? 'Enlace copiado' : 'Compartir'}</Button></div>
      </div>
    </>} />
    {related.length > 0 && <Surface className="more-newsletters">
      <div className="box-title-row">
        <h2>Publicaciones relacionadas</h2>
        <Link to="/portal?vista=todas">Ver todas <ArrowRight size={15} /></Link>
      </div>
      <div>{related.map(entry => <Link key={entry.id} to={`/portal/${entry.id}`}>
        <img src={entry.image} alt="" loading="lazy" />
        <span><strong>{entry.title}</strong><small>{entry.subtitle}</small><small>{formatDate(entry.date)}</small></span>
        <ArrowRight size={17} aria-hidden="true" />
      </Link>)}</div>
    </Surface>}
    {canOpenAuthor && authorProfileArticle === item.id && <DirectoryProfileModal person={author} onClose={closeAuthorProfile} />}
  </div>
}
