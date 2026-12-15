import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sectionViews } from '../src/components/admin/metricsModel.ts'

const metric = (id, topic, views, extra = {}) => ({ id, topic, views, status: 'publicado', demo: false, ...extra })

test('portal section views count each publication once in its primary section', () => {
  const metrics = [
    metric('a', 'Gestión', 6), metric('b', 'Liderazgo y equipos', 4), metric('c', 'Liderazgo y equipos', 3),
    metric('d', 'Innovación pública', 2), metric('e', 'Tema viejo', 1), metric('f', 'Gestión', 5, { status: 'archivado' }),
    metric('g', 'Gestión', 900, { demo: true }),
  ]
  const items = [
    { id: 'a', topic: 'Gestión', tags: ['Innovación'], section: 'caja-de-herramientas' },
    { id: 'b', topic: 'Liderazgo y equipos', section: 'caja-de-herramientas' },
    { id: 'c', topic: 'Liderazgo y equipos', section: 'comparti-con-la-red' },
  ]
  const result = sectionViews(metrics, items)
  assert.deepEqual(result.map(section => [section.title, section.views, section.published]), [
    ['Gestión', 11, 1], ['Liderazgo y equipos', 4, 1], ['Intercambio', 4, 2], ['Innovación', 2, 1],
    ['Comunicación', 0, 0], ['Bienestar y desarrollo', 0, 0],
  ])
  assert.equal(result.reduce((sum, section) => sum + section.views, 0), 21)
})
