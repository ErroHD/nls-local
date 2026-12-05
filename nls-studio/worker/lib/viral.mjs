// Viral videos (Erik's format, docs/video-style/viral-2026-11/SPEC.md): one short sentence over fast own clips, music
// only, the switch on the sound's drop, cuts on the beat, never a call to action. The renderer is Erik's generator
// (worker/viral/clip_build.py, run with the storytelling editor's Python); this module picks the story, the clips,
// the photo and the sound, so every press gives another video.
import { execFile } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { isParty, sceneOf } from './clip-match.mjs'
import { genStory } from './viralgen.mjs'

const execFileP = promisify(execFile)
const HERE = path.dirname(fileURLToPath(import.meta.url))
export const VIRAL_DIR = path.join(HERE, '..', 'viral')
const SOUNDS = new URL('../data/viral-sounds.json', import.meta.url)

// what the clips show: the old life before the drop, the life now after it
// the old life only (owner test 2026-11-30: night fountain, money phone and a whirlpool under "Was soll aus dir mal werden?")
const OLD = ['vergangenheit', 'jung', 'nachdenken', 'frust']
const FLEX = ['luxus', 'dubai', 'auto', 'pool', 'geld', 'fuenfstellig', 'meer', 'jetski', 'aussicht', 'hotel', 'dashboard', 'hochhaus', 'freiheit', 'whirlpool', 'flugzeug', 'reisen', 'bargeld', 'umsatz']
const WORK = ['laptop', 'business', 'dashboard', 'verkauf', 'benachrichtigung', 'handy', 'nacht', 'geld']
const FREE = ['dubai', 'freiheit', 'meer', 'reisen', 'flugzeug', 'aussicht', 'sonnenuntergang', 'strand', 'auto']

/**
 * The story bank: Erik's formats built from the hits of the reference accounts (SPEC 8, 12-14), texts as he wrote them,
 * changed only where they spoke to pupils (Benya: the audience is working people) and to "High-Ticket Sales".
 * sound: the hit the text comes from (its original sound, never swapped) or 'auto' (music with a hard drop).
 */
