import { norm } from '../../utils/format.ts'
import type { Person } from '../../types/index.ts'

export type DirectoryUnit = { personId: string; ministry: string; path: string; unit: string }
export type Organization = { ministry: string; secretariat: string; directorate: string; unit: string }

const ABBREVIATIONS: [RegExp, string][] = [
  [/^SECR\s+/i, 'Secretaría '],
  [/^SS\s+/i, 'Subsecretaría '],
  [/^DGA?\s+/i, 'Dirección General '],
  [/^SGO\s+/i, 'Subgerencia Operativa '],
  [/^GO\s+/i, 'Gerencia Operativa '],
  [/^Dir\.\s*/i, 'Dirección '],
]

/** Expande las siglas de Dotación: "SS Familia" → "Subsecretaría Familia". */
export function expandUnitName(segment: string): string {
  const text = segment.replace(/\s+/g, ' ').trim()
  for (const [pattern, replacement] of ABBREVIATIONS) if (pattern.test(text)) return text.replace(pattern, replacement)
  return text
}

// Nombres de la fuente que en el Directorio ya se conocen de otra forma.
const MINISTRY_ALIASES: Record<string, string> = { 'jefe de gobierno': 'Jefatura de Gobierno' }

const isSecretariat = (segment: string) => /^(SECR|SS)\s/i.test(segment)
const isDirectorate = (segment: string) => /^DGA?\s/i.test(segment)
const isManagement = (segment: string) => /^S?GO\s/i.test(segment)

/**
 * Convierte la ruta de Dotación ("\Ministerio\SS ...\DG ...\GO ...") en los tres niveles del Directorio.
 * Secretaría: la (sub)secretaría más cercana a la persona. Dirección: la primera DG debajo de ella;
 * si no hay, la unidad que contiene a la gerencia (por ejemplo, una Comuna o un Hospital).
 */
export function parseDotacionPath(unit: Pick<DirectoryUnit, 'ministry' | 'path' | 'unit'>): Organization {
  const segments = unit.path.split('\\').map(segment => segment.trim()).filter(Boolean)
  const ministry = (unit.ministry || segments[0] || '').trim()
  const rest = segments.slice(1)
  const secretariatIndex = rest.reduce((found, segment, index) => isSecretariat(segment) ? index : found, -1)
  const below = rest.slice(secretariatIndex + 1)
  const own = (unit.unit || segments.at(-1) || '').trim()
  const containers = below.slice(0, -1).filter(segment => !isManagement(segment) && !/^Comunas$/i.test(segment))
  const directorate = below.find(isDirectorate) ?? containers.at(-1) ?? (isDirectorate(own) ? own : '')
  return {
    ministry: MINISTRY_ALIASES[norm(ministry)] ?? expandUnitName(ministry),
    secretariat: secretariatIndex >= 0 ? expandUnitName(rest[secretariatIndex]) : '',
    directorate: directorate ? expandUnitName(directorate) : '',
    unit: own && own !== directorate && own !== rest[secretariatIndex] ? expandUnitName(own) : '',
  }
}

const accents = (value: string) => (value.normalize('NFD').match(/[̀-ͯ]/g) ?? []).length

/**
 * Elige una sola forma de escribir cada valor: si Dotación usa ese nombre se toma el de Dotación;
 * si no, la variante más usada (y ante empate, la que tiene tildes).
 */
export function canonicalLabels(values: string[], preferred: string[] = []): Map<string, string> {
  const counts = new Map<string, Map<string, number>>()
  for (const raw of values) {
    const value = raw.replace(/\s+/g, ' ').trim()
    if (!value) continue
    const key = norm(value)
    const variants = counts.get(key) ?? new Map<string, number>()
    variants.set(value, (variants.get(value) ?? 0) + 1)
    counts.set(key, variants)
  }
  const official = new Map(preferred.filter(Boolean).map(value => [norm(value), value]))
  const result = new Map<string, string>()
  for (const [key, variants] of counts) {
    const best = official.get(key) ?? [...variants].sort(([a, countA], [b, countB]) => countB - countA || accents(b) - accents(a) || a.localeCompare(b, 'es'))[0][0]
    result.set(key, best)
  }
  for (const [key, value] of official) if (!result.has(key)) result.set(key, value)
  return result
}

/**
 * Aplica la dependencia de Dotación a cada integrante. Lo cargado a mano queda en `manualOrg`
 * para el editor y solo se muestra (unificado) cuando la persona no figura en Dotación.
 */
export function applyOrganization(people: Person[], units: DirectoryUnit[]): Person[] {
  const official = new Map(units.map(unit => [unit.personId, parseDotacionPath(unit)]))
  const fromSource = [...official.values()]
  const labels = {
    ministry: canonicalLabels(people.map(person => person.ministry), fromSource.map(org => org.ministry)),
    secretariat: canonicalLabels(people.map(person => person.secretariat), fromSource.map(org => org.secretariat)),
    directorate: canonicalLabels(people.map(person => person.directorate), fromSource.map(org => org.directorate)),
  }
  const clean = (field: keyof typeof labels, value: string) => labels[field].get(norm(value.replace(/\s+/g, ' ').trim())) ?? value.trim()
  return people.map(person => {
    const manualOrg = { ministry: person.ministry, secretariat: person.secretariat, directorate: person.directorate }
    const org = official.get(person.id)
    if (org) return { ...person, ...org, ministry: org.ministry || clean('ministry', person.ministry), manualOrg, orgSource: 'dotacion' as const }
    return { ...person, ministry: clean('ministry', person.ministry), secretariat: clean('secretariat', person.secretariat), directorate: clean('directorate', person.directorate), unit: '', manualOrg, orgSource: 'manual' as const }
  })
}
