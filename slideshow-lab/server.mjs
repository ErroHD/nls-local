// Local slideshow lab: pick a sound, press Generieren, get a slideshow or photo video whose text fits the sound's mood
// (from the posts of @elitecoreg / @nls.gen that used it), in their TikTok text look, with an mp4.
// Local only (127.0.0.1), not part of nls-studio, not deployed.
//   node server.mjs   ->  http://127.0.0.1:5199
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { emojiFile, renderSlide, STUDIO } from './render.mjs'
import { pathToFileURL } from 'node:url'
import { makeStory, MOODS } from './story-engine.mjs'

const run = promisify(execFile)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const LIB = path.join(STUDIO, 'docs', 'video-style', 'slideshows-2026-11-18', 'library')
const OUT = path.join(HERE, 'out')
const OWN = path.join(HERE, 'fotos') // drop your own photos here: start_*.jpg, mama_*.jpg / family_*.jpg, anything else = lifestyle
const PORT = Number(process.env.PORT || 5199)
mkdirSync(OUT, { recursive: true })
mkdirSync(path.join(HERE, 'cache'), { recursive: true })

// ---- photos: every usable photo of the NLS "Fotos" Drive folder (tools/fetch_drive_fotos.py), tagged by what it shows
// (drive-fotos/photos.json: business, laptop, call, lifestyle, dubai, sea, car, bro, family, start, night, calm, ...).
// Money screenshots, cash and the cigar photo are excluded there (not scammy). Own extra photos: fotos/ (tagged "lifestyle").
const DRIVE = path.join(HERE, 'drive-fotos')
const QUALITY = path.join(DRIVE, 'quality.json')
/** Usable photos: tagged, not excluded, sharp enough (Laplacian variance >= 180), not very dark (mean luma >= 30), no face close-up (face width <= 28 %). */
// how eye-catching a photo is as the FIRST slide (customer: "das erste Bild muss immer sehr catchy sein")
const WOW = { dubai: 6, pool: 6, car: 5, sea: 4, sunset: 4, golf: 4, sunrise: 3, hotel: 3, travel: 3, city: 2, lifestyle: 2, fun: 1, bro: 1 }
const DULL = { everyday: -5, desk: -4, start: -4, call: -2, phone: -2, selfie: -2, back: -2, alone: -1, night: -1 }
function catchy(tags = [], qq) {
  let k = tags.reduce((n, t) => n + (WOW[t] ?? 0) + (DULL[t] ?? 0), 0)
  if (qq) k += Math.min(4, Math.max(-4, (qq.luma - 80) / 15)) + Math.min(2, (qq.sharp - 180) / 150) // bright and sharp
  return k
}

function photoPool() {
  const list = existsSync(path.join(DRIVE, 'photos.json')) ? JSON.parse(readFileSync(path.join(DRIVE, 'photos.json'), 'utf8')) : []
  const q = existsSync(QUALITY) ? JSON.parse(readFileSync(QUALITY, 'utf8')) : {}
  const ok = (p) => !p.exclude && (!q[p.id] || (q[p.id].sharp >= 180 && q[p.id].luma >= 30 && q[p.id].face <= 0.28))
  const pool = list.filter(ok).map((p) => ({ file: path.join(HERE, p.file), url: `/drive/${p.id}.jpg`, tags: p.tags, title: p.title, id: p.id, catchy: catchy(p.tags, q[p.id]) }))
  if (existsSync(OWN))
    for (const f of readdirSync(OWN).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)))
      pool.push({ file: path.join(OWN, f), url: `/fotos/${encodeURIComponent(f)}`, tags: /^start_/i.test(f) ? ['start'] : /^(mama|family|familie)_/i.test(f) ? ['family'] : ['lifestyle'], own: true })
  return pool
}

// what a slide's text is about -> the photo tags that fit it, strongest first

