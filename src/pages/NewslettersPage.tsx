import { useEffect, useRef } from 'react'
import { useAutoAnimate } from '@formkit/auto-animate/react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, PencilLine, Search, UserRound } from 'lucide-react'
import { Button, FilterSelect, PageHeading, Surface } from '../components/common/UI'
import { EmptyState } from '../components/common/EmptyState'
import { Pagination } from '../components/common/Pagination'
import { scrollToElement } from '../utils/motion'
import { FeaturedNewsletter, NewsletterCard } from '../components/newsletters/NewsletterParts'
import { CommunityPublishingGuide } from '../components/newsletters/CommunityPublishingGuide'
import { LatestNewsletters, PortalSectionCard } from '../components/newsletters/NewsletterTopicSections'
import { publishedByDate } from '../components/newsletters/catalogModel'
import { useCatalog } from '../app/useCatalog'
import { norm } from '../utils/format'
import { getNewsletterAuthor } from '../utils/newsletterAuthor'
import { recordActivity } from '../services/metrics'
import { COMMUNITY_SECTION, PORTAL_SECTIONS, PORTAL_TOPICS, portalTagKey, portalTagLink, portalTopic, publicationInSection, publicationTags } from '../config/portal'
import '../components/newsletters/newsletter-catalog.css'
import './portal.css'

const PORTAL_PAGE_SIZE = 12

