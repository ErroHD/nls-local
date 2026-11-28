import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from 'vitest'
import { gridFilter, heicToJpg, isHeif, parseGrid, parseRotation } from './heic.mjs'
import { TIKTOK_DIR } from './paths.mjs'

const grid = (def, w) => ({
  type: 'Tile Grid',
  disposition: { default: def },
  components: [{ width: w, height: 100, horizontal_offset: 0, vertical_offset: 0, subcomponents: [{ stream_index: def ? 0 : 5, tile_horizontal_offset: 0, tile_vertical_offset: 0 }, { stream_index: def ? 1 : 6, tile_horizontal_offset: 64, tile_vertical_offset: 0 }] }],
})

test('picks the default grid (the photo), not the depth/matte grid', () => {
  const g = parseGrid({ stream_groups: [grid(0, 50), grid(1, 120)] })
  expect(g.width).toBe(120)
  expect(g.tiles.map((t) => t.stream)).toEqual([0, 1])
  expect(parseGrid({ stream_groups: [] })).toBeNull()
})

test('rotation comes from a sibling stream and turns the picture upright', () => {
  expect(parseRotation({ streams: [{ index: 0 }, { index: 2, side_data_list: [{ rotation: -90 }] }] })).toBe(-90)
  const f = gridFilter(parseGrid({ stream_groups: [grid(1, 120)] }), -90)
  expect(f).toBe('[0:0][0:1]xstack=inputs=2:layout=0_0|64_0,crop=120:100:0:0,transpose=clock[img]')
  expect(isHeif('IMG_1.HEIC')).toBe(true)
  expect(isHeif('a.jpg')).toBe(false)
})

// Real iPhone photo from the Drive download cache, when this PC has one.
const SAMPLE = process.env.HEIC_SAMPLE || `${TIKTOK_DIR}/.claude/worktrees/nls-sfx-motion/media/fotos/15GBNcTNFt3QAbsYGs8Ny1VnE12Hrqj_n__IMG_1763.heic`
test.skipIf(!existsSync(SAMPLE))('converts a real iPhone HEIC to a full-size JPG', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'heic-'))
  try {
    const out = await heicToJpg(SAMPLE, path.join(dir, 'a.jpg'))
    const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', out]).toString().trim().split(',').map(Number)
    expect(w).toBeGreaterThan(2000) // the photo grid, not a 640 px tile or the matte
    expect(h).toBeGreaterThan(w)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}, 60_000)
