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

/** chosen: [{ source, items }], one entry per site; the first site gives two headlines. */
export function widgetTexts(chosen, now) {
  const today = day.format(new Date(now))
  const line = (source, item) => {
    if (!item) return ''
    const d = item.published && new Date(item.published)
    const when = d ? (day.format(d) === today ? time : day).format(d) : ''
    return clip([source.name, when, item.title].filter(Boolean).join(' '))
  }
  const card = chosen.map(({ source, items }) => line(source, items[0])).filter(Boolean)
  const wide = chosen.flatMap(({ source, items }) => items.map((i) => line(source, i))).filter(Boolean)
  const slot = (list, i) => list[i] ?? ''
  return {
    header: `Polskie newsy  ${time.format(new Date(now))}`,
    card1: slot(card, 0), card2: slot(card, 1), card3: slot(card, 2),
    wide1: slot(wide, 0), wide2: slot(wide, 1), wide3: slot(wide, 2), wide4: slot(wide, 3),
  }
}

/** The newest headlines: two from the first site (TVN24), which publishes most, and one from each other. */
export function widgetData(sources, now) {
  return widgetTexts(
    sources.map((source, i) => ({
      source,
      items: [...source.items].sort((a, b) => b.published.localeCompare(a.published)).slice(0, i === 0 ? 2 : 1),
    })),
    now,
  )
}
