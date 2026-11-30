import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

// Storytelling captions (Erik's overlay.py): every caption animation that draws a box behind words must be remapped
// to a box-free one (owner 2026-11-29: never a background behind text). Found in the 1.7.3 test video: karaoke box.
const SRC = readFileSync(new URL('../../../tiktok-videos/erik-editor/tools/overlay.py', import.meta.url), 'utf8')

test('every box caption animation is remapped in NOBOX', () => {
  const nobox = /NOBOX = \{([^}]*)\}/.exec(SRC)?.[1] ?? ''
  for (const anim of ['karaoke', 'pill', 'marker', 'redbox', 'invert', 'pillbg', 'bar']) expect(nobox).toContain(`'${anim}':`)
  expect(SRC).toMatch(/if self\.st\['anim'\] in NOBOX/)
})

test('no style is left with an unmapped box animation', () => {
  const used = [...SRC.matchAll(/anim='(\w+)'/g)].map((m) => m[1])
  const nobox = /NOBOX = \{([^}]*)\}/.exec(SRC)[1]
  const boxy = new Set(['karaoke', 'pill', 'marker', 'redbox', 'invert', 'pillbg', 'bar'])
  for (const a of used) if (boxy.has(a)) expect(nobox).toContain(`'${a}':`)
})
