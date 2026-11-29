// Customer-made text styles (captions2): JSON files in <NLS_HOME>/eigene/text-styles/<A|B|C>/*.json, one variant
// each, written with the axes of the family (A slides: shared/slideVariants.js A_AXES, B KI captions: kicaps KI_AXES,
// C general captions: capvariants C_AXES). They live in the customer's folder, so updates never touch them, and join
// the pool of their family as `<family>-eigen-<file name>`. A file with an unknown axis value is skipped (logged).
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

export const eigeneDir = (env = process.env) => (env.NLS_HOME ? path.join(env.NLS_HOME, 'eigene', 'text-styles') : null)

/** The family's own variants that fit its axes; [] without NLS_HOME or folder. */
export function loadEigene(family, axes, { dir = eigeneDir(), log = () => {} } = {}) {
  if (!dir) return []
  let files = []
  try {
    files = readdirSync(path.join(dir, family)).filter((f) => f.endsWith('.json'))
  } catch {
    return []
  }
  const out = []
  for (const f of files) {
    try {
      const raw = JSON.parse(readFileSync(path.join(dir, family, f), 'utf8'))
      const v = {}
      for (const [k, values] of Object.entries(axes)) {
        const x = raw[k] ?? values[0]
        if (!values.some((y) => String(y) === String(x))) throw new Error(`${k} = ${x} gibt es nicht`)
        v[k] = values.find((y) => String(y) === String(x))
      }
      out.push({ id: `${family}-eigen-${f.replace(/\.json$/, '')}`, ...v, eigen: true })
    } catch (e) {
      log(`  eigener Text-Stil ${family}/${f} übersprungen: ${e.message}`)
    }
  }
  return out
}
