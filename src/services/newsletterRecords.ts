import type { Newsletter, NewsletterStatus } from '../types'
import { COVER_BUCKET, requireSupabase } from '../lib/supabase'

export interface NewsletterRecord {
  portal_section?: Newsletter['section']; attachments?: Newsletter['attachments']
  id: string; author_id: string | null; author_user_id?: string | null; title: string; subtitle: string; topic: string
  summary: string; body: string; body_html?: string | null; image_path: string | null; tags: string[]; reading_minutes: number
  status: NewsletterStatus; featured: boolean; review_note: string | null; published_at: string | null
  created_at: string; updated_at: string; version: number; visibility?: string; revision_id?: string; revision_number?: number; has_publication?: boolean; can_delete_draft?: boolean
}
const PLACEHOLDER = '/assets/newsletter-placeholder.svg'
const SIGNED_URL_SECONDS = 3600
const SIGNING_BATCH = 100

function toNewsletter(row: NewsletterRecord, image = PLACEHOLDER): Newsletter {
  return { id: row.id, section: row.portal_section, attachments: row.attachments ?? [], title: row.title, subtitle: row.subtitle, topic: row.topic, image, imagePath: row.image_path,
    authorId: row.author_id ?? '', authorUserId: row.author_user_id, date: (row.published_at ?? row.created_at).slice(0, 10),
    updatedAt: row.updated_at.slice(0, 10), readingMinutes: row.reading_minutes, featured: row.featured, status: row.status,
    summary: row.summary, body: row.body.split(/\n\s*\n/).filter(Boolean), bodyHtml: row.body_html ?? null, tags: row.tags,
    observation: row.review_note ?? undefined, version: row.version, revisionId: row.revision_id,
    revisionNumber: row.revision_number, hasPublication: row.has_publication, canDeleteDraft: row.can_delete_draft, visibility: row.visibility }
}

export async function newsletterRecord(row: NewsletterRecord): Promise<Newsletter> {
  if (!row.image_path) return toNewsletter(row)
  const signed = await requireSupabase().storage.from(COVER_BUCKET).createSignedUrl(row.image_path, SIGNED_URL_SECONDS)
  return toNewsletter(row, signed.data?.signedUrl || PLACEHOLDER)
}

/** Convierte varias filas firmando las portadas en lotes: una solicitud cada cien portadas, no una por publicación. */
export async function newsletterRecords(rows: NewsletterRecord[]): Promise<Newsletter[]> {
  const paths = [...new Set(rows.map(row => row.image_path).filter((path): path is string => Boolean(path)))]
  const signed = new Map<string, string>()
  const bucket = requireSupabase().storage.from(COVER_BUCKET)
  await Promise.all(Array.from({ length: Math.ceil(paths.length / SIGNING_BATCH) }, async (_, index) => {
    const { data } = await bucket.createSignedUrls(paths.slice(index * SIGNING_BATCH, (index + 1) * SIGNING_BATCH), SIGNED_URL_SECONDS)
    for (const entry of data ?? []) if (entry.path && entry.signedUrl && !entry.error) signed.set(entry.path, entry.signedUrl)
  }))
  return rows.map(row => toNewsletter(row, (row.image_path && signed.get(row.image_path)) || PLACEHOLDER))
}
