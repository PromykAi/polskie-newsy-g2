import { getTextWidth } from '@evenrealities/pretext'
import type { Article } from './feed.ts'

// Lists are drawn as text rather than with the native list widget, whose rows
// hold only 63 bytes. Lines are measured with the glasses' own font.

export const BODY_LINES = 9
/** The host rejects text containers of 1000 bytes or more. */
export const MAX_BYTES = 999
const WIDTH = 570
const CURSOR = '▶ '
const space = getTextWidth(' ')
const blank = (px: number) => ' '.repeat(Math.ceil(px / space))
const INDENT = blank(getTextWidth(CURSOR))
const ROOM = WIDTH - getTextWidth(INDENT)
const MAX_ROW_LINES = 3

export const bytes = (s: string) => new TextEncoder().encode(s).length

export function cut(s: string, max = MAX_BYTES): string {
  if (bytes(s) <= max) return s
  const chars = Array.from(s)
  let used = 3 // the ellipsis
  let n = 0
  while (used + bytes(chars[n]) <= max) used += bytes(chars[n++])
  return chars.slice(0, n).join('').trimEnd() + '…'
}

export function wrap(s: string, width = ROOM): string[] {
  const lines = ['']
  for (const word of s.split(/\s+/)) {
    const last = lines[lines.length - 1]
    const joined = last ? `${last} ${word}` : word
    if (getTextWidth(joined) <= width) {
      lines[lines.length - 1] = joined
      continue
    }
    if (last) lines.push('')
    for (const ch of word) {
      if (getTextWidth(lines[lines.length - 1] + ch) > width) lines.push('')
      lines[lines.length - 1] += ch
    }
  }
  return lines
}

export type Rows = { lines: string[][]; pages: number[][] }

/** Wraps every row and groups whole rows into screens. */
export function layRows(labels: string[]): Rows {
  const lines = labels.map((l) => {
    const w = wrap(l)
    if (w.length <= MAX_ROW_LINES) return w
    const kept = w.slice(0, MAX_ROW_LINES)
    kept[MAX_ROW_LINES - 1] = kept[MAX_ROW_LINES - 1].replace(/\s*\S*$/, '') + '…'
    return kept
  })
  const pages: number[][] = []
  let used = Infinity
  lines.forEach((l, i) => {
    if (used + l.length > BODY_LINES) {
      pages.push([])
      used = 0
    }
    pages[pages.length - 1].push(i)
    used += l.length
  })
  return { lines, pages }
}

export const pageOf = (rows: Rows, i: number) => Math.max(0, rows.pages.findIndex((p) => p.includes(i)))

export function drawRows(rows: Rows, selected: number): string {
  const page = rows.pages[pageOf(rows, selected)] ?? []
  return page
    .flatMap((i) => rows.lines[i].map((l, n) => (i === selected && n === 0 ? CURSOR : INDENT) + l))
    .join('\n')
}

export function header(left: string, right: string): string {
  const gap = WIDTH - getTextWidth(left) - getTextWidth(right)
  return left + ' '.repeat(Math.max(1, Math.floor(gap / space))) + right
}

const two = (n: number) => String(n).padStart(2, '0')

/** "14:05" today, "21.12 14:05" on other days, in the phone's time zone. */
export function when(iso: string, now = new Date()): string {
  const d = new Date(iso)
  if (!iso || Number.isNaN(d.getTime())) return ''
  const time = `${two(d.getHours())}:${two(d.getMinutes())}`
  return d.toDateString() === now.toDateString() ? time : `${two(d.getDate())}.${two(d.getMonth() + 1)} ${time}`
}

export function articleText(a: Article, position: string): string {
  const top = [a.source, when(a.published), position].filter(Boolean).join('  ')
  return cut(`${top}\n${a.title}\n\n${a.summary || 'Brak zajawki.'}`)
}
