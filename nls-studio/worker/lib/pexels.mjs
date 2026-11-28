// Stock B-roll from Pexels (free API, key in worker/.env as PEXELS_API_KEY).
// Topic of a sentence -> English search terms -> best file in the wanted orientation,
// preferring 4K, at least Full HD. Files are cached on disk and every clip is used as
// rarely as possible, so videos do not repeat the same stock shot.
import { execFile } from 'node:child_process'
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const API = 'https://api.pexels.com/videos/search'
const execFileP = promisify(execFile)

/**
 * The references grade their b-roll dark and saturated (specs/K1.md: deep blacks, moody), which
 * also keeps white captions readable on it. Bright stock (white tables, sky) gets that look once,
 * cached next to the original as <name>-k.mp4 (max 1920 px long edge, first 12 s). Falls back to
 * the original if ffmpeg fails.
 */
export async function gradeStock(file, { run = execFileP, look = 'night' } = {}) {
  // the references' two stock looks (spec 2026-11-12): hard black-and-white, or cool night blue with muted mids;
  // coloured stock does not exist there
  const out = file.replace(/\.mp4$/i, look === 'mono' ? '-m.mp4' : '-n.mp4')
  if (existsSync(out)) return out
  try {
    // mean luma of the first seconds: only bright clips are pulled down to the references' level
    const probe = await run('ffmpeg', ['-v', 'error', '-t', '3', '-i', file, '-vf', 'scale=160:-2,signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-f', 'null', '-'], { timeout: 60_000 })
    const ys = [...String(probe.stderr ?? '').matchAll(/YAVG=([\d.]+)/g), ...String(probe.stdout ?? '').matchAll(/YAVG=([\d.]+)/g)].map((m) => Number(m[1]))
    const yavg = ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : 100
    const brightness = Math.max(-0.14, Math.min(0, (92 - yavg) / 255)).toFixed(3)
    const gamma = yavg > 125 ? 0.9 : 1
    const vf = [
      "scale='if(gt(iw,ih),min(1920,iw),-2)':'if(gt(iw,ih),-2,min(1920,ih))'",
      look === 'mono' ? `hue=s=0,eq=contrast=1.25:brightness=${brightness}:gamma=${gamma}` : `eq=contrast=1.1:brightness=${(Number(brightness) - 0.04).toFixed(3)}:saturation=0.55:gamma=${gamma},colorbalance=rs=-0.06:bs=0.08:rm=-0.04:bm=0.06`,
      'vignette=angle=PI/6',
      'format=yuv420p',
    ].join(',')
    await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-t', '12', '-an', '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', out], { timeout: 180_000 })
    return existsSync(out) ? out : file
  } catch {
    return file
  }
}

