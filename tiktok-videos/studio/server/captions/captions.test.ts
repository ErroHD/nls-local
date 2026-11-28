import { describe, expect, it } from 'vitest'
import { execFile } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { tempRoot } from '../test/media'
import { assTime, buildAss, CAPTION_LAYOUT, groupLines } from './ass'
import { splitWords } from './words'

const run = promisify(execFile)

/** Brightest luma in an 8-px strip at the left or right frame edge, half a second in. */
async function edgeLuma(dir: string, side: 'left' | 'right'): Promise<number> {
  const x = side === 'left' ? '0' : 'iw-8'
  const { stderr } = await run(
    'ffmpeg',
    ['-hide_banner', '-f', 'lavfi', '-i', 'color=black:s=1080x1920:d=1:r=30', '-vf', `ass=subs.ass,crop=8:ih:${x}:0,signalstats,metadata=print:key=lavfi.signalstats.YMAX`, '-ss', '0.5', '-frames:v', '1', '-f', 'null', '-'],
    { cwd: dir, windowsHide: true },
  )
  return Number(/lavfi\.signalstats\.YMAX=(\d+)/.exec(stderr)?.[1] ?? NaN)
}

const w = (text: string, start: number, end: number) => ({ text, start, end })

describe('splitWords', () => {
  it('spreads a sentence over its words by letter count', () => {
    const words = splitWords({ start: 1, end: 3, text: 'Ich war pleite' })
    expect(words.map((x) => x.text)).toEqual(['Ich', 'war', 'pleite'])
    expect(words[0].start).toBe(1)
    expect(words.at(-1)!.end).toBeCloseTo(3, 6)
    expect(words[2].end - words[2].start).toBeCloseTo(1, 6)
  })

  it('returns nothing for empty text', () => {
    expect(splitWords({ start: 0, end: 1, text: '  ' })).toEqual([])
  })
})

describe('ass', () => {
  it('formats centiseconds', () => {
    expect(assTime(3723.456)).toBe('1:02:03.46')
    expect(assTime(0)).toBe('0:00:00.00')
  })

  it('breaks lines at maxWords, punctuation and gaps', () => {
    const lines = groupLines([w('a', 0, 1), w('b', 1, 2), w('c.', 2, 3), w('d', 3, 4), w('e', 5, 6)], 3)
    expect(lines.map((l) => l.map((x) => x.text))).toEqual([['a', 'b', 'c.'], ['d'], ['e']])
  })

  it('highlights each word once, uppercases, escapes braces', () => {
    const ass = buildAss([w('früher', 0, 1), w('{war}', 1, 2)], { position: 'lower', hook: '', hookDuration: 3, maxWords: 3 })
    expect(ass.match(/^Dialogue: 0,.*,Cap,/gm)).toHaveLength(2)
    expect(ass).toContain('{\\c&H004DE1FF&}FRÜHER{\\c&H00FFFFFF&} WAR')
    expect(ass).not.toContain('Hook,,')
    expect(ass).toContain('Style: Cap,Arial Black,96,')
  })

  it('pops money words in green, leaves the others yellow', () => {
    const ass = buildAss([w('nur', 0, 1), w('5.000€', 1, 2), w('Euro.', 2, 3), w('weiter', 3, 4)], { position: 'lower', hook: '', hookDuration: 3, maxWords: 3 })
    const lines = ass.match(/^Dialogue: 0,.*$/gm)!
    const pop = String.raw`\fscx120\fscy120\t(0,120,\fscx100\fscy100)`
    const reset = String.raw`\fscx100\fscy100`
    expect(lines[0].endsWith(String.raw`,,{\c&H004DE1FF&}NUR{\c&H00FFFFFF&} 5.000€ EURO.`)).toBe(true)
    expect(lines[1]).toContain(String.raw`NUR {\c&H006BE82E&` + pop + '}5.000€{' + String.raw`\c&H00FFFFFF&` + reset + '} EURO.')
    expect(lines[2]).toContain(String.raw`{\c&H006BE82E&` + pop + '}EURO.{')
    expect(lines[3]).toContain(String.raw`{\c&H004DE1FF&}WEITER{\c&H00FFFFFF&}`)
  })

  it('renders the pop: the money word starts wider and settles within ~120 ms', async () => {
    const dir = await tempRoot()
    await writeFile(path.join(dir, 'subs.ass'), buildAss([w('1000€', 0, 1)], { position: 'center', hook: '', hookDuration: 3, maxWords: 3 }))
    // mean luma of the caption band above black (16): proportional to the lit glyph area
    const area = async (t: number) => {
      const { stderr } = await run(
        'ffmpeg',
        ['-hide_banner', '-f', 'lavfi', '-i', 'color=black:s=1080x1920:d=1:r=30', '-vf', 'ass=subs.ass,crop=1080:400:0:760,signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-ss', String(t), '-frames:v', '1', '-f', 'null', '-'],
        { cwd: dir, windowsHide: true },
      )
      // metadata=print also logs the frames -ss skips; the last value is frame t
      return Number([...stderr.matchAll(/YAVG=([\d.]+)/g)].at(-1)?.[1] ?? NaN) - 16
    }
    const settled = await area(0.5)
    expect(settled).toBeGreaterThan(0.5)
    // 120 % in both axes is ~1.44x the area; outline and antialiasing pull it lower
    expect((await area(0)) / settled).toBeGreaterThan(1.2)
    expect(await area(0.2)).toBeCloseTo(settled, 3)
  })

  it('wraps long hooks and caption lines instead of running off the frame', async () => {
    const dir = await tempRoot()
    const words = [w('Ich', 0, 1), w('verdiene', 0, 1), w('mittlerweile', 0, 1)]
    const hook = 'So habe ich es geschafft, in nur drei Monaten mein Leben zu ändern'
    await writeFile(path.join(dir, 'subs.ass'), buildAss(words, { position: 'lower', hook, hookDuration: 3, maxWords: 3 }))
    expect(await edgeLuma(dir, 'left')).toBeLessThan(40)
    expect(await edgeLuma(dir, 'right')).toBeLessThan(40)
  })

  it('adds the hook for the first seconds and centres when asked', () => {
    const ass = buildAss([], { position: 'center', hook: 'So bin ich rausgekommen', hookDuration: 3, maxWords: 3 })
    expect(ass).toContain('Dialogue: 1,0:00:00.00,0:00:03.00,Hook,,0,0,0,,So bin ich rausgekommen')
    expect(ass).toMatch(/Style: Cap,.*,5,80,80,0,1/)
  })

  it('caps a line at maxChars when given', () => {
    const words = ['Heute', 'verdiene', 'ich', 'mein', 'Geld', 'komplett', 'online'].map((t, i) => w(t, i, i + 1))
    expect(groupLines(words, 7, 0.6, 20).map((l) => l.map((x) => x.text).join(' '))).toEqual(['Heute verdiene ich', 'mein Geld komplett', 'online'])
  })
})

