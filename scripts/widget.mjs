// Ready-made texts for the Dashboard widget, which can only place strings, not compute them.

const MAX_BYTES = 512
const ZONE = 'Europe/Warsaw'
const time = new Intl.DateTimeFormat('pl-PL', { timeZone: ZONE, hour: '2-digit', minute: '2-digit' })
const day = new Intl.DateTimeFormat('pl-PL', { timeZone: ZONE, day: '2-digit', month: '2-digit' })

function clip(s) {
  const size = (t) => new TextEncoder().encode(t).length
  if (size(s) <= MAX_BYTES) return s
  const chars = Array.from(s)
  while (size(chars.join('')) > MAX_BYTES - 3) chars.pop()
  return chars.join('') + '…'
}

export function widgetData(sources, now) {
  const today = day.format(new Date(now))
  const line = (source, item) => {
    if (!item) return ''
    const d = item.published && new Date(item.published)
    const when = d ? (day.format(d) === today ? time : day).format(d) : ''
    return clip([source.name, when, item.title].filter(Boolean).join(' '))
  }
  const newest = sources.map((s) => ({
    source: s,
    items: [...s.items].sort((a, b) => b.published.localeCompare(a.published)),
  }))
  const top = newest.map(({ source, items }) => line(source, items[0]))
  // One headline per site, and a second one from the first site (TVN24), which publishes most.
  const second = newest[0] ? line(newest[0].source, newest[0].items[1]) : ''
  const card = top.filter(Boolean)
  const wide = [top[0], second, ...top.slice(1)].filter(Boolean)
  const slot = (list, i) => list[i] ?? ''
  return {
    header: `Polskie newsy  ${time.format(new Date(now))}`,
    card1: slot(card, 0), card2: slot(card, 1), card3: slot(card, 2),
    wide1: slot(wide, 0), wide2: slot(wide, 1), wide3: slot(wide, 2), wide4: slot(wide, 3),
  }
}
