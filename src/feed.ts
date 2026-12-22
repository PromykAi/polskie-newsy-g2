export type Article = { title: string; summary: string; published: string; link: string; source: string }
export type Channel = { id: string; name: string; items: Article[] }
export type News = { generatedAt: string; channels: Channel[] }

const ALL_LIMIT = 30
const TIMEOUT_MS = 12000

const newestFirst = (a: Article, b: Article) => b.published.localeCompare(a.published)
const text = (v: unknown) => (typeof v === 'string' ? v : '')

/** Validates the JSON file and puts an "all" channel, newest first, before the sites. */
export function parseNews(raw: any): News | null {
  if (!raw || !Array.isArray(raw.sources)) return null
  const channels: Channel[] = raw.sources.map((s: any) => ({
    id: text(s?.id),
    name: text(s?.name),
    items: (Array.isArray(s?.items) ? s.items : [])
      .filter((i: any) => text(i?.title))
      .map((i: any) => ({
        title: i.title, summary: text(i.summary), published: text(i.published), link: text(i.link), source: text(s.name),
      }))
      .sort(newestFirst),
  }))
  const all = channels
    .flatMap((c) => c.items)
    .sort(newestFirst)
    .slice(0, ALL_LIMIT)
  if (!all.length) return null
  return { generatedAt: text(raw.generatedAt), channels: [{ id: 'all', name: 'Wszystkie', items: all }, ...channels] }
}

export async function download(url: string): Promise<{ raw: string; news: News }> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, { signal: abort.signal, cache: 'no-store' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const raw = await res.text()
    const news = parseNews(JSON.parse(raw))
    if (!news) throw new Error('zły format danych')
    return { raw, news }
  } finally {
    clearTimeout(timer)
  }
}
