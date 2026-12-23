import assert from 'node:assert/strict'
import test from 'node:test'
import worker from '../worker/index.mjs'
import { mergeItems, nextWidget } from '../worker/news.mjs'

const START = Date.parse('2026-12-22T12:00:00Z')
const STEP = 300000
const art = (n, min) => ({ title: `T${n}`, summary: '', link: `l${n}`, published: new Date(START + min * 60000).toISOString() })
const titles = (w) => [w.card1, w.wide2].map((s) => s.split(' ').at(-1))

test('five-minute changes: no repeats until all were shown, breaking news goes first', () => {
  const source = { name: 'TVN24', items: [1, 2, 3, 4, 5, 6].map((n) => art(n, -n)) }
  const state = { shown: {}, sources: [source] }
  assert.deepEqual(titles(nextWidget(state, START)), ['T1', 'T2'])
  source.items = mergeItems(source.items, [art(9, 4)], 7)
  assert.deepEqual(titles(nextWidget(state, START + STEP)), ['T9', 'T3'])
  assert.deepEqual(titles(nextWidget(state, START + 2 * STEP)), ['T4', 'T5'])
  assert.deepEqual(titles(nextWidget(state, START + 3 * STEP)), ['T6', 'T2'])
  source.items = source.items.filter((i) => i.link !== 'l1')
  nextWidget(state, START + 4 * STEP)
  assert.ok(!('l1' in state.shown))
})

test('service: uses the copy or keeps running when a site fails, and serves the app and the widget', async (t) => {
  const store = new Map()
  const env = { NEWS: { get: async (k) => JSON.parse(store.get(k) ?? 'null'), put: async (k, v) => void store.set(k, v) } }
  const ask = (path) => worker.fetch(new Request('https://x.dev' + path), env)
  assert.equal((await ask('/robots.txt')).status, 404)
  t.mock.timers.enable({ apis: ['Date'], now: START })
  t.mock.method(console, 'error', () => {})
  t.mock.method(globalThis, 'fetch', async (url) =>
    String(url).includes('tvn24')
      ? new Response('<item><title>Nowe</title><link>https://t/1</link><pubDate>Tue, 22 Dec 2026 11:00:00 GMT</pubDate></item>')
      : String(url).includes('githubusercontent')
        ? Response.json({ sources: [{ id: 'globenergia', fetchedAt: '2026-12-22T11:30:00.000Z', items: [art(7, -90)] }] })
        : new Response('', { status: 403 }))
  // The first request fills the empty store; later ones only after the schedule stopped.
  const at = async () => (await (await ask('/')).json()).generatedAt
  assert.equal(await at(), new Date(START).toISOString())
  await worker.scheduled({ scheduledTime: START + STEP }, env)
  t.mock.timers.setTime(START + STEP + 60000)
  assert.equal(await at(), new Date(START + STEP).toISOString())
  t.mock.timers.setTime(START + 3 * STEP)
  assert.equal(await at(), new Date(START + 3 * STEP).toISOString())
  const res = await ask('/widget.json')
  assert.equal(res.headers.get('access-control-allow-origin'), '*')
  assert.equal((await res.json()).card1, 'TVN24 12:00 Nowe')
  assert.deepEqual((await (await ask('/')).json()).sources.map((s) => [s.articles, s.error]), [[1, ''], [1, 'HTTP 403'], [0, 'HTTP 403']])
})
