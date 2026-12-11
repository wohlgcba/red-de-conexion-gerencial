import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { LoginPage } from '../pages/LoginPage'
import { PasswordChangeForm } from '../components/common/PasswordChangeForm'
import { requireSupabase, supabase } from '../lib/supabase'
import * as catalog from '../services/catalog'
import * as profilePhotos from '../services/profilePhotos'
import { getMyDirectoryGate } from '../services/administration'
import { applyOrganization } from '../components/directory/directoryOrg'
import { recordActivity } from '../services/metrics'
import type { Directorate, Newsletter, NewsletterStatus, Person } from '../types'
import { CatalogContext } from './useCatalog'
import { DirectoryLoading } from '../components/directory/DirectoryLoading'
import { PageLoading } from '../components/common/PageLoading'
import { removeUnattachedFiles } from '../services/portalAttachments'
import { NewsletterCatalogError, NewsletterCatalogLoading } from '../components/newsletters/NewsletterCatalogStates'
import { Link, Navigate } from 'react-router-dom'

const RECOVERY_KEY = 'rcg:password-recovery-user'
function recoveryAccount(): string | null { try { return window.sessionStorage.getItem(RECOVERY_KEY) } catch { return null } }
function rememberRecovery(userId: string | null) {
  try { if (userId) window.sessionStorage.setItem(RECOVERY_KEY, userId); else window.sessionStorage.removeItem(RECOVERY_KEY) } catch { /* Session still works when storage is disabled. */ }
}

async function withClockRetry<T>(operation: () => Promise<T>): Promise<T> {
  for (const delay of [0, 1500, 4000]) {
    if (delay) await new Promise<void>(resolve => window.setTimeout(resolve, delay))
    try {
      return await operation()
    } catch (cause) {
      if (!(cause instanceof Error) || !/JWT issued at future/i.test(cause.message)) throw cause
    }
  }
  throw new Error('La sesión todavía no fue aceptada por el servidor. Esperá unos segundos y presioná Reintentar.')
}

export type Store = {
  user: User
  people: Person[]
  directorates: Directorate[]
  items: Newsletter[]
  currentPersonId: string | null
  isAdmin: boolean
  portalReady: boolean
  currentPhotoUrl?: string
  saveProfilePhoto: (file: File) => Promise<void>
  refresh: () => Promise<void>
  signOut: () => Promise<void>
  savePerson: (person: Parameters<typeof catalog.savePerson>[0]) => Promise<void>
  deactivatePerson: (id: string) => Promise<void>
  restorePerson: (id: string) => Promise<void>
  upsert: (item: Newsletter) => Promise<string>
  updateStatus: (id: string, status: NewsletterStatus) => Promise<void>
  duplicate: (id: string) => Promise<string>
  deleteNewsletter: (id: string) => Promise<void>
  reviewNewsletter: (id: string, status: NewsletterStatus, note: string, featured: boolean) => Promise<void>
  uploadCover: (file: File) => Promise<string>
  removeCover: (path: string) => Promise<void>
}

