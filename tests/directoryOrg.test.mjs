import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyOrganization, canonicalLabels, expandUnitName, parseDotacionPath } from '../src/components/directory/directoryOrg.ts'

test('expande las siglas de Dotación', () => {
  assert.equal(expandUnitName('SS Familia y Comunidad'), 'Subsecretaría Familia y Comunidad')
  assert.equal(expandUnitName('SECR General'), 'Secretaría General')
  assert.equal(expandUnitName('DG  Relaciones Institucionales'), 'Dirección General Relaciones Institucionales')
  assert.equal(expandUnitName('GO Gestión Comunal'), 'Gerencia Operativa Gestión Comunal')
  assert.equal(expandUnitName('SGO Compras'), 'Subgerencia Operativa Compras')
  assert.equal(expandUnitName('Agencia de Bienes'), 'Agencia de Bienes')
})

test('ministerio, subsecretaría y gerencia sin dirección general', () => {
  assert.deepEqual(parseDotacionPath({ ministry: 'Ministerio de Desarrollo Humano y Hábitat', unit: 'GO Promoción Social', path: '\\Ministerio de Desarrollo Humano y Hábitat\\SS Familia y Comunidad\\GO Promoción Social' }), {
    ministry: 'Ministerio de Desarrollo Humano y Hábitat', secretariat: 'Subsecretaría Familia y Comunidad', directorate: '', unit: 'Gerencia Operativa Promoción Social',
  })
})

test('toma la subsecretaría más cercana y la primera dirección general', () => {
  assert.deepEqual(parseDotacionPath({ ministry: 'Jefe de Gobierno', unit: 'GO Programas', path: '\\Jefe de Gobierno\\SECR General\\SS Relaciones Institucionales\\DG Relaciones Institucionales\\GO Programas' }), {
    ministry: 'Jefatura de Gobierno', secretariat: 'Subsecretaría Relaciones Institucionales', directorate: 'Dirección General Relaciones Institucionales', unit: 'Gerencia Operativa Programas',
  })
})

test('una comuna ocupa el lugar de la dirección', () => {
  const org = parseDotacionPath({ ministry: 'Jefe de Gobierno', unit: 'GO Gestión Comunal', path: '\\Jefe de Gobierno\\SECR Gobierno y Vínculo Ciudadano\\Comunas\\Comuna Nro. 9\\GO Gestión Comunal' })
  assert.equal(org.secretariat, 'Secretaría Gobierno y Vínculo Ciudadano')
  assert.equal(org.directorate, 'Comuna Nro. 9')
})

test('quien encabeza una dirección general no repite la unidad', () => {
  const org = parseDotacionPath({ ministry: 'Ministerio de Educación', unit: 'DG Planeamiento', path: '\\Ministerio de Educación\\SS Gestión\\DG Planeamiento' })
  assert.equal(org.directorate, 'Dirección General Planeamiento')
  assert.equal(org.unit, '')
})

test('unifica variantes por tildes y mayúsculas', () => {
  const labels = canonicalLabels(['Ministerio de Educacion', 'Ministerio de Educación', 'ministerio de educación', 'Ministerio de Educación'])
  assert.equal(labels.size, 1)
  assert.equal([...labels.values()][0], 'Ministerio de Educación')
  assert.equal([...canonicalLabels(['Ministerio de Educacion'], ['Ministerio de Educación']).values()][0], 'Ministerio de Educación')
})

const person = (id, ministry, secretariat = '', directorate = '') => ({ id, name: id, givenName: id, familyName: id, role: '', ministry, secretariat, directorate, email: '', phone: '', topics: [], advisoryTopicsRaw: '', bio: '', avatar: 0, newsletterIds: [] })

test('aplica Dotación y conserva lo cargado a mano para el editor', () => {
  const [inSource, manual] = applyOrganization(
    [person('a', 'Min. Educacion', 'algo'), person('b', 'Ministerio de Educacion')],
    [{ personId: 'a', ministry: 'Ministerio de Educación', path: '\\Ministerio de Educación\\SS Gestión\\DG Planeamiento\\GO Datos', unit: 'GO Datos' }],
  )
  assert.equal(inSource.ministry, 'Ministerio de Educación')
  assert.equal(inSource.secretariat, 'Subsecretaría Gestión')
  assert.equal(inSource.orgSource, 'dotacion')
  assert.deepEqual(inSource.manualOrg, { ministry: 'Min. Educacion', secretariat: 'algo', directorate: '' })
  assert.equal(manual.ministry, 'Ministerio de Educación', 'la carga manual se unifica con el nombre oficial')
  assert.equal(manual.orgSource, 'manual')
})

test('los filtros ofrecen solo nombres oficiales de Dotación', async () => {
  const { directoryOptions } = await import('../src/components/directory/directoryModel.ts')
  const people = applyOrganization(
    [person('a', 'x'), person('b', 'Otro'), person('c', 'Cuenta de prueba'), person('d', 'Ministerio de Salud')],
    [
      { personId: 'a', ministry: 'Ministerio de Salud', path: '\\Ministerio de Salud\\SS Atención\\DG Hospitales\\GO Guardia', unit: 'GO Guardia' },
    ],
  )
  const options = directoryOptions(people, { ministry: '', secretariat: '', directorate: '', state: '' })
  assert.deepEqual(options.ministries, ['Ministerio de Salud'])
  assert.deepEqual(options.secretariats, ['Subsecretaría Atención'])
  assert.equal(people.length, 4, 'nadie desaparece del listado')
})
