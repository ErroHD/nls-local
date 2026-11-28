import { describe, expect, it } from 'vitest'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { STUDIO_DIR } from '../paths'
import { tempRoot } from '../test/media'
import { DEFAULT_SFX_DIR, loadSfxLibrary, SFX_ROLES, sfxDir, type SfxCatalog } from './sfxLibrary'

const catalog: SfxCatalog = {
  maxSeconds: 2,
  roles: {
    whoosh: [{ file: 'a.wav', peakDb: -3, duration: 0.7, maxSeconds: 0.5, hit: 0.2 }, { file: 'fehlt.wav', peakDb: 0 }],
    impact: [{ file: 'p.mp3', peakDb: 0, duration: 3 }],
    ding: [{ file: '../geheim.wav', peakDb: 0 }],
    click: [{ file: 'k.wav', peakDb: -1, duration: 0.2 }],
  },
}

/** The owner's pack, as delivered (sfx-nls/, 23 files). */
const PACK = [
  'Camera Burst.MP3', 'Camera Clicks.WAV', 'Camera Shutter Click.MP3', 'Camera Shutter.WAV', 'Cinematic Impact.WAV', 'DSLR Camera Click.MP3',
  'Ding.WAV', 'Gear.WAV', 'Heartbeat.WAV', 'Knife Draw.WAV', 'Mac Typing.WAV', 'Message Tone.WAV', 'Metallic Riser.WAV', 'Mouse Click.WAV',
  'Punch Stop Riser.WAV', 'Rapid Fire Shutter.MP3', 'Reflex Lens Clicks.MP3', 'Reverse Crash.WAV', 'Shutter X Woosh.MP3',
  'Single Camera Click.MP3', 'Timer.WAV', 'Woosh.WAV', 'iPhone Charging.WAV',
]

describe('sfx library', () => {
  it('catalogues the whole owner pack under known roles, with bare names, peaks and lengths', async () => {
    const json = JSON.parse(await readFile(new URL('./sfx.json', import.meta.url), 'utf8')) as SfxCatalog
    for (const role of Object.keys(json.roles)) expect(SFX_ROLES).toContain(role)
    // the renderer places these three; the worker uses the rest for graphics
    for (const role of ['shutter', 'impact', 'ding'] as const) expect(json.roles[role]?.length).toBeGreaterThan(0)
    const files = Object.values(json.roles).flatMap((list) => list ?? [])
    expect(files.map((f) => f.file).sort()).toEqual([...PACK].sort())
    for (const f of files) {
      expect(f.file).not.toMatch(/[\\/]|\.\./)
      expect(f.peakDb).toBeLessThanOrEqual(0)
      expect(f.duration).toBeGreaterThan(0)
      if (f.maxSeconds !== undefined) expect(f.maxSeconds).toBeGreaterThan(0)
      if (f.hit !== undefined) expect(f.hit).toBeLessThanOrEqual(Math.min(f.maxSeconds ?? 1.5, f.duration!))
    }
    expect(json.roles.whoosh!.map((f) => f.file).sort()).toEqual(['Shutter X Woosh.MP3', 'Woosh.WAV'])
    expect(json.roles.impact!.map((f) => f.file)).toEqual(['Cinematic Impact.WAV'])
    // the reverse crash swells into its end: start it `hit` seconds before the cut
    expect(json.roles.cut!.find((f) => f.file === 'Reverse Crash.WAV')).toMatchObject({ hit: 1.8, maxSeconds: 1.85 })
    // house rule: the old-life switch gets a real camera shutter, nothing else
    expect(json.roles.shutter!.map((f) => f.file).sort()).toEqual(['Camera Shutter.WAV', 'DSLR Camera Click.MP3'])
  })

  it('resolves existing files in the dir, drops missing or unsafe ones, caps each length', async () => {
    const dir = await tempRoot()
    for (const f of ['a.wav', 'p.mp3', 'k.wav']) await writeFile(path.join(dir, f), 'x')
    await mkdir(path.join(dir, 'sub'))
    const lib = await loadSfxLibrary(dir, catalog)
    // own cap 0.5 < length 0.7; no own cap: 1.5 s default, then the catalog cap of 2 s; short files keep their length
    expect(lib.whoosh).toEqual([{ path: path.join(dir, 'a.wav'), peakDb: -3, maxSeconds: 0.5, hit: 0.2 }])
    expect(lib.impact).toEqual([{ path: path.join(dir, 'p.mp3'), peakDb: 0, maxSeconds: 1.5, hit: 0 }])
    expect(lib.click).toEqual([{ path: path.join(dir, 'k.wav'), peakDb: -1, maxSeconds: 0.2, hit: 0 }])
    expect(lib.ding).toEqual([])
    expect(lib.shutter).toEqual([])
    expect(SFX_ROLES.every((r) => Array.isArray(lib[r]))).toBe(true)
  })

  it('returns an empty library when the dir is missing', async () => {
    const lib = await loadSfxLibrary(path.join(await tempRoot(), 'gibt es nicht'))
    expect(SFX_ROLES.every((r) => lib[r].length === 0)).toBe(true)
  })

  it('defaults to the sfx-nls pack next to the studio, STUDIO_SFX_DIR overrides', () => {
    expect(DEFAULT_SFX_DIR).toBe(path.resolve(STUDIO_DIR, '..', 'sfx-nls'))
    expect(sfxDir({})).toBe(DEFAULT_SFX_DIR)
    expect(sfxDir({ STUDIO_ROOT: 'D:\\daten' })).toBe(path.join('D:\\daten', 'sfx-nls'))
    expect(sfxDir({ STUDIO_SFX_DIR: 'D:\\sfx', STUDIO_ROOT: 'D:\\daten' })).toBe('D:\\sfx')
  })
})
