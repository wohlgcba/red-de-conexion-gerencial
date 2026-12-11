import { personDescription } from '../../utils/personDescription'
import { emailHref } from '../../utils/emailCompose'
import { useState } from 'react'
import { Building2, Check, Copy, Mail, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCatalog } from '../../app/useCatalog'
import type { Person } from '../../types'
import { formatDate } from '../../utils/format'
import { Avatar } from '../common/Avatar'
import { directoryName } from './directoryModel'
import { Button, Chip } from '../common/UI'
import { DirectoryDialog } from './DirectoryDialog'
import './directory.css'

function CopyContact({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<'idle' | 'copying' | 'copied' | 'error'>('idle')
  const copy = async () => {
    if (state === 'copying') return
    setState('copying')
    try { await navigator.clipboard.writeText(value); setState('copied') }
    catch { setState('error') }
  }
  return <div className="directory-contact-copy"><Button type="button" disabled={state === 'copying'} aria-label={`Copiar ${label}`} title={`Copiar ${label}`} onClick={() => void copy()}>{state === 'copied' ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}<span role="status" aria-live="polite">{state === 'copied' ? 'Copiado' : 'Copiar'}</span></Button>{state === 'error' && <small role="alert">No se pudo copiar. Seleccioná el texto para copiarlo.</small>}</div>
}

export function DirectoryProfileModal({ person: profile, onClose }: {
  person: Person | Pick<Person, 'name' | 'role' | 'ministry' | 'photoUrl'>
  onClose: () => void
}) {
  const { items } = useCatalog()
  const person = 'directorate' in profile ? profile : null
  const name = person ? directoryName(person) : profile.name
  const authorId = person?.id ?? ''
  const related = items.filter(item => item.authorId === authorId && item.status === 'publicado').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3)
  return <DirectoryDialog title={person ? 'Detalle del integrante' : 'Detalle del autor'} onClose={onClose} footer={<><Button onClick={onClose}>Cerrar</Button>{person?.email && <a className="btn btn-primary" href={emailHref(person.email)}><Mail size={17} /> Enviar correo</a>}</>}>
    <div className="directory-profile-person"><Avatar name={name} photoUrl={profile.photoUrl} size={90} /><div><h3>{name || 'Nombre no informado'}</h3><p>{profile.role || 'Cargo no informado'}</p><div className="directory-profile-hierarchy"><Building2 size={15} /><span>{profile.ministry || 'No informado'}{person && <><small>{person.secretariat || 'No informado'}</small><small>{person.directorate || 'No informado'}</small></>}</span></div></div></div>
    {person && <>
    <section className="directory-profile-section"><h3>Dependencia institucional</h3><dl className="directory-institutional-data"><div><dt>Ministerio / Área rectora</dt><dd>{person.ministry || 'No informado'}</dd></div><div><dt>Secretaría / Subsecretaría</dt><dd>{person.secretariat || 'No informado'}</dd></div><div><dt>Dirección General</dt><dd>{person.directorate || 'No informado'}</dd></div>{person.unit && <div><dt>Gerencia / Unidad</dt><dd>{person.unit}</dd></div>}</dl>{person.orgSource === 'dotacion' && <p className="directory-org-source">Datos institucionales según Dotación.</p>}</section>
    <section className="directory-profile-section"><h3>Información de contacto</h3><div className="directory-profile-contact"><div><Mail size={19} /><span className="directory-contact-value"><small>Correo institucional</small>{person.email ? <a href={emailHref(person.email)}>{person.email}</a> : 'No informado'}</span>{person.email && <CopyContact key={person.email} value={person.email} label="correo" />}</div><div><Phone size={19} /><span className="directory-contact-value"><small>Teléfono</small>{person.phone ? <a href={`tel:${person.phone.replace(/[^+\d]/g, '')}`}>{person.phone}</a> : 'No informado'}</span>{person.phone && <CopyContact key={person.phone} value={person.phone} label="teléfono" />}</div></div></section>
    <section className="directory-profile-section"><h3>Breve descripción</h3><p>{personDescription(person) || 'No agregó una descripción todavía.'}</p></section>
    </>}
    <section className="directory-profile-section"><h3>Publicaciones</h3>{related.length ? <div className="directory-profile-newsletters">{related.map(item => <Link key={item.id} to={`/portal/${item.id}`} onClick={onClose}><img src={item.image} alt="" loading="lazy" /><span><strong>{item.title}</strong><small>{formatDate(item.date)}</small></span>{item.topic && <Chip>{item.topic}</Chip>}</Link>)}</div> : <p>Sin publicaciones.</p>}</section>
  </DirectoryDialog>
}
