# One-off patch: server.mjs uses the curated story bank (story-engine.mjs) instead of texts.mjs, filters photos by
# quality (drive-fotos/quality.json) and never reuses a photo within a slideshow or among the last 15 photos used.
import io
import os

p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server.mjs')
s = io.open(p, encoding='utf-8').read()
s = s.replace("import { makeText, MOODS } from './texts.mjs'", "import { makeStory, MOODS } from './story-engine.mjs'")

# photo pool: drop blurry, very dark and face close-up photos
old_pool_start = s.index('function photoPool() {')
old_pool_end = s.index('\n}\n', old_pool_start) + 3
s = s[:old_pool_start] + r"""const QUALITY = path.join(DRIVE, 'quality.json')
/** Usable photos: tagged, not excluded, sharp enough (Laplacian variance >= 180), not very dark (mean luma >= 30), no face close-up (face width <= 28 %). */
function photoPool() {
  const list = existsSync(path.join(DRIVE, 'photos.json')) ? JSON.parse(readFileSync(path.join(DRIVE, 'photos.json'), 'utf8')) : []
  const q = existsSync(QUALITY) ? JSON.parse(readFileSync(QUALITY, 'utf8')) : {}
  const ok = (p) => !p.exclude && (!q[p.id] || (q[p.id].sharp >= 180 && q[p.id].luma >= 30 && q[p.id].face <= 0.28))
  const pool = list.filter(ok).map((p) => ({ file: path.join(HERE, p.file), url: `/drive/${p.id}.jpg`, tags: p.tags, title: p.title, id: p.id }))
  if (existsSync(OWN))
    for (const f of readdirSync(OWN).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)))
      pool.push({ file: path.join(OWN, f), url: `/fotos/${encodeURIComponent(f)}`, tags: /^start_/i.test(f) ? ['start'] : /^(mama|family|familie)_/i.test(f) ? ['family'] : ['lifestyle'], own: true })
  return pool
}
""" + s[old_pool_end:]

a = s.index("const readHistory = () =>")
b = s.index("const renders = new Map()")
s = s[:a] + r"""const readHistory = () => ({ stories: [], photos: [], outputs: [], ...(existsSync(HISTORY) ? JSON.parse(readFileSync(HISTORY, 'utf8')) : {}) })
const TRANSITIONS = ['fade', 'fadeblack', 'smoothleft', 'slideleft', 'dissolve', 'cut']
const fitScore = (p, want) => want.reduce((n, t, i) => n + (p.tags.includes(t) ? Math.max(1, 10 - 2 * i) : 0), 0)

/** One photo per slide: best fit for the slide's tags, never twice in this slideshow, not one of the last 15 photos used. */
function choosePhotos(story, pool, history, rand) {
  const recent = new Set(history.photos.slice(-15))
  const used = new Set()
  return story.slides.map((sl) => {
    const scored = pool
      .filter((p) => !used.has(p.file))
      .map((p) => ({ p, k: fitScore(p, sl.tags) - (recent.has(p.file) ? 8 : 0) + rand() * 3 + (p.own ? 2 : 0) }))
      .sort((x, y) => y.k - x.k)
    const top = scored.slice(0, 4) // among the best four, so presses differ
    const p = top[Math.floor(rand() * top.length)].p
    used.add(p.file)
    return p
  })
}

/** One press of "Generieren": a whole story for the sound's mood, fitting photos, the text check, the mp4. */
async function generate({ soundId }) {
  const all = sounds()
  const sound = all.find((x) => x.id === soundId) ?? all[0]
  const history = readHistory()
  const pool = photoPool()
  let lastError = ''
  for (let attempt = 0; attempt < 6; attempt++) {
    const seed = (Date.now() ^ Math.floor(Math.random() * 1e9) ^ (attempt * 7919)) >>> 0
    let r = seed
    const rand = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296)
    const story = makeStory(sound.mood, seed, history)
    if (story.slides.some((sl) => !String(sl.text).trim()) || /teil 2/i.test(story.slides.map((x) => x.text).join(' '))) {
      lastError = 'leere Slide oder „Teil 2“'
      continue
    }
    const chosen = choosePhotos(story, pool, history, rand)
    const faces = await facesFor(chosen.map((p) => p.file))
    const id = `${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}-${seed.toString(36).slice(0, 4)}`
    const dir = path.join(OUT, id)
    mkdirSync(dir, { recursive: true })
    const slides = []
    let bad = null
    for (const [i, sl] of story.slides.entries()) {
      const crop = { zoom: 1 + rand() * 0.06, fx: 0.4 + rand() * 0.2, fy: 0.4 + rand() * 0.2 } // a slightly different window, never a crop onto a hand
      const { png, check } = await renderSlide(sl.text, readFileSync(chosen[i].file), sl.style, { faces: faces[i], crop })
      if (!check.ok) {
        bad = `Slide ${i + 1}: ${check.reason}`
        break
      }
      const name = `${String(i + 1).padStart(2, '0')}.png`
      writeFileSync(path.join(dir, name), png)
      slides.push({ url: `/out/${id}/${name}`, text: sl.text, cta: !!sl.cta, photo: chosen[i].url, tags: chosen[i].tags, want: sl.tags.slice(0, 4), check })
    }
    if (bad) {
      lastError = bad
      console.log('generate retry:', bad)
      rmSync(dir, { recursive: true, force: true })
      continue
    }
    const transition = TRANSITIONS[Math.floor(rand() * TRANSITIONS.length)]
    const show = {
      id, mood: story.mood, moodLabel: MOODS[story.mood], format: story.story, src: story.src, kind: 'slideshow', kindLabel: 'Slideshow',
      key: story.key, hook: story.hook, title: '', caption: story.caption, cta: story.cta, audience: story.audience,
      audienceLabel: story.audience === 'warm' ? 'Warm (direkte CTA)' : 'Kalt (weiche CTA)', slides, sound, transition, created: new Date().toISOString(),
    }
    writeFileSync(path.join(dir, 'show.json'), JSON.stringify(show, null, 1))
    const keep = (list, x, n) => [...list, ...[].concat(x)].slice(-n)
    writeFileSync(HISTORY, JSON.stringify({ stories: keep(history.stories, story.story, 60), photos: keep(history.photos, chosen.map((p) => p.file), 30), outputs: keep(history.outputs, { story: story.story, photos: chosen.map((p) => p.id) }, 10) }))
    mp4Once(id).catch((e) => console.error('mp4', e.message))
    show.mp4 = `/out/${id}/slideshow.mp4`
    return show
  }
  throw new Error(`Keine gültige Slideshow erzeugt (${lastError}). Bitte nochmal drücken.`)
}

""" + s[b:]
# old helpers no longer used
for name in ['const TOPICS = [', 'const ROLE = {', 'const MOOD_TAGS = {']:
    if name in s:
        i = s.index(name)
        j = s.index('\n]\n', i) + 3 if name.endswith('[') else s.index('\n', i) + 1
        s = s[:i] + s[j:]
if 'export function wantedTags' in s:
    i = s.index('export function wantedTags')
    j = s.index('\n}\n', i) + 3
    s = s[:i] + s[j:]
s = s.replace("const fitScore = (p, want) => want.reduce((n, t, i) => n + (p.tags.includes(t) ? Math.max(1, 10 - i) : 0), 0)\n", '', 1) if s.count('const fitScore') > 1 else s
io.open(p, 'w', encoding='utf-8').write(s)
print('ok')
