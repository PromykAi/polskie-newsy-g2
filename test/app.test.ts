import assert from 'node:assert/strict'
import test from 'node:test'
import { getTextWidth } from '@evenrealities/pretext'
import { parseNews } from '../src/feed.ts'
import { articleText, BODY_LINES, bytes, cut, drawRows, layRows, MAX_BYTES, when } from '../src/layout.ts'

const long = 'Zażółć gęślą jaźń '.repeat(12).trim()

test('every list screen fits the display and the byte limit', () => {
  const rows = layRows([...Array(30).keys()].map((i) => `12:0${i % 10} ${long.slice(0, 20 + i * 6)}`))
  assert.deepEqual(rows.pages.flat(), [...Array(30).keys()])
  for (let i = 0; i < 30; i++) {
    const body = drawRows(rows, i)
    const lines = body.split('\n')
    assert.ok(lines.length <= BODY_LINES && bytes(body) <= MAX_BYTES)
    assert.ok(lines.every((l) => getTextWidth(l) <= 576))
    assert.equal(body.split('▶').length, 2)
  }
})

test('long articles are cut by bytes, not letters', () => {
  const text = articleText({ title: long, summary: long.repeat(9), published: '', link: '', source: 'TVN24' }, '1/2')
  assert.ok(bytes(text) <= MAX_BYTES && text.endsWith('…'))
  assert.equal(cut('ąą', 4), 'ąą')
})

test('news: "all" comes first, newest first; junk is refused', () => {
  const item = (title: string, published: string) => ({ title, published })
  const n = parseNews({ sources: [
    { id: 'a', name: 'A', items: [item('1', '2026-12-22T10:00:00.000Z'), {}] },
    { id: 'b', name: 'B', items: [item('2', '2026-12-22T11:00:00.000Z'), item('3', '')] },
  ] })!
  assert.deepEqual(n.channels.map((c) => c.items.map((i) => i.title).join('')), ['213', '1', '23'])
  assert.equal(parseNews({ sources: [] }), null)
  assert.equal(parseNews(null), null)
})

test('time shows the day only for other days', () => {
  const now = new Date(2026, 11, 22, 21, 0)
  assert.equal(when(new Date(2026, 11, 22, 9, 5).toISOString(), now), '09:05')
  assert.equal(when(new Date(2026, 11, 21, 9, 5).toISOString(), now), '21.12 09:05')
  assert.equal(when(''), '')
})
