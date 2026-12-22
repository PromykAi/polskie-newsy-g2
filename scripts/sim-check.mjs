// Drives a running simulator (npm run dev + npm run simulate) and saves screenshots to docs/.
import { writeFileSync } from 'node:fs'

const API = 'http://127.0.0.1:9900/api/'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = async () => (await (await fetch(API + 'console')).json()).entries.map((e) => e.message)
const shot = async (name, of = 'glasses') =>
  writeFileSync(`docs/${name}.png`, Buffer.from(await (await fetch(`${API}screenshot/${of}`)).arrayBuffer()))
async function input(...actions) {
  for (const action of actions) {
    await fetch(API + 'input', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }),
    })
    await sleep(900)
  }
}

for (let i = 0; ; i++) {
  if ((await log().catch(() => [])).some((m) => m.includes('[newsy] ready'))) break
  if (i > 60) throw new Error('The app did not start.')
  await sleep(500)
}
await sleep(800)
await shot('1-menu')
await input('click'); await shot('2-wszystkie')
await input('down', 'down'); await shot('3-kursor')
await input('click'); await shot('4-artykul')
await input('down', 'down', 'down'); await shot('5-przewijanie')
await input('click'); await shot('6-powrot')
await input('down', 'down', 'down', 'down', 'down'); await shot('7-nastepna-strona')
await input('double_click', 'down', 'down', 'click'); await shot('8-globenergia')
await input('double_click', 'down', 'click'); await shot('9-gramwzielone')
await shot('telefon', 'webview')
console.log((await log()).join('\n'))
