// Fixture scene lists for the overlay (worker/motion/overlay.html): the hand-written ones from
// worker/motion/fixtures.js (shared with the browser preview) plus one planned by planScenes from a
// realistic Just-Cut transcript, so renders and tests see what the worker will really send.
import { readdirSync, readFileSync } from 'node:fs'
import vm from 'node:vm'
import { planScenes } from './scenes.mjs'

const src = readFileSync(new URL('../motion/fixtures.js', import.meta.url), 'utf8')
const sandbox = {}
vm.runInNewContext(src, sandbox)
// one extra file per effect family (motion/fixtures-<family>.js), each does
// root.NLS_FIXTURES = Object.assign(root.NLS_FIXTURES || {}, { name: { seed, look, scenes } })
for (const f of readdirSync(new URL('../motion/', import.meta.url)).filter((x) => /^fixtures-[\w-]+\.js$/.test(x)).sort()) {
  vm.runInNewContext(readFileSync(new URL(`../motion/${f}`, import.meta.url), 'utf8'), sandbox)
}

const SENTENCES = [
  [0.2, 3.0, 'Ich habe mit 17 angefangen, online Geld zu verdienen.'],
  [3.2, 5.8, 'Mein erster Monat brachte 5000 Euro.'],
  [6.0, 8.6, 'Nicht mehr arbeiten, sondern besser verkaufen.'],
  [8.8, 11.0, 'Hook, Angebot und Abschluss.'],
  [11.2, 13.6, 'Wie findest du deine ersten Kunden?'],
  [13.8, 15.0, 'Freiheit.'],
  [15.2, 17.8, 'Lisa schrieb mir gestern eine Nachricht.'],
  [18.0, 20.0, 'Früher hatte ich nichts.'],
  [20.2, 22.6, 'Heute arbeite ich von überall.'],
  [22.8, 25.0, 'Schritt 3 ist der wichtigste.'],
  [25.2, 27.6, 'Folg mir für mehr.'],
]

/** A Studio cards.json as the worker receives it (sentences + word timestamps). */
export function sampleCards(orientation = 'portrait') {
  const words = []
  const sentences = SENTENCES.map(([start, end, text]) => {
    const ws = text.split(/\s+/)
    const step = Math.min(0.32, (end - start - 0.3) / ws.length)
    ws.forEach((w, i) => words.push({ start: +(start + i * step).toFixed(3), end: +(start + (i + 1) * step).toFixed(3), text: w }))
    return { start, end, text }
  })
  const portrait = orientation !== 'landscape'
  return { duration: 30, width: portrait ? 1080 : 1920, height: portrait ? 1920 : 1080, orientation, sentences, words, sfx: [] }
}

export function plannedFixture(orientation = 'portrait', seed = 4) {
  const plan = planScenes(sampleCards(orientation), { seed, format: 'justcut' })
  return { seed, look: plan.look, scenes: plan.scenes, sfx: plan.sfx }
}

export const FIXTURES = { ...sandbox.NLS_FIXTURES }

/** Fixture by name; 'planned' is built per orientation because bands differ. */
export function fixture(name, orientation = 'portrait') {
  if (name === 'planned') return plannedFixture(orientation)
  const f = FIXTURES[name]
  if (!f) throw new Error(`Unbekannte Fixture: ${name} (${[...Object.keys(FIXTURES), 'planned'].join(', ')})`)
  return structuredClone(f)
}

export const FIXTURE_NAMES = [...Object.keys(FIXTURES), 'planned']
