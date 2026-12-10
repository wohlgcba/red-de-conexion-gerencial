import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { CalendarDays, Clock3 } from 'lucide-react'
import { Avatar } from '../common/Avatar'
import { Surface } from '../common/UI'
import { NewsletterTags } from './NewsletterParts'
import { longDate } from '../../utils/format'
import type { Newsletter } from '../../types'
import type { getNewsletterAuthor } from '../../utils/newsletterAuthor'
import { sanitizeNewsletterHtml } from '../../utils/newsletterContent'
import { PortalAttachments } from './PortalAttachments'
import { NewsletterCover } from './NewsletterCover'
import { NewsletterVideos } from './NewsletterVideos'
import { publicationVideoIds } from '../../utils/youtube'
import { publicationTags } from '../../config/portal'
import './newsletter-content.css'

export function NewsletterArticle({ item, author, footer, linkTags = false, expandCover = false }: {
  item: Newsletter; author: ReturnType<typeof getNewsletterAuthor>; footer?: ReactNode; linkTags?: boolean; expandCover?: boolean
}) {
  const html = useMemo(() => item.bodyHtml ? sanitizeNewsletterHtml(item.bodyHtml) : null, [item.bodyHtml])
  const videoIds = useMemo(() => {
    const links = html ? Array.from(new DOMParser().parseFromString(html, 'text/html').querySelectorAll('a[href]'), link => link.getAttribute('href') ?? '') : []
    return publicationVideoIds(links, item.body)
  }, [html, item.body])
  return <div className="detail-main">
    <Surface className="article-header"><div className="article-header-copy"><NewsletterTags tags={publicationTags(item)} links={linkTags} /><h1>{item.title}</h1><p>{item.subtitle}</p>
      <div className="article-byline"><Avatar name={author.name} photoUrl={author.photoUrl} size={42} /><span><strong>{author.name}</strong><small>{author.role} · {author.ministry}</small></span><i />
        <span><CalendarDays size={15} /> {longDate(item.date)}</span><i /><span><Clock3 size={15} /> {item.readingMinutes} min de lectura</span></div>
    </div>{expandCover ? <NewsletterCover src={item.image} /> : <img className="article-cover" src={item.image} alt="Portada de la publicación" />}</Surface>
    <Surface className="article-body">{html ? <div className="newsletter-prose" dangerouslySetInnerHTML={{ __html: html }} /> : item.body.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      <NewsletterVideos ids={videoIds} />
      <PortalAttachments files={item.attachments ?? []} />{item.quote && <blockquote>“{item.quote}”<cite>— {author.name}</cite></blockquote>}{footer}
    </Surface>
  </div>
}
