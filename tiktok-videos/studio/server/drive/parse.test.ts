import { describe, expect, it } from 'vitest'
import { readFile } from 'node:fs/promises'
import { parseFolderHtml } from './parse'

const html = await readFile(new URL('./__fixtures__/anonym.html', import.meta.url), 'utf8')

describe('parseFolderHtml', () => {
  const entries = parseFolderHtml(html)

  it('finds the Audios subfolder and the clips', () => {
    expect(entries.length).toBeGreaterThan(85)
    expect(entries[0]).toMatchObject({ id: '1PevZzeQsHJkCkyhMrIZrKbF2lZfGNf9C', title: 'Audios', kind: 'folder' })
  })

  it('decodes entities and trims titles', () => {
    const old = entries.find((e) => e.title.startsWith('Altes Video von mir'))
    expect(old?.title).toBe('Altes Video von mir( wenn ich über mein altes Leben spreche -> einsetzen)')
    expect(old?.kind).toBe('video')
  })

  it('reads thumbnails and kinds', () => {
    const mov = entries.find((e) => e.title.endsWith('.mov'))
    expect(mov?.kind).toBe('video')
    expect(mov?.thumb).toMatch(/^https:\/\/lh3\.googleusercontent\.com\//)
  })
})
