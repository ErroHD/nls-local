import { describe, expect, it } from 'vitest'
import { shiftSegments, splitPoints, SPLIT_SILENCE, whisperGpu, whisperParts } from './transcribe'

describe('splitPoints', () => {
  const pauses = [
    { start: 10, end: 10.4 }, // too short for a split
    { start: 24, end: 25.4 },
    { start: 47, end: 48.6 },
    { start: 51, end: 52.5 },
    { start: 73, end: 74.3 },
  ]

  it('splits just after the last word before the pauses nearest the even marks', () => {
    expect(splitPoints(pauses, 98, 4)).toEqual([24.05, 47.05, 73.05])
  })

  it('never makes a part under 20 s and never splits a short take', () => {
    expect(splitPoints(pauses, 98, 8).every((t, i, a) => t - (a[i - 1] ?? 0) >= 20)).toBe(true)
    expect(splitPoints(pauses, 35, 4)).toEqual([])
  })

  it('leaves the take whole without long pauses or with one part', () => {
    expect(splitPoints([{ start: 30, end: 30 + SPLIT_SILENCE - 0.1 }], 98, 4)).toEqual([])
    expect(splitPoints(pauses, 98, 1)).toEqual([])
  })
})

describe('whisperParts', () => {
  it('one part per core, at most 4; STUDIO_WHISPER_PARTS and STUDIO_THREADS win', () => {
    expect(whisperParts({}, 16)).toBe(4)
    expect(whisperParts({}, 4)).toBe(4)
    expect(whisperParts({}, 2)).toBe(2)
    expect(whisperParts({}, 1)).toBe(1)
    expect(whisperParts({ STUDIO_THREADS: '2' }, 16)).toBe(2)
    expect(whisperParts({ STUDIO_WHISPER_PARTS: '1' }, 16)).toBe(1)
  })
})

describe('shiftSegments', () => {
  it('moves a part onto the take clock to the millisecond', () => {
    expect(shiftSegments([{ start: 0.5, end: 2.25, text: 'Hallo' }], 24.7)).toEqual([{ start: 25.2, end: 26.95, text: 'Hallo' }])
  })
})

describe('whisperGpu', () => {
  it('STUDIO_WHISPER_GPU=0 keeps the filter on the CPU without asking ffmpeg', async () => {
    const was = process.env.STUDIO_WHISPER_GPU
    process.env.STUDIO_WHISPER_GPU = '0'
    try {
      expect(await whisperGpu('no-model.bin', '.')).toBe(false)
    } finally {
      if (was === undefined) delete process.env.STUDIO_WHISPER_GPU
      else process.env.STUDIO_WHISPER_GPU = was
    }
  })
})
