/**
 * No two people ever get the same video (owner 2026-11-21).
 *
 * Two layers:
 * 1. Ranking: material another person already got (a Just Cut take, a voiceover, a viral story, a slideshow text)
 *    comes last. Fresh material first, then what this person had before, only then what someone else had.
 * 2. The combination: format + main material + the other clips/photos form a fingerprint (combo). The same
 *    combo is never given twice, to anyone. The permanent table studio_used_combos (schema-v13.sql) holds every
 *    combo ever handed out (its primary key is the guard, it outlives the 7-day video cleanup); this module
 *    pre-checks recent jobs so the worker can pick another combination instead of failing.
 */
import { createHash } from 'node:crypto'

/**
 * Fingerprint of a video's material. ids[0] is the main material (take, voiceover, story, text) and keeps its
 * place; the rest is a set (order and repeats do not matter: the same clips in another order are the same video).
 */
export function comboKey(format, ids) {
  const list = (ids ?? []).map(String).filter(Boolean)
  if (!format || !list.length) return ''
  const [main, ...rest] = list
  const body = `${main}|${[...new Set(rest)].sort().join(',')}`
  return `${format}:${createHash('sha1').update(body).digest('hex').slice(0, 24)}`
}

/**
 * Combos already given out, from the job rows (newest first, as db.usage() returns them). A row without a stored
 * combo (jobs from before schema-v13) counts with the combo of its source_ids. Failed jobs release theirs.
 */
export function takenCombos(rows, excludeJobId) {
  const out = new Set()
  for (const r of rows ?? []) {
    if (!r || r.id === excludeJobId || r.status === 'fehler') continue
    const k = r.combo || comboKey(r.format, r.source_ids)
    if (k) out.add(k)
  }
  return out
}

/**
 * Who got which material: Map id -> Set of owners. `main` only counts the main material of each job (ids[0]),
 * which is what makes a video "the same story"; `any` counts every id.
 */
export function owners(rows, excludeJobId) {
  const main = new Map()
  const any = new Map()
  const add = (m, id, who) => {
    const s = m.get(id) ?? new Set()
    s.add(who)
    m.set(id, s)
  }
  for (const r of rows ?? []) {
    if (!r || r.id === excludeJobId || !Array.isArray(r.source_ids) || !r.source_ids.length || r.status === 'fehler') continue
    add(main, r.source_ids[0], r.owner_email)
    for (const id of r.source_ids) add(any, id, r.owner_email)
  }
  return { main, any }
}

/** How many other people got `id` as main material (0 = free or only this person's): recent job rows and the
 *  permanent record (counts.others, from withUsed), whichever knows more. */
export function othersOf(counts, id) {
  const s = counts?.owners?.get(id)
  const recent = s ? s.size - (s.has(counts.owner) ? 1 : 0) : 0
  return Math.max(recent, counts?.others?.get(id) ?? 0)
}

/** Adds the permanent record (rows of studio_used_material: { material, others, mine }) to usage counts. */
export function withUsed(counts, used) {
  const others = new Map(counts.others ?? [])
  const mine = new Map(counts.mine)
  for (const u of used ?? []) {
    if (!u?.material) continue
    others.set(u.material, Math.max(others.get(u.material) ?? 0, Number(u.others) || 0))
    mine.set(u.material, Math.max(mine.get(u.material) ?? 0, Number(u.mine) || 0))
  }
  return { ...counts, others, mine }
}

/** The row studio_used_combos keeps for a claimed combination. */
export function comboRow(job, ids, key = comboKey(job.format, ids)) {
  const list = (ids ?? []).map(String).filter(Boolean)
  return { combo: key, owner_email: job.owner_email, format: job.format, main: list[0] ?? '', source_ids: list, job_id: job.id }
}

/** Rows for studio_used_combos from job rows made before the table existed (failed jobs left out). */
export function legacyRows(rows) {
  const out = new Map()
  for (const r of rows ?? []) {
    if (!r || r.status === 'fehler' || !Array.isArray(r.source_ids) || !r.source_ids.length || !r.format) continue
    const row = comboRow(r, r.source_ids)
    if (row.combo && !out.has(row.combo)) out.set(row.combo, row)
  }
  return [...out.values()]
}

/**
 * Tries candidate pickers until one gives a combination nobody has. `attempt(i)` returns { ids } (or null when
 * there is nothing more to try); returns the first free one with its key, or null.
 */
export function firstFree(format, taken, attempt, tries = 8) {
  for (let i = 0; i < tries; i++) {
    const c = attempt(i)
    if (!c) return null
    const key = comboKey(format, c.ids)
    if (key && !taken.has(key)) return { ...c, key }
  }
  return null
}

/** The combination is already in studio_used_combos (primary key; another job or a race got there first). */
export function isComboClash(err) {
  return /duplicate key|23505/i.test(String(err?.message ?? err))
}

/** studio_used_combos / studio_used_material are missing (schema-v13.sql not run yet): the worker keeps working
 *  with its own check on recent jobs. */
export function isMissingTable(err) {
  const m = String(err?.message ?? err)
  return /studio_used_(combos|material)/i.test(m) && /does not exist|could not find|schema cache|404/i.test(m)
}
