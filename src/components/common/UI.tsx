import { Children, Fragment, isValidElement, useId } from 'react'
import type { ButtonHTMLAttributes, ChangeEvent, ReactElement, ReactNode, SelectHTMLAttributes } from 'react'
import { Search } from 'lucide-react'
import { FilterDropdown } from './FilterDropdown'

export function Button({ children, variant = 'outline', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'outline' | 'primary' | 'yellow' | 'ghost' }) {
  return <button {...props} className={`btn btn-${variant} ${className}`}>{children}</button>
}

export function Surface({ children, className = '' }: { children: ReactNode, className?: string }) {
  return <section className={`surface ${className}`}>{children}</section>
}

export function Chip({ children, tone = 'blue' }: { children: ReactNode, tone?: 'blue' | 'mint' | 'purple' | 'green' | 'gray' | 'amber' }) {
  return <span className={`chip chip-${tone}`}>{children}</span>
}

export function SearchInput({ value, onChange, placeholder }: { value: string, onChange: (value: string) => void, placeholder: string }) {
  return <label className="search-input"><Search size={19} strokeWidth={1.9} /><input value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} /></label>
}

type SelectOption = { value: string; label: string }

function nodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(nodeText).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) return nodeText(node.props.children)
  return ''
}

// Lee las <option> declaradas como hijos (también dentro de fragmentos o listas).
function selectOptions(children: ReactNode): SelectOption[] {
  return Children.toArray(children).flatMap(child => {
    if (!isValidElement(child)) return []
    const element = child as ReactElement<{ value?: string | number; children?: ReactNode; disabled?: boolean }>
    if (element.type === Fragment) return selectOptions(element.props.children)
    if (element.type !== 'option' || element.props.disabled) return []
    const label = nodeText(element.props.children)
    return [{ value: String(element.props.value ?? label), label }]
  })
}

/**
 * Selector con el estilo de la Red. Conserva la API de <select> (hijos <option>,
 * value y onChange con event.target.value) pero abre un panel propio en vez del nativo.
 */
export function FilterSelect({ children, className = '', value, onChange, disabled, id, 'aria-label': ariaLabel, 'aria-describedby': describedBy }: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  const generatedId = useId()
  const options = selectOptions(children)
  const current = String(value ?? options[0]?.value ?? '')
  const change = (next: string) => onChange?.({ target: { value: next }, currentTarget: { value: next } } as unknown as ChangeEvent<HTMLSelectElement>)
  return <span className={`select-wrap select-wrap-custom ${className}`}>
    <FilterDropdown id={id ?? `select-${generatedId.replace(/:/g, '')}`} value={current} options={options} onChange={change}
      ariaLabel={ariaLabel} describedBy={describedBy} disabled={disabled} minWidth={200}
      highlight={current !== '' && current !== options[0]?.value} />
  </span>
}

export function PageHeading({ title, subtitle, actions }: { title: string, subtitle?: string, actions?: ReactNode }) {
  return <div className="page-heading"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{actions && <div className="page-actions">{actions}</div>}</div>
}

export function InfoFooter({ children }: { children: ReactNode }) {
  return <div className="info-footer"><span className="info-circle">i</span>{children}</div>
}