export const STORIES = [
  // drop: quote over old clips, the hard switch to the life now on the drop of the sound
  { id: 'wenn-doch', mode: 'drop', sound: 'auto', texts: { before: ['Was ist, wenn es nicht klappt?'], after: 'Und was, wenn doch?' }, y: [0.25, 0.25], size: [46, 50], max_len: 14, drop_window: [3, 8], clips: [3, 6] },
  { id: 'high-ticket-1-jahr', mode: 'drop', sound: 'auto', texts: { before: ['Mein Kollege: „Was ist eigentlich High-Ticket Sales?“'], after: 'Ein Jahr später:' }, y: [0.25, 0.25], size: [44, 50], max_len: 15, drop_window: [3, 8], clips: [3, 6] },
  { id: 'frueher-heute', mode: 'drop', sound: 'auto', texts: { before: ['Früher:', '- 40 Stunden die Woche für 1.800 € netto', '- jeden Monat aufs Gehalt gewartet'], after: 'Heute:' }, y: [0.22, 0.25], size: [44, 52], max_len: 16, drop_window: [5, 10], pre_shot: [1.2, 2.4], clips: [5, 6] },
  { id: 'sicherer-job', mode: 'drop', sound: '7695816264995867937', texts: { before: ['„Bleib lieber in deinem sicheren Job.“'], after: 'Nein, danke.' }, y: [0.25, 0.25], size: [44, 52], max_len: 13.4, clips: [2, 6] },
  { id: 'kleines-business', mode: 'drop', sound: '7692850680322657568', texts: { before: ['„Und, wie läuft dein kleines Business?“'], after: 'Besser als dein Job.' }, y: [0.25, 0.25], size: [44, 50], max_len: 17.5, clips: [3, 5] },
  { id: 'lass-anfangen', mode: 'drop', sound: '7670584701593177377', texts: { before: ['„Lass mit High-Ticket Sales anfangen.“', '„Und wenn es nicht klappt?“'], after: 'Es hat geklappt.' }, y: [0.24, 0.42], size: [36, 46], max_len: 5.6, drop_window: [2, 3.6], pre_shot: [1, 1.6], post_shot: [0.45, 0.8], clips: [2, 6] },
  { id: 'ganz-gut', mode: 'drop', sound: '7680242808606838049', texts: { before: ['Nach Feierabend High-Ticket Sales gelernt.'], after: '6 Monate später:' }, y: [0.25, 0.25], size: [44, 44], max_len: 15, drop_window: [3, 8], clips: [3, 6] },
  { id: 'job-weiter', mode: 'drop', sound: '7680978619350502688', texts: { before: ['„Mach doch erstmal deinen Job weiter.“'], after: 'Hab ich. Und nebenbei das hier.' }, y: [0.25, 0.25], size: [44, 44], max_len: 15, drop_window: [3, 8], clips: [3, 6] },
  { id: 'was-aus-mir', mode: 'drop', sound: '7680577720585178400', texts: { before: ['„Was soll aus dir mal werden?“'], after: 'Das hier.' }, y: [0.25, 0.25], size: [44, 46], max_len: 14, drop_window: [3, 8], clips: [3, 5] },
  { id: 'drei-jahre', mode: 'drop', sound: '7675796861491383585', texts: { before: ['2023:\nIch wusste nicht, wohin mit mir.'], after: '2026:' }, y: [0.25, 0.25], size: [44, 50], max_len: 17, drop_window: [4, 9], clips: [4, 5] },
  // cuts: one sentence (or a two-line dialog) the whole video, own clips cut on the sound
  { id: 'richtiges-lernen', mode: 'cuts', sound: '7669842159444462880', texts: ['Sie sagten, ich soll was Richtiges lernen.\nHab ich: High-Ticket Sales.'], max_len: 17, tags: WORK, clips: [0, 7] },
  { id: 'abends-netflix', mode: 'cuts', sound: '7683489190524226849', texts: ['Was ich nach Feierabend mache, statt Netflix zu schauen:'], max_len: 17, tags: WORK, clips: [0, 7] },
  { id: 'bro-schickt', mode: 'cuts', sound: '7677309012710296864', texts: ['Schick das dem Freund, der seit zwei Jahren „irgendwann“ anfangen will.'], max_len: 17, tags: FLEX, clips: [0, 7] },
  { id: 'privat', mode: 'cuts', sound: 'auto', texts: ['Arbeite leise.\nLass die Ergebnisse reden.'], y: [0.45, 0.45], max_len: 14, tags: WORK, clips: [0, 6] },
  { id: 'neidisch', mode: 'cuts', sound: 'auto', texts: ['Wenn du jetzt schon neidisch bist, warte ab, bis ich 25 bin.'], y: [0.45, 0.45], max_len: 15, tags: FLEX, clips: [0, 6] },
  { id: 'eine-karte', mode: 'cuts', sound: '7677309012710296864', texts: ['Irgendwann musst du alles auf eine Karte setzen.'], y: [0.45, 0.45], max_len: 15, tags: FLEX, clips: [0, 6] },
  { id: 'freiheit', mode: 'cuts', sound: 'auto', texts: ['Freiheit heißt, von überall arbeiten zu können.\nNicht 3.000 € netto.'], y: [0.45, 0.45], max_len: 15, tags: FREE, clips: [0, 6] },
  // photo: one photo of him, one sentence, the hit's sound (SPEC 9, 11)
  { id: 'bereit', mode: 'photo', sound: '7692445262169558305', texts: ['Du wirst dich nie bereit fühlen, weil bereit zu sein kein Gefühl ist. Sondern eine Entscheidung.'], y: [0.53, 0.53], size: [56, 56], x: 0.66, text_w: 0.3, len: 9, max_len: 10 },
  { id: 'schlaf', mode: 'photo', sound: '7692147684198583584', texts: ['Lieber keinen Schlaf für meine Ziele, anstatt nur von ihnen zu träumen.'], y: [0.5, 0.5], len: 9, max_len: 10 },
  { id: 'pov-idee', mode: 'photo', sound: '7706978923690609952', texts: ['POV:\nDie 3 Uhr nachts Business-Idee mit Bro hat doch geklappt.'], y: [0.5, 0.5], size: [50, 50], x: 0.62, text_w: 0.32, len: 9, max_len: 10 },
  { id: 'connections', mode: 'photo', sound: '7673867920212102432', texts: ['Und ja, die richtigen Connections bringen dich um Lichtjahre weiter als irgendein Abschluss.'], y: [0.42, 0.42], len: 9, max_len: 10 },
  { id: 'hustle', mode: 'photo', sound: '7672366034292182305', texts: ['Wie sich die nächsten 6 Monate Hustle anhören werden.'], y: [0.36, 0.36], len: 9, max_len: 10 },
  { id: 'haten', mode: 'photo', sound: '7673867920212102432', texts: ['Mich zu haten bringt nichts. Mich interessiert nur mein Geld, meine Familie und wie ich die erste Million mache.'], y: [0.3, 0.3], len: 9, max_len: 10 },
  { id: 'chef-urlaub', mode: 'photo', sound: '7694740733445623072', texts: ['Ein Business aufbauen ist hart. Die nächsten 40 Jahre den Chef nach Urlaub fragen, ist härter.'], y: [0.3, 0.3], len: 9, max_len: 10 },
  { id: 'realistisch', mode: 'photo', sound: '7686896612840426785', texts: ['„Sei doch mal realistisch“\n\nBleib mir bloß fern damit.'], y: [0.3, 0.3], len: 9, max_len: 10 },
  { id: 'angst', mode: 'photo', sound: '7671228508378615072', texts: ['Meine Angst, im Leben nicht erfolgreich zu sein, ist größer als die Angst zu sterben.'], y: [0.3, 0.3], len: 9, max_len: 10 },
  { id: 'unrealistisch', mode: 'photo', sound: '7684021814636432672', texts: ['Wie kann es unrealistisch sein, wenn es jemand schon hat?'], y: [0.3, 0.3], len: 9, max_len: 10 },
  { id: 'vier-uhr', mode: 'photo', sound: '7673203622687149344', texts: ['Es ist egal, ob du um 4 Uhr aufstehst, wenn ich dich bis 16 Uhr schon outperformt habe.'], y: [0.3, 0.3], len: 9, max_len: 10 },
  { id: 'karte-bro', mode: 'photo', sound: '7677309012710296864', texts: ['Es ist Zeit, alles auf eine Karte zu setzen, Bro.'], y: [0.45, 0.45], len: 8, max_len: 9 },
  { id: 'so-jung', mode: 'photo', sound: '7694740733445623072', texts: ['„Warum arbeitest du so viel, du bist doch noch so jung?“'], y: [0.25, 0.25], len: 9, max_len: 10 },
]

