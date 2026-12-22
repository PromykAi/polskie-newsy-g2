// Turns the three sites' own markup into plain { title, summary, published, link } items.

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—',
  bdquo: '„', rdquo: '”', ldquo: '“', rsquo: '’', lsquo: '‘', laquo: '«', raquo: '»', oacute: 'ó', Oacute: 'Ó',
  deg: '°', euro: '€', shy: '',
}

export function decode(s) {
  return s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, e) => {
    if (e[0] !== '#') return ENTITIES[e] ?? whole
    const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1))
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
  })
}

export function plain(html) {
  return decode(html.replace(/<[^>]*>/g, ' ')).replace(/[\s\u00a0]+/g, ' ').trim()
}

function tag(xml, name) {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`))
  if (!m) return ''
  const cdata = m[1].match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/)
  return cdata ? cdata[1] : decode(m[1])
}

export function isoDate(s) {
  const d = new Date(s)
  return s && !Number.isNaN(d.getTime()) ? d.toISOString() : ''
}

/** RSS 2.0, as served by TVN24 and GLOBEnergia. */
export function parseRss(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
    .map(([, item]) => ({
      title: plain(tag(item, 'title')),
      // WordPress closes each summary with "Artykuł … pochodzi z serwisu …".
      summary: plain(tag(item, 'description')).replace(/\s*Artykuł .{1,400} pochodzi z serwisu .{1,60}$/, ''),
      published: isoDate(tag(item, 'pubDate')),
      link: tag(item, 'link').trim(),
    }))
    .filter((i) => i.title && i.link)
}

/** Gramwzielone has no working feed, so its home page is read. Sponsored items are left out. */
export function parseGramwzielone(html) {
  const seen = new Set()
  const items = []
  for (const [, cls, body] of html.matchAll(/<article class="(article [^"]*)">([\s\S]*?)<\/article>/g)) {
    // The other blocks on the page are "most read" and older picks.
    if (!/type-archive|type-large/.test(cls) || body.includes('article--meta-ad')) continue
    const link = body.match(/href="(https:\/\/www\.gramwzielone\.pl\/[^"]+)"/)?.[1]
    const title = plain(body.match(/<h\d[^>]*>([\s\S]*?)<\/h\d>/)?.[1] ?? '')
    if (!link || !title || seen.has(link)) continue
    seen.add(link)
    items.push({ title, summary: plain(body.match(/article--lead">([\s\S]*?)<\/div>/)?.[1] ?? ''), published: '', link })
  }
  return items
}

/** Exact time and full lead, which the Gramwzielone home page does not carry. */
export function parseArticleMeta(html) {
  const meta = (p) => decode(html.match(new RegExp(`<meta (?:property|name)="${p}" content="([^"]*)"`))?.[1] ?? '').trim()
  return { summary: meta('og:description'), published: isoDate(meta('article:published_time')) }
}
