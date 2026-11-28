// iPhone HEIC -> JPG for the slideshow canvas (which cannot decode HEIC). Same approach as the
// Studio's server/media/still.ts: iPhone HEICs hold the photo as a tile grid next to depth/matte
// grids, and ffmpeg's own pick lands on the portrait matte, so the default grid is stitched by hand.
import { execFile } from 'node:child_process'
import { rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
export const isHeif = (file) => /\.(heic|heif)$/i.test(file)

export function parseGrid(j) {
  const grids = (j.stream_groups ?? []).filter((g) => g.type === 'Tile Grid' && g.components?.[0]?.subcomponents?.length)
  const pick = grids.find((g) => g.disposition?.default === 1) ?? grids[0]
  const c = pick?.components?.[0]
  if (!c?.subcomponents) return null
  return {
    width: c.width ?? 0,
    height: c.height ?? 0,
    x: c.horizontal_offset ?? 0,
    y: c.vertical_offset ?? 0,
    tiles: c.subcomponents.map((t) => ({ stream: t.stream_index, x: t.tile_horizontal_offset, y: t.tile_vertical_offset })),
  }
}

/** The grid carries no rotation; its sibling items (thumbnail, depth) carry the photo's irot. */
export function parseRotation(j) {
  for (const s of j.streams ?? []) {
    const r = s.side_data_list?.find((d) => typeof d.rotation === 'number')?.rotation
    if (r) return r
  }
  return 0
}

function upright(rotation) {
  const r = ((Math.round(rotation) % 360) + 360) % 360
  if (r === 270) return ',transpose=clock'
  if (r === 90) return ',transpose=cclock'
  if (r === 180) return ',hflip,vflip'
  return ''
}

export function gridFilter(g, rotation = 0) {
  const inputs = g.tiles.map((t) => `[0:${t.stream}]`).join('')
  const layout = g.tiles.map((t) => `${t.x}_${t.y}`).join('|')
  return `${inputs}xstack=inputs=${g.tiles.length}:layout=${layout},crop=${g.width}:${g.height}:${g.x}:${g.y}${upright(rotation)}[img]`
}

/** Writes `out` (JPG) from a HEIC/HEIF file. */
export async function heicToJpg(input, out) {
  const file = path.resolve(input)
  const opts = { maxBuffer: 16 * 1024 * 1024, windowsHide: true }
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_stream_groups', '-show_entries', 'stream=index:stream_side_data=rotation', '-of', 'json', file], opts)
  const probed = JSON.parse(stdout)
  const grid = parseGrid(probed)
  if (!grid) {
    await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-frames:v', '1', '-q:v', '2', out], opts)
    return out
  }
  // 40+ tiles make the graph too long for a Windows command line: pass it as a file.
  const graph = `${out}.graph.txt`
  await writeFile(graph, gridFilter(grid, parseRotation(probed)))
  try {
    await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-/filter_complex', graph, '-map', '[img]', '-frames:v', '1', '-q:v', '2', out], opts)
  } finally {
    await rm(graph, { force: true })
  }
  return out
}