// ---------- helpers ----------
export const rng = (seed) => {
  let s = (seed >>> 0) || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)]

export function loadSounds(file = SOUNDS) {
  try {
    return JSON.parse(readFileSync(file, 'utf8')).filter((s) => !s.speech)
  } catch {
    return []
  }
}

/** A story not among the last ones (history.stories), formats alternating; null when the bank is empty. */
// owner 2026-12-03: mostly the before/after on the drop, built new from parts every time (lib/viralgen.mjs)
export const GEN_SHARE = Number(process.env.VIRAL_GEN_SHARE ?? 0.7)
export function pickStory(seed, history = {}, { modes, stories = STORIES, taken, gen = GEN_SHARE, family = null } = {}) {
  // an order titled with a family name ("stimmen", "frueher" ...) gets that family
  if (family) return genStory(seed, history, { family })
  if ((!modes || modes.includes('drop')) && rng((seed >>> 0) ^ 0x51ed27)() < gen) {
    for (let k = 0; k < 4; k++) {
      const g = genStory(seed + k * 104729, history)
      if (!taken?.has(g.id)) return g
    }
  }
  const r = rng(seed)
  // stories another person already got (lib/unique.mjs) are left out while any other story is free
  if (taken?.size) {
    const free = stories.filter((s) => !taken.has(s.id))
    if (free.some((s) => !modes || modes.includes(s.mode))) stories = free
  }
  const recent = new Set((history.stories ?? []).slice(-Math.min(20, stories.length - 3)))
  const lastMode = stories.find((s) => s.id === (history.stories ?? []).at(-1))?.mode
  let pool = stories.filter((s) => (!modes || modes.includes(s.mode)) && !recent.has(s.id))
  const otherMode = pool.filter((s) => s.mode !== lastMode)
  if (otherMode.length) pool = otherMode
  if (!pool.length) pool = stories.filter((s) => !modes || modes.includes(s.mode))
  return pool.length ? pick(r, pool) : null
}

