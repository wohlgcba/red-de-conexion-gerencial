import type { PortalSection } from '../config/portal'
import type { PortalAttachment } from '../services/portalAttachments'

export type NewsletterStatus = 'borrador' | 'pendiente' | 'publicado' | 'cambios' | 'archivado' | 'rechazado' | 'oculto'

export interface Person {
  id: string
  name: string
  givenName: string
  familyName: string
  role: string
  directorate: string
  ministry: string
  secretariat: string
  email: string
  phone: string
  topics: string[]
  advisoryTopicsRaw: string
  hasEnteredPortal?: boolean
  bio: string
  avatar: number
  photoUrl?: string
  newsletterIds: string[]
  directorateId?: string | null
  version?: number
  /** Gerencia o unidad según Dotación. */
  unit?: string
  /** De dónde salen ministerio, secretaría y dirección que se muestran y filtran. */
  orgSource?: 'dotacion' | 'manual'
  /** Lo cargado a mano en el perfil; el editor trabaja sobre estos valores. */
  manualOrg?: { ministry: string; secretariat: string; directorate: string }
}

export interface Directorate {
  id: string
  name: string
  ministry: string
  secretariat: string
  members: number
  topics: string[]
  featuredPersonIds: string[]
  summary: string
  version?: number
}

export interface Newsletter {
  section?: PortalSection
  attachments?: PortalAttachment[]
  id: string
  title: string
  subtitle: string
  topic: string
  image: string
  authorId: string
  authorUserId?: string | null
  date: string
  updatedAt: string
  readingMinutes: number
  featured: boolean
  status: NewsletterStatus
  summary: string
  body: string[]
  bodyHtml?: string | null
  quote?: string
  tags: string[]
  observation?: string
  imagePath?: string | null
  version?: number
  workingCopy?: Newsletter
  revisionId?: string
  revisionNumber?: number
  hasPublication?: boolean
  canDeleteDraft?: boolean
  visibility?: string
}
