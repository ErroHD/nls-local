// Regenerates server/media/sfx.json from the SFX catalog (benya/video/docs/sfx_catalog.md).
//   node scripts/sfx-catalog.mjs "C:\Users\ErroHD\Desktop\benya\video\docs\sfx_catalog.md"
// Only the four roles the renderer places are taken. `musik` and `sperre` never are; files longer
// than MAX_SECONDS (applause, long sweeps, compilations) and other brands' system sounds are skipped.
import { readFileSync, writeFileSync } from 'node:fs'

const ROLES = ['whoosh', 'pop', 'kasse', 'ding']
const MAX_SECONDS = 4
const BRANDS = /apple|iphone|discord|mario|windows|minecraft/i

const [, , catalogPath] = process.argv
if (!catalogPath) throw new Error('usage: node scripts/sfx-catalog.mjs <sfx_catalog.md>')
const md = readFileSync(catalogPath, 'utf8')

const roles = Object.fromEntries(ROLES.map((r) => [r, []]))
let role = null
for (const line of md.split(/\r?\n/)) {
  const head = /^## `([^`]+)`/.exec(line)
  if (head) {
    role = ROLES.includes(head[1]) ? head[1] : null
    continue
  }
  const row = role && /^\| `([^`]+)` \| ([\d.]+) s \| (-?[\d.]+) dB \|/.exec(line)
  if (!row) continue
  const [, file, seconds, peak] = row
  if (Number(seconds) > MAX_SECONDS || BRANDS.test(file)) continue
  roles[role].push({ file, peakDb: Number(peak) || 0 })
}
for (const r of ROLES) if (!roles[r].length) throw new Error(`no files for role ${r}`)

const out = new URL('../server/media/sfx.json', import.meta.url)
writeFileSync(out, `${JSON.stringify({ maxSeconds: MAX_SECONDS, roles }, null, 2)}\n`)
console.info(ROLES.map((r) => `${r}: ${roles[r].length}`).join(', '))
