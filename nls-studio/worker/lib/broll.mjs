import { topicOf } from './topics.mjs'
import { categoriesOf as defaultCategories } from './catalog.mjs'

/** Small seeded RNG (mulberry32): same seed, same video; new seed, new video. */
export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const NEUTRAL_P = 0.45
/** Share of Just Cut videos with one quick run of four clips; its extra clips sit in the plan under BURST + sentence id. */
export const BURST_P = 0.4
export const BURST = 'burst:'

/**
 * Chooses Storytelling clips to cut into a Just Cut video.
 * - The first sentence (hook) stays on the face; never two b-roll sentences in a row.
 * - A sentence about a topic (money, past, …) gets a clip of that category when one is left.
 * - Neutral sentences get b-roll about half the time, never an old-life clip.
 * - Within a choice: least used first, then random by seed. No clip twice per video.
 * @param {{id:string,text:string,dropped?:boolean}[]} sentences
 * @param {{id:string,categories:string[]}[]} clips
 * @param {{seed:number, usage?:Record<string,number>}} opts
 * @returns {Record<string,string>} sentence id -> clip id
 */
export function planBroll(sentences, clips, { seed, usage = {}, dense = false, sparse = false, cover = new Set() }) {
  const rand = rng(seed)
  const used = new Set()
  const plan = {}
  const active = sentences.filter((s) => !s.dropped)

  const pick = (filter) => {
    const pool = clips.filter((c) => !used.has(c.id) && filter(c))
    if (!pool.length) return null
    const keyed = pool.map((c) => ({ c, k: (usage[c.id] ?? 0) + rand() * 0.99 }))
    keyed.sort((a, b) => a.k - b.k)
    return keyed[0].c
  }
  const neutral = (c) => !c.categories.includes('vergangenheit')

  // sparse (Just cut, Benya 2026-11-14: "viel zu viele Clips"): a clip only where a sentence names a topic we have
  // clips of, at least three sentences after the last one; the speaker carries the rest
  if (sparse) {
    let last = -9
    // now and then (owner 2026-12-03: "kleine Catches ... 4 schnelle Clips, so alles 0,5 Sekunden ... tak, tak, tak,
    // tak"; "die musst du nicht immer machen, ab und zu für Variation"): in about 4 of 10 videos one topic sentence
    // of at least 1.6 s becomes a quick run of four clips of that topic
    let burstLeft = rand() < BURST_P ? 1 : 0
    active.forEach((s, i) => {
      // a sentence over a dark stretch of the take (lib/darkstart.mjs) always gets a clip, also the first one
      if (cover.has(s.id)) {
        const topic = topicOf(s.text)
        const clip = (topic && topic !== 'vergangenheit' && pick((c) => c.categories.includes(topic) && neutral(c))) || pick(neutral)
        if (clip) {
          used.add(clip.id)
          plan[s.id] = clip.id
          last = i
        }
        return
      }
      if (i === 0 || i - last < 4) return
      const topic = topicOf(s.text)
      if (!topic || topic === 'vergangenheit') return
      if (burstLeft && (s.end ?? 0) - (s.start ?? 0) >= 1.6) {
        const run = []
        for (let k = 0; k < 4; k++) {
          const c = pick((x) => x.categories.includes(topic) && neutral(x) && !run.includes(x))
          if (!c) break
          run.push(c)
          used.add(c.id)
        }
        if (run.length === 4) {
          plan[s.id] = run[0].id
          plan[BURST + s.id] = run.slice(1).map((c) => c.id)
          burstLeft = 0
          last = i
          return
        }
        run.forEach((c) => used.delete(c.id))
      }
      const clip = pick((c) => c.categories.includes(topic) && neutral(c))
      if (!clip) return
      used.add(clip.id)
      plan[s.id] = clip.id
      last = i
    })
    return plan
  }

  // dense (Just Cut with the Studio's brollMax cap): the speaker returns after 1-2 s anyway, so
  // b-roll may follow b-roll and most sentences get one, like the references (a shot every 1-2 s)
  const neutralP = dense ? 0.85 : NEUTRAL_P
  let previousHadBroll = true // the hook counts as "face", so sentence 2 may get b-roll
  active.forEach((s, i) => {
    if (i === 0) return
    if (previousHadBroll && i > 1 && !dense) {
      previousHadBroll = false
      return
    }
    const topic = topicOf(s.text)
    if (!topic && rand() > neutralP) {
      previousHadBroll = false
      return
    }
    const clip = (topic && pick((c) => c.categories.includes(topic))) || pick(neutral)
    if (!clip) {
      previousHadBroll = false
      return
    }
    used.add(clip.id)
    plan[s.id] = clip.id
    previousHadBroll = true
  })
  return plan
}