/** The sound file for a story: its own hit if that one is prepared (music only), else 'auto' (any music with a drop). */
export function soundFor(story, sounds = loadSounds()) {
  if (story.sound === 'auto') return 'auto'
  const s = sounds.find((x) => x.id === story.sound)
  return s ? s.file : 'auto'
}

/**
 * Clips for the story from the anonym library: items { id, name, local: { path } } with content tags
 * (data/clip-scenes.json). Never party clips, faces into the camera, dark or excluded clips, none of the recently used.
 */
export function pickClips(items, story, seed, { recent = [], openers = [], exclude = {}, excludeOld = null, scenes, fresh = newClipKeys() } = {}) {
  const r = rng(seed ^ 0x5bd1e995)
  const usable = []
  for (const it of items) {
    // owner 2026-12-03 ("beim Früher immer alte Clips"): his old clips are 1.5-3 s snippets; they may open the drop
    // story as short shots (excludeOld: the shorter limit for them), never the part after the drop
    const shortOnly = !!exclude[it.id] && !!excludeOld && !excludeOld[it.id]
    if ((exclude[it.id] && !shortOnly) || (it.kind && it.kind !== 'video')) continue
    const sc = (it.local?.path && sceneOf(path.basename(it.local.path), scenes)) || sceneOf(it.id, scenes) || sceneOf(it.name ?? '', scenes)
    if (!sc || sc.exclude || !sc.tags?.length || isParty(sc.tags)) continue
    if (shortOnly && !(sc.tags.some((t) => OLD.includes(t)) && !sc.tags.some((t) => FLEX.includes(t) || t === 'lifestyle' || t === 'luxus'))) continue
    usable.push({ file: it.local?.path ?? null, id: it.id, tags: sc.tags, fresh: isNew(it, fresh) ? 2.5 : 0, shortOnly }) // file is filled in after the download
  }
  const used = new Set(recent)
  // a clip in many of the last videos sinks further (owner 2026-12-05: the night car clip was in almost every one)
  const times = new Map()
  for (const id of recent) times.set(id, (times.get(id) ?? 0) + 1)
  const take = (want, n, avoid, old = false) => {
    // the old life before the drop never shows a jet, a pool or money (owner 2026-11-30 test: jet clip under "Mach doch erstmal deinen Job weiter")
    const score = (c) => (old && (c.tags.some((t) => FLEX.includes(t) || t === 'lifestyle' || t === 'luxus') || !c.tags.some((t) => OLD.includes(t))) ? -99 : 0) + c.tags.reduce((k, t) => k + (want.includes(t) ? 3 - want.indexOf(t) / want.length : 0), 0) - (used.has(c.id) ? 3 + 2 * (times.get(c.id) ?? 1) : 0) + r() * 1.5 + c.fresh
    // owner 2026-12-05 ("die Texte passen nicht dazu"): a clip comes in only when it shows something the line is about
    const hits = (c) => old || c.tags.some((t) => want.includes(t))
    const cands = usable.filter((c) => !avoid.has(c.id) && (old || !c.shortOnly) && hits(c) && score(c) > 0.5).sort((a, b) => score(b) - score(a))
    const out = []
    for (const c of cands) {
      if (out.length >= n) break
      // owner 2026-12-04: one jet clip per video at most ("es muss nicht alles einen Jet-Clip haben")
      if (isJet(c) && jets.n >= 1) continue
      if (isJet(c)) jets.n++
      out.push(c)
      avoid.add(c.id)
    }
    return out
  }
  const avoid = new Set()
  const isJet = (c) => c.tags.includes('flugzeug')
  const jets = { n: 0 }
  const lastOpeners = new Set(openers.slice(-8))
  const [nBefore, nAfter] = story.clips ?? [0, 6]
  // owner 2026-11-30: the first second is always his face: a clip tagged gesicht opens the video when there is one
  const isOld = (c) => c.tags.some((t) => OLD.includes(t)) && !c.tags.some((t) => FLEX.includes(t) || t === 'lifestyle' || t === 'luxus')
  // owner 2026-12-04: every video opens with another clip (the same night car clip opened five in a row): a face
  // clip not among the last openers, drawn at random among those that fit
  const faceFirst = (list, fits) => {
    const fresh = list.filter((c) => c.tags.includes('gesicht') && !lastOpeners.has(c.id))
    const extra = usable.filter((c) => !avoid.has(c.id) && c.tags.includes('gesicht') && !lastOpeners.has(c.id) && fits(c) && !(isJet(c) && jets.n >= 1))
    const pool = [...fresh, ...extra]
    if (lastOpeners.size && pool.length) {
      const f = pool[Math.floor(r() * pool.length)]
      const at = list.indexOf(f)
      if (at >= 0) list.splice(at, 1)
      else {
        avoid.add(f.id)
        if (isJet(f)) jets.n++
        if (list.length >= 1) list.pop() // keep the story's clip count
      }
      list.unshift(f)
      return list
    }
    // no fresh face clip: at least no clip that opened one of the last videos goes first
    if (lastOpeners.size && list.length && lastOpeners.has(list[0].id)) {
      const j = list.findIndex((c) => !lastOpeners.has(c.id))
      if (j > 0) list.unshift(...list.splice(j, 1))
      return list
    }
    const i = list.findIndex((c) => c.tags.includes('gesicht'))
    if (i > 0) list.unshift(...list.splice(i, 1))
    else if (i < 0) {
      const f = usable.filter((c) => !avoid.has(c.id) && c.tags.includes('gesicht') && fits(c)).sort(() => r() - 0.5)[0]
      if (f) {
        avoid.add(f.id)
        list.unshift(f)
        if (list.length > 1) list.pop() // keep the story's clip count
      }
    }
    return list
  }
  // a line about today (before_tags): him now before the drop, never the old clips (owner 2026-12-05)
  if (story.mode === 'drop' && story.before_tags) return { before: faceFirst(take(story.before_tags, nBefore, avoid), (c) => c.tags.some((t) => story.before_tags.includes(t))), after: take(story.tags ?? FLEX, nAfter, avoid) }
  if (story.mode === 'drop') return { before: faceFirst(take(OLD, nBefore, avoid, true), isOld), after: take(story.tags ?? FLEX, nAfter, avoid) }
  if (story.mode === 'cuts') return { before: [], after: faceFirst(take(story.tags ?? FLEX, nAfter, avoid), (c) => c.tags.some((t) => (story.tags ?? FLEX).includes(t))) }
  return { before: [], after: [] }
}

