// Stock clips on the spoken word (landscape Just cut). Listening to the references (2026-11-12, word
// timestamps against picture cuts): 44 of 45 cuts sit within 0.15 s of a word start, and the picture for a
// word starts when it is said ("Laptop" -> the laptop shot on that word). So a stock clip goes in at the
// onset of a word we know a fitting search for (lib/pexels.mjs WORD_QUERIES), never per sentence and never
// for a word without one: no clip is better than a clip that does not fit what is said.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { WORD_QUERIES } from './pexels.mjs'

const execFileP = promisify(execFile)
const bare = (x) => String(x).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

// Only words whose clip shows the thing itself (user 2026-11-14: "die Stock-Videos passen nie"): "Kunden" gave a
// commuter crowd (a subway train), "Zeit" a cloud timelapse, "Weg" an empty corridor. A stand-in picture reads as
// random, so abstract words get no stock at all.
export const LITERAL = new Set(('geld euro laptop krypto crypto trading notizen stadt dubai nacht handy lager bau baustelle büro schicht schichten ' +
  'gehalt lohn konto bank karte rechnung miete wohnung auto lambo urlaub strand meer hotel reisen flugzeug uhr wecker kaffee familie eltern mama ' +
  'freunde schule ausbildung studium sport gym sales verkauf verkaufen kommentar call meeting computer aktien produkt paket dropshipping shop ecom ' +
  'tiktok instagram social video videos').split(' '))

/** The search word behind a spoken word ("Handys," -> "handy"), only for words a clip can show literally, or null. */
export function stockWord(text) {
  const w = bare(text)
  for (const k of [w, w.replace(/(en|es|s|n|e)$/, ''), w.replace(/(s|n)$/, '')]) if (k.length >= 3 && WORD_QUERIES[k] && LITERAL.has(k)) return k
  return null
}

/**
 * Where stock goes: [{ t0, t1, word }]. From the word's onset for 0.9-1.8 s (the spec's MONO / NIGHT shot),
 * not in the first 2 s (the hook is the speaker), not over a card, at least `gap` s after the last one,
 * each word once.
 */
export function planWordStock({ words, busy = [], duration, gap = 2.6, first = 2 }) {
  const out = []
  const used = new Set()
  for (let i = 0; i < words.length; i++) {
    const w = words[i]
    const key = stockWord(w.text)
    if (!key || used.has(key) || w.start < first || w.start > duration - 2.5) continue
    const t0 = Math.max(0, Math.round((w.start - 0.03) * 100) / 100)
    if (out.length && t0 - out.at(-1).t1 < gap) continue
    // until the phrase ends: the next pause of 0.25 s or 1.8 s at most
    let end = w.end
    for (let k = i + 1; k < words.length && words[k].start - end < 0.25 && words[k].end - t0 <= 1.8; k++) end = words[k].end
    const t1 = Math.round(Math.min(t0 + 1.8, Math.max(t0 + 0.9, end + 0.1)) * 100) / 100
    if (busy.some(([a, b]) => t0 < b + 0.15 && t1 > a - 0.15)) continue
    used.add(key)
    out.push({ t0, t1, word: key })
  }
  return out
}

/**
 * Where the speaker is punched in to 112 % (spec 02 / 05: every second A shot, anchor on the face, no A shot
 * over 3.5 s without a change). The speaker's stretches between stock and cards are cut on sentence starts
 * (and on a word start in the middle of a long sentence); every second piece is the close one.
 */
export function planPunches({ words, sentences, busy = [], duration, maxShot = 3.5 }) {
  const inBusy = (t) => busy.some(([a, b]) => t >= a - 0.01 && t < b)
  const pts = new Set([0, duration])
  for (const s of sentences) pts.add(Math.round(s.start * 100) / 100)
  for (const [a, b] of busy) { pts.add(a); pts.add(b) }
  let cuts = [...pts].filter((t) => t >= 0 && t <= duration).sort((x, y) => x - y)
  // a stretch longer than maxShot: one more cut on the word start nearest its middle
  for (let pass = 0; pass < 3; pass++) {
    const add = []
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [a, b] = [cuts[i], cuts[i + 1]]
      if (b - a <= maxShot || inBusy((a + b) / 2)) continue
      const mid = (a + b) / 2
      const w = words.filter((x) => x.start > a + 1 && x.start < b - 1).sort((x, y) => Math.abs(x.start - mid) - Math.abs(y.start - mid))[0]
      if (w) add.push(Math.round((w.start - 0.03) * 100) / 100)
    }
    if (!add.length) break
    cuts = [...new Set([...cuts, ...add])].sort((x, y) => x - y)
  }
  const out = []
  let close = false
  let last = -1
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [a, b] = [cuts[i], cuts[i + 1]]
    if (inBusy((a + b) / 2) || b - a < 0.9) continue
    // a new appearance of the speaker (after an insert) or a cut inside his stretch: the framing alternates
    close = last === i - 1 ? !close : !close
    last = i
    if (close) out.push([a, b])
  }
  return out
}

/** ffmpeg arguments that lay the clips over the base video at their times (picture only, sound untouched). */
export function stockOverlayArgs({ base, shots, out, width, height, punches = [] }) {
  const args = ['-v', 'error', '-y', '-i', base]
  for (const s of shots) args.push('-ss', '0.5', '-t', String(Math.round((s.t1 - s.t0 + 0.2) * 100) / 100), '-i', s.file)
  const parts = []
  let last = '0:v'
  if (punches.length) {
    const on = punches.map(([a, b]) => `between(t,${a},${b})`).join('+')
    parts.push(`[0:v]split[pb0][pb1]`)
    parts.push(`[pb1]scale=${Math.round(width * 1.12 / 2) * 2}:${Math.round(height * 1.12 / 2) * 2},crop=${width}:${height}:(iw-${width})/2:(ih-${height})*0.4[pz]`)
    parts.push(`[pb0][pz]overlay=enable='${on}'[pbase]`)
    last = 'pbase'
  }
  shots.forEach((s, k) => {
    parts.push(`[${k + 1}:v]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1,fps=30,setpts=PTS-STARTPTS+${s.t0}/TB[c${k}]`)
    parts.push(`[${last}][c${k}]overlay=enable='between(t,${s.t0},${s.t1})':eof_action=pass[v${k}]`)
    last = `v${k}`
  })
  args.push('-filter_complex', parts.join(';'), '-map', `[${last}]`, '-map', '0:a?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p', '-c:a', 'copy', out)
  return args
}

export async function overlayStock(o) {
  await execFileP('ffmpeg', stockOverlayArgs(o), { maxBuffer: 32 * 1024 * 1024, timeout: 10 * 60_000 })
  return o.out
}
