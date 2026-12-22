import assert from 'node:assert/strict'
import test from 'node:test'
import { decode, parseArticleMeta, parseGramwzielone, parseRss } from '../scripts/parse.mjs'

test('RSS: entities, CDATA, date and the WordPress footer', () => {
  const [a, b] = parseRss(`<rss><item><title>Ojciec Yamala &amp;amp; syn</title><description>&quot;Tak&quot;</description>
    <link>https://x.pl/1</link><pubDate>Tue, 22 Dec 2026 20:22:27 GMT</pubDate></item>
    <item><title><![CDATA[Miedź]]></title><link>https://x.pl/2</link><pubDate>zła data</pubDate>
    <description><![CDATA[<p>Po tygodniach spadków&#8230;</p><p>Artykuł <a href="#">Miedź</a> pochodzi z serwisu <a href="#">GLOBENERGIA</a>.</p>]]></description></item></rss>`)
  assert.deepEqual(a, { title: 'Ojciec Yamala & syn', summary: '"Tak"', published: '2026-12-22T20:22:27.000Z', link: 'https://x.pl/1' })
  assert.equal(b.summary, 'Po tygodniach spadków…')
  assert.equal(b.published, '')
})

test('Gramwzielone: skips sponsored, side blocks and duplicates', () => {
  const art = (cls, id, extra = '') => `<article class="article ${cls}"><a href="https://www.gramwzielone.pl/trendy/${id}/a"><h2>Tytu\u0142 ${id}</h2></a>${extra}<div class="article--lead"><p>Lead sp&oacute;\u0142ki</p></div></article>`
  const items = parseGramwzielone(
    art('main-featured type-large', 1) + art('type-archive', 1) + art('type-archive', 2) +
    art('type-archive', 3, '<div class="article--meta-i article--meta-ad">x</div>') + art('small-square', 4))
  assert.deepEqual(items.map((i) => i.title), ['Tytuł 1', 'Tytuł 2'])
  assert.equal(items[0].summary, 'Lead spółki')
})

test('article meta and bad entities', () => {
  const m = parseArticleMeta('<meta property="og:description" content="A &quot;b&quot;" /><meta property="article:published_time" content="2026-12-22T07:07:50+00:00" />')
  assert.deepEqual(m, { summary: 'A "b"', published: '2026-12-22T07:07:50.000Z' })
  assert.equal(decode('&#99999999; &nieznane;'), ' &nieznane;')
})
