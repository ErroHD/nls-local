// Sounds that fit the graphic (owner 2026-11-29: "mit Hintergrundsounds die zur Motion Graphic passen (nicht zu
// viele)"). When a designed graphic lands, a short sound of its kind plays: a count ticks or rings like a till, a
// "NEIN" stamps, a curve rises, a call types, a statement whooshes in. Rules (local/RULES.md "Sounds der Grafiken"):
//   - only the rights-clean pack sounds (assets/sfx-nls), nothing of other creators
//   - on 50-70 % of the graphics, the first one always; which ones by seed, DNA and importance
//   - never the same file twice in a row (and the same family only when nothing else fits)
//   - at the measured level under the voice (sfx-levels.mjs) and ducked by the voice (motion.mjs, `duck`)
import { rng } from './broll.mjs'
import { kindOf as designKind } from './mgdesign.mjs'
import { KIND_OF as LINE_KIND } from './scenemix.mjs'
import { DELTA, gainFor } from './sfx-levels.mjs'
import { getStyleDna, rankWeighted } from './styledna.mjs'

/** The sound families, each a few files of assets/sfx-nls (all measured in sfx-levels.mjs). */
export const SFX_FAMILIES = {
  whoosh: { files: ['Woosh.WAV', 'Shutter X Woosh.MP3', 'swish_click.wav', 'Knife Draw.WAV'], kind: 'whoosh', lead: 0.12, ring: 0.6 },
  pop: { files: ['Single Camera Click.MP3', 'Mouse Click.WAV', 'Camera Shutter Click.MP3', 'DSLR Camera Click.MP3'], kind: 'pop', lead: 0, ring: 0.4 },
  tick: { files: ['Timer.WAV', 'Gear.WAV', 'Reflex Lens Clicks.MP3', 'digital_counting.mp3'], kind: 'tick', lead: 0, ring: 1.1 },
  cash: { files: ['ding_g5.wav', 'Ding.WAV', 'iPhone Charging.WAV'], kind: 'chime', lead: 0, ring: 0.8, at: 'land' },
  stamp: { files: ['Cinematic Impact.WAV', 'Camera Burst.MP3', 'Rapid Fire Shutter.MP3'], kind: 'hit', lead: 0, ring: 0.7, at: 'stamp' },
  rise: { files: ['Metallic Riser.WAV', 'Reverse Crash.WAV', 'Punch Stop Riser.WAV'], kind: 'whoosh', lead: 0, ring: 1.2 },
  type: { files: ['Mac Typing.WAV', 'Message Tone.WAV'], kind: 'typing', lead: 0, ring: 0.9 },
}

/** Which families fit a graphic kind, best first. */
export const KIND_SFX = {
  number: ['tick', 'cash', 'pop'],
  negation: ['stamp', 'whoosh', 'pop'],
  steps: ['tick', 'pop', 'whoosh'],
  growth: ['rise', 'cash', 'whoosh'],
  comparison: ['whoosh', 'stamp', 'pop'],
  compare: ['whoosh', 'stamp', 'pop'],
  call: ['type', 'pop'],
  statement: ['whoosh', 'pop'],
  list: ['pop', 'whoosh'],
  duration: ['tick', 'pop'],
  proof: ['cash', 'pop'],
  other: ['whoosh', 'pop'],
}
/** How much a kind wants a sound (the first graphic always gets one). */
const WANT = { number: 1, negation: 1, call: 0.9, growth: 0.8, comparison: 0.7, compare: 0.7, steps: 0.6, proof: 0.7, duration: 0.6, list: 0.5, statement: 0.4, other: 0.4 }
const N_KIND = { nwaage: 'comparison', nuhr: 'duration', nkalender: 'number', nteil: 'number', ncheck: 'list', ntrichter: 'steps', nmuenzen: 'number', nchat: 'call', nnotif: 'proof', ngleichung: 'statement', nlupe: 'proof', nprovision: 'number', nroute: 'statement', jkinetic: 'statement', kommentar: 'call', lorbit: 'list' }

/** The kind of a graphic (design, base line scene or designed scene). */
export function graphicKind(x) {
  const k = designKind(x.comp) ?? (x.base ? designKind(x.base) : null)
  if (k) return k === 'comparison' ? 'comparison' : k
  return N_KIND[x.comp] ?? LINE_KIND[x.comp] ?? 'other'
}

const r3 = (x) => Math.round(x * 1000) / 1000

/**
 * ffmpeg arguments that mix `sfx` into a finished video's sound (picture copied): each sound trimmed, high-passed and
 * faded like motion.mjs, at its level minus 6 dB headroom, on a bus the voice ducks; the result limited to -3 dBTP
 * (4x oversampled), no second loudness pass (the storytelling mix is already at -14 LUFS).
 */
