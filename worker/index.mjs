// Cloudflare Worker: collects the news and changes the widget's headlines every five minutes.

import { parseArticleMeta, parseGramwzielone, parseRss } from '../scripts/parse.mjs'
import { KEEP, mergeItems, nextWidget } from './news.mjs'

const KEY = 'state'
/** The copy made by GitHub Actions, used when a site refuses this service. */
const BACKUP = 'https://raw.githubusercontent.com/PromykAi/polskie-newsy-g2/feed/feed.json'
/** Pages of new Gramwzielone articles read in one run, to stay within the free plan's processor time. */
const DETAILS_PER_RUN = 4
const HEAD_CHARS = 20000
/** The widget asks every 5 minutes, so with this limit it gets new headlines even without the schedule. */
const STALE_MS = 4.5 * 60 * 1000

async function get(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'polskie-newsy-g2/1.0 (personal news reader)' },
    signal: AbortSignal.timeout(4000),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.text()
}

async function gramwzielone(old) {
  const known = new Map(old.map((i) => [i.link, i]))
  const fresh = parseGramwzielone(await get('https://www.gramwzielone.pl/')).filter((i) => !known.has(i.link))
  const result = []
  for (const item of fresh.slice(0, DETAILS_PER_RUN)) {
    const meta = parseArticleMeta((await get(item.link)).slice(0, HEAD_CHARS))
    result.push({ ...item, summary: meta.summary || item.summary, published: meta.published || new Date().toISOString() })
  }
  return result
}

const SOURCES = [
  { id: 'tvn24', name: 'TVN24', load: async () => parseRss(await get('https://tvn24.pl/najnowsze.xml')) },
  { id: 'globenergia', name: 'GLOBEnergia', load: async () => parseRss(await get('https://globenergia.pl/feed/')) },
  { id: 'gramwzielone', name: 'Gramwzielone', load: gramwzielone },
]

const empty = () => ({
  generatedAt: '', run: 0, shown: {}, widget: null,
  sources: SOURCES.map(({ id, name }) => ({ id, name, fetchedAt: '', error: '', items: [] })),
})

async function fromBackup(source) {
  const copy = JSON.parse(await get(BACKUP)).sources.find((s) => s.id === source.id)
  if (!copy?.items.length || copy.fetchedAt <= source.fetchedAt) return
  source.items = mergeItems(source.items, copy.items, KEEP[source.id])
  source.fetchedAt = copy.fetchedAt
}

async function refresh(source, now) {
  try {
    const fresh = await SOURCES.find((s) => s.id === source.id).load(source.items)
    source.items = mergeItems(source.items, fresh, KEEP[source.id])
    source.fetchedAt = new Date(now).toISOString()
    source.error = ''
  } catch (err) {
    source.error = String(err?.message ?? err)
    console.error(source.name, source.error)
    await fromBackup(source).catch((e) => console.error('backup', e?.message))
  }
}

async function tick(env, now) {
  const state = (await env.NEWS.get(KEY, 'json')) ?? empty()
  // One site per run, so each is read every 15 minutes. Sites with no articles yet are read every time.
  const turn = state.run % state.sources.length
  await Promise.all(state.sources.filter((s, i) => i === turn || !s.items.length).map((s) => refresh(s, now)))
  state.run++
  state.generatedAt = new Date(now).toISOString()
  state.widget = nextWidget(state, now)
  await env.NEWS.put(KEY, JSON.stringify(state))
  return state
}

const json = (value, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    },
  })

export default {
  async scheduled(event, env) {
    await tick(env, event.scheduledTime)
  },

  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (!['/', '/feed.json', '/widget.json'].includes(pathname)) return json({ error: 'not found' }, 404)
    let state = await env.NEWS.get(KEY, 'json')
    // The app's own requests keep the news moving when the schedule does not run.
    if (!state || Date.now() - Date.parse(state.generatedAt) > STALE_MS) state = await tick(env, Date.now())
    const { generatedAt, sources, widget } = state
    if (pathname === '/widget.json') return json(widget)
    if (pathname === '/feed.json') return json({ schema: 1, generatedAt, sources })
    return json({ generatedAt, sources: sources.map(({ name, fetchedAt, error, items }) => ({ name, fetchedAt, error, articles: items.length })) })
  },
}
