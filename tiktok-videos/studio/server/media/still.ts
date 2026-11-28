import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { runFfmpeg } from '../render/ffmpeg'

const run = promisify(execFile)
const HEIF = /\.(heic|heif)$/i

export interface Grid {
  width: number
  height: number
  x: number
  y: number
  tiles: { stream: number; x: number; y: number }[]
}

interface ProbeGroups {
  stream_groups?: {
    type?: string
    disposition?: { default?: number }
    components?: {
      width?: number
      height?: number
      horizontal_offset?: number
      vertical_offset?: number
      subcomponents?: { stream_index: number; tile_horizontal_offset: number; tile_vertical_offset: number }[]
    }[]
  }[]
}

/** iPhone HEICs carry the photo grid plus depth/matte grids; the photo is the one marked default. */
export function parseGrid(j: ProbeGroups): Grid | null {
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

interface ProbeStreams {
  streams?: { index?: number; side_data_list?: { rotation?: number }[] }[]
}

/** The grid itself carries no rotation; the photo's sibling items (thumbnail, depth) carry its irot. */
export function parseRotation(j: ProbeStreams): number {
  for (const s of j.streams ?? []) {
    const r = s.side_data_list?.find((d) => typeof d.rotation === 'number')?.rotation
    if (r) return r
  }
  return 0
}

function upright(rotation: number): string {
  const r = ((Math.round(rotation) % 360) + 360) % 360
  if (r === 270) return ',transpose=clock'
  if (r === 90) return ',transpose=cclock'
  if (r === 180) return ',hflip,vflip'
  return ''
}

export function gridFilter(g: Grid, rotation = 0): string {
  const inputs = g.tiles.map((t) => `[0:${t.stream}]`).join('')
  const layout = g.tiles.map((t) => `${t.x}_${t.y}`).join('|')
  return `${inputs}xstack=inputs=${g.tiles.length}:layout=${layout},crop=${g.width}:${g.height}:${g.x}:${g.y}${upright(rotation)}[img]`
}

/**
 * A still every filter can read as one picture. Ordinary images pass through; HEIC is stitched
 * from its default tile grid into a cached JPG — ffmpeg's own pick lands on the portrait matte.
 */
export async function stillPath(input: string, cacheDir: string): Promise<string> {
  if (!HEIF.test(input)) return input
  const file = path.resolve(input) // ffmpeg runs inside cacheDir below
  const st = await stat(file)
  const key = createHash('sha1').update(`${file}|${st.size}|${st.mtimeMs}`).digest('hex').slice(0, 16)
  await mkdir(cacheDir, { recursive: true })
  const out = path.join(cacheDir, `${key}.jpg`)
  if (existsSync(out)) return out
  const { stdout } = await run(
    'ffprobe',
    ['-v', 'error', '-show_stream_groups', '-show_entries', 'stream=index:stream_side_data=rotation', '-of', 'json', file],
    { maxBuffer: 16 * 1024 * 1024, windowsHide: true },
  )
  const probed = JSON.parse(stdout) as ProbeGroups & ProbeStreams
  const grid = parseGrid(probed)
  // written under a name of this process and renamed: a second Studio on the same cache only ever sees a whole file
  const part = path.join(cacheDir, `${key}.${process.pid}.jpg`)
  if (!grid) {
    await runFfmpeg(['-i', file, '-frames:v', '1', '-q:v', '2', part], { cwd: cacheDir })
    await rename(part, out)
    return out
  }
  const graph = `${key}.${process.pid}.txt`
  await writeFile(path.join(cacheDir, graph), gridFilter(grid, parseRotation(probed)))
  try {
    await runFfmpeg(['-i', file, '-/filter_complex', graph, '-map', '[img]', '-frames:v', '1', '-q:v', '2', part], { cwd: cacheDir })
    await rename(part, out)
  } finally {
    await rm(path.join(cacheDir, graph), { force: true })
    await rm(part, { force: true })
  }
  return out
}