const FACES = path.join(HERE, 'cache', 'faces.json')
async function facesFor(files) {
  const cache = existsSync(FACES) ? JSON.parse(readFileSync(FACES, 'utf8')) : {}
  const missing = files.filter((f) => !cache[f])
  if (missing.length) {
    try {
      const { stdout } = await run('python', ['-I', path.join(STUDIO, 'worker', 'tools', 'face_boxes.py'), ...missing], { maxBuffer: 8 << 20 })
      JSON.parse(stdout).forEach((b, i) => (cache[missing[i]] = b))
      writeFileSync(FACES, JSON.stringify(cache))
    } catch (e) {
      console.log('faces not found:', String(e.message).slice(0, 120))
    }
  }
  return files.map((f) => cache[f] ?? [])
}

// ---- sounds: every mp3 downloaded from @elitecoreg and @nls.gen, each with the mood of the posts that used it
const MOOD_FILE = path.join(HERE, 'sound-moods.json')
function moodOf(id) {
  const all = existsSync(MOOD_FILE) ? JSON.parse(readFileSync(MOOD_FILE, 'utf8')) : {}
  const m = all[id] ?? { mood: 'realtalk', why: 'neu, noch ohne eigenen Post' }
  return { mood: m.mood, moodLabel: MOODS[m.mood] ?? m.mood, why: m.why }
}
const slug = (t) => String(t || 'sound').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60) || 'sound'
function sounds() {
  const map = new Map()
  // the reference library (other creators' posts and sounds) is not part of the public repo: no sounds then
  if (!existsSync(LIB)) return []
  for (const acc of readdirSync(LIB, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    for (const id of readdirSync(path.join(LIB, acc.name))) {
      const dir = path.join(LIB, acc.name, id)
      if (!existsSync(path.join(dir, 'meta.json'))) continue
      const m = JSON.parse(readFileSync(path.join(dir, 'meta.json'), 'utf8'))
      const s = m.sound
      const views = m.stats.playCount ?? 0
      const has = existsSync(path.join(dir, 'sound.mp3'))
      const prev = map.get(s.id)
      if (prev) {
        prev.uses++
        if (views > prev.bestViews) Object.assign(prev, { bestViews: views, example: m.url })
        if (!prev.url && has) prev.url = `/lib/${acc.name}/${id}/sound.mp3`
        continue
      }
      map.set(s.id, {
        id: s.id,
        title: s.title,
        author: s.author,
        group: s.original ? 'original' : 'licensed',
        duration: s.duration,
        url: has ? `/lib/${acc.name}/${id}/sound.mp3` : null,
        link: `https://www.tiktok.com/music/${slug(s.title)}-${s.id}`,
        uses: 1,
        bestViews: views,
        example: m.url,
        ...moodOf(s.id),
      })
    }
  }
  return [...map.values()].filter((s) => s.url).sort((a, b) => b.bestViews - a.bestViews)
}

// ---- generate: text by the sound's mood, never the last texts or formats again, fresh photos
const HISTORY = path.join(HERE, 'cache', 'history.json')
const { pickSlideStyle } = await import(pathToFileURL(path.join(STUDIO, 'shared', 'slideStyles.js')).href)
const readHistory = () => ({ stories: [], photos: [], outputs: [], textStyles: [], ...(existsSync(HISTORY) ? JSON.parse(readFileSync(HISTORY, 'utf8')) : {}) })
const TRANSITIONS = ['fade', 'fadeblack', 'smoothleft', 'slideleft', 'dissolve', 'cut']
const fitScore = (p, want) => want.reduce((n, t, i) => n + (p.tags.includes(t) ? Math.max(1, 10 - 2 * i) : 0), 0)

/** One photo per slide: best fit for the slide's tags, never twice in this slideshow, not one of the last 15 photos used. */
function choosePhotos(story, pool, history, rand) {
  const recent = new Set(history.photos.slice(-15))
  const used = new Set()
  return story.slides.map((sl, i) => {
    // slide 1 is the hook: the most eye-catching photo wins, the text fit only breaks ties
    const hook = i === 0
    const scored = pool
      .filter((p) => !used.has(p.file) && !(hook && recent.has(p.file))) // a hook photo never repeats from the recent outputs
      .map((p) => ({ p, k: (hook ? (p.catchy ?? 0) * 3 + fitScore(p, sl.tags) * 0.3 : fitScore(p, sl.tags)) - (recent.has(p.file) ? 8 : 0) + rand() * 3 + (p.own ? 2 : 0) }))
      .sort((x, y) => y.k - x.k)
    const top = scored.slice(0, hook ? 3 : 4) // among the best few, so presses differ
    const p = top[Math.floor(rand() * top.length)].p
    used.add(p.file)
    return p
  })
}

/** One press of "Generieren": a whole story for the sound's mood, fitting photos, the text check, the mp4. */
async function generate({ soundId, storyId }) {
  const all = sounds()
  const sound = all.find((x) => x.id === soundId) ?? all[0]
  const history = readHistory()
  const pool = photoPool()
  let lastError = ''
  for (let attempt = 0; attempt < 6; attempt++) {
    const seed = (Date.now() ^ Math.floor(Math.random() * 1e9) ^ (attempt * 7919)) >>> 0
    let r = seed
    const rand = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296)
    const story = makeStory(sound.mood, seed, history, storyId)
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
    // one text style per slideshow (nls-studio shared/slideStyles.js), never one of the last two presses
    const textStyle = pickSlideStyle(history.textStyles, seed)
    for (const [i, sl] of story.slides.entries()) {
      const crop = { zoom: 1 + rand() * 0.06, fx: 0.4 + rand() * 0.2, fy: 0.4 + rand() * 0.2 } // a slightly different window, never a crop onto a hand
      const { png, check } = await renderSlide(sl.text, readFileSync(chosen[i].file), sl.style, { faces: faces[i], crop, textStyle })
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
    const transition = 'cut' // always a hard cut (customer 2026-11-18)
    const show = {
      id, mood: story.mood, moodLabel: MOODS[story.mood], format: story.story, src: story.src, kind: 'slideshow', kindLabel: 'Slideshow',
      key: story.key, hook: story.hook, textStyle, title: '', caption: story.caption, cta: story.cta, audience: story.audience,
      audienceLabel: story.audience === 'warm' ? 'Warm (direkte CTA)' : 'Kalt (weiche CTA)', slides, sound, transition, created: new Date().toISOString(),
    }
    writeFileSync(path.join(dir, 'show.json'), JSON.stringify(show, null, 1))
    const keep = (list, x, n) => [...list, ...[].concat(x)].slice(-n)
    writeFileSync(HISTORY, JSON.stringify({ stories: keep(history.stories, story.story, 60), photos: keep(history.photos, chosen.map((p) => p.file), 30), outputs: keep(history.outputs, { story: story.story, photos: chosen.map((p) => p.id) }, 10), textStyles: keep(history.textStyles ?? [], textStyle, 6) }))
    mp4Once(id).catch((e) => console.error('mp4', e.message))
    show.mp4 = `/out/${id}/slideshow.mp4`
    return show
  }
  throw new Error(`Keine gültige Slideshow erzeugt (${lastError}). Bitte nochmal drücken.`)
}

const renders = new Map()
const mp4Once = (id) => {
  if (!renders.has(id)) renders.set(id, mp4(id))
  return renders.get(id)
}

// ---- mp4: 1080x1920 like TikTok, 3 s per slide (the last one 4 s), a photo video 8 s, short fades, the chosen music
const SLIDE_S = 3
const FADE_S = 0.35
async function mp4(id, soundId) {
  const dir = path.join(OUT, path.basename(id))
  const show = JSON.parse(readFileSync(path.join(dir, 'show.json'), 'utf8'))
  const sound = sounds().find((x) => x.id === (soundId || show.sound?.id)) ?? show.sound
  const n = show.slides.length
  const dur = n === 1 ? [8] : show.slides.map((_, i) => (i === n - 1 ? SLIDE_S + 1 : SLIDE_S))
  const total = dur.reduce((a, b) => a + b, 0) // hard cuts: no overlap between slides
  const args = ['-y', '-v', 'error']
  show.slides.forEach((s, i) => args.push('-loop', '1', '-t', String(dur[i]), '-i', path.join(dir, path.basename(s.url))))
  if (sound?.url) args.push('-stream_loop', '-1', '-i', path.join(LIB, sound.url.replace(/^\/lib\//, '')))
  const f = show.slides.map((_, i) => `[${i}:v]scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30,format=yuv420p[v${i}]`)
  // hard cuts like a TikTok photo slideshow (customer: no fade in/out)
  f.push(`${show.slides.map((_, i) => `[v${i}]`).join('')}concat=n=${n}:v=1:a=0[cat]`)
  const last = 'cat'
  if (sound?.url) f.push(`[${n}:a]atrim=0:${total.toFixed(2)},afade=t=in:d=0.2,afade=t=out:st=${(total - 1).toFixed(2)}:d=1,aresample=44100[a]`)
  args.push('-filter_complex', f.join(';'), '-map', `[${last}]`)
  if (sound?.url) args.push('-map', '[a]', '-c:a', 'aac', '-b:a', '192k')
  const tmp = path.join(dir, 'slideshow.tmp.mp4')
  args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-t', total.toFixed(2), tmp)
  await run('ffmpeg', args, { maxBuffer: 8 << 20 })
  const { renameSync } = await import('node:fs')
  renameSync(tmp, path.join(dir, 'slideshow.mp4'))
  return { url: `/out/${path.basename(id)}/slideshow.mp4`, seconds: Math.round(total * 10) / 10 }
}

// ---- http
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2' }
function sendFile(req, res, file) {
  if (!existsSync(file) || !statSync(file).isFile()) return send(res, 404, 'not found')
  const size = statSync(file).size
  const type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream'
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? '')
  if (m) {
    const start = m[1] ? Number(m[1]) : 0
    const end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 })
    return createReadStream(file, { start, end }).pipe(res)
  }
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' })
  createReadStream(file).pipe(res)
}
const send = (res, code, body, type = 'text/plain; charset=utf-8') => {
  res.writeHead(code, { 'Content-Type': type })
  res.end(typeof body === 'string' ? body : JSON.stringify(body))
}
/** A path inside root, or null when it tries to leave it. */
function inside(root, rel) {
  const p = path.resolve(root, decodeURIComponent(rel))
  return p.startsWith(path.resolve(root) + path.sep) ? p : null
}
async function body(req) {
  let s = ''
  for await (const c of req) s += c
  return s ? JSON.parse(s) : {}
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  const p = url.pathname
  try {
    if (p === '/' || p === '/index.html') return sendFile(req, res, path.join(HERE, 'index.html'))
    if (p === '/api/sounds') return send(res, 200, sounds(), 'application/json')
    if (p === '/api/moods') return send(res, 200, MOODS, 'application/json')
    if (p === '/api/photos') return send(res, 200, photoPool().map(({ url, role, own }) => ({ url, role, own: !!own })), 'application/json')
    if (p === '/api/generate' && req.method === 'POST') return send(res, 200, await generate(await body(req)), 'application/json')
    if (p === '/api/mp4' && req.method === 'POST') {
      const b = await body(req)
      return send(res, 200, await mp4Once(path.basename(String(b.id))), 'application/json')
    }
    if (p.startsWith('/fonts/')) {
      const f = inside(path.join(STUDIO, 'node_modules', '@fontsource', 'tiktok-sans', 'files'), p.slice(7))
      return f ? sendFile(req, res, f) : send(res, 403, 'no')
    }
    if (p.startsWith('/emoji/')) {
      // /emoji/1f6a8.png -> Apple artwork for that codepoint sequence
      const cps = p.slice(7).replace(/\.png$/, '')
      const file = emojiFile(String.fromCodePoint(...cps.split('-').map((h) => parseInt(h, 16))))
      return file ? sendFile(req, res, file) : send(res, 404, 'no emoji')
    }
    for (const [prefix, root] of [['/lib/', LIB], ['/out/', OUT], ['/fotos/', OWN], ['/drive/', path.join(DRIVE, 'jpg')]]) {
      if (p.startsWith(prefix)) {
        const f = inside(root, p.slice(prefix.length))
        return f ? sendFile(req, res, f) : send(res, 403, 'no')
      }
    }
    send(res, 404, 'not found')
  } catch (e) {
    console.error(e)
    send(res, 500, { error: String(e.message ?? e) }, 'application/json')
  }
}).listen(PORT, '127.0.0.1', () => console.log(`slideshow lab on http://127.0.0.1:${PORT}`))