export function mixSfxArgs({ video, sfx, out }) {
  const args = ['-v', 'error', '-y', '-i', video]
  const parts = []
  const labels = []
  sfx.forEach((e, j) => {
    args.push('-i', e.file)
    const len = Math.max(0.6, e.maxDur || 1)
    const ms = Math.max(0, Math.round(e.t * 1000))
    const fade = Math.min(0.35, len * 0.4)
    parts.push(`[${j + 1}:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${len.toFixed(3)},highpass=f=150:poles=2,afade=t=out:curve=qsin:st=${(len - fade).toFixed(3)}:d=${fade.toFixed(3)},volume=${((e.gainDb ?? -14) - 6).toFixed(1)}dB,adelay=${ms}|${ms}[sx${j}]`)
    labels.push(`[sx${j}]`)
  })
  parts.push('[0:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[voice][vkey]')
  parts.push(`${labels.join('')}${labels.length > 1 ? `amix=inputs=${labels.length}:duration=longest:dropout_transition=0:normalize=0` : 'anull'},apad[bus]`)
  parts.push('[bus][vkey]sidechaincompress=threshold=0.04:ratio=4:attack=8:release=220:makeup=1[ducked]')
  parts.push('[voice][ducked]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,aresample=192000,alimiter=limit=0.708:attack=0.5:release=50:level=false,aresample=48000[aout]')
  args.push('-filter_complex', parts.join(';'), '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', out)
  return args
}

/**
 * The sounds of the graphics: [{ t, file, gainDb, maxDur, duck, family, comp }]. `inserts` = the video's designed
 * graphics (start, comp, vars), `dir` = assets/sfx-nls. `share` (0.5-0.7) by seed and DNA unless given.
 */
export function graphicSfx(inserts, { dir, seed = 1, share = null, exists = () => true } = {}) {
  const list = [...inserts].filter((x) => Number.isFinite(x.start)).sort((a, b) => a.start - b.start)
  if (!list.length) return []
  const r = rng((seed >>> 0) ^ 0x5f0d)
  const dna = getStyleDna()
  // this install's taste in sound density, inside 50-70 % (the owner's "nicht zu viele")
  const lean = dna ? Math.min(1, Math.max(0, 0.5 + 0.18 * Math.log(dna.weight('sfx', 'density')))) : r()
  const s = share ?? 0.5 + 0.2 * (0.5 * lean + 0.5 * r())
  const n = list.length
  const k = Math.min(n, Math.max(1, Math.min(Math.floor(n * 0.7 + 1e-9), Math.max(Math.ceil(n * 0.5 - 1e-9), Math.round(n * s)))))
  // which graphics: the first always, then by how much the kind wants a sound, with a seeded jitter
  const ranked = list.map((x, i) => ({ x, i, k: i === 0 ? 99 : (WANT[graphicKind(x)] ?? 0.4) + r() * 0.6 })).sort((a, b) => b.k - a.k)
  const on = new Set(ranked.slice(0, k).map((e) => e.i))
  const out = []
  let lastFile = null
  let lastFam = null
  const turn = {}
  list.forEach((x, i) => {
    if (!on.has(i)) return
    const kind = graphicKind(x)
    // the families that fit, the install's favourite first (seeded), the last family moved back
    const fams = rankWeighted(KIND_SFX[kind] ?? KIND_SFX.other, r, `sfx:${kind}`)
    const order = [...fams.filter((f) => f !== lastFam), ...fams.filter((f) => f === lastFam)]
    for (const fam of order) {
      const F = SFX_FAMILIES[fam]
      const files = F.files.filter((f) => exists(`${dir}/${f}`) && `${dir}/${f}` !== lastFile)
      if (!files.length) continue
      const file = `${dir}/${files[(turn[fam] = (turn[fam] ?? Math.floor(r() * files.length)) + 1) % files.length]}`
      const land = Number(x.vars?.landAt)
      const stampAt = Number(x.vars?.stampAt)
      const at = F.at === 'land' && Number.isFinite(land) ? x.start + land : F.at === 'stamp' && Number.isFinite(stampAt) ? x.start + stampAt : x.start - F.lead
      const ring = fam === 'tick' && Number.isFinite(land) ? Math.max(0.6, Math.min(1.4, land)) : F.ring
      // never two within 0.6 s: this graphic stays silent then
      if (out.length && at - out.at(-1).t < 0.6) break
      out.push({ t: r3(Math.max(0, at)), file, gainDb: gainFor(file, DELTA[F.kind] + 1), maxDur: ring, duck: true, family: fam, comp: x.comp })
      lastFile = file
      lastFam = fam
      break
    }
  })
  return out
}