/**
 * Owner 2026-11-30 "nimm mehr von den neuen Clips": clips that came with a material update or were tagged by the
 * customer (NLS_HOME/material-update/data and eigene/tags, clip-scenes.json) get +2.5 in the choice.
 */
export function newClipKeys(env = process.env) {
  const keys = new Set()
  if (!env.NLS_HOME) return keys
  for (const p of [path.join(env.NLS_HOME, 'material-update', 'data', 'clip-scenes.json'), path.join(env.NLS_HOME, 'eigene', 'tags', 'clip-scenes.json')]) {
    try {
      for (const k of Object.keys(JSON.parse(readFileSync(p, 'utf8')))) keys.add(k).add(k.split('__')[0])
    } catch {
      // no update yet
    }
  }
  return keys
}
const isNew = (it, keys) => keys.size > 0 && (keys.has(it.id) || (it.local?.path && keys.has(path.basename(it.local.path))))

/** The job file for clip_build.py. photo: a local photo file (photo mode). */
export function makeJob(story, { clips, photo, sound, out }) {
  const job = { mode: story.mode, clip_dir: '.', sound, texts: story.texts, max_len: story.max_len, out }
  for (const k of ['emoji', 'y', 'size', 'x', 'text_w', 'len', 'drop_window', 'pre_shot', 'post_shot']) if (story[k] != null) job[k] = story[k]
  if (story.mode === 'drop') Object.assign(job, { before: clips.before.map((c) => ({ file: c.file })), after: clips.after.map((c) => ({ file: c.file })) })
  if (story.mode === 'cuts') job.clips = clips.after.map((c) => ({ file: c.file }))
  if (story.mode === 'photo') job.photo = photo
  return job
}

/** Height of a text block as a share of the frame (clip_build: block <= 50 % of the width, line pitch ~1.3). */
export function textHeight(text, size = 46, widthShare = 0.5) {
  const perLine = Math.max(8, Math.floor((1080 * widthShare) / (size * 0.52)))
  const lines = String(text).split('\n').reduce((n, p) => n + Math.max(1, Math.ceil(p.length / perLine)), 0)
  return (lines * size * 1.3) / 1920
}

