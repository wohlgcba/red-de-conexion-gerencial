import { BookOpen, Compass, GraduationCap, Radar, Share2, Wrench } from 'lucide-react'

export const COMMUNITY_SECTION = 'comparti-con-la-red'

export const PORTAL_SECTIONS = [
  { id: 'caja-de-herramientas', icon: Wrench, visualTheme: 'Ambiente', title: 'Liderazgo y equipos', description: 'Herramientas para conducir, desarrollar y potenciar equipos de trabajo.', content: 'Liderazgo consciente, delegación, feedback, motivación, escucha activa, gestión de conflictos, desarrollo de personas y conversaciones difíciles.', examples: ['MicroVitaminas: Motivación', 'MicroVitaminas: Balance de gestión anual', 'Masterclass 1: Liderazgo con propósito', 'Masterclass 3: Gestión de equipos'] },
  { id: 'red-en-practica', icon: Compass, visualTheme: 'Datos', title: 'Gestión', description: 'Recursos para organizar el trabajo, tomar decisiones y alcanzar objetivos.', content: 'Planificación, gestión del tiempo, reuniones efectivas, priorización, pensamiento estratégico, indicadores y gestión por resultados.', examples: ['MicroVitaminas: Gestión del tiempo', 'MicroVitaminas: Toma de decisiones', 'MicroVitaminas: Reuniones efectivas', 'MicroVitaminas: Pensamiento estratégico', 'Masterclass 5: Toma de decisiones', 'Masterclass 6: Liderazgo estratégico'] },
  { id: 'conocimiento-en-red', icon: BookOpen, visualTheme: 'Gestión', title: 'Comunicación', description: 'Herramientas para mejorar las conversaciones, la comunicación y la articulación dentro de la organización.', content: 'Comunicación asertiva, conversaciones de desempeño, negociación, comunicación estratégica y colaboración transversal.', examples: ['Masterclass 2: Comunicación y feedback'], resource: { title: 'Conversaciones difíciles', url: 'https://docs.google.com/document/d/1MoQT-DwP_QVSUHuo6q_LZauKimjYOMqdZaOLWYMyeN8/edit?tab=t.0' } },
  { id: 'espacio-de-aprendizaje', icon: GraduationCap, visualTheme: 'Innovación pública', title: 'Bienestar y desarrollo', description: 'Contenidos para promover el bienestar, el crecimiento profesional y el desarrollo sostenible de las personas.', content: 'Autoconocimiento, inteligencia emocional, bienestar laboral, salud mental, motivación, desarrollo de carrera y liderazgo sostenible.', examples: ['MicroVitaminas: Autoconocimiento', 'Seminario +45: Bienestar'] },
  { id: 'radar-gerencial', icon: Radar, visualTheme: 'Participación', title: 'Innovación', description: 'Ideas y herramientas para adaptarse a los nuevos desafíos de la gestión pública.', content: 'Inteligencia artificial, transformación digital, innovación pública, nuevas metodologías de trabajo y tecnología aplicada a la gestión.', examples: ['MicroVitaminas: Liderazgo aumentado (IA)', 'Masterclass 4: Innovación'] },
  { id: COMMUNITY_SECTION, icon: Share2, visualTheme: 'Procesos', title: 'Intercambio', description: 'Un espacio para compartir aprendizajes, buenas prácticas y soluciones desarrolladas por los propios gerentes.', content: 'Casos de gestión, experiencias exitosas, herramientas creadas por áreas, aprendizajes, recomendaciones y aportes de GO/SGO.', examples: [] },
] as const

export type PortalSection = (typeof PORTAL_SECTIONS)[number]['id']
export const PORTAL_TOPICS = PORTAL_SECTIONS

export function portalTagKey(tag: string) {
  return tag.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR')
}

export function portalTopic(topic: string) {
  const label = topic.trim().replace(/^#+\s*/, '')
  const key = portalTagKey(label)
  if (!key || key === 'sin tematica') return 'Sin temática'
  if (key === 'experiencias') return 'Intercambio'
  if (key === 'innovacion publica' || key === 'innovacion') return 'Innovación'
  return PORTAL_TOPICS.find(({ title }) => portalTagKey(title) === key)?.title ?? (label || 'Sin temática')
}

export function publicationTags({ topic, tags }: { topic: string; tags?: readonly string[] }) {
  const labels = [...(tags ?? []), topic].map(portalTopic).filter(label => label !== 'Sin temática')
  return [...new Map(labels.map(label => [portalTagKey(label), label])).values()]
}

type SectionPublication = Parameters<typeof publicationTags>[0] & { section?: PortalSection }

export function primaryPortalSection(item: SectionPublication) {
  if ((item.section ?? COMMUNITY_SECTION) === COMMUNITY_SECTION) return PORTAL_SECTIONS.find(section => section.id === COMMUNITY_SECTION)
  const primary = portalTopic(item.topic)
  const tags = publicationTags(item)
  return PORTAL_SECTIONS.find(section => section.title === primary)
    ?? PORTAL_SECTIONS.find(section => tags.includes(section.title))
    ?? PORTAL_SECTIONS.find(section => section.id === item.section)
}

export function publicationInSection(item: SectionPublication, section: (typeof PORTAL_SECTIONS)[number]) {
  return publicationTags(item).includes(section.title) || primaryPortalSection(item)?.id === section.id
}

export function portalTagLink(tag: string) {
  return `/portal?${new URLSearchParams({ tematica: tag })}`
}
