import { Building2, Lightbulb, MoreHorizontal, PencilLine, UserMinus, UserRound } from 'lucide-react'
import type { Person } from '../../types'
import { Avatar } from '../common/Avatar'
import { directoryName } from './directoryModel'
import { Button } from '../common/UI'

export function DirectoryPersonCard({ person, match, selected, onSelect, onEdit, onDelete, busy }: {
  person: Person; match?: string; selected: boolean; onSelect: () => void; onEdit?: () => void; onDelete?: () => void; busy: boolean
}) {
  const name = directoryName(person)
  const closeActions = (button: HTMLButtonElement) => {
    const menu = button.closest('details')
    menu?.removeAttribute('open')
    menu?.querySelector('summary')?.focus()
  }
  return <article className={`directory-person-card ${selected ? 'selected' : ''}`}>
    <div className="directory-person-top"><Avatar name={name} photoUrl={person.photoUrl} size={60} /><div><h3>{name || 'Nombre no informado'}</h3><p>{person.role || 'Cargo no informado'}</p></div></div>
    <div className="directory-person-place"><p><Building2 size={15} /><span>{person.ministry || 'Ministerio / Área no informado'}</span></p><p><span className="directory-place-indent">{person.directorate || 'Dirección General no informada'}</span></p></div>
    {match && <p className="directory-person-match"><Lightbulb size={14} aria-hidden="true" /><span><span className="sr-only">Coincide en temas de consulta: </span>{match}</span></p>}
    <Button onClick={onSelect} aria-label={`Ver perfil de ${name}`}><UserRound size={16} /> Ver perfil</Button>
    {onEdit && onDelete && <details className="directory-person-admin"><summary aria-label={`Administrar integrante ${name}`}><MoreHorizontal size={18} /></summary><div><button type="button" disabled={busy} onClick={event => { closeActions(event.currentTarget); onEdit() }}><PencilLine size={15} /> Editar</button><button type="button" disabled={busy} onClick={event => { closeActions(event.currentTarget); onDelete() }}><UserMinus size={15} /> Dar de baja</button></div></details>}
  </article>
}