/** Stable 32-bit seed from a job id: one job always renders the same way, two jobs differ. */
export function seedOf(id) {
  let h = 2166136261
  for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return h >>> 0
}

/**
 * Turns an analysed Studio project into the PUT body that places the b-roll.
 * Rows go back with auto:false so a re-analysis keeps them; `dropped`/`manualDrop`
 * are always sent because the Studio reads a missing value as false.
 */
export function brollEdits(project, anonymLibrary, catalog, usage, seed, categoriesOf = defaultCategories, opts = {}) {
  const clips = anonymLibrary.filter((i) => i.kind === 'video').map((i) => ({ id: i.id, categories: categoriesOf(i.title, catalog) }))
  const plan = planBroll(project.sentences ?? [], clips, { seed, usage, dense: Boolean(opts.dense), sparse: Boolean(opts.sparse), cover: new Set(opts.cover ?? []) })
  const sentences = (project.sentences ?? []).map((s) => {
    // sparse: no Studio auto pick either, the speaker stays
    const row = plan[s.id] ? { id: s.id, brollId: plan[s.id], auto: false, dropped: Boolean(s.dropped), ...(plan[BURST + s.id] ? { brollBurst: plan[BURST + s.id] } : {}) } : opts.sparse ? { id: s.id, brollId: null, auto: false, dropped: Boolean(s.dropped) } : { id: s.id, brollId: s.brollId ?? null, auto: s.auto ?? true, dropped: Boolean(s.dropped) }
    if (s.manualDrop) row.manualDrop = true
    return row
  })
  return { edits: { sentences }, clipIds: Object.values(plan).flat() }
}

/**
 * Storytelling: every voiceover sentence gets its own clip (house rules, REFERENZEN §0b).
 * - Topic sentences get a clip of that category; old-life clips ONLY where the voice talks
 *   about the past (then they may follow each other), never elsewhere.
 * - Other sentences: neutral clips (no old-life), least used first, seeded.
 * - No clip twice per video while unused ones are left.
 * @returns {Record<string,string>} sentence id -> clip id
 */
export function planStory(sentences, clips, { seed, usage = {} }) {
  const rand = rng(seed)
  const used = new Set()
  const plan = {}
  const pick = (filter) => {
    let pool = clips.filter((c) => !used.has(c.id) && filter(c))
    if (!pool.length) pool = clips.filter(filter) // all used: allow a repeat rather than a black gap
    if (!pool.length) return null
    const keyed = pool.map((c) => ({ c, k: (usage[c.id] ?? 0) + (used.has(c.id) ? 100 : 0) + rand() * 0.99 }))
    keyed.sort((a, b) => a.k - b.k)
    return keyed[0].c
  }
  const neutral = (c) => !c.categories.includes('vergangenheit')
  const everyday = (c) => neutral(c) && (c.categories.includes('alltag') || !c.categories.length)
  const active = sentences.filter((x) => !x.dropped).map((s) => ({ s, topic: topicOf(s.text) }))
  // topic sentences first, so a neutral sentence never takes the only money or car clip
  for (const { s, topic } of [...active.filter((x) => x.topic), ...active.filter((x) => !x.topic)]) {
    const clip =
      topic === 'vergangenheit'
        ? pick((c) => c.categories.includes('vergangenheit')) || pick(neutral)
        : topic
          ? pick((c) => c.categories.includes(topic) && neutral(c)) || pick(everyday) || pick(neutral)
          : pick(everyday) || pick(neutral)
    if (!clip) continue
    used.add(clip.id)
    plan[s.id] = clip.id
  }
  return plan
}

/** PUT body for a storytelling project: one clip per sentence, plus the ids to download. */
export function storyEdits(project, anonymLibrary, catalog, usage, seed, categoriesOf = defaultCategories) {
  const clips = anonymLibrary.filter((i) => i.kind === 'video').map((i) => ({ id: i.id, categories: categoriesOf(i.title, catalog) }))
  const plan = planStory(project.sentences ?? [], clips, { seed, usage })
  const sentences = (project.sentences ?? []).map((s) => ({ id: s.id, brollId: plan[s.id] ?? s.brollId ?? null, auto: !plan[s.id], dropped: Boolean(s.dropped) }))
  return { edits: { sentences }, clipIds: [...new Set(Object.values(plan))] }
}
