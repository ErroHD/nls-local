import { describe, expect, it } from 'vitest'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { tempRoot } from '../test/media'
import { extFromDisposition, findLocal, localName, safeName } from './files'

describe('drive file helpers', () => {
  it('makes Windows-safe names', () => {
    expect(safeName('Altes Video von mir( wenn ich über mein altes Leben spreche -> einsetzen) ')).toBe(
      'Altes Video von mir( wenn ich über mein altes Leben spreche -_ einsetzen)',
    )
    expect(safeName('a:b*c?.')).toBe('a_b_c_')
    expect(safeName('   ')).toBe('datei')
  })

  it('builds local names from id, title and extension', () => {
    expect(localName('ID1', 'IMG_0158.MOV', '.mov')).toBe('ID1__IMG_0158.mov')
    expect(localName('ID2', 'Audio 1', '.m4a')).toBe('ID2__Audio 1.m4a')
    expect(localName('ID3', 'IMG_0063.mov', '')).toBe('ID3__IMG_0063.mov')
  })

  it('reads the extension from Content-Disposition', () => {
    expect(extFromDisposition('attachment; filename="Audio 1.m4a"')).toBe('.m4a')
    expect(extFromDisposition("attachment; filename*=UTF-8''Alter%20Clip.MOV")).toBe('.mov')
    expect(extFromDisposition(null)).toBe('')
  })

  it('finds local files and ignores .part leftovers', async () => {
    const dir = path.join(await tempRoot(), 'media', 'anonym')
    await mkdir(dir, { recursive: true })
    await writeFile(path.join(dir, 'ID9__x.mov.part'), 'half')
    expect(await findLocal(dir, 'ID9')).toBeNull()
    await writeFile(path.join(dir, 'ID9__x.mov'), 'full')
    expect(await findLocal(dir, 'ID9')).toBe(path.join(dir, 'ID9__x.mov'))
  })
})