/**
 * Photo format: the text never sits on his head (face boxes from worker/tools/face_boxes.py, normalised). Keeps the
 * story's height when it is free, else moves the block just above or below the head, whichever is closer.
 */
export function offFace(story, faces = []) {
  const y0 = story.y?.[0] ?? 0.46
  const size = story.size?.[0] ?? 46
  const w = story.text_w ?? 0.5
  const h = textHeight(story.texts[0], size, w)
  const cx = story.x ?? 0.5
  let y = y0
  for (const f of faces) {
    const top = f.y - f.h * 0.5 // hair
    const bottom = f.y + f.h * 1.5 // chin and neck
    const xHit = f.x < cx + w / 2 && f.x + f.w > cx - w / 2
    if (!xHit || y + h / 2 < top || y - h / 2 > bottom) continue
    const above = top - 0.02 - h / 2
    const below = bottom + 0.02 + h / 2
    const ok = [above, below].filter((c) => c - h / 2 >= 0.08 && c + h / 2 <= 0.8)
    if (ok.length) y = ok.sort((a, b) => Math.abs(a - y0) - Math.abs(b - y0))[0]
  }
  y = Math.round(y * 1000) / 1000
  return y === y0 ? story : { ...story, y: [y, y] }
}

/** Enough material for the story? (clip_build needs every clip; a drop needs old and new clips) */
export function enough(story, clips, photo) {
  if (story.mode === 'photo') return !!photo
  const [nb, na] = story.clips ?? [0, 6]
  // generated drop stories cut the old part into as many short shots as there are old clips (at least two)
  const needB = String(story.id ?? '').startsWith('gen:') ? Math.min(nb, 2) : nb
  return clips.before.length >= needB && clips.after.length >= Math.min(na, 4)
}

/** Renders the job with Erik's generator and checks the sync rules (test_sync.py); returns { mp4, plan }. */
export async function renderViral(job, { python, jobFile, log = () => {} }) {
  await writeFile(jobFile, JSON.stringify(job, null, 1))
  const env = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', HF_HUB_DISABLE_SYMLINKS_WARNING: '1' }
  const opts = { cwd: VIRAL_DIR, env, maxBuffer: 32 * 1024 * 1024, timeout: 15 * 60_000 }
  const { stdout } = await execFileP(python, [path.join(VIRAL_DIR, 'clip_build.py'), jobFile], opts)
  log(`  ${stdout.trim().split('\n').at(-1)}`)
  const mp4 = job.out
  if (!existsSync(mp4)) throw new Error('Viral-Video wurde nicht geschrieben')
  try {
    await execFileP(python, [path.join(VIRAL_DIR, 'test_sync.py'), mp4], opts)
  } catch (e) {
    throw new Error(`Sync-Prüfung fehlgeschlagen: ${String(e.stdout ?? e.message).trim().split('\n').slice(-3).join(' | ')}`)
  }
  return { mp4, plan: JSON.parse(readFileSync(`${mp4}.plan.json`, 'utf8')) }
}

// ---------- beat grid instead of a third-party sound (NLS Local / public repo) ----------
// The hits' original sounds are other creators' audio and are not shipped. The edit keeps their rhythm: a synthetic
// beat grid (quiet kicks before the drop, loud ones from the drop on, at the sound's own BPM) drives the cuts exactly
// like the sound did; the delivered video is silent and the sound is added in TikTok when posting.

export const SOUND_HINT = 'Sound in TikTok beim Posten hinzufügen'

/** Seconds the quote must stand to be read (clip_build.py read_time). */
export const readTime = (text) => Math.max(2.5, 1.2 + 0.3 * String(text ?? '').split(/\s+/).filter(Boolean).length)

/** BPM and drop of the grid: the story's own hit when it is in the catalogue, else a music entry by seed; the drop
 *  where the edit wants it (after the quote's reading time; for one-sentence cuts on the first cut at 1.5 s). */
export function gridFor(story, sounds = loadSounds(), seed = 1) {
  const music = sounds.filter((s) => !s.speech && s.bpm >= 70 && s.bpm <= 180)
  const own = music.find((s) => s.id === story.sound)
  const m = own ?? (music.length ? music[(seed >>> 0) % music.length] : { bpm: 120 })
  let drop = 1.5
  if (story.mode === 'drop') {
    const before = Array.isArray(story.texts?.before) ? story.texts.before.join(' ') : ''
    drop = Math.max(story.drop_window?.[0] ?? 0, readTime(before)) + 0.3
  }
  return { bpm: Math.round(m.bpm * 10) / 10, drop: Math.round(drop * 100) / 100, from: own ? own.id : m.id ?? null }
}

