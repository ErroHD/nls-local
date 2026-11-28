import { describe, expect, it } from 'vitest'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { makeDirs } from '../paths'
import { makeImage, tempRoot } from '../test/media'
import { probe } from './probe'
import { gridFilter, parseGrid, parseRotation, stillPath } from './still'

/** Shape of `ffprobe -show_stream_groups -of json` for an iPhone HEIC: photo grid + portrait matte grid. */
const PROBE = {
  stream_groups: [
    {
      index: 0,
      type: 'Tile Grid',
      disposition: { default: 1 },
      components: [
        {
          width: 900, height: 1000, horizontal_offset: 0, vertical_offset: 0,
          subcomponents: [
            { stream_index: 0, tile_horizontal_offset: 0, tile_vertical_offset: 0 },
            { stream_index: 1, tile_horizontal_offset: 512, tile_vertical_offset: 0 },
            { stream_index: 2, tile_horizontal_offset: 0, tile_vertical_offset: 512 },
            { stream_index: 3, tile_horizontal_offset: 512, tile_vertical_offset: 512 },
          ],
        },
      ],
    },
    {
      index: 1,
      type: 'Tile Grid',
      disposition: { default: 0 },
      components: [{ width: 450, height: 500, horizontal_offset: 0, vertical_offset: 0, subcomponents: [{ stream_index: 9, tile_horizontal_offset: 0, tile_vertical_offset: 0 }] }],
    },
  ],
}

describe('HEIC grids', () => {
  it('picks the default grid, not the portrait matte', () => {
    expect(parseGrid(PROBE)).toEqual({
      width: 900, height: 1000, x: 0, y: 0,
      tiles: [
        { stream: 0, x: 0, y: 0 },
        { stream: 1, x: 512, y: 0 },
        { stream: 2, x: 0, y: 512 },
        { stream: 3, x: 512, y: 512 },
      ],
    })
  })

  it('returns null when a file has no tile grid', () => {
    expect(parseGrid({ stream_groups: [] })).toBeNull()
    expect(parseGrid({})).toBeNull()
  })

  it('stitches tiles with xstack and crops to the picture size', () => {
    expect(gridFilter(parseGrid(PROBE)!)).toBe('[0:0][0:1][0:2][0:3]xstack=inputs=4:layout=0_0|512_0|0_512|512_512,crop=900:1000:0:0[img]')
  })

  it('reads the photo rotation from the display matrix of its sibling streams', () => {
    expect(parseRotation({ streams: [{ index: 0 }, { index: 60, side_data_list: [{}, { rotation: -90 }] }] })).toBe(-90)
    expect(parseRotation({ streams: [{ index: 0 }] })).toBe(0)
  })

  it('turns the stitched picture upright', () => {
    expect(gridFilter(parseGrid(PROBE)!, -90)).toBe(
      '[0:0][0:1][0:2][0:3]xstack=inputs=4:layout=0_0|512_0|0_512|512_512,crop=900:1000:0:0,transpose=clock[img]',
    )
    expect(gridFilter(parseGrid(PROBE)!, 90)).toMatch(/,transpose=cclock\[img\]$/)
    expect(gridFilter(parseGrid(PROBE)!, 180)).toMatch(/,hflip,vflip\[img\]$/)
  })

  it('leaves ordinary pictures alone', async () => {
    const dir = await tempRoot()
    const png = await makeImage(dir, 'foto.png', 64, 64)
    expect(await stillPath(png, dir)).toBe(png)
  })
})

const fotos = path.join(makeDirs().media, 'fotos')
const realHeic = existsSync(fotos) ? readdirSync(fotos).find((n) => /\.heic$/i.test(n)) : undefined

describe.skipIf(!realHeic)('HEIC grids (real iPhone photo)', () => {
  it('converts the full photo, not the matte', async () => {
    const dir = await tempRoot()
    const jpg = await stillPath(path.join(fotos, realHeic!), dir)
    expect(jpg.endsWith('.jpg')).toBe(true)
    const info = await probe(jpg)
    expect(info.width * info.height).toBeGreaterThan(1512 * 2016)
  })

  it('stands every phone photo upright', async () => {
    const dir = await tempRoot()
    for (const name of readdirSync(fotos).filter((n) => /\.heic$/i.test(n))) {
      const info = await probe(await stillPath(path.join(fotos, name), dir))
      expect(info.height, name).toBeGreaterThan(info.width)
    }
  })
})
