// Collects the newest articles into one JSON file for the glasses app, and writes
// widget.json for the Dashboard widget next to it.
// Usage: node scripts/build-feed.mjs [file]
// If the file already exists, it fills in for a site that cannot be read now.

import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { widgetData } from './widget.mjs'
import { parseArticleMeta, parseGramwzielone, parseRss } from './parse.mjs'

const PER_SOURCE = 20
const run = promisify(execFile)
const out = process.argv[2] ?? 'public/feed.json'

let previous = null
try {
  if (existsSync(out)) previous = JSON.parse(readFileSync(out, 'utf8'))
} catch (err) {
  console.warn('previous file ignored:', err.message)
}
const before = (id) => previous?.sources?.find((s) => s.id === id)

// curl, because TVN24 answers 403 to the headers that Node's fetch always adds.
async function get(url) {
  const { stdout } = await run(
    'curl',
    ['-sSfL', '--compressed', '--max-time', '20', '--retry', '2', '-A', 'polskie-newsy-g2/1.0 (personal news reader)', '--', url],
    { maxBuffer: 20 * 1024 * 1024 },
  )
  return stdout
}

async function gramwzielone() {
  const items = parseGramwzielone(await get('https://www.gramwzielone.pl/')).slice(0, PER_SOURCE)
  const known = new Map((before('gramwzielone')?.items ?? []).filter((i) => i.published).map((i) => [i.link, i]))
  const result = []
  // One at a time, and only articles not seen before.
  for (const item of items) {
    const old = known.get(item.link)
    if (old) {
      result.push({ ...item, summary: old.summary, published: old.published })
      continue
    }
    try {
      const meta = parseArticleMeta(await get(item.link))
      result.push({ ...item, summary: meta.summary || item.summary, published: meta.published })
    } catch (err) {
      console.warn('article details skipped:', err.message)
      result.push(item)
    }
  }
  return result
}

const SOURCES = [
  { id: 'tvn24', name: 'TVN24', load: async () => parseRss(await get('https://tvn24.pl/najnowsze.xml')) },
  { id: 'globenergia', name: 'GLOBEnergia', load: async () => parseRss(await get('https://globenergia.pl/feed/')) },
  { id: 'gramwzielone', name: 'Gramwzielone', load: gramwzielone },
]

const now = new Date().toISOString()
let fresh = 0
const sources = await Promise.all(
  SOURCES.map(async ({ id, name, load }) => {
    try {
      const items = (await load()).slice(0, PER_SOURCE)
      if (!items.length) throw new Error('no articles found')
      fresh++
      console.log(`${name}: ${items.length}`)
      return { id, name, fetchedAt: now, items }
    } catch (err) {
      const old = before(id)
      console.error(`::warning::${name}: ${err.message}; keeping ${old?.items?.length ?? 0} earlier articles`)
      return { id, name, fetchedAt: old?.fetchedAt ?? '', items: old?.items ?? [] }
    }
  }),
)
if (!fresh) {
  console.error('No site could be read; nothing written.')
  process.exit(1)
}
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify({ schema: 1, generatedAt: now, sources }) + '\n')
writeFileSync(join(dirname(out), 'widget.json'), JSON.stringify(widgetData(sources, now)) + '\n')
