import type { Newsletter, Person } from '../types'
import { NETWORK_ACCOUNT_NAME } from './accountName.ts'

// Las publicaciones institucionales no necesitan un perfil ficticio en el directorio.
export function getNewsletterAuthor(item: Pick<Newsletter, 'authorId'>, people: Person[]) {
  return people.find(person => person.id === item.authorId) ?? {
    id: '', name: item.authorId ? 'Autor no disponible' : NETWORK_ACCOUNT_NAME,
    role: item.authorId ? '' : 'Administración de la Red', ministry: 'Red Gerencial y Mandos Medios del GCBA',
    email: '', avatar: 0, photoUrl: undefined as string | undefined,
  }
}

export function isOwnNewsletter(item: Newsletter, personId: string | null, userId: string) {
  return item.authorUserId === userId || Boolean(personId && item.authorId === personId)
}