/** Search terms per sentence topic (topics from lib/topics.mjs). Several per topic for variety. */
// German word -> what to show (lower case). Everything else is searched as it is, in German.
export const WORD_QUERIES = {
  // B09 money
  geld: 'euro banknotes counting money', euro: 'euro banknotes counting money', summen: 'cash money slow motion', tausend: 'cash money slow motion', umsatz: 'money spread table', provision: 'cash money slow motion', anteil: 'cash money slow motion', verdient: 'euro banknotes counting money', verdienen: 'euro banknotes counting money',
  // B07 / B16 laptop, B08 desk
  laptop: 'hands typing laptop keyboard close up', online: 'hands typing laptop keyboard close up', internet: 'typing code screen reflection', business: 'programmer dark room screen light', kurs: 'writing notebook desk hands pen', anleitung: 'writing notebook desk hands pen', notizen: 'journal writing close up',
  // B03 / B04 people
  leute: 'crowd walking street slow motion', menschen: 'crowd walking street slow motion', kunden: 'commuters crowd timelapse', kunde: 'commuters crowd timelapse', typen: 'subway station people platform', boys: 'subway station people platform', alle: 'crowd walking street slow motion',
  // B14 work / meeting
  unternehmen: 'coworking space people working', firma: 'coworking space people working', firmen: 'coworking space people working', arbeit: 'coworking space people working', job: 'coworking space people working', team: 'cafe meeting laptop', gespräch: 'cafe meeting laptop', gespräche: 'cafe meeting laptop',
  // B01 / B13 city, B02 balcony
  stadt: 'drone city night aerial lights', dubai: 'drone city night aerial lights', nacht: 'city skyline night rain traffic', freiheit: 'man standing balcony night city back', leben: 'silhouette window night city', traum: 'man standing balcony night city back',
  // B15 stairs, B05 corridor, B06 eye, B11 clouds
  schritt: 'stairs climbing legs slow motion', schritte: 'stairs climbing legs slow motion', weg: 'empty corridor perspective', anfang: 'empty corridor perspective', anfänger: 'stairs climbing legs slow motion', augen: 'extreme close up human eye macro', auge: 'extreme close up human eye macro', siehst: 'extreme close up human eye macro', zeit: 'clouds timelapse sky fast moving', monat: 'clouds timelapse sky fast moving', tagen: 'clouds timelapse sky fast moving', minuten: 'clouds timelapse sky fast moving', zeitaufwand: 'clouds timelapse sky fast moving',
  // phone, trading
  handy: 'hands phone scrolling dark', screenshot: 'hands phone scrolling dark', telefonieren: 'hands phone scrolling dark', krypto: 'bitcoin chart screen', trading: 'stock market chart screen',
  // more words the voiceovers really say (2026-11-14, user: "bei Just Cut ... auch Stock-Videos")
  lager: 'warehouse worker boxes', bau: 'construction site worker', baustelle: 'construction site worker', büro: 'office worker tired desk', schicht: 'factory night shift worker', schichten: 'factory night shift worker',
  chef: 'boss office meeting', gehalt: 'payslip salary paper', lohn: 'payslip salary paper', konto: 'banking app phone balance', bank: 'bank card payment', karte: 'credit card payment', rechnung: 'invoice paper bills',
  miete: 'apartment keys rent', wohnung: 'modern apartment interior', auto: 'luxury car driving night', lambo: 'lamborghini supercar', urlaub: 'beach vacation drone', strand: 'beach waves sunset', meer: 'ocean waves drone',
  hotel: 'luxury hotel lobby', reisen: 'airplane window clouds', flugzeug: 'airplane window clouds', uhr: 'luxury watch wrist', wecker: 'alarm clock morning bed', morgen: 'sunrise city timelapse', abend: 'city lights night timelapse',
  familie: 'family dinner table', mama: 'mother hug family', eltern: 'family dinner table', freunde: 'friends laughing together', schule: 'school classroom', ausbildung: 'apprentice workshop', studium: 'university lecture hall',
  kaffee: 'coffee morning espresso', bett: 'tired man bed morning', müde: 'tired man rubbing eyes', stress: 'stressed man office', angst: 'man worried dark', druck: 'stressed man office', sport: 'gym workout', gym: 'gym workout',
  erfolg: 'businessman success city', sales: 'sales call headset', verkauf: 'sales call headset', verkaufen: 'sales call headset', marketing: 'social media marketing phone', agentur: 'creative agency office', video: 'filming phone camera creator',
  videos: 'filming phone camera creator', tiktok: 'scrolling social media phone', instagram: 'scrolling social media phone', social: 'scrolling social media phone', kommentar: 'typing comment phone', call: 'video call laptop',
  meeting: 'business meeting table', computer: 'computer screen typing night', system: 'gears machine working', skill: 'learning notebook writing', wissen: 'books library study', lernen: 'learning notebook writing',
  produkt: 'product package box', paket: 'delivery package box', shop: 'online shopping laptop', dropshipping: 'delivery package box', ecom: 'online shopping laptop', crypto: 'bitcoin chart screen', aktien: 'stock market chart screen',
  stunden: 'clock time lapse', jahre: 'calendar pages flipping', jahren: 'calendar pages flipping', woche: 'calendar planner week', wochen: 'calendar planner week', montag: 'monday morning commute', wochenende: 'weekend friends rooftop',
  zukunft: 'city skyline sunrise', plan: 'planning notebook desk', ziel: 'mountain summit hiker', motivation: 'runner sunrise training', disziplin: 'early morning workout', fokus: 'focused man working laptop',
}
export const QUERIES = {
  // clean, cinematic, on topic (user, 2026-11-07: "cleanere Stock-Videos"); dark/moody fits the
  // reference grade and keeps white captions readable
  geld: ['counting euro bills close up', 'stock market chart screen', 'payment terminal card tap', 'money stack dark background', 'banking app phone screen', 'credit card payment phone'],
  luxus: ['luxury car interior night', 'sports car city night', 'penthouse view night city', 'luxury apartment interior', 'yacht sea aerial', 'private jet window'],
  reisen: ['dubai skyline drone night', 'airplane window clouds', 'beach aerial turquoise', 'city traffic timelapse night', 'mountain road drive aerial'],
  arbeit: ['typing laptop dark room', 'laptop screen dark office', 'phone notifications closeup', 'minimal desk setup dark', 'video call laptop', 'entrepreneur office night city'],
  mindset: ['man looking at city skyline night', 'sunrise mountain silhouette', 'running at night city', 'chess move closeup dark', 'man walking alone city night', 'boxing training dark gym'],
  vergangenheit: ['empty street night rain', 'tired man desk night', 'alarm clock morning dark', 'bus stop rain night', 'window rain night', 'black and white crowd street'],
  // no waves, clouds or bokeh as filler (user 2026-11-12: "die Stock-Videos passen nicht"): people, city, work
  neutral: ['city aerial drone night', 'man walking city night', 'hands phone scrolling dark', 'people crowd street from above', 'neon city street night', 'hands typing laptop dark', 'man thinking window night', 'office building night lights'],
}

