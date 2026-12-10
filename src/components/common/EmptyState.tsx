import type { ReactNode } from 'react'
import './empty-state.css'

/** Estado vacío con ícono, título, explicación y una acción opcional. */
export function EmptyState({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="empty-state">
    <span aria-hidden="true">{icon}</span>
    <h2>{title}</h2>
    {children && <p>{children}</p>}
    {action}
  </div>
}
