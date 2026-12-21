import assert from 'node:assert/strict'
import { test } from 'node:test'
import { constellation, seeded, wrapText } from './diploma.ts'

const measure = (s: string) => s.length * 10

test('wrapText va a capo senza superare la larghezza', () => {
  const lines = wrapText('Fotografia notturna con il telefono', 150, measure)
  assert.ok(lines.length > 1)
  assert.ok(lines.every((l) => measure(l) <= 150))
  assert.equal(lines.join(' '), 'Fotografia notturna con il telefono')
})

test('wrapText spezza una parola troppo lunga', () => {
  const lines = wrapText('Elettroencefalografia', 100, measure)
  assert.ok(lines.length > 1)
  assert.ok(lines.every((l) => measure(l) <= 100))
  assert.equal(lines.join(''), 'Elettroencefalografia')
})

test('seeded e constellation sono deterministici', () => {
  assert.equal(seeded('java')(), seeded('java')())
  assert.deepEqual(constellation('java', 6), constellation('java', 6))
  const pts = constellation('java', 6)
  assert.equal(pts.length, 6)
  assert.ok(pts.every((p) => p.x >= 0.22 && p.x <= 0.78 && p.y >= 0 && p.y <= 1))
  assert.equal(constellation('x', 1)[0].y, 0.5)
})