/** ffmpeg arguments for the grid: a short kick (55 Hz body + click) on every beat, aligned so a beat lands on the drop. */
export function gridArgs({ bpm, drop }, out, len = 30) {
  const P = (60 / bpm).toFixed(5)
  const ph = `mod(t-${drop}+1000*${P},${P})`
  const expr = `if(lt(t,${drop}),0.14,0.85)*(sin(2*PI*55*${ph})*exp(-22*${ph})+0.35*(random(0)*2-1)*exp(-180*${ph}))`
  return ['-v', 'error', '-y', '-f', 'lavfi', '-i', `aevalsrc=exprs='${expr}':s=44100:d=${len}`, '-c:a', 'pcm_s16le', out]
}

export async function writeGrid(grid, out, len = 30) {
  await execFileP('ffmpeg', gridArgs(grid, out, len), { maxBuffer: 16 * 1024 * 1024 })
  return out
}

// ---------- sound pot: the drop lands on the switch (owner 2026-11-30: "nicht zum Beat-Drop gesynct") ----------
// A pot sound plays from its start, but its drop can be anywhere (5 s, 28 s). The measured drop (data/viral-sounds.json,
// by the TikTok id in the file name) is moved to where the edit switches: the quote's reading time for a drop story,
// the first cut (1.5 s) for a cut story.

/** Drop and length measured into the file name ("…-d4.20-l15-<id>.mp3", account sounds 2026-11-30), else the
 *  catalogue entry by the TikTok id; null when neither knows the song. */
export function potInfo(file, sounds = loadSounds()) {
  const base = path.basename(file)
  const m = /-d(\d+(?:\.\d+)?)-l(\d+(?:\.\d+)?)-/.exec(base)
  if (m) return { drop: Number(m[1]), dur: Number(m[2]) }
  const id = /(\d{15,})/.exec(base)?.[1]
  const s = id && sounds.find((x) => x.id === id)
  return s && Number.isFinite(s.drop) ? { drop: s.drop, dur: s.dur } : null
}

/** Seconds the sound still plays once its drop sits at `target` (null when unknown). */
export function potLength(file, target, sounds = loadSounds()) {
  const s = potInfo(file, sounds)
  return s && Number.isFinite(s.dur) ? s.dur - s.drop + target : null
}

/** Measured drop (s) of a pot sound, or null when it is not known. */
export function potDrop(file, sounds = loadSounds()) {
  return potInfo(file, sounds)?.drop ?? null
}

/** Where the edit wants the drop: after the quote can be read (drop story), on the first cut (cut story). */
export function dropTarget(story) {
  if (story.mode !== 'drop') return 1.5
  const before = Array.isArray(story.texts?.before) ? story.texts.before.join(' ') : ''
  let t = Math.max(story.drop_window?.[0] ?? 0, readTime(before)) + 0.3
  // clip_build looks for the drop inside drop_window: keep it there
  if (story.drop_window) t = Math.min(t, story.drop_window[1] - 0.1)
  return Math.round(t * 100) / 100
}

/** ffmpeg arguments: the sound shifted so that `drop` plays at `target` (cut from the front or delayed), 30 s long. */
export function alignArgs(file, drop, target, out, len = 30) {
  const shift = Math.round((drop - target) * 1000) / 1000
  const pre = shift > 0 ? ['-ss', String(shift)] : []
  // every song at the same TikTok level (some pot sounds were 20 dB quieter than others)
  const af = ['-af', [shift < 0 ? `adelay=${Math.round(-shift * 1000)}:all=1` : null, 'loudnorm=I=-14:TP=-1.5:LRA=11'].filter(Boolean).join(',')]
  return ['-v', 'error', '-y', ...pre, '-i', file, ...af, '-t', String(len), '-ac', '2', '-ar', '44100', '-c:a', 'pcm_s16le', out]
}

/** The finished viral video without the grid's clicks: picture untouched, a silent stereo track. */
export async function silence(video, out) {
  await execFileP('ffmpeg', ['-v', 'error', '-y', '-i', video, '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', out], { maxBuffer: 16 * 1024 * 1024 })
  return out
}
