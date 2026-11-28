import { describe, expect, it } from 'vitest'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import path from 'node:path'
import { probe } from '../media/probe'
import { makeClip, makeImage, tempRoot } from '../test/media'
import { runFfmpeg } from './ffmpeg'
import { betweenExpr, filterPath, fitChain, kenBurns, punchChain, punchPlan, snapToFrames } from './filters'

const run = promisify(execFile)

describe('filter builders', () => {
  it('writes between() with escaped commas', () => {
    expect(betweenExpr([{ start: 0, end: 1.5 }, { start: 2.25, end: 3 }])).toBe(
      'between(t\\,0.000\\,1.500)+between(t\\,2.250\\,3.000)',
    )
  })

  it('builds an SDR fit chain without tonemapping', () => {
    expect(fitChain(540, 960, false)).toBe(
      'scale=540:960:force_original_aspect_ratio=increase:flags=bicubic,crop=540:960,setsar=1,format=yuv420p',
    )
  })

  it('scales a big source down before any HDR work, so 4K never runs through the tonemapper', () => {
    const chain = fitChain(540, 960, true).split(',')
    expect(chain[0]).toBe('scale=540:960:force_original_aspect_ratio=increase:force_divisible_by=2:flags=bicubic')
    expect(chain[1]).toMatch(/^zscale=t=linear/)
    expect(chain.slice(-3)).toEqual(['crop=540:960', 'setsar=1', 'format=yuv420p'])
  })

  it('snaps cut ranges to whole frames and drops what collapses', () => {
    const snapped = snapToFrames([{ start: 0.01, end: 2.08 }, { start: 2.92, end: 5.08 }, { start: 5.5, end: 5.51 }])
    expect(snapped.map((r) => [Math.round(r.start * 30), Math.round(r.end * 30)])).toEqual([[0, 62], [88, 152]])
  })

  it('escapes drive colons in filter paths', () => {
    expect(filterPath('C:\\x\\m.bin')).toBe('C\\:/x/m.bin')
  })

  it('tonemaps an HLG clip to BT.709', async () => {
    const dir = await tempRoot()
    const src = await makeClip(dir, 'hlg.mp4', { w: 640, h: 360, dur: 1, hlg: true })
    await runFfmpeg(['-i', src, '-vf', fitChain(270, 480, true), '-c:v', 'libx264', '-preset', 'ultrafast', 'out.mp4'], { cwd: dir })
    const info = await probe(path.join(dir, 'out.mp4'))
    expect(info).toMatchObject({ width: 270, height: 480, hdr: false })
  })

  it('renders a Ken-Burns shot with an exact frame count', async () => {
    const dir = await tempRoot()
    const img = await makeImage(dir, 'foto.png', 800, 600)
    await runFfmpeg(['-i', img, '-vf', kenBurns(270, 480, 45), '-frames:v', '45', '-c:v', 'libx264', '-preset', 'ultrafast', 'kb.mp4'], { cwd: dir })
    const info = await probe(path.join(dir, 'kb.mp4'))
    expect(info.duration).toBeGreaterThan(1.45)
    expect(info.duration).toBeLessThan(1.55)
  })

  it('punches in on every second kept segment across takes, the seed picks the first', () => {
    expect(punchPlan([2, 3], 0)).toEqual([[true, false], [true, false, true]])
    expect(punchPlan([2, 3], 1)).toEqual([[false, true], [false, true, false]])
    expect(punchPlan([1, 1], 7)).toEqual([[false], [true]])
    expect(punchPlan([], 3)).toEqual([])
  })

  it('zooms 108 % on exactly the frames of the punched segments', () => {
    const keeps = [{ start: 0, end: 1 }, { start: 2, end: 2.5 }, { start: 3, end: 4 }]
    expect(punchChain(540, 960, keeps, [false, true, true])).toBe(
      String.raw`zoompan=z='if(between(on\,30\,44)+between(on\,45\,74)\,1.08\,1)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=540x960:fps=30`,
    )
    expect(punchChain(540, 960, keeps, [false, false, false])).toBeNull()
  })

  it('keeps every frame and the size through a punched select, and crops the edge only when punched', async () => {
    const dir = await tempRoot()
    // black frame with a 10 px white band at the top: 13 px after the fit, gone inside a 108 % crop
    const src = path.join(dir, 'take.mp4')
    await runFfmpeg(['-f', 'lavfi', '-i', 'color=black:s=640x360:d=3:r=30,drawbox=x=0:y=0:w=640:h=10:color=white:t=fill', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', 'take.mp4'], { cwd: dir })
    const keeps = [{ start: 0, end: 1 }, { start: 2, end: 3 }]
    const sel = betweenExpr(keeps.map((r) => ({ start: r.start - 1 / 60, end: r.end - 1 / 60 })))
    const vf = `fps=30,select='${sel}',setpts=N/30/TB,${fitChain(270, 480, false)},${punchChain(270, 480, keeps, [false, true])}`
    await runFfmpeg(['-i', src, '-vf', vf, '-an', '-c:v', 'libx264', '-preset', 'ultrafast', 'punch.mp4'], { cwd: dir })
    const info = await probe(path.join(dir, 'punch.mp4'))
    expect(info).toMatchObject({ width: 270, height: 480 })
    expect(Math.abs(info.duration - 2)).toBeLessThan(0.05)
    const topLuma = async (t: number) => {
      const { stderr } = await run('ffmpeg', ['-hide_banner', '-ss', String(t), '-i', 'punch.mp4', '-vf', 'crop=iw:4:0:0,signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-frames:v', '1', '-f', 'null', '-'], { cwd: dir, windowsHide: true })
      return Number(/lavfi\.signalstats\.YAVG=([\d.]+)/.exec(stderr)?.[1] ?? NaN)
    }
    expect(await topLuma(0.5)).toBeGreaterThan(180)
    expect(await topLuma(1.5)).toBeLessThan(40)
  })
})
