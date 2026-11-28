// Slot-machine sound for the opening number (user 2026-11-10: "ganz am Anfang sollen so wie bei Casino-Slots
// Sounds hochgehen, wenn die Zahlen nach oben gehen"). Synthesised here, no sample library: reel ticks while
// the digits roll (fewer as digits lock), a short clack for every digit that locks, a bell jingle when the
// whole number stands. One WAV per video, laid under the voice at 0:00 like any other sound of the graphics.
import { writeFileSync } from 'node:fs'

const RATE = 48_000

/** 16-bit mono PCM WAV from float samples in -1..1. */
export function wav(samples, rate = RATE) {
  const data = Buffer.alloc(samples.length * 2)
  for (let i = 0; i < samples.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), i * 2)
  const h = Buffer.alloc(44)
  h.write('RIFF', 0)
  h.writeUInt32LE(36 + data.length, 4)
  h.write('WAVE', 8)
  h.write('fmt ', 12)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20)
  h.writeUInt16LE(1, 22)
  h.writeUInt32LE(rate, 24)
  h.writeUInt32LE(rate * 2, 28)
  h.writeUInt16LE(2, 32)
  h.writeUInt16LE(16, 34)
  h.write('data', 36)
  h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}

// small deterministic noise, so the same video always sounds the same
function noise(seed) {
  let x = seed >>> 0 || 1
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1
}

function add(buf, at, len, fn) {
  const i0 = Math.max(0, Math.round(at * RATE))
  const n = Math.round(len * RATE)
  for (let i = 0; i < n && i0 + i < buf.length; i++) buf[i0 + i] += fn(i / RATE)
}

/**
 * The whole slot roll as samples. `locks`: times (s) at which each digit locks, ascending; `win`: when the
 * whole number stands (default: just after the last lock). Ticks run from 0.05 s to the last lock, every
 * 45 ms, their level falling with every locked digit.
 */
export function slotRoll({ locks, win = null, seed = 7, tickFrom = 0.05 } = {}) {
  const last = locks.length ? locks.at(-1) : 1
  const winAt = win ?? last + 0.03
  const buf = new Float32Array(Math.round((winAt + 0.9) * RATE))
  const rnd = noise(seed)
  // reel ticks: a bright click (noise burst + 2.3 kHz ping), 14 ms
  for (let t = tickFrom ?? 0.05, k = 0; t < last; t += 0.045, k++) {
    const rolling = locks.filter((l) => l > t).length / Math.max(1, locks.length)
    const amp = 0.18 + 0.22 * rolling
    const f = 2300 + (k % 3) * 140
    add(buf, t, 0.014, (u) => amp * Math.exp(-u / 0.0035) * (0.6 * rnd() + 0.8 * Math.sin(2 * Math.PI * f * u)))
  }
  // a clack per locking digit: a low knock with a click on top, 90 ms
  for (const l of locks) {
    add(buf, l, 0.09, (u) => 0.5 * Math.exp(-u / 0.022) * Math.sin(2 * Math.PI * (260 - 900 * u) * u) + 0.25 * Math.exp(-u / 0.002) * rnd())
  }
  // win jingle: four bell notes up an arpeggio, 70 ms apart, ringing out
  ;[1046.5, 1318.5, 1568, 2093].forEach((f, j) => {
    add(buf, winAt + j * 0.07, 0.8 - j * 0.07, (u) => {
      const env = Math.exp(-u / 0.28) * Math.min(1, u / 0.004)
      return 0.16 * env * (Math.sin(2 * Math.PI * f * u) + 0.35 * Math.sin(2 * Math.PI * f * 2.76 * u) + 0.15 * Math.sin(2 * Math.PI * f * 5.4 * u))
    })
  })
  let peak = 0
  for (const v of buf) peak = Math.max(peak, Math.abs(v))
  if (peak > 0.9) for (let i = 0; i < buf.length; i++) buf[i] *= 0.9 / peak
  return { samples: buf, duration: buf.length / RATE }
}

/** Writes the roll to `file`; returns its duration in seconds. */
export function writeSlotRoll(file, opts) {
  const { samples, duration } = slotRoll(opts)
  writeFileSync(file, wav(samples))
  return duration
}