export function NewslettersPage() {
  const { people, currentPersonId, isAdmin, portalReady, items, user } = useCatalog()
  useEffect(() => { void recordActivity(user.id, 'newsletters') }, [user.id])
  const [params, setParams] = useSearchParams()
  const query = params.get('buscar') ?? ''
  const searchQuery = norm(query.trim().replace(/^#+\s*/, ''))
  const selectedTopic = params.has('tematica') ? portalTopic(params.get('tematica') ?? '') : ''
  const section = PORTAL_SECTIONS.find(entry => entry.id === params.get('seccion'))
  const theme = PORTAL_TOPICS.find(entry => entry.title === selectedTopic)
  const resourceTheme = theme ?? section
  const organization = params.get('organismo') ?? ''
  const sort = params.get('orden') ?? ''
  const published = publishedByDate(items)
  const featured = published.find(item => item.featured)
  const listing = Boolean(section || selectedTopic || query.trim() || organization || sort || params.get('vista') === 'todas')
  const publishSection = isAdmin && portalReady ? section?.id ?? PORTAL_SECTIONS[0].id : COMMUNITY_SECTION
  const canPublish = isAdmin && portalReady || Boolean((isAdmin || currentPersonId) && (!section || section.id === COMMUNITY_SECTION))
  const topics = [...new Set([...PORTAL_TOPICS.map(entry => entry.title), ...published.flatMap(publicationTags)])]
  const organizations = [...new Set(published.map(item => getNewsletterAuthor(item, people).ministry))].filter(Boolean).sort()
  const results = published.filter(item => {
    const author = getNewsletterAuthor(item, people)
    const tags = publicationTags(item)
    return (!section || publicationInSection(item, section))
      && (!selectedTopic || (selectedTopic === 'Sin temática' ? tags.length === 0 : tags.some(tag => portalTagKey(tag) === portalTagKey(selectedTopic)))) && (!organization || author.ministry === organization)
      && (!searchQuery || norm([item.title, item.subtitle, ...tags, author.name, author.ministry, item.summary].join(' ')).includes(searchQuery))
  })
  if (sort === 'oldest') results.sort((a, b) => a.date.localeCompare(b.date))
  if (sort === 'title') results.sort((a, b) => a.title.localeCompare(b.title, 'es-AR'))
  const pageCount = Math.max(1, Math.ceil(results.length / PORTAL_PAGE_SIZE))
  const requestedPage = Number.parseInt(params.get('pagina') ?? '', 10)
  const page = Math.min(Number.isFinite(requestedPage) && requestedPage > 1 ? requestedPage : 1, pageCount)
  const visible = results.slice((page - 1) * PORTAL_PAGE_SIZE, page * PORTAL_PAGE_SIZE)
  const resultsTop = useRef<HTMLDivElement>(null)
  const [gridRef] = useAutoAnimate<HTMLDivElement>({ duration: 220, easing: 'ease-out' })

  const update = (field: string, value: string) => setParams(previous => {
    const next = new URLSearchParams(previous)
    if (value) next.set(field, value)
    else next.delete(field)
    // Cambiar un filtro vuelve a la primera página de resultados.
    if (field !== 'pagina') next.delete('pagina')
    return next
  }, { replace: field !== 'pagina' })
  const changePage = (value: number) => {
    update('pagina', value > 1 ? String(value) : '')
    scrollToElement(resultsTop.current)
  }
  const clearFilters = () => setParams(new URLSearchParams({ vista: 'todas' }))

  return <div className="page-stack newsletter-catalog">
    <Surface className="newsletter-catalog-intro">
      <PageHeading title="Portal" subtitle="Elegí una sección para ver sus publicaciones." actions={<>
        {(currentPersonId || isAdmin) && <Link className="btn btn-outline" to="/mis-publicaciones"><UserRound size={20} /> Mis publicaciones</Link>}
        {canPublish && <Link className="btn btn-yellow" to={`/portal/nuevo?seccion=${publishSection}`}><PencilLine size={19} /> Crear mi publicación</Link>}
      </>} />
      <label className="search-input newsletter-catalog-search"><span className="sr-only">Buscar publicaciones</span><Search size={20} aria-hidden="true" /><input type="search" value={query} onChange={event => update('buscar', event.target.value)} placeholder="Buscar por título, etiqueta, autor u organismo…" /></label>
    </Surface>
    {!listing ? <>
      {featured && <FeaturedNewsletter item={featured} />}
      <section aria-labelledby="portal-sections">
        <div className="newsletter-section-heading">
          <h2 id="portal-sections">Secciones del Portal</h2>
          <span>{PORTAL_SECTIONS.length} secciones · {published.length} {published.length === 1 ? 'publicación' : 'publicaciones'}</span>
        </div>
        <div className="newsletter-topic-grid">{PORTAL_SECTIONS.map(entry => <PortalSectionCard
          key={entry.id} section={entry} people={people}
          items={published.filter(item => publicationInSection(item, entry))}
        />)}</div>
      </section>
      <nav className="portal-tag-filters" aria-label="Filtrar publicaciones por etiqueta">
        {PORTAL_TOPICS.map(({ title }) => <Link className="portal-tag" key={title} to={portalTagLink(title)}>#{title}</Link>)}
        <Link className="portal-view-all" to="/portal?vista=todas">Ver todas las publicaciones <ArrowRight size={16} /></Link>
      </nav>
      {published.length > 0 && <LatestNewsletters items={published} people={people} />}
    </> : <>
      <Surface className="portal-listing-heading">
        <Link to="/portal"><ArrowLeft size={17} aria-hidden="true" /> Volver al Portal</Link>
        <h2>{section?.title ?? (query.trim() ? 'Resultados de búsqueda' : theme?.title ?? 'Publicaciones')}</h2>
        {(section || theme) && <p>{(section ?? theme)?.description}</p>}
        {resourceTheme && 'resource' in resourceTheme && <a className="portal-resource" href={resourceTheme.resource.url} target="_blank" rel="noreferrer">{resourceTheme.resource.title}</a>}
      </Surface>
      {section?.id === COMMUNITY_SECTION && <CommunityPublishingGuide />}
      <Surface className="newsletter-catalog-results">
        <div className="portal-filters" ref={resultsTop}>
          <FilterSelect value={section?.id ?? ''} onChange={event => update('seccion', event.target.value)} aria-label="Filtrar por sección"><option value="">Todas las secciones</option>{PORTAL_SECTIONS.map(entry => <option key={entry.id} value={entry.id}>{entry.title}</option>)}</FilterSelect>
          <FilterSelect value={selectedTopic} onChange={event => update('tematica', event.target.value)} aria-label="Filtrar por etiqueta"><option value="">Todas las etiquetas</option>{selectedTopic && !topics.includes(selectedTopic) && <option>{selectedTopic}</option>}{topics.map(value => <option key={value} value={value}>#{value}</option>)}</FilterSelect>
          <FilterSelect value={organization} onChange={event => update('organismo', event.target.value)} aria-label="Filtrar por organismo"><option value="">Todos los organismos</option>{organizations.map(value => <option key={value}>{value}</option>)}</FilterSelect>
          <FilterSelect value={sort} onChange={event => update('orden', event.target.value)} aria-label="Ordenar publicaciones"><option value="">Más recientes</option><option value="oldest">Más antiguas</option><option value="title">Título A-Z</option></FilterSelect>
        </div>
        <p className="newsletter-results-count" role="status">{results.length > PORTAL_PAGE_SIZE
          ? `Mostrando ${(page - 1) * PORTAL_PAGE_SIZE + 1}–${(page - 1) * PORTAL_PAGE_SIZE + visible.length} de ${results.length} publicaciones`
          : `${results.length} ${results.length === 1 ? 'publicación' : 'publicaciones'}`}</p>
        {results.length ? <div className="newsletter-grid" ref={gridRef}>{visible.map(item => <NewsletterCard key={item.id} item={item} />)}</div>
          : <EmptyState icon={<BookOpen size={30} />} title="No hay publicaciones para esta selección."
            action={<Button onClick={clearFilters}>Ver todas las publicaciones</Button>}>
            Probá con otra búsqueda, cambiá los filtros o volvé a ver todo el Portal.
          </EmptyState>}
        <Pagination page={page} pageCount={pageCount} onChange={changePage} label="Paginación de publicaciones" />
      </Surface>
    </>}
  </div>
}