/** Picks the file to download: right orientation, as close to 4K as offered, never below 1080p. */
export function bestFile(video, orientation) {
  const wantPortrait = orientation === 'portrait'
  const files = (video.video_files || []).filter((f) => f.width && f.height && /mp4/.test(f.file_type || 'video/mp4'))
  const fits = files.filter((f) => (wantPortrait ? f.height > f.width : f.width >= f.height) && Math.min(f.width, f.height) >= 1080)
  fits.sort((a, b) => {
    const score = (f) => Math.abs(Math.max(f.width, f.height) - 3840)
    return score(a) - score(b) || (b.fps || 0) - (a.fps || 0)
  })
  return fits[0] || null
}

export function createPexels({ apiKey, cacheDir, fetchImpl = fetch, log = () => {}, grade = gradeStock }) {
  if (!apiKey) return null
  mkdirSync(cacheDir, { recursive: true })
  const usageFile = path.join(cacheDir, 'usage.json')
  const usage = existsSync(usageFile) ? JSON.parse(readFileSync(usageFile, 'utf8')) : {}
  const saveUsage = () => writeFileSync(usageFile, JSON.stringify(usage))
  const recentQueries = []

  // the clip's own description (Pexels page slug, e.g. /video/close-up-of-euro-banknotes-123/) names a word of the search
  const STOP = new Set(['with', 'from', 'over', 'into', 'close', 'shot', 'view', 'dark', 'slow', 'motion', 'background'])
  function aboutQuery(v, q) {
    const slug = String(v.url ?? '').toLowerCase()
    const keys = q.toLowerCase().split(/[^a-z]+/).filter((k) => k.length >= 4 && !STOP.has(k))
    return keys.some((k) => slug.includes(k.slice(0, Math.max(4, k.length - 2))))
  }

  async function search(query, orientation, locale = '') {
    const url = `${API}?query=${encodeURIComponent(query)}&orientation=${orientation}&size=large&per_page=20${locale ? `&locale=${locale}` : ''}`
    const r = await fetchImpl(url, { headers: { Authorization: apiKey }, signal: AbortSignal.timeout(20_000) })
    if (r.status === 429) throw new Error('Pexels: Limit erreicht (zu viele Anfragen)')
    if (!r.ok) throw new Error(`Pexels ${r.status}`)
    return (await r.json()).videos || []
  }

  return {
    /**
     * A local file for this topic, or null. `rand` is the job's seeded RNG so a job is
     * reproducible; `avoid` holds Pexels ids already used in this video.
     */
    async clipFor(topic, orientation, rand, avoid = new Set(), { word = null } = {}) {
      // the clip shows the word that is said (references 2026-11-12: "Laptop" -> a laptop, "Schritt" -> stairs):
      // a known word has its own English search, any other noun is searched in German; best match first
      if (word) {
        const q = WORD_QUERIES[word.toLowerCase()]
        // only results that are about the search (a cat came for "euro banknotes": the reuse penalty pushed the
        // pick down to result 15) and only the first six (user 2026-11-15: "die Stock-Videos sind manchmal falsch")
        const found = (await search(q ?? word, orientation, q ? '' : 'de-DE').catch(() => [])).slice(0, 6).filter((v) => !avoid.has(v.id) && v.duration >= 4 && (!q || aboutQuery(v, q)))
        const hit = found.map((v, i) => ({ v, file: bestFile(v, orientation), k: (usage[v.id] || 0) * 2 + i })).filter((x) => x.file).sort((a, b) => a.k - b.k)[0]
        if (hit) return await take(hit, q ?? word, avoid)
        // nothing that fits: no clip rather than a random one
        return null
      }
      const list = QUERIES[topic] || QUERIES.neutral
      // never the same search twice in a row: the same query returns look-alike clips
      const fresh = list.filter((q) => !recentQueries.includes(q))
      const pool = fresh.length ? fresh : list
      const query = pool[Math.floor(rand() * pool.length)]
      recentQueries.push(query)
      if (recentQueries.length > 4) recentQueries.shift()
      const videos = (await search(query, orientation)).filter((v) => !avoid.has(v.id) && v.duration >= 4)
      const ranked = videos
        .map((v) => ({ v, file: bestFile(v, orientation), k: (usage[v.id] || 0) * 10 + rand() }))
        .filter((x) => x.file)
        .sort((a, b) => a.k - b.k)
      const pick = ranked[0]
      if (!pick) return null
      return await take(pick, query, avoid)
    },
  }
  async function take(pick, query, avoid) {
    {
      const file = path.join(cacheDir, `${pick.v.id}-${pick.file.width}x${pick.file.height}.mp4`)
      if (existsSync(file) && statSync(file).size === 0) rmSync(file, { force: true }) // leftover of a failed download
      if (!existsSync(file)) {
        log(`  Pexels: lade ${pick.v.id} (${pick.file.width}x${pick.file.height}) für "${query}"`)
        const res = await fetchImpl(pick.file.link, { signal: AbortSignal.timeout(180_000) })
        if (!res.ok) throw new Error(`Pexels Download ${res.status}`)
        // download to .part and rename: an interrupted download never sits in the cache as a 0-byte
        // "clip" that breaks later renders (happened on a network drop, 2026-11-07)
        const part = `${file}.part`
        try {
          await pipeline(Readable.fromWeb(res.body), createWriteStream(part))
          renameSync(part, file)
        } catch (e) {
          rmSync(part, { force: true })
          throw e
        }
      }
      usage[pick.v.id] = (usage[pick.v.id] || 0) + 1
      saveUsage()
      avoid.add(pick.v.id)
      const graded = await grade(file, { look: Number(pick.v.id) % 2 ? 'mono' : 'night' })
      return { file: graded, id: pick.v.id, width: pick.file.width, height: pick.file.height, duration: pick.v.duration, author: pick.v.user?.name || '', url: pick.v.url }
    }
  }
}
