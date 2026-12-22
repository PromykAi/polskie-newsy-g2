import type { Article, News } from './feed.ts'
import { when } from './layout.ts'

type State = {
  news: News | null
  error: string
  loading: boolean
  channel: number
  items: Article[]
  onRefresh: () => void
  onChannel: (i: number) => void
  onArticle: (i: number) => void
}

function el<K extends keyof HTMLElementTagNameMap>(name: K, cls: string, text = '', onClick?: () => void) {
  const e = document.createElement(name)
  e.className = cls
  e.textContent = text
  if (onClick) e.addEventListener('click', onClick)
  return e
}

export function renderPhone(s: State): void {
  const root = document.querySelector('#app')!
  const top = el('header', 'top')
  const refresh = el('button', 'refresh', s.loading ? 'Pobieram…' : 'Odśwież', s.onRefresh)
  refresh.disabled = s.loading
  top.append(el('h1', '', 'Polskie newsy'), refresh)

  const info = s.error
    ? `Brak połączenia (${s.error}).${s.news ? ' Pokazuję zapisane artykuły.' : ''}`
    : s.news ? `Stan z ${when(s.news.generatedAt)}` : ''
  const tabs = el('nav', 'tabs')
  const list = el('ul', 'list')
  s.news?.channels.forEach((c, i) => {
    const tab = el('button', 'tab', c.name, () => s.onChannel(i))
    tab.setAttribute('aria-pressed', String(i === s.channel))
    tabs.append(tab)
  })
  s.items.forEach((a, i) => {
    const row = el('li', '')
    const button = el('button', 'article', '', () => s.onArticle(i))
    button.append(el('span', 'meta', `${a.source}  ${when(a.published)}`), el('span', 'title', a.title))
    row.append(button)
    list.append(row)
  })
  root.replaceChildren(top, el('p', 'info', info), tabs, list)
}
