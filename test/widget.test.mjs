import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { widgetData } from '../scripts/widget.mjs'

const NOW = '2026-12-22T20:51:57.000Z'
const art = (title, published) => ({ title, published })
const data = widgetData([
  { name: 'TVN24', items: [art('stary', '2026-12-22T10:00:00.000Z'), art('nowy', '2026-12-22T20:31:00.000Z')] },
  { name: 'GLOBEnergia', items: [] },
  { name: 'Gramwzielone', items: [art('ż'.repeat(600), '2026-12-21T10:00:00.000Z')] },
], NOW)

test('newest headline per site, Warsaw time, empty site skipped', () => {
  assert.equal(data.header, 'Polskie newsy  21:51')
  assert.equal(data.card1, 'TVN24 21:31 nowy')
  assert.equal(data.wide2, 'TVN24 11:00 stary')
  assert.match(data.card2, /^Gramwzielone 21\.12 ż+…$/)
  assert.equal(data.card3, '')
  assert.ok(Object.values(data).every((v) => Buffer.byteLength(v) <= 512))
})

test('layout stays in bounds and matches the manifest and the data', () => {
  const read = (f) => JSON.parse(readFileSync(new URL(`../public/widget/${f}.json`, import.meta.url)))
  const layout = read('layout')
  const manifest = read('manifest')
  const used = new Set()
  for (const [view, width] of [['card', 352], ['expanded', 576]]) {
    const boxes = layout[view].textObject
    assert.equal(boxes.length, layout[view].containerTotalNum)
    let bottom = 0
    for (const b of boxes) {
      assert.ok(b.xPosition + b.width <= width && b.yPosition >= bottom && b.height % 28 === 0)
      assert.ok(Buffer.byteLength(b.content) <= 32)
      bottom = b.yPosition + b.height
      used.add(b.containerName)
    }
    assert.ok(bottom <= 288)
  }
  assert.deepEqual([...used].sort(), Object.keys(data).sort())
  assert.deepEqual(Object.keys(manifest.bindings).sort(), Object.keys(data).sort())
  assert.deepEqual(Object.keys(manifest.data.responseMap).sort(), Object.keys(data).sort())
})
