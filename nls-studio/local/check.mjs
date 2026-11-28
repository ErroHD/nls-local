// npm run local:check: is everything there for NLS Local? Plain German, one line per item, exit code 1 on a blocker.
import { layout } from './lib/config.mjs'
import { doctor } from './lib/doctor.mjs'

const L = layout()
process.stdout.write(`NLS Local, Prüfung\nOrdner: ${L.home}\nAssets: ${L.assets}\n\n`)
const r = await doctor(L, { slow: !process.argv.includes('--schnell') })
const TAG = { info: 'HINWEIS', warnung: 'WARNUNG', fehler: 'FEHLT  ' }
for (const i of r.items) {
  process.stdout.write(`${i.ok ? 'OK     ' : TAG[i.level]}  ${i.text}\n`)
  if (!i.ok && i.hint) process.stdout.write(`         -> ${i.hint}\n`)
}
const bad = r.items.filter((i) => !i.ok && i.level === 'fehler').length
const warn = r.items.filter((i) => !i.ok && i.level === 'warnung').length
// the product's starter is install/nls.mjs (it checks the port and opens the page); "npm run local" starts the same server
const START = 'im Programmordner "node install/nls.mjs start" (oder in nls-studio "npm run local")'
process.stdout.write(`\n${bad ? `${bad} Punkt(e) fehlen: erst beheben, dann ${START}.` : `Alles Nötige ist da: ${START} starten.`}${warn ? ` ${warn} Warnung(en).` : ''}\n`)
process.exit(bad ? 1 : 0)
