// Writes mograph/compositions/<scene>.html for every scene source in mograph/kit/scenes/ (kit inlined).
//   node worker/tools/build-nscenes.mjs
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { MOGRAPH, build, sceneNames } from '../lib/nscenes-build.mjs'

for (const name of sceneNames()) {
  writeFileSync(path.join(MOGRAPH, 'compositions', `${name}.html`), build(name))
  process.stdout.write(`${name} `)
}
process.stdout.write('\n')
