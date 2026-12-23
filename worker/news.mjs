// What the service does every five minutes, apart from the network and storage.

import { widgetTexts } from '../scripts/widget.mjs'

export const KEEP = { tvn24: 40, globenergia: 20, gramwzielone: 20 }

/** Puts the newest items first and keeps the earlier ones that the site no longer lists, up to the limit. */
export function mergeItems(old, fresh, limit) {
  const byLink = new Map([...old, ...fresh].map((i) => [i.link, i]))
  return [...byLink.values()].sort((a, b) => b.published.localeCompare(a.published)).slice(0, limit)
}

/** Articles never shown come first, newest first. When there are none, the one shown longest ago. */
export function pick(items, shown, count) {
  return [...items]
    .sort((a, b) => (shown[a.link] ?? 0) - (shown[b.link] ?? 0) || b.published.localeCompare(a.published))
    .slice(0, count)
}

/** Chooses the next headlines and remembers them in state.shown. */
export function nextWidget(state, now) {
  const chosen = state.sources.map((s, i) => ({ source: s, items: pick(s.items, state.shown, i === 0 ? 2 : 1) }))
  const links = new Set(state.sources.flatMap((s) => s.items.map((i) => i.link)))
  for (const link of Object.keys(state.shown)) if (!links.has(link)) delete state.shown[link]
  for (const { items } of chosen) {
    // The second one is seen only in the expanded view, so it returns before the first.
    items.forEach((item, i) => (state.shown[item.link] = now - i))
  }
  return widgetTexts(chosen, now)
}
