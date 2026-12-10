import { ExternalLink } from 'lucide-react'

export function NewsletterVideos({ ids }: { ids: string[] }) {
  if (!ids.length) return null
  return <section className="newsletter-videos">
    <h2>{ids.length === 1 ? 'Video de YouTube' : 'Videos de YouTube'}</h2>
    {ids.map((id, index) => <YouTubeVideo key={id} id={id} label={ids.length > 1 ? `Video ${index + 1} de YouTube` : 'Video de YouTube'} />)}
  </section>
}

function YouTubeVideo({ id, label }: { id: string; label: string }) {
  return <div className="newsletter-video">
    <iframe
      src={`https://www.youtube-nocookie.com/embed/${id}`}
      title={label}
      allow="encrypted-media; picture-in-picture; fullscreen"
      loading="lazy"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
    />
    <a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener noreferrer">
      Abrir en YouTube <ExternalLink size={14} aria-hidden="true" />
    </a>
  </div>
}
