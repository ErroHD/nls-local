// The "n" line scenes (mograph/kit/scenes/*.html) share one kit (mograph/kit/nkit.js + nkit.css). HyperFrames renders
// self-contained scene files, so the kit is inlined: build() returns the finished file of a scene, the tool
// worker/tools/build-nscenes.mjs writes them to mograph/compositions/, and scenes-new.test.mjs fails when a written
// file is not what build() gives (someone edited the copy, or changed the kit without rebuilding).
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const MOGRAPH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'mograph')
const KIT = path.join(MOGRAPH, 'kit')

export const sceneNames = () => readdirSync(path.join(KIT, 'scenes')).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort()

export function build(name) {
  const lf = (s) => s.replace(/\r\n/g, '\n')
  const src = lf(readFileSync(path.join(KIT, 'scenes', `${name}.html`), 'utf8'))
  const css = lf(readFileSync(path.join(KIT, 'nkit.css'), 'utf8')).replace(/#ID\b/g, `#${name}`).trimEnd()
  const js = lf(readFileSync(path.join(KIT, 'nkit.js'), 'utf8')).trimEnd()
  if (!src.includes('/*@NKIT-CSS*/') || !src.includes('/*@NKIT*/')) throw new Error(`${name}: kit markers missing`)
  return src.replace('/*@NKIT-CSS*/', () => css).replace('/*@NKIT*/', () => js)
}