export function NewsletterProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(Boolean(supabase))
  const [dataLoading, setDataLoading] = useState(true)
  const [error, setError] = useState('')
  const [people, setPeople] = useState<Person[]>([])
  const [directorates, setDirectorates] = useState<Directorate[]>([])
  const [items, setItems] = useState<Newsletter[]>([])
  const [currentPersonId, setCurrentPersonId] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [portalReady, setPortalReady] = useState(false)
  const [currentPhotoUrl, setCurrentPhotoUrl] = useState<string | undefined>()
  const [mustChangePassword, setMustChangePassword] = useState(false)
  const [recoveringUserId, setRecoveringUserId] = useState<string | null>(recoveryAccount)
  const [directoryGate, setDirectoryGate] = useState<string | null>(null)
  const [sessionVersion, setSessionVersion] = useState(0)
  const sessionOwner = useRef({ userId: null as string | null, version: 0 })
  const loads = useRef({ sequence: 0, mounted: false })
  const userId = user?.id ?? null

  useEffect(() => {
    if (!supabase) return
    let active = true
    let receivedAuthEvent = false
    const lifecycle = loads.current
    lifecycle.mounted = true
    const acceptUser = (nextUser: User | null) => {
      if (!active) return
      const nextId = nextUser?.id ?? null
      // SIGNED_IN también se emite al volver a una pestaña. Una renovación
      // de la misma cuenta no debe desmontar las páginas ni recargar el catálogo.
      if (sessionOwner.current.userId !== nextId) {
        sessionOwner.current = { userId: nextId, version: sessionOwner.current.version + 1 }
        setSessionVersion(sessionOwner.current.version)
        setDataLoading(true)
        setError('')
        setPeople([]); setDirectorates([]); setItems([])
        setCurrentPersonId(null); setIsAdmin(false); setPortalReady(false); setMustChangePassword(false)
        setCurrentPhotoUrl(undefined)
        setDirectoryGate(null)
        if (recoveryAccount() !== nextId) rememberRecovery(null)
        setRecoveringUserId(previous => previous === nextId ? previous : null)
      }
      setUser(nextUser)
      setAuthLoading(false)
    }
    void supabase.auth.getUser().then(({ data }) => {
      // La comprobación inicial no puede reemplazar una sesión más reciente.
      if (!receivedAuthEvent) acceptUser(data.user)
    }).catch(() => { if (!receivedAuthEvent) acceptUser(null) })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      receivedAuthEvent = true
      acceptUser(session?.user ?? null)
      if (event === 'PASSWORD_RECOVERY' && session?.user) { rememberRecovery(session.user.id); setRecoveringUserId(session.user.id) }
    })
    return () => { active = false; lifecycle.mounted = false; lifecycle.sequence++; subscription.unsubscribe() }
  }, [])

  const refresh = useCallback(async () => {
    if (!userId || sessionOwner.current.userId !== userId || sessionOwner.current.version !== sessionVersion) return
    const lifecycle = loads.current
    const request = ++lifecycle.sequence
    const isCurrent = () => lifecycle.mounted && sessionOwner.current.userId === userId && sessionOwner.current.version === sessionVersion && lifecycle.sequence === request
    try {
      const gate = await withClockRetry(getMyDirectoryGate)
      if (!isCurrent()) return
      setDirectoryGate(gate)
      if (gate && gate !== 'approved') {
        setPeople([]); setDirectorates([]); setItems([])
        setCurrentPersonId(null); setIsAdmin(false); setError('')
        return
      }
      const changeRequired = await withClockRetry(catalog.mustChangeInitialPassword)
      if (!isCurrent()) return
      if (changeRequired) {
        setMustChangePassword(true)
        setError('')
        setCurrentPersonId(null)
        setIsAdmin(false)
        return
      }
      const access = await withClockRetry(catalog.getAccess)
      if (!isCurrent()) return
      // Se libera junto con el acceso: si se liberara antes, el render intermedio
      // ve una cuenta sin integrante y redirige a "Solicitar ingreso".
      setMustChangePassword(false)
      setError('')
      setCurrentPersonId(access.personId)
      setIsAdmin(access.isAdmin)
      if (!access.personId && !access.isAdmin) {
        setPeople([]); setDirectorates([]); setItems([])
        return
      }
      await recordActivity(userId, 'visit')
      if (!isCurrent()) return
      const [peopleResult, photos, units] = await Promise.all([catalog.getPeople(), profilePhotos.getProfilePhotos(), catalog.getDirectoryUnits().catch(() => [])])
      if (!isCurrent()) return
      const [directoratesResult, newslettersResult, portalReadyResult] = await Promise.all([
        catalog.getDirectorates(peopleResult), catalog.getNewsletters(), catalog.isPortalReady(),
      ])
      if (!isCurrent()) return
      const directoryNames = new Map(directoratesResult.map(item => [item.id, item.name]))
      const photoByPerson = new Map(photos.filter(photo => photo.person_id).map(photo => [photo.person_id, photo.url]))
      setPeople(applyOrganization(peopleResult.map(person => ({ ...person, photoUrl: photoByPerson.get(person.id), directorate: person.directorateId ? directoryNames.get(person.directorateId) ?? person.directorate : person.directorate })), units))
      setCurrentPhotoUrl(photos.find(photo => photo.user_id === userId)?.url)
      setDirectorates(directoratesResult)
      setItems(newslettersResult)
      setPortalReady(portalReadyResult)
    } catch (cause) {
      if (isCurrent()) setError(cause instanceof Error ? cause.message : 'No se pudieron cargar los datos.')
    } finally {
      if (isCurrent()) setDataLoading(false)
    }
  }, [userId, sessionVersion])

  useEffect(() => { if (userId) recordActivity(userId, 'visit') }, [userId])

  useEffect(() => {
    if (!userId) return
    const timer = window.setTimeout(() => void refresh(), 0)
    return () => window.clearTimeout(timer)
  }, [userId, refresh])

  if (!supabase) return <div className="auth-screen"><div className="auth-card"><h1>Red Gerencial y Mandos Medios del GCBA</h1><p>Falta configurar la URL y la clave publicable de Supabase para conectar la aplicación.</p></div></div>
  if (authLoading) return <div className="auth-screen">Verificando sesión...</div>
  if (!user) return <LoginPage />
  if (recoveringUserId === user.id) return <div className="auth-screen"><div className="auth-card"><div className="auth-brand">Red Gerencial y Mandos Medios del GCBA</div><h1>Elegí tu nueva contraseña</h1><p>Al guardarla vas a entrar directamente a la Red.</p><PasswordChangeForm recovery onComplete={async () => { setDataLoading(true); rememberRecovery(null); setRecoveringUserId(null); await refresh() }} /><button className="btn btn-outline auth-signout" onClick={() => void requireSupabase().auth.signOut()}>Cancelar</button></div></div>
  if (dataLoading) return window.location.pathname.replace(/\/$/, '') === '/directorio' ? <DirectoryLoading /> : window.location.pathname.replace(/\/$/, '') === '/portal' ? <NewsletterCatalogLoading /> : <PageLoading label="Cargando la Red…" />
  if (directoryGate && directoryGate !== 'approved') return <div className="auth-screen"><div className="auth-card"><div className="auth-brand">Red Gerencial y Mandos Medios del GCBA</div><h1>{directoryGate === 'pending' ? 'Solicitud pendiente de aprobación' : directoryGate === 'suspended' ? 'Acceso suspendido' : 'Solicitud no aprobada'}</h1><p>{directoryGate === 'pending' ? 'Tu solicitud está en revisión por la administración de la Red. Podrás ingresar cuando se apruebe el acceso.' : 'Contactá a la administración de la Red para consultar el estado de tu acceso.'}</p><div className="auth-actions"><Link className="btn btn-primary" to="/solicitar-acceso?vista=solicitud">Ver mi solicitud</Link><button className="btn btn-outline" onClick={() => void refresh()}>Actualizar estado</button><button className="btn btn-ghost" onClick={() => void requireSupabase().auth.signOut()}>Cerrar sesión</button></div></div></div>
  if (error && window.location.pathname.replace(/\/$/, '') === '/portal') return <NewsletterCatalogError onRetry={() => void refresh()} onSignOut={() => void requireSupabase().auth.signOut()} />
  if (error) return <div className="auth-screen"><div className="auth-card"><h1>No se pudieron cargar los datos</h1><p>{error}</p><div className="auth-actions"><button className="btn btn-primary" onClick={() => void refresh()}>Reintentar</button><button className="btn btn-outline" onClick={() => void requireSupabase().auth.signOut()}>Salir</button></div></div></div>
  if (mustChangePassword) return <div className="auth-screen"><div className="auth-card"><div className="auth-brand">Red Gerencial y Mandos Medios del GCBA</div><h1>Bienvenido/a a la Red</h1><p>Es tu primer ingreso. Creá una contraseña personal para reemplazar la inicial y vas a entrar directamente.</p><PasswordChangeForm firstAccess onComplete={async () => { setDataLoading(true); await refresh() }} /><button className="btn btn-outline auth-signout" onClick={() => void requireSupabase().auth.signOut()}>Cancelar</button></div></div>
  if (!currentPersonId && !isAdmin) return <Navigate to="/solicitar-acceso" replace />

  const value: Store = {
    user, people, directorates, items, currentPersonId, isAdmin, portalReady, refresh, currentPhotoUrl,
    saveProfilePhoto: async file => { await profilePhotos.saveProfilePhoto(file, user.id); await refresh() },
    signOut: async () => { const { error: signOutError } = await requireSupabase().auth.signOut(); if (signOutError) throw signOutError },
    savePerson: async person => { await catalog.savePerson(person); await refresh() },
    deactivatePerson: async id => { await catalog.setPersonListed(id, false, 'Baja registrada desde el Directorio de la Red.'); await refresh() },
    restorePerson: async id => { await catalog.setPersonListed(id, true, 'Baja revertida desde el Directorio de la Red.'); await refresh() },
    upsert: async item => { const id = await catalog.saveNewsletter(item); await refresh(); return id },
    updateStatus: async (id, status) => { const item = items.find(entry => entry.id === id); if (!item) throw new Error('Publicación no encontrada'); await catalog.updateNewsletterStatus(item, status); await refresh() },
    duplicate: async id => {
      const root = items.find(item => item.id === id)
      const source = root?.workingCopy ?? root
      if (!source || (!currentPersonId && !isAdmin)) throw new Error('No se puede duplicar este newsletter.')
      const copy: Newsletter = { ...source, section: isAdmin ? source.section : undefined, attachments: source.attachments?.filter(file => file.path.startsWith(user.id + '/') && (!file.previewPath || file.previewPath.startsWith(user.id + '/'))), id: '', title: `${source.title.slice(0, 92)} (copia)`, authorId: currentPersonId ?? '', authorUserId: user.id, status: 'borrador', featured: false, observation: undefined, version: undefined }
      const newId = await catalog.saveNewsletter(copy)
      await refresh()
      return newId
    },
    deleteNewsletter: async id => {
      const root = items.find(item => item.id === id)
      const item = root?.workingCopy ?? root
      const paths = item?.attachments?.flatMap(file => file.previewPath ? [file.path, file.previewPath] : [file.path]) ?? []
      await catalog.deleteNewsletter(id)
      await removeUnattachedFiles(paths).catch(() => undefined)
      if (item?.imagePath) await catalog.removeCover(item.imagePath).catch(() => undefined)
      await refresh()
    },
    reviewNewsletter: async (id, status, note, featured) => { const item = items.find(entry => entry.id === id); if (!item?.version) throw new Error('Publicación no encontrada'); await catalog.reviewNewsletter(id, item.version, status, note, featured); await refresh() },
    uploadCover: file => catalog.uploadCover(file, user.id),
    removeCover: catalog.removeCover,
  }
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}
