/**
 * Source selection for variety: a customer should not get the same take twice, and never one another person got.
 * Ranking = (other people who got it, times this owner used it, times anyone used it, random). Nothing here alters media.
 */
import { othersOf, owners, takenCombos } from './unique.mjs'

/**
 * mine/all/recent: uses per id. owner/owners/combos: who got which main material and which material combinations
 * are given out (lib/unique.mjs), so nobody gets another person's video.
 */
export function usageCounts(rows, owner, excludeJobId) {
  const mine = new Map()
  const all = new Map()
  // how recently each file was used: rows come newest first, so the first job using it sets its rank
  const recent = new Map()
  let k = 0
  for (const r of rows) {
    if (r.id === excludeJobId || !Array.isArray(r.source_ids)) continue
    k++
    for (const id of r.source_ids) {
      if (!recent.has(id)) recent.set(id, k)
      all.set(id, (all.get(id) ?? 0) + 1)
      if (r.owner_email === owner) mine.set(id, (mine.get(id) ?? 0) + 1)
    }
  }
  return { mine, all, recent, owner, owners: owners(rows, excludeJobId).main, combos: takenCombos(rows, excludeJobId) }
}

function shuffle(list, rand) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Least-used first; a shuffle before the stable sort makes the tie-break random. */
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 }
/**
 * Upload time from the Drive folder listing's "last modified" text: "10:42 AM" (today), "Nov 6" (this year,
 * or last year when that lies ahead), "11/13/25" (M/D/YY). 0 when unreadable.
 */
export function driveTime(text, now = new Date()) {
  const t = String(text ?? '').trim()
  // NLS Local lists plain files: their modification time comes as ISO (2026-11-28T14:00:44.897Z)
  if (/^\d{4}-\d{2}-\d{2}T/.test(t)) return Date.parse(t) || 0
  if (/^\d{1,2}:\d{2}/.test(t)) return now.getTime()
  let m = /^([A-Za-z]{3})\w*\.? (\d{1,2})(?:, (\d{4}))?$/.exec(t)
  if (m && MONTHS[m[1].toLowerCase()] != null) {
    const y = m[3] ? Number(m[3]) : now.getFullYear()
    let d = new Date(y, MONTHS[m[1].toLowerCase()], Number(m[2]))
    if (!m[3] && d.getTime() > now.getTime() + 86_400_000) d = new Date(y - 1, d.getMonth(), d.getDate())
    return d.getTime()
  }
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(t)
  if (m) return new Date(Number(m[3].length === 2 ? '20' + m[3] : m[3]), Number(m[1]) - 1, Number(m[2])).getTime()
  return 0
}

/** Material nobody else got first, then least used (this customer, then everyone); among equally used ones the
 *  newest upload first, so new material from the Drive comes into the videos right away (user 2026-11-09). */
export function rank(items, counts, rand = Math.random) {
  const score = (it) => [othersOf(counts, it.id), counts.mine.get(it.id) ?? 0, counts.all.get(it.id) ?? 0]
  return shuffle(items, rand).sort((x, y) => {
    const [a0, a1, a2] = score(x)
    const [b0, b1, b2] = score(y)
    return a0 - b0 || a1 - b1 || a2 - b2 || driveTime(y.modified) - driveTime(x.modified)
  })
}

export function pickJustcut(library, counts, rand = Math.random) {
  const takes = library.filter((it) => it.kind === 'video')
  if (!takes.length) throw new UserError('Im Ordner „Just cut“ liegt kein Video')
  const ranked = rank(takes, counts, rand)
  return { takeId: ranked[0].id, ranked: ranked.map((t) => t.id) }
}

/**
 * One voiceover plus 16–20 pool clips. "Old life" clips (title "Alter Clip …") are what the Studio
 * cuts to on keywords like "früher"; up to three of them join the pool when available.
 */
export function pickStorytelling(audios, anonym, counts, rand = Math.random) {
  const voices = audios.filter((it) => it.kind === 'audio')
  if (!voices.length) throw new UserError('Im Ordner „Audios“ liegt kein Voiceover')
  const clips = anonym.filter((it) => it.kind === 'video')
  if (!clips.length) throw new UserError('Im Ordner „Anonym“ liegen keine Clips')

  // 16–20 clips: a 60–120 s voiceover cuts every ~2.5 s, so a small pool repeats visibly.
  const want = Math.min(clips.length, 16 + Math.floor(rand() * 5))
  const old = rank(clips.filter((c) => c.oldLife), counts, rand)
  const normal = rank(clips.filter((c) => !c.oldLife), counts, rand)
  // At most three old-life clips, and never so many that no normal clip fits.
  const oldSlots = Math.min(3, old.length, normal.length ? want - 1 : want)
  const pool = old.slice(0, oldSlots)
  // Fill with normal clips first, then any remaining old-life ones.
  for (const c of [...normal, ...old.slice(oldSlots)]) {
    if (pool.length >= want) break
    pool.push(c)
  }
  return { voiceoverId: freshestVoice(voices, counts, rand).id, poolIds: pool.map((c) => c.id) }
}

/**
 * The voiceover heard longest ago (user 2026-11-11: "alle Videos sollen verschiedene Audios haben"): one never
 * used first, else the one whose last video is the oldest, so neighbouring videos never share a voice.
 */
export function freshestVoice(voices, counts, rand = Math.random) {
  return rankVoices(voices, counts, rand)[0]
}

/** All voiceovers in that order: none another person got first, then the one heard longest ago. */
export function rankVoices(voices, counts, rand = Math.random) {
  const age = (v) => counts.recent?.get(v.id) ?? Infinity
  return [...rank(voices, counts, rand)].sort((a, b) => othersOf(counts, a.id) - othersOf(counts, b.id) || age(b) - age(a))
}

/** An error whose message is already short German and safe to show the customer. */
export class UserError extends Error {}
