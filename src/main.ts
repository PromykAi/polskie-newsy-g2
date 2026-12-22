import { waitForEvenAppBridge, type EvenAppBridge } from '@evenrealities/even_hub_sdk'
import { FEED_URL } from './config.ts'
import { download, parseNews, type Channel, type News } from './feed.ts'
import { Glasses, type Gesture } from './glasses.ts'
import { articleText, drawRows, header, layRows, pageOf, when, type Rows } from './layout.ts'
import { renderPhone } from './phone.ts'

const CACHE_KEY = 'newsy.v1'
const REFRESH_MS = 15 * 60 * 1000
const SWIPE_GUARD_MS = 600
const TAP_GUARD_MS = 350

const url = import.meta.env.DEV ? '/feed.json' : FEED_URL

let bridge: EvenAppBridge | null = null
let glasses: Glasses | null = null
let news: News | null = null
let error = ''
let loading = false
let checkedAt = 0
let tappedAt = 0

let screen: 'menu' | 'list' | 'article' = 'menu'
let channelIndex = 0
let articleIndex = 0
let rows: Rows = { lines: [], pages: [] }
/** What the glasses list was built from, so that a refresh never swaps the article under the reader. */
let open: Channel | null = null

const status = () => (error ? 'offline ' : '') + when(news?.generatedAt ?? '')

function draw(): void {
  drawPhone()
  if (!glasses) return
  if (!news) {
    const body = loading ? 'Pobieram artykuły…' : `Nie udało się pobrać artykułów.\n${error}\n\nDotknij, aby spróbować ponownie.`
    glasses.show('message', { body: `Polskie newsy\n\n${body}` })
  } else if (screen === 'menu') {
    glasses.show('rows', { header: header('Polskie newsy', status()), body: drawRows(rows, channelIndex) })
  } else if (screen === 'list' && open) {
    const right = `${pageOf(rows, articleIndex) + 1}/${rows.pages.length}`
    glasses.show('rows', { header: header(`${open.name}  ${status()}`, right), body: drawRows(rows, articleIndex) })
  } else if (open) {
    const position = `${articleIndex + 1}/${open.items.length}`
    glasses.show(`article ${open.id} ${articleIndex}`, { body: articleText(open.items[articleIndex], position) })
  }
}

function drawPhone(): void {
  renderPhone({
    news, error, loading, channel: channelIndex,
    // The same list as on the glasses, so that a tapped position means the same article.
    items: (screen === 'menu' ? news?.channels[channelIndex] : open)?.items ?? [],
    onRefresh: () => void refresh(),
    onChannel: (i) => showList(i),
    onArticle: (i) => {
      if (screen === 'menu') showList(channelIndex)
      showArticle(i)
    },
  })
}

function showMenu(): void {
  screen = 'menu'
  rows = layRows((news?.channels ?? []).map((c) => `${c.name} (${c.items.length})`))
  draw()
}

function showList(channel: number, article = 0): void {
  if (!news) return
  // Coming back from an article keeps the list that it was opened from.
  if (screen !== 'article' || !open || channel !== channelIndex) open = news.channels[channel]
  channelIndex = channel
  articleIndex = article
  screen = 'list'
  rows = layRows(open.items.length ? open.items.map((a) => `${when(a.published)} ${a.title}`.trim()) : ['Brak artykułów'])
  draw()
}

function showArticle(i: number): void {
  if (!open?.items[i]) return
  articleIndex = i
  screen = 'article'
  draw()
}

function onGesture(g: Gesture): void {
  if (g === 'exit') return
  if (g === 'wake') {
    if (Date.now() - checkedAt > REFRESH_MS) void refresh()
    return
  }
  if (g === 'tap' || g === 'double') {
    if (g === 'tap' && Date.now() - tappedAt < TAP_GUARD_MS) return
    tappedAt = Date.now()
  }
  if (!news) {
    if (g === 'tap') void refresh()
    if (g === 'double') void bridge?.shutDownPageContainer(1)
    return
  }
  const step = g === 'down' ? 1 : g === 'up' ? -1 : 0

  if (screen === 'menu') {
    if (g === 'double') void bridge?.shutDownPageContainer(1)
    else if (g === 'tap') showList(channelIndex)
    else {
      channelIndex = Math.min(news.channels.length - 1, Math.max(0, channelIndex + step))
      draw()
    }
  } else if (screen === 'list') {
    if (g === 'double') showMenu()
    else if (g === 'tap') showArticle(articleIndex)
    else if (open?.items[articleIndex + step]) {
      articleIndex += step
      draw()
    }
  } else if (step) {
    // The firmware scrolls long text itself and reports a swipe only at its end.
    if (Date.now() - (glasses?.changedAt ?? 0) > SWIPE_GUARD_MS) showArticle(articleIndex + step)
  } else {
    showList(channelIndex, articleIndex)
  }
}

async function refresh(): Promise<void> {
  if (loading) return
  loading = true
  draw()
  try {
    const result = await download(url)
    news = result.news
    error = ''
    checkedAt = Date.now()
    void bridge?.setLocalStorage(CACHE_KEY, result.raw)
  } catch (err) {
    error = err instanceof Error ? (err.name === 'AbortError' ? 'Przekroczono czas.' : err.message) : String(err)
    console.warn('[newsy] download failed:', error)
  }
  loading = false
  if (screen === 'menu') showMenu()
  else if (screen === 'list' && !error) {
    // The cursor stays on the same article, wherever it is in the new list.
    const link = open?.items[articleIndex]?.link
    const at = news?.channels[channelIndex].items.findIndex((a) => a.link === link) ?? -1
    showList(channelIndex, Math.max(0, at))
  } else draw() // An open article is left alone.
}

async function start(): Promise<void> {
  drawPhone()
  bridge = await waitForEvenAppBridge()
  glasses = new Glasses(bridge)
  glasses.onGesture(onGesture)
  try {
    const saved = await bridge.getLocalStorage(CACHE_KEY)
    if (saved) news = parseNews(JSON.parse(saved))
  } catch (err) {
    console.warn('[newsy] saved copy ignored', err)
  }
  if (news) showMenu()
  await refresh()
  setInterval(() => void refresh(), REFRESH_MS)
  console.log('[newsy] ready')
}

void start()