describe('ass in 16:9', () => {
  const long = ['Mittlerweile', 'verdiene', 'ich', 'tausende', 'Euro', 'jeden', 'Monat', 'online', 'nebenbei'].map((t, i) => w(t, i * 0.3, i * 0.3 + 0.3))

  it('switches the canvas to 1920×1080 with a smaller lower-third caption and a wider line', () => {
    const ass = buildAss(long, { position: 'lower', hook: 'Hook', hookDuration: 3, ...CAPTION_LAYOUT.landscape, orientation: 'landscape' })
    expect(ass).toContain('PlayResX: 1920\nPlayResY: 1080\n')
    expect(ass).toMatch(/Style: Cap,Arial Black,72,.*,2,120,120,70,1/)
    expect(ass).toMatch(/Style: Hook,Arial Black,60,/)
    expect(CAPTION_LAYOUT.portrait.maxWords).toBe(3)
    expect(CAPTION_LAYOUT.landscape.maxWords).toBeGreaterThan(CAPTION_LAYOUT.portrait.maxWords)
    // nine words: one wide line group plus the rest, never the portrait three-word chunks
    const first = ass.match(/^Dialogue: 0,.*$/m)![0]
    expect(first.split(',,').at(-1)!.split(' ').length).toBeGreaterThan(3)
    expect(buildAss(long, { position: 'center', hook: '', hookDuration: 3, ...CAPTION_LAYOUT.landscape, orientation: 'landscape' })).toMatch(/Style: Cap,.*,5,120,120,0,1/)
  })

  it('keeps the longest caption inside the lower third, at most two lines, clear of the edges', async () => {
    const dir = await tempRoot()
    await writeFile(path.join(dir, 'subs.ass'), buildAss(long, { position: 'lower', hook: '', hookDuration: 3, ...CAPTION_LAYOUT.landscape, orientation: 'landscape' }))
    const ymax = async (crop: string, t: number) => {
      const { stderr } = await run(
        'ffmpeg',
        ['-hide_banner', '-f', 'lavfi', '-i', 'color=black:s=1920x1080:d=3:r=30', '-vf', `ass=subs.ass,crop=${crop},signalstats,metadata=print:key=lavfi.signalstats.YMAX`, '-ss', String(t), '-frames:v', '1', '-f', 'null', '-'],
        { cwd: dir, windowsHide: true },
      )
      return Number([...stderr.matchAll(/YMAX=(\d+)/g)].at(-1)?.[1] ?? NaN)
    }
    // t = 0.1: the first (longest) group is up
    expect(await ymax('1920:1080:0:0', 0.1)).toBeGreaterThan(200)
    // nothing above the lower third (y < 720) and nothing in the outer 8 px
    expect(await ymax('1920:720:0:0', 0.1)).toBeLessThan(40)
    expect(await ymax('8:1080:0:0', 0.1)).toBeLessThan(40)
    expect(await ymax('8:1080:1912:0', 0.1)).toBeLessThan(40)
  })
})

describe('caption hide ranges', () => {
  it('shows no caption while a big graphic is up', () => {
    const words = ['eins', 'zwei', 'drei.', 'vier', 'fünf', 'sechs.'].map((t, i) => w(t, i * 0.5, i * 0.5 + 0.5))
    const ass = buildAss(words, { position: 'lower', hook: '', hookDuration: 3, maxWords: 3, hide: [[0, 1.4]] })
    const lines = ass.match(/^Dialogue: 0,.*$/gm)!
    // words 0–1.5 s fall into the range (midpoints 0.25, 0.75, 1.25); the rest stays
    expect(lines).toHaveLength(3)
    expect(lines[0].startsWith(`Dialogue: 0,${assTime(1.5)},`)).toBe(true)
    expect(lines.join('\n')).not.toContain('EINS')
  })
})

