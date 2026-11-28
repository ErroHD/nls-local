import { describe, expect, it } from 'vitest'
import { execFile } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { CAPTION_STYLES } from '../../shared/types'
import { tempRoot } from '../test/media'
import { buildAss } from './ass'
import { captionStyle, keywordIndex, PRESETS } from './styles'

const run = promisify(execFile)
const w = (text: string, start: number, end: number) => ({ text, start, end })
const sentence = 'Ich habe damals 5000 Euro verloren und dann komplett neu angefangen'
  .split(' ')
  .map((t, i) => w(t, i * 0.4, i * 0.4 + 0.4))
const base = { position: 'lower' as const, hook: '', hookDuration: 3, maxWords: 3 }
const dialogue = (ass: string) => ass.match(/^Dialogue: 0,.*$/gm) ?? []

describe('caption style presets', () => {
  it('offers the house presets: small type, one keyword colour, distinct looks', () => {
    expect(CAPTION_STYLES[0]).toBe('classic')
    const presets = CAPTION_STYLES.filter((s) => s !== 'classic')
    expect(presets.length).toBeGreaterThanOrEqual(5)
    for (const name of presets) {
      const p = PRESETS[name]
      expect(p.size).toBeGreaterThanOrEqual(34)
      expect(p.size).toBeLessThanOrEqual(50)
    }
    expect(new Set(presets.map((n) => PRESETS[n].anim)).size).toBe(presets.length)
  })

  it('picks the money word, else the longest content word, as the keyword', () => {
    expect(keywordIndex(['ich', 'habe', '5000', 'Euro'])).toBe(2)
    expect(keywordIndex(['und', 'dann', 'komplett', 'neu'])).toBe(2)
    expect(keywordIndex(['ich', 'du'])).toBe(-1)
  })

  it('uses the real face when its file is in the fonts folder, else a Windows fallback', async () => {
    const dir = await tempRoot()
    expect(captionStyle('anton-yellow-slide', dir)!.font).toBe('Impact')
    await writeFile(path.join(dir, PRESETS['anton-yellow-slide'].fontFile), 'x')
    expect(captionStyle('anton-yellow-slide', dir)!.font).toBe('Anton')
    expect(captionStyle('classic', dir)).toBeUndefined()
    expect(captionStyle(undefined, dir)).toBeUndefined()
  })

  it.each(CAPTION_STYLES.filter((s) => s !== 'classic'))('%s: 1–4 words at 68 % height, 520 px wide, one coloured keyword', (name) => {
    const style = captionStyle(name, null)!
    const ass = buildAss(sentence, { ...base, style })
    expect(ass).toMatch(new RegExp(`Style: Cap,${style.font},${style.size},.*,280,280,0,1$`, 'm'))
    const lines = dialogue(ass)
    expect(lines.length).toBeGreaterThan(0)
    for (const l of lines) {
      expect(l).toMatch(/\\(pos\(540,1306\)|move\(540,1334,540,1306,)/)
      const words = l.split(',,').at(-1)!.replace(/\{[^}]*\}/g, '').trim().split(/\s+/)
      expect(words.length).toBeLessThanOrEqual(4)
      expect(l.split(style.keywordTag).length - 1).toBeLessThanOrEqual(1)
    }
    if (style.anim !== 'karaoke') expect(lines.some((l) => l.includes(`${style.keywordTag}5000`))).toBe(true)
  })

  it('keeps a styled caption inside 520 px around the centre at 68 % of the height', async () => {
    const dir = await tempRoot()
    await writeFile(path.join(dir, 'subs.ass'), buildAss(sentence, { ...base, style: captionStyle('montserrat-orange-bounce', null)! }))
    const ymax = async (crop: string) => {
      const { stderr } = await run(
        'ffmpeg',
        ['-hide_banner', '-f', 'lavfi', '-i', 'color=black:s=1080x1920:d=5:r=30', '-vf', `ass=subs.ass,crop=${crop},signalstats,metadata=print:key=lavfi.signalstats.YMAX`, '-ss', '1', '-frames:v', '1', '-f', 'null', '-'],
        { cwd: dir, windowsHide: true },
      )
      return Number([...stderr.matchAll(/YMAX=(\d+)/g)].at(-1)?.[1] ?? NaN)
    }
    expect(await ymax('520:300:280:1156')).toBeGreaterThan(200)
    expect(await ymax('270:1920:0:0')).toBeLessThan(40)
    expect(await ymax('270:1920:810:0')).toBeLessThan(40)
    expect(await ymax('1080:1100:0:0')).toBeLessThan(40)
  })
})
