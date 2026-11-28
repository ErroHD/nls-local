import { describe, expect, it } from 'vitest'
import { execFile } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { tempRoot } from '../test/media'
import { assTime, buildAss, type AssOptions } from './ass'
import { buildCardEvents, type CardSpec } from './cards'
import { assColour, cardsAss } from './cardsAss'

const run = promisify(execFile)
const w = (text: string, start: number, end: number) => ({ text, start, end })
const opts: AssOptions = { position: 'lower', hook: 'So geht das', hookDuration: 3, maxWords: 3 }
const spec = (over: Partial<CardSpec> = {}): CardSpec => ({
  sentences: [w('Ich zeig dir wie', 0, 1.5), w('Heute verdiene ich 5000 Euro', 3, 5)],
  total: 8,
  seed: 1,
  hook: '',
  cta: 'Kommentiere SKILL',
  ...over,
})
const lines = (ass: string, layer: number, style: string) => ass.split('\n').filter((l) => l.startsWith(`Dialogue: ${layer},`) && l.includes(`,${style},`))

describe('cards as ASS', () => {
  it('without cards writes exactly the subtitles it wrote before', async () => {
    const fixture = (await readFile(new URL('./__fixtures__/no-cards.ass', import.meta.url), 'utf8')).replace(/\r\n/g, '\n')
    const words = [w('Ich', 0, 0.5), w('verdiene', 0.5, 1), w('5.000€', 1, 2)]
    expect(buildAss(words, opts)).toBe(fixture)
    expect(buildAss(words, { ...opts, cards: undefined })).toBe(fixture)
  })

  it('replaces the plain hook with a boxed title card that scales and fades in', () => {
    const ass = buildAss([], { ...opts, hook: '', cards: cardsAss(buildCardEvents(spec()), 'lower') })
    expect(ass).not.toMatch(/,Hook,/)
    expect(ass).toContain('Style: CardBox,')
    expect(ass).toContain('Style: CardText,Arial Black,')
    const anim = String.raw`\fscx85\fscy85\t(0,150,\fscx100\fscy100)\fad(150,200)`
    const [box] = lines(ass, 2, 'CardBox')
    expect(box).toMatch(/^Dialogue: 2,0:00:00\.00,0:00:02\.50,CardBox,/)
    expect(box).toContain(String.raw`\p1`)
    expect(box).toContain(anim)
    const [text] = lines(ass, 3, 'CardText')
    expect(text).toMatch(/^Dialogue: 3,0:00:00\.00,0:00:02\.50,CardText,/)
    expect(text).toContain(anim)
    expect(text.endsWith('}Ich zeig dir wie')).toBe(true)
  })

  it('grows the progress bar over the whole video and bounces the call to action in for the last 3 s', () => {
    const ass = buildAss([], { ...opts, cards: cardsAss(buildCardEvents(spec()), 'lower') })
    const bar = lines(ass, 6, 'CardBox').find((l) => l.includes(String.raw`\clip(`))!
    expect(bar.startsWith(`Dialogue: 6,0:00:00.00,${assTime(8)},`)).toBe(true)
    expect(bar).toContain(String.raw`\clip(0,0,0,8)\t(\clip(0,0,1080,8))`)
    const [cta] = lines(ass, 8, 'CardText')
    expect(cta.startsWith(`Dialogue: 8,${assTime(5)},${assTime(8)},CardText,`)).toBe(true)
    expect(cta).toContain(String.raw`\fscx0\fscy0\t(0,200,\fscx110\fscy110)\t(200,300,\fscx100\fscy100)`)
    expect(cta.endsWith('}Kommentiere SKILL')).toBe(true)
    const custom = buildAss([], { ...opts, cards: cardsAss(buildCardEvents(spec({ cta: 'Schreib {JA}' })), 'lower') })
    expect(lines(custom, 8, 'CardText')[0].endsWith('}Schreib JA')).toBe(true)
  })

  it('takes the accent from the seed', () => {
    const one = buildAss([], { ...opts, cards: cardsAss(buildCardEvents(spec({ seed: 1 })), 'lower') })
    const two = buildAss([], { ...opts, cards: cardsAss(buildCardEvents(spec({ seed: 2 })), 'lower') })
    expect(assColour('#2EE86B')).toBe('&H6BE82E&')
    expect(one).not.toBe(two)
    expect(one).toContain(assColour('#FFE14D'))
    expect(two).toContain(assColour('#22D3EE'))
  })

  it('burns visibly: the frame at 1 s differs, and the bar is half grown at half time', async () => {
    const dir = await tempRoot()
    const frame = async (cards: boolean) => {
      const s = spec({ total: 2, sentences: [w('Ich zeig dir wie', 0, 1.5)] })
      await writeFile(path.join(dir, 'subs.ass'), buildAss([], { ...opts, hook: '', cards: cards ? cardsAss(buildCardEvents(s), 'lower') : undefined }))
      const stat = async (crop: string) => {
        const { stderr } = await run(
          'ffmpeg',
          ['-hide_banner', '-f', 'lavfi', '-i', 'color=black:s=1080x1920:d=2:r=30', '-vf', `ass=subs.ass,crop=${crop},signalstats,metadata=print:key=lavfi.signalstats.YAVG`, '-ss', '1', '-frames:v', '1', '-f', 'null', '-'],
          { cwd: dir, windowsHide: true },
        )
        return Number([...stderr.matchAll(/YAVG=([\d.]+)/g)].at(-1)?.[1] ?? NaN)
      }
      return { upper: await stat('1080:900:0:0'), barLeft: await stat('400:6:40:0'), barRight: await stat('400:6:640:0') }
    }
    const without = await frame(false)
    const withCards = await frame(true)
    expect(withCards.upper - without.upper).toBeGreaterThan(3)
    expect(withCards.barLeft).toBeGreaterThan(100)
    expect(withCards.barRight).toBeLessThan(40)
  })

  it('lays the cards out on a 1920×1080 canvas in landscape', () => {
    const ass = buildAss([], { ...opts, orientation: 'landscape', cards: cardsAss(buildCardEvents(spec({ hook: 'Ein ziemlich langer Hook für das breite Format' })), 'lower', 'landscape') })
    expect(ass).toContain('PlayResX: 1920')
    const bar = lines(ass, 6, 'CardBox').find((l) => l.includes(String.raw`\clip(`))!
    expect(bar).toContain(String.raw`\t(\clip(0,0,1920,8))`)
    const [hook] = lines(ass, 3, 'CardText')
    expect(hook).toContain(String.raw`\pos(960,`)
    // wider card: two lines are enough for a hook that needs three in portrait
    expect(hook.split(String.raw`\N`)).toHaveLength(2)
    const [cta] = lines(ass, 8, 'CardText')
    expect(cta).toContain(String.raw`\pos(960,540)`)
  })

  it('keeps the landscape hook card inside the frame', async () => {
    const dir = await tempRoot()
    const s = spec({ total: 2, hook: 'So habe ich es in nur drei Monaten geschafft, mein ganzes Leben zu ändern' })
    await writeFile(path.join(dir, 'subs.ass'), buildAss([], { ...opts, hook: '', orientation: 'landscape', cards: cardsAss(buildCardEvents(s), 'lower', 'landscape') }))
    const ymax = async (crop: string) => {
      const { stderr } = await run(
        'ffmpeg',
        ['-hide_banner', '-f', 'lavfi', '-i', 'color=black:s=1920x1080:d=2:r=30', '-vf', `ass=subs.ass,crop=${crop},signalstats,metadata=print:key=lavfi.signalstats.YMAX`, '-ss', '1', '-frames:v', '1', '-f', 'null', '-'],
        { cwd: dir, windowsHide: true },
      )
      return Number([...stderr.matchAll(/YMAX=(\d+)/g)].at(-1)?.[1] ?? NaN)
    }
    expect(await ymax('1920:500:0:20')).toBeGreaterThan(200)
    expect(await ymax('8:1060:0:20')).toBeLessThan(40)
    expect(await ymax('8:1060:1912:20')).toBeLessThan(40)
  })
})
