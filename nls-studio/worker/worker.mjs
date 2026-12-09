// NLS render worker: claims queued video jobs from Supabase, renders them with the local
// TikTok Studio, uploads the MP4 and marks the job done. One job at a time.
//
//   node worker.mjs            run until Ctrl+C
//   node worker.mjs --once     process at most one job, then exit
//   node worker.mjs --dry      check Supabase, Studio and ffmpeg, claim nothing
import { sceneOf, isParty } from './lib/clip-match.mjs'
import { execFile, spawnSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { promisify } from 'node:util'
import { createWriteStream, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { hostname, tmpdir } from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { loadEnv } from './lib/env.mjs'
import { capBytes, fastFinal, highQuality, fastFinalPreset, finalEncodeArgs, HARD_LIMIT, MB, probeDuration, shrink, shrinkFast, sizeOf } from './lib/media.mjs'
import { clipFits, displaySize, dropFraming, forcedOrientation, outputOk, takeFits } from './lib/aspect.mjs'
import { driveTime, pickJustcut, pickStorytelling, usageCounts, UserError } from './lib/select.mjs'
import { comboKey, comboRow, isComboClash, isMissingTable, legacyRows, othersOf, withUsed } from './lib/unique.mjs'
import { createStudio, ensureStudio, studioBuilt } from './lib/studio.mjs'
import { createSupabase } from './lib/supabase.mjs'
import { createLocalDb, lineDump, localEnv, readPlanFixes, waitForPlan } from './lib/localdb.mjs'
import { cpuBudget, midEncode, threadEnv, venvPython } from './lib/cpu.mjs'
import { finishGraph, onePass, renderLayers, twice as twiceLayer, zoomBase } from './lib/onepass.mjs'
import { profileRoot, sweepChromes } from './lib/chrome.mjs'
import { GB, diskReady } from './lib/disk.mjs'
import { createHeartbeat } from './lib/heartbeat.mjs'
import { formatEntry, writeErrorLog } from './lib/errlog.mjs'
import { cleanupExpired } from './lib/cleanup.mjs'
import { stillOf } from '../shared/stills.js'
import { berlinDay, isDue } from './lib/timer.mjs'
import { brollEdits, rng, seedOf, storyEdits } from './lib/broll.mjs'
import { darkStretches, lumaTrack, sentencesOver } from './lib/darkstart.mjs'
import { applyCapLook, capSystem, enhanceCaptions, flyInSfx, pickCapLook, pickCapSystem, pickFontSet, pickStoryLook } from './lib/caption-fx.mjs'
import { capLookOf, pickCapVariant } from './lib/capvariants.mjs'
import { pickVariant as pickTextVariant, setDnaWeight, variantWeight } from '../shared/textvariants.js'
// the install's style DNA (variety branch) weights the text-style variants when it is there
import('./lib/styledna.mjs').then((m) => m.dnaWeight && setDnaWeight((axis, name) => m.dnaWeight(axis, name))).catch(() => undefined)
import { planKfx } from './lib/kfx.mjs'
import { heardWords, leadSilence, retime, shiftCards, soundOnset } from './lib/heard.mjs'
import { overlayStock, planPunches, planWordStock } from './lib/wordstock.mjs'
import { ERIK_SOUNDS, gainFor } from './lib/sfx-levels.mjs'
import { captionSkip, direct, directedSfx, placeGiants, storyAllowed, storyFilters, textFlySfx, visibleSfx } from './lib/storyfx.mjs'
import { applyCaptionPlan } from './lib/director.mjs'
import { spaceSfx } from './lib/sfx-levels.mjs'
import { captionSfx, planCaptions, planCinema } from './lib/cinema.mjs'
import { planScenes } from './lib/scenes.mjs'
import { planJustcutFx, sentencesFromCards } from './lib/justcutfx.mjs'
import { trimOutro } from './lib/outro.mjs'
import { anchorCards, capsAround, GFX_LOOKS, pickRecipe, refCardSfx, refCards } from './lib/jcref.mjs'
import { parseAmount } from './lib/scenes.mjs'
import { footageHues, footagePalette } from './lib/palette.mjs'
import { harmonizeVars, pickTheme, themeKey, themeVars } from './lib/mgtheme.mjs'
import { mixScenes } from './lib/scenemix.mjs'
import { buildTemplates } from './lib/mgtpl.mjs'
import { mixCamera } from './lib/mgcam.mjs'
import { pickEditStyle, thinToGap } from './lib/editstyle.mjs'
import { replaceWrong as libReplaceWrong, familyKey, familyVars, loadLibrary, mixLibrary, pickFamily, readHistory as readLibHistory, summary as libSummary, writeHistory as writeLibHistory } from './lib/mglib.mjs'
import { applyDesigns, available as designsOf, designKey, designName, KIND_NAMES as DESIGN_KINDS, kindOf as designKindOf, parseDesign, pickDesigns, rankDesigns } from './lib/mgdesign.mjs'
import { loadStyleDna, mixSeed } from './lib/styledna.mjs'
import { cleanGraphics, densityOf, describeStructure, ensureFirstGraphic, fillFaceGaps, graphicByStart, JC_FIRST_BY, pickStructure, shapeWindows, structureKey } from './lib/structure.mjs'
import { graphicSfx, mixSfxArgs } from './lib/mgsfx.mjs'
import { storySfx } from './lib/storymg.mjs'
import { writeVariationStatus } from './lib/variationstatus.mjs'
import { getAnthropicKey } from './lib/secrets.mjs'
import { applyLineScenes, planLineScenes } from './lib/lineplanner.mjs'
import { blankWindows, boostAccent, iconOf, overlayHf, overlayUi, renderHf, showWindows } from './lib/hfinsert.mjs'
import { lightZooms } from './lib/zoom.mjs'
import { deliveryMessage, qaGate, repairFrames } from './lib/qagate.mjs'
import { JC_CAP_STYLES, jcCapRotation, jcCapStyle, toLinePack, JOSEPH_FULL, JOSEPH_OVER, josephPlan, josephBlurs, josephCaptions, josephFrames, josephSfx, refIntroBlock, refChapters, faceAll, refFill, pickRefStyle, refOpener, refPace, refVary, refPunches, refTransitionKinds, refCaptions, refSentencesFromCards, refPills, refPost, refSfx, refTransitions, refZoom } from './lib/refedit.mjs'
// Just cut edits like reference 16.39.52 (user 2026-11-16); JUSTCUT_EDIT=hf brings back the 3D-scene edit of 2026-11-15
const REF_EDIT = process.env.JUSTCUT_EDIT !== 'hf'
// the stacked keyword collage: off | white | adapt | orange forces it, unset = the rotation (lib/keystack.mjs)
// owner rule "one caption style per video": the key-word collage on top of the captions is off by default (2026-11-30)
const KEYSTACK = String(process.env.KEYSTACK ?? 'off').toLowerCase()
// the look of the reference edit: 'joseph' (Joseph | Video Editing, docs/video-style/joseph/SPEC.md; user 2026-11-16) or 'ref' (16.39.52)
const LOOK = ['ref', 'joseph'].includes(process.env.JUSTCUT_LOOK) ? process.env.JUSTCUT_LOOK : 'line' // 'line' = refs 2026-11-17
import { adaptScenes, sampleVideo } from './lib/adaptcolor.mjs'
import { pauseCaptions, spreadStyles } from './lib/erikvary.mjs'
import { fixCaptions, fixText, fixWords } from './lib/wordfix.mjs'
import { applySoundKit, ensureGenKits, pickKit } from './lib/soundkit.mjs'
import { HOOK_FAMILIES } from './lib/hookfx.mjs'
import { planSpeakerCam } from './lib/speakercam.mjs'
import { MG_PACKS, pickFresh } from './lib/variety.mjs'
import { renderErik, stepTimes } from './lib/erik.mjs'
import { markLight } from './lib/contrast.mjs'
import { categoriesOf, loadCatalog } from './lib/catalog.mjs'
import { withOverlay } from './lib/data-overlay.mjs'
import { createPexels } from './lib/pexels.mjs'
import { topicOf } from './lib/topics.mjs'
import { pickPhotos, pickSlideText, renderSlides, zipSlides } from './lib/slideshow.mjs'
import { slideshowMp4Args } from './lib/slidevideo.mjs'
import { TIKTOK_SAFE } from '../shared/slideLayout.js'
import { SLIDE_STYLES } from '../shared/slideStyles.js'
import { A_AXES, A_BACKGROUND, slideVariantById, slideVariants, TOP_TREATS } from '../shared/slideVariants.js'
import { loadEigene } from './lib/eigene.mjs'
import { loadSlidePhotos, makeDoubter, pickDoubterPhotos, pickDoubterSound, soundNote, wantsDoubter } from './lib/doubter.mjs'
import { fitScore, photoFits, photoNeeds, tagsAllow } from './lib/photofit.mjs'
import { listPool, pickSound } from './lib/soundpool.mjs'
import { addMusicBed, dropMixArgs } from './lib/musicbed.mjs'
import { FAMILIES } from './lib/viralgen.mjs'
import { alignArgs, dropTarget, enough, gridFor, loadSounds, makeJob, pickClips, potDrop, potLength, pickStory, renderViral, silence, SOUND_HINT, soundFor, writeGrid } from './lib/viral.mjs'
import { A10, beatTail, comboIds, isAudio10, KI_MATERIAL, kiPool, kiRole, kiWords, planKi, remember as rememberKi, scriptFor } from './lib/kistory.mjs'
import { checkKi, faceCrops, probeClip, renderKi, transcribeVoice } from './lib/kirender.mjs'
import { TIKTOK_DIR } from './lib/paths.mjs'
import { probeVideo, readCards, renderMotion } from './lib/motion.mjs'
import { captionStacks, inkStacks, pickStackLook, sampleWarmth, warmShare } from './lib/keystack.mjs'
import { heicToJpg, isHeif } from './lib/heic.mjs'
import { copyFile, readFile, writeFile } from 'node:fs/promises'

const WORKER_DIR = path.dirname(fileURLToPath(import.meta.url))
// NLS Local (nls-studio/local/server.mjs starts this worker with NLS_LOCAL=1): the queue is the local server, every
// file lives under NLS_HOME, nothing talks to Supabase, Drive or WhatsApp. worker/.env is never read in this mode.
const NLS_LOCAL = process.env.NLS_LOCAL === '1'
const TMP = process.env.WORKER_TMP || path.join(WORKER_DIR, 'tmp')
// face tools (OpenCV 4: CascadeClassifier is gone in OpenCV 5): the system Python as on the render PC, or in NLS Local
// NLS_FACE_PYTHON / the venv it installs (NLS_PYTHON, opencv-python-headless<5)
const SYS_PY = process.env.NLS_FACE_PYTHON || process.env.NLS_PYTHON || 'python'
const ARGS = new Set(process.argv.slice(2))
const ONCE = ARGS.has('--once')
const DRY = ARGS.has('--dry')
// node worker.mjs --local justcut portrait out.mp4 ["Titel"]: renders one video like a queued job, without a
// row in the queue (no daily limit, nothing uploaded), the result copied to out.mp4. For test renders.
const LOCAL = (() => {
  const i = process.argv.indexOf('--local')
  if (i < 0) return null
  const [format, orientation, out, title, take] = process.argv.slice(i + 1)
  if (!format || !out) throw new Error('--local <format> <portrait|landscape> <out.mp4> [title] [take number]')
  return { format, orientation: orientation === 'landscape' ? 'landscape' : 'portrait', out: path.resolve(out), title: title || `Lokal ${format} ${orientation}`, take: take != null ? Number(take) : null }
})()

const IDLE_MS = 10_000
const RETRY_MS = 30_000
const POLL_MS = 1500
const DOWNLOAD_TIMEOUT_MS = 10 * 60_000
const ANALYZE_TIMEOUT_MS = 60 * 60_000
const RENDER_TIMEOUT_MS = 90 * 60_000
/** Library listings are cached by the Studio for 10 min; polling them is cheap. */
const DOWNLOAD_POLL_MS = 3000

const log = (msg) => process.stdout.write(`[${new Date().toLocaleTimeString('de-DE')}] ${msg}\n`)

// the install's style DNA (lib/styledna.mjs): NLS Local creates a random id in NLS_HOME once; it leans every look and
// is mixed into every job seed. Never sent anywhere; the seller's server (no NLS_HOME) runs without one.
const STYLE_DNA = loadStyleDna()
if (STYLE_DNA) log(`Stil-DNA dieser Installation: ${STYLE_DNA.tag}`)
/** The job's seed: its id, with this install mixed in (same take, other PC = other video). */
const jobSeed = (job) => mixSeed(seedOf(job.id))

mkdirSync(TMP, { recursive: true })
let env
try {
  env = NLS_LOCAL ? localEnv() : loadEnv(path.join(WORKER_DIR, '.env'))
} catch (err) {
  log(err.message)
  process.exit(1)
}
if (env.missing.length && !DRY) {
  log(`In .env fehlt oder ist leer: ${env.missing.join(', ')}`)
  process.exit(1)
}
// WORKER_NAME (.env or environment) names several workers on one machine apart (render-pc-w1, -w2); default: the host name.
const WORKER_NAME = process.env.WORKER_NAME || hostname()
const db = NLS_LOCAL ? createLocalDb({ serverUrl: env.serverUrl, home: env.home, workerName: WORKER_NAME, log }) : createSupabase({ ...env, workerName: WORKER_NAME })
// NLS Local names its Studio (STUDIO_IDENT): a Studio of another install on the same port is never used
const studio = createStudio(env.studioUrl, { ident: process.env.STUDIO_IDENT || '' })
const outputDir = env.studioRoot ? path.join(env.studioRoot, 'output') : path.resolve(env.studioDir, '..', 'output')
// this worker's Chrome profiles (motion graphics); swept at start, one fresh profile per launch
const CHROME_PROFILES = profileRoot(TMP, WORKER_NAME)
// The owner's sound pack (copied next to the Studio; STUDIO_SFX_DIR overrides, like in the Studio).
const SFX_DIR = process.env.STUDIO_SFX_DIR || path.resolve(outputDir, '..', 'sfx-nls')
// caches that outlive a job (heard transcripts); NLS Local keeps them in the customer's folder
const WORKER_CACHE = process.env.WORKER_CACHE_DIR || path.join(WORKER_DIR, 'cache')
// portrait Just Cut captions: y is a share of the 16:9 band across the middle (motion/scenes/cinema.js kframe); 1.1 put
// them at ~73 % height, 0.9 centres them at ~63 % (owner 2026-12-03: never in the red zone above the description)
const JC_CAP_Y = 0.9
const HISTORY_FILE = process.env.WORKER_HISTORY_FILE || path.join(WORKER_DIR, 'cache', 'history.json')
// Erik's storytelling editor (owner: "use it for storytelling videos"); portrait only.
const ERIK_ROOT = process.env.ERIK_ROOT || path.resolve(outputDir, '..', 'erik-editor')
// Pexels stock clips land straight in the Studio's stock folder (ids "stock:<file>").
const STOCK_DIR = process.env.STUDIO_STOCK_DIR || path.resolve(outputDir, '..', 'media', 'stock')
const pexels = createPexels({ apiKey: process.env.PEXELS_API_KEY || '', cacheDir: STOCK_DIR, log: (m) => log(m) })
// Caption presets whose fonts are on this PC (fonts/ next to the Studio), rotated per video.
const CAPTION_STYLES = ['anton-yellow-slide', 'poppins-green-karaoke', 'barlow-red-bar', 'poppins-yellow-marker']

/**
 * Finishes a planned clip list: marks cuts into old-life clips (the Studio puts the shutter
 * there) and swaps in Pexels stock where our own clips don't fit: in landscape always (our
 * clips are portrait), in portrait only when no own clip of the sentence's topic was left.
 */
/** The noun a stock clip should show: the longest real noun of the sentence (never its first word). */
const NOUN_STOP = /^(Ganze[sn]?|Sache[n]?|Ding(e|er)?|Mal|Leute|Menschen?|Jahre?n?|Tage?n?|Woche[n]?|Monate?n?|Ende|Anfang|Grund|Beispiel|Frage[n]?|Fall|Weise|Art|Teil|Punkt|Prozent|Euro|Bock|Lust|Ahnung|Möglichkeit(en)?|Thema|Sinn|Stelle)$/
function keyNoun(text) {
  const ws = String(text).replace(/[.,!?;:„“"()]/g, ' ').split(/\s+/).filter(Boolean)
  const nouns = ws.filter((w, i) => i > 0 && /^\p{Lu}\p{Ll}{3,}$/u.test(w) && !NOUN_STOP.test(w))
  return nouns.sort((a, b) => b.length - a.length)[0] ?? null
}

async function finishClips(job, project, edits, library) {
  const byId = new Map(library.map((i) => [i.id, categoriesOf(i.title, catalog)]))
  const landscape = job.orientation === 'landscape'
  const rand = rng(jobSeed(job) + 7)
  const avoid = new Set()
  const stockIds = []
  for (const row of edits.sentences) {
    if (!row.brollId || row.auto) continue
    const text = project.sentences.find((x) => x.id === row.id)?.text ?? ''
    const topic = topicOf(text)
    const cats = byId.get(row.brollId) ?? []
    if (cats.includes('vergangenheit')) {
      row.brollMark = 'past'
      continue // old clips are always our own
    }
    const fits = !topic || cats.includes(topic)
    if (pexels && (landscape || !fits)) {
      try {
        const clip = await pexels.clipFor(topic ?? 'neutral', landscape ? 'landscape' : 'portrait', rand, avoid, { word: keyNoun(text) })
        if (clip) {
          row.brollId = `stock:${path.basename(clip.file)}`
          stockIds.push(row.brollId)
        }
      } catch (e) {
        log(`  Pexels übersprungen: ${e.message}`)
      }
    }
  }
  if (stockIds.length) log(`  ${stockIds.length} Pexels-Clip(s)`)
  return stockIds
}

async function nextCaptionStyle(owner) {
  const last = ((await loadHistory())[owner]?.captions ?? []).slice(-1)[0]
  const options = CAPTION_STYLES.filter((x) => x !== last)
  return options[Math.floor(Math.random() * options.length)]
}

let stopping = false
let lastDiskWarn = 0
/** The job currently being worked on, so Ctrl+C can hand it back to the queue. */
let current = null
/** Short git hash of this checkout, shown on the System page so an outdated machine stands out. */
function codeVersion() {
  if (process.env.WORKER_VERSION) return process.env.WORKER_VERSION.slice(0, 80)
  const r = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: WORKER_DIR, encoding: 'utf8', windowsHide: true })
  return r.status === 0 ? r.stdout.trim().slice(0, 80) : ''
}
const heartbeat = createHeartbeat({ send: (row) => db.heartbeat(row), name: WORKER_NAME, version: codeVersion(), current: () => current, log })
const catalog = loadCatalog()
// clips that never go into a video (Erik's rule: nothing with partying, club, drinks), by Drive id
const EXCLUDE = (() => {
  try {
    return withOverlay('clip-exclude.json', JSON.parse(readFileSync(new URL('./data/clip-exclude.json', import.meta.url), 'utf8')))
  } catch {
    return {}
  }
})()
async function anonymLibrary() {
  return (await studio.library('anonym', true)).filter((i) => !EXCLUDE[i.id])
}

const SCHEDULE_EVERY_MS = 10 * 60_000
let lastSchedule = 0
let lastCleanupDay = ''
const OUTBOX_EVERY_MS = 30_000
let lastOutbox = 0
// permanent record of handed-out combinations (studio_used_combos); false until schema-v13 is run
let comboTable = true
let seeded = false
/** WhatsApp over the linked account, only when WHATSAPP_PC=1 is set in worker/.env. */
let wa = null
async function startWhatsApp() {
  if (process.env.WHATSAPP_PC !== '1' || DRY || wa || NLS_LOCAL) return
  const { createWhatsApp } = await import('./lib/wa-client.mjs')
  wa = createWhatsApp({ sessionDir: path.join(WORKER_DIR, '.wa-session'), qrFile: path.join(TMP, 'whatsapp-qr.png'), log })
}

/** Autopilot: enqueue due daily videos every 10 minutes, clean up once per Berlin day. Never throws. */
async function housekeeping() {
  const now = Date.now()
  // once per start, before any cleanup: combinations of jobs from before studio_used_combos go into the
  // permanent record, so deleting old videos never makes their combination free again
  if (!seeded && comboTable) {
    seeded = true
    try {
      const rows = legacyRows(await db.usage())
      if (rows.length) await db.seedCombos(rows)
    } catch (err) {
      if (isMissingTable(err)) comboTable = false
      else log(`Kombinationen nachtragen fehlgeschlagen (${err.message})`)
    }
  }
  if (isDue(lastSchedule, now, SCHEDULE_EVERY_MS)) {
    lastSchedule = now
    try {
      const n = await db.enqueueScheduled()
      if (n) log(`Autopilot: ${n} Video(s) eingereiht`)
    } catch (err) {
      log(`Autopilot: Einreihen fehlgeschlagen (${err.message})`)
    }
  }
  // Only while connected: claims during start-up or a re-scan would burn the retries.
  if (wa && wa.isReady() && isDue(lastOutbox, now, OUTBOX_EVERY_MS)) {
    lastOutbox = now
    try {
      for (let row = await db.claimOutbox(WORKER_NAME); row && !stopping; row = await db.claimOutbox(WORKER_NAME)) {
        // team-only code (Benya outbox, booking card): loaded only here, never in NLS Local (the public repo has neither)
        const [{ processOutbox }, { renderCard }] = await Promise.all([import('./lib/benya.mjs'), import('../api/_lib/card.js')])
        await processOutbox(row, { db, renderCard, wa, now: () => new Date().toISOString() })
        log(`WhatsApp: Nachricht an Benya (${row.kind}) bearbeitet`)
      }
    } catch (err) {
      log(`WhatsApp-Postausgang fehlgeschlagen (${err.message})`)
    }
  }
  const day = berlinDay(now)
  if (day !== lastCleanupDay) {
    lastCleanupDay = day
    try {
      await cleanupExpired(db, log)
    } catch (err) {
      log(`Aufräumen fehlgeschlagen (${err.message})`)
    }
  }
}

// ---------- messages -------------------------------------------------------------------------

/** Short German reason for the customer: no paths, no tokens, no stack traces. */
function reason(err) {
  const raw = err instanceof UserError ? err.message : null
  if (!raw) return 'Interner Fehler im Render-Worker'
  return raw
    .split(/\r?\n/)[0]
    .replace(/[A-Za-z]:[\\/][^\s"'„“”]*/g, '…')
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '…')
    .slice(0, 200)
}

/** Writes progress/message to the job row, throttled, never backwards, serialised. */
function reporter(jobId) {
  let lastP = 0
  let lastM = ''
  let lastAt = 0
  let chain = Promise.resolve()
  let closed = false
  return {
    set(progress, message, force = false) {
      if (closed || stopping) return
      const p = Math.max(lastP, Math.min(99, Math.round(progress)))
      const now = Date.now()
      if (!force && message === lastM && (p === lastP || now - lastAt < 2000)) return
      lastP = p
      lastM = message
      lastAt = now
      chain = chain.then(() => db.update(jobId, { progress: p, message })).catch((e) => log(`  Fortschritt nicht gespeichert: ${e.message}`))
    },
    async close() {
      closed = true
      await chain
    },
  }
}

// ---------- studio steps ---------------------------------------------------------------------

/** Each Studio phase reports its own 0–100; these map it onto the job's overall progress. */
const ANALYZE_MAP = {
  laden: [5, 10, 'Vorbereiten'],
  transkribieren: [10, 40, 'Untertitel'],
  schneiden: [40, 40, 'Untertitel'],
  rendern: [40, 40, 'Untertitel'],
}
const RENDER_MAP = {
  laden: [40, 40, 'Untertitel'],
  transkribieren: [40, 40, 'Untertitel'],
  schneiden: [40, 65, 'Schneiden'],
  rendern: [65, 90, 'Rendern'],
}
/**
 * Just Cut: about a third of the time comes after the Studio (heard words, faces, the plan, zooms, graphics; measured on a
 * customer PC 2026-11-28: Studio 10 min, after it 5.5 min). Its Studio part ends at 58 %, the steps after it report
 * 60-97 % (JC_STEP), so the ring keeps moving instead of sitting at 90 % (it sat there ~7 min in the customer test).
 */
const JC_ANALYZE_MAP = {
  laden: [3, 6, 'Vorbereiten'],
  transkribieren: [6, 38, 'Untertitel'],
  schneiden: [38, 40, 'Untertitel'],
  rendern: [38, 40, 'Untertitel'],
}
const JC_RENDER_MAP = {
  laden: [42, 42, 'Untertitel'],
  transkribieren: [42, 42, 'Untertitel'],
  schneiden: [42, 48, 'Schneiden'],
  rendern: [48, 58, 'Rendern'],
}
const JC_STEP = { render: 42, check: 58, heard: 60, plan: 66, waitPlan: 68, zoom: 72, captions: 78, graphics: 84, finish: 92, shrink: 94, upload: 97 }

/** Waits for a Studio job; `onAudio(path)` once, when its finished soundtrack is on disk before the picture (Just cut). */
async function waitStudioJob(jobId, map, timeoutMs, report, onAudio = null) {
  const until = Date.now() + timeoutMs
  let missing = 0
  let offline = 0
  // stage timings: how long each Studio phase (laden, transkribieren, schneiden, rendern ...) takes, logged when it ends
  let phase = null
  let phaseSince = performance.now()
  const endPhase = () => {
    if (phase) log(`  ⏱ Studio ${phase} ${((performance.now() - phaseSince) / 1000).toFixed(1)} s`)
    phaseSince = performance.now()
  }
  while (Date.now() < until) {
    if (stopping) throw new UserError('Worker gestoppt')
    let list
    try {
      list = await studio.jobs()
      offline = 0
    } catch (err) {
      if (++offline > 20) throw err
      await sleep(POLL_MS)
      continue
    }
    const j = Array.isArray(list) ? list.find((x) => x.id === jobId) : null
    if (!j) {
      if (++missing > 3) throw new UserError('Studio-Auftrag verschwunden (Studio neu gestartet?)')
    } else {
      missing = 0
      if (j.audio && onAudio) {
        onAudio(j.audio)
        onAudio = null
      }
      if (j.phase !== phase && j.status !== 'queued') {
        endPhase()
        phase = j.status === 'done' ? null : j.phase
      }
      if (j.status === 'error') throw new UserError(j.message || 'Studio-Auftrag fehlgeschlagen')
      if (j.status === 'done') {
        endPhase()
        return j
      }
      const [from, to, msg] = map[j.phase] ?? [null, null, null]
      if (from !== null && j.status === 'running') report.set(from + ((to - from) * (j.percent ?? 0)) / 100, msg)
    }
    await sleep(POLL_MS)
  }
  throw new UserError('Studio braucht zu lange (Zeitlimit erreicht)')
}

/** Starts the Drive downloads and waits until every source is `local`. */
async function downloadAll(sources, report) {
  const ids = sources.map((s) => s.id)
  await studio.download(ids)
  const folders = [...new Set(sources.map((s) => s.folder))]
  const until = Date.now() + DOWNLOAD_TIMEOUT_MS
  while (Date.now() < until) {
    if (stopping) throw new UserError('Worker gestoppt')
    const lists = await Promise.all(folders.map((f) => studio.library(f)))
    const byId = new Map(lists.flat().map((it) => [it.id, it]))
    let local = 0
    let received = 0
    let total = 0
    let retrigger = false
    for (const id of ids) {
      const it = byId.get(id)
      if (!it) throw new UserError('Quelle liegt nicht mehr im Drive-Ordner')
      const st = it.local?.state
      if (st === 'error') throw new UserError(`Download fehlgeschlagen: ${it.local.message}`)
      if (st === 'local') {
        local++
        received += it.size ?? 0
        total += it.size ?? 0
      } else if (st === 'downloading') {
        received += it.local.received ?? 0
        total += it.local.total ?? it.size ?? 0
      } else {
        retrigger = true
        total += it.size ?? 0
      }
    }
    if (local === ids.length) return byId
    if (retrigger) await studio.download(ids)
    report.set(3 + (total > 0 ? (2 * received) / total : 0), 'Material wird geladen')
    await sleep(DOWNLOAD_POLL_MS)
  }
  throw new UserError('Download dauert zu lange (über 10 Minuten)')
}

/** Where the Studio wrote the render; falls back to fetching it over HTTP into tmp/. */
async function locateOutput(renderJob, projectId, temps, tag) {
  let url = typeof renderJob.output === 'string' ? renderJob.output : null
  if (!url) url = (await studio.getProject(projectId))?.renders?.[0]?.url ?? null
  if (!url) throw new UserError('Studio hat kein fertiges Video geliefert')
  const name = decodeURIComponent(url.split('/').pop())
  const local = path.join(outputDir, name)
  if (existsSync(local)) {
    // NLS Local: the delivered copy in Videos is the customer's file; the Studio render (about 100 MB per Just Cut)
    // would otherwise stay in work/studio/output forever and fill a small Mac's disk (2026-12-02)
    if (NLS_LOCAL) temps.push(local, local.replace(/\.mp4$/i, '.cards.json'))
    return local
  }
  const tmp = path.join(TMP, `${tag}-render.mp4`)
  const res = await studio.fetchFile(url)
  await pipeline(Readable.fromWeb(res.body), createWriteStream(tmp))
  temps.push(tmp)
  return tmp
}

/** Motion graphics from the Studio's card timeline. Never fails the job: without them the video is still fine. */
/** Per customer: the looks of the last videos, so the next one differs (REFERENZEN §8). */
async function loadHistory() {
  try {
    return JSON.parse(await readFile(HISTORY_FILE, 'utf8'))
  } catch {
    return {}
  }
}
async function remember(owner, plan) {
  const all = await loadHistory()
  const h = all[owner] ?? { palettes: [], fonts: [], hooks: [] }
  const push = (k, v) => (h[k] = [...(h[k] ?? []), v].slice(-5))
  if (plan.look) {
    push('palettes', plan.look.palette)
    push('fonts', plan.look.fonts)
  }
  if (plan.captionStyle) push('captions', plan.captionStyle)
  // generated caption variants: kept long, a variant comes back only when most of the pool has been used
  if (plan.capVariant) h.capVariants = [...(h.capVariants ?? []), plan.capVariant].slice(-2400)
  if (plan.erikStyle) push('styles', plan.erikStyle)
  if (plan.hook) push('hooks', plan.hook)
  if (plan.fontSet) push('fontSets', plan.fontSet)
  if (plan.capLook) push('capLooks', plan.capLook)
  if (plan.capAnim) push('capAnims', plan.capAnim)
  if (plan.refStyle) push('refStyles', plan.refStyle)
  if (plan.erikDesign) push('erikDesigns', plan.erikDesign)
  if (plan.cutFxName) push('cutFx', plan.cutFxName)
  if (plan.moneyLook) push('moneyLooks', plan.moneyLook)
  if (plan.openFlash) push('openFlash', plan.openFlash)
  if (plan.hookFams) push('hookFams', plan.hookFams)
  if (plan.verdict) push('verdicts', plan.verdict)
  if (plan.cta) push('ctas', plan.cta)
  if (plan.opener) h.openers = [...(h.openers ?? []), plan.opener].slice(-10)
  if (plan.openKind) push('openKinds', plan.openKind)
  if (plan.profile) push('profiles', plan.profile)
  if (plan.soundKit) push('soundKits', plan.soundKit)
  if (plan.mgPack) push('mgPacks', plan.mgPack)
  if (plan.capSystem) push('capSystems', plan.capSystem)
  if (plan.stackLook) push('stackLooks', plan.stackLook)
  if (plan.mgTheme) push('mgThemes', plan.mgTheme)
  if (plan.mgComps) push('mgComps', plan.mgComps)
  if (plan.mgDesign) push('mgDesigns', plan.mgDesign)
  if (plan.structure) push('structures', plan.structure)
  if (plan.storyDesign) push('storyDesigns', plan.storyDesign)
  if (plan.storyTheme) push('storyThemes', plan.storyTheme)
  if (plan.jcCaps) push('jcCaps', plan.jcCaps)
  if (plan.jcGfx) push('jcGfx', plan.jcGfx)
  if (plan.jcRecipe) push('jcRecipes', plan.jcRecipe)
  if (plan.editStyle) push('editStyles', plan.editStyle)
  // the camera grammars of the last videos (lib/mgcam.mjs: the next video starts with other ones)
  if (plan.camGrammars?.length) h.camRuns = [...(h.camRuns ?? []), plan.camGrammars].slice(-6)
  // the library ids and the look family this customer was shown (NLS_HOME/mglib-history.json, lib/mglib.mjs)
  if (plan.mgLib?.length || plan.mgFamily) {
    try { writeLibHistory(owner, { ids: plan.mgLib ?? [], family: plan.mgFamily, seqs: plan.mgSeqs ?? [] }) } catch (e) { log(`  Bibliothek-Verlauf nicht gespeichert: ${e.message}`) }
  }
  // how many videos this customer has, and the designs the last ones showed (variation status for the customer's Claude)
  h.videos = (Number(h.videos) || 0) + 1
  if (plan.mgShownComps?.length) h.shownComps = [...(h.shownComps ?? []), plan.mgShownComps].slice(-5)
  all[owner] = h
  mkdirSync(path.dirname(HISTORY_FILE), { recursive: true })
  await writeFile(HISTORY_FILE, JSON.stringify(all))
  // NLS Local: the variation status beside the history (variation.json: when to invent a new look, what is registered)
  if (NLS_LOCAL && process.env.NLS_HOME) writeVariationStatus(process.env.NLS_HOME, h, { log })
}

const execFileP = promisify(execFile)

/** A 360 px frame next to the video in storage (`<id>.jpg`): the folder page shows it instead of decoding every full
 *  1080p file on the phone. Best effort: without it the page shows the format's poster. */
async function uploadStill(job, file, duration, temps) {
  const still = path.join(TMP, `${job.id}-still.jpg`)
  try {
    await execFileP('ffmpeg', ['-v', 'error', '-y', '-ss', String(Math.min(1, duration / 2)), '-i', file, '-frames:v', '1', '-vf', 'scale=360:-2', '-q:v', '5', still])
    temps.push(still)
    await db.upload(stillOf(`${job.owner_email}/${job.id}.mp4`), still, 'image/jpeg')
  } catch (err) {
    log(`  Vorschaubild übersprungen: ${err.message}`)
  }
}

/** 'portrait' | 'landscape' of a local video (honours the rotation tag of phone recordings). */
async function orientationOf(file) {
  try {
    const { stdout } = await execFileP('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:stream_side_data=rotation', '-of', 'json', file])
    const st = JSON.parse(stdout).streams?.[0] ?? {}
    const rot = Math.abs(Number((st.side_data_list ?? []).find((d) => d.rotation != null)?.rotation ?? 0))
    const [w, h] = rot === 90 || rot === 270 ? [st.height, st.width] : [st.width, st.height]
    return w > h ? 'landscape' : 'portrait'
  } catch {
    return null
  }
}

/**
 * renderMotion with retries: the headless browser can crash on launch (Windows 0xC0000409, 2026-11-14), and the
 * video then went out with no captions or graphics at all, marked done. Three tries; after that the job fails.
 */
async function renderMotionRetry(opts, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      return await renderMotion({ profileRoot: CHROME_PROFILES, ...opts })
    } catch (e) {
      const transient = /launch the browser|browser is already running|Target closed|Protocol error|Session closed|Navigation timeout|socket hang up/i.test(String(e?.message))
      if (!transient || i >= tries) throw e
      log(`  Grafik-Browser abgestürzt (${String(e.message).slice(0, 60)}), Versuch ${i + 1} von ${tries}`)
      await new Promise((r) => setTimeout(r, 2000 * i))
    }
  }
}

// landscape captions in the Iman Gadzhi style (user 2026-11-15: "ich mag die Schrift nicht bei den Querformat-Videos",
// "mehr Iman-Gadzhi-Style"): Montserrat, lower case, white, one line; each word turns from Light to Bold when said
// Just cut captions in the look of the SuperX references (robj3d3, 2026-11-13; user 2026-11-15: "die Untertitel sind
// richtig scheiße, keine Animation, die Font ist übel"): one centred line in a tight white sans, the key word in a
// serif italic in the accent with a glow, every word rising out of blur
// Just cut captions from the people references (2026-11-15, docs/video-style/refs-2026-11-15/SPEC.md): small words around
// one big key word, white, lower case, each word rising out of a short blur; no glow, no colour, no box
// 2026-11-15 (later): the stack sat on his face and read as buggy -> a lower third: one line bottom left with a thin
// line beside it, every word rising out of a short blur as it is said; never over the face
const REF_CAPS = { name: 'lower-third', system: 'slide', motion: 'cut', weight: 700, track: -0.02, gap: 0.28, flat: true, flatSize: 0.058, anim: 'riseblur', clean: true, scrim: 'strong', keyInk: '#ffffff', bar: '#ffffff', align: 'left', x: 0.07, y: 0.86 }
const SUPERX_CAPS = { name: 'superx', system: 'slide', motion: 'cut', weight: 640, track: -0.035, flat: true, keySerif: true, keyGlow: true, serifScale: 1.22, anim: 'riseblur', clean: true, scrim: 'strong', gap: 0.3, align: 'center', x: 0.5, keyInk: '#E0B062' }
const IMAN_CAPS = { name: 'iman', system: 'slide', motion: 'cut', font: 'mont', weight: 700, track: -0.01, lower: true, weightKaraoke: true, flat: true, flatSize: 0.072, clean: true, scrim: true, keyInk: '#ffffff' } // 0.052 Light was too thin on bright footage

/** Where the face is, twice a second ([{t, cx, cy, w}] normalised), or [] when it cannot be read. */
async function faceTrack(file) {
  try {
    const { stdout } = await execFileP(SYS_PY, ['-I', path.join(WORKER_DIR, 'tools', 'face_x.py'), file], { maxBuffer: 16 * 1024 * 1024, timeout: 180_000 })
    const d = JSON.parse(stdout)
    log(`  Gesicht: ${d.length} Messpunkte`)
    return Array.isArray(d) ? d : []
  } catch (e) {
    log(`  Gesicht nicht erkannt (${String(e.message).slice(0, 80)})`)
    return []
  }
}

/** The HyperFrames scenes' variables: length, accent, number, the video's theme; the UI cards in Joseph's skin. */
function prepHf(hfIns, plan, uiIns, refT) {
  hfIns.forEach((x, i) => (x.vars = { ...x.vars, dur: Math.round((x.end - x.start) * 100) / 100, accent: x.vars?.accent ?? boostAccent(plan.hfAccent), n: x.vars?.n ?? String(i + 1).padStart(2, '0') }))
  // the theme reaches every scene: colours where a scene takes them, fonts / stroke / glow through lib/mgtheme.mjs
  if (plan.mgVars) hfIns.forEach((x) => (x.vars = { ...x.vars, ...plan.mgVars, ...(String(x.comp).startsWith('l') || x.comp === 'jkinetic' ? {} : { accent: plan.mgVars.accent }) }))
  if (refT?.look === 'joseph') for (const x of uiIns) if (x.comp === 'uicard') x.vars = { ...x.vars, skin: 'joseph' }
}

async function addMotion(file, projectId, temps, tag, report, job) {
  try {
    const cardsFile = (await studio.getProject(projectId))?.renders?.[0]?.cardsFile
    let cards = await readCards(file, cardsFile)
    if (!cards) return file
    // Just cut: every caption, card and graphic is timed by what is really heard in the rendered file, and a
    // silent start is cut off (the Studio's word times are estimates: captions ran 4.5 s ahead of the voice)
    // the face track does not wait for the transcription: measured beside it on the same file (used when no silence
    // is cut off the start, else measured again on the trimmed file)
    const early = job?.format === 'justcut' && (REF_EDIT || cards.orientation === 'landscape' || cards.width > cards.height) ? { file, faces: faceTrack(file) } : null
    if (job?.format === 'justcut' && Array.isArray(cards.sentences) && cards.sentences.length) {
      try {
        report.set(JC_STEP.heard, 'Wörter werden gehört', true)
        if (job.earlyHeard) await job.earlyHeard
        const heard = await heardWords(file, { erikRoot: ERIK_ROOT, tmpDir: TMP, cacheDir: path.join(WORKER_CACHE, 'heard') })
        if (heard?.length) {
          cards = { ...retime(cards, heard), heard }
          const cut = leadSilence(heard)
          void soundOnset
          if (cut > 0) {
            const trimmed = path.join(TMP, `${tag}-trim.mp4`)
            await execFileP('ffmpeg', ['-v', 'error', '-y', '-ss', String(cut), '-i', file, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', trimmed], { maxBuffer: 16 * 1024 * 1024 })
            temps.push(trimmed)
            file = trimmed
            cards = shiftCards(cards, cut)
            log(`  Stille am Anfang: ${cut} s abgeschnitten`)
          }
          log(`  Wort-Zeiten gehört: ${heard.length} Wörter`)
        }
      } catch (e) {
        log(`  Wort-Zeiten nicht gehört (${String(e.message).slice(0, 90)}), Schätzung bleibt`)
      }
    }
    report.set(job?.format === 'justcut' ? JC_STEP.plan : 88, job?.format === 'justcut' ? 'Grafiken werden geplant' : 'Motion Graphics', true)
    const out = path.join(TMP, `${tag}-motion.mp4`)
    let r
    if (Array.isArray(cards.sentences) && cards.sentences.length) {
      const seed = jobSeed(job)
      // the words Whisper mishears in this niche (BIS-Modell, VU ...) and phrases kept in one caption ("A bis Z")
      if (job.format === 'justcut' && Array.isArray(cards.words)) cards = { ...cards, words: fixWords(cards.words.map((w) => ({ ...w, w: w.text, s: w.start, e: w.end }))).map(({ w, s, e, ...x }) => ({ ...x, text: w, start: s, end: e })), sentences: cards.sentences.map((x) => ({ ...x, text: fixText(x.text) })), ...(Array.isArray(cards.heard) ? { heard: fixWords(cards.heard.map((w) => ({ ...w, w: w.text, s: w.start, e: w.end }))).map(({ w, s, e, ...x }) => ({ ...x, text: w, start: s, end: e })) } : {}) }
      const plan = planScenes(cards, { seed, format: job.format === 'storytelling' ? 'storytelling' : 'justcut', history: (await loadHistory())[job.owner_email] ?? {} })
      // cinema layer between the house graphics (references 2026-11-07): word cards, chapter cards,
      // in landscape also keyword clusters beside him (portrait: the Studio captions sit there)
      const landscape = cards.orientation === 'landscape' || cards.width > cards.height
      // only graphics that exist in the references or are Erik's proven ones (pill, two-line titles and
      // tickers are not in any reference); their sounds go with them
      // Just cut (user 2026-11-14: "sehr schlecht ... die Effekte und Motion Graphics passen nie"): only the Studio's
      // money and list graphics; its titles, comment and end cards give way to ours (hook titles, CTA end card)
      const KEEP = job.format === 'justcut' ? new Set([]) /* Benya 2026-11-14: only our full-screen graphics */ : new Set(['slotNumber', 'balanceCard', 'bigTitle', 'checklist', 'commentCard', 'splitLabels', 'endCard', 'count']) // chips/strike: the blue strike cards do that like K3
      // nothing small in the first 2.5 s (user: the little graphic at the start looked unclean); the
      // video opens on the letterbox and the captions
      const dropped = plan.scenes.filter((x) => !KEEP.has(x.type) || (x.type !== 'endCard' && x.start < 2.5))
      plan.scenes = plan.scenes.filter((x) => KEEP.has(x.type) && (x.type === 'endCard' || x.start >= 2.5))
      plan.sfx = plan.sfx.filter((f) => !dropped.some((x) => f.t >= x.start - 0.3 && f.t <= x.end))
      // Just cut: none of the word / chapter cards (they showed half sentences that contradicted the voice, and
      // sentences ran off the left edge)
      let cin = job.format === 'justcut' ? { scenes: [], sfx: [], hide: [] } : planCinema({
        sentences: cards.sentences,
        words: cards.words,
        duration: cards.duration,
        orientation: landscape ? 'landscape' : 'portrait',
        seed,
        busy: plan.scenes.map((x) => [x.start, x.end]),
        sfxTimes: [...plan.sfx.map((x) => x.t), ...(cards.sfx ?? []).map((x) => x.t)],
        clusters: false, // the continuous captions below carry the keywords
        cardShare: 0.22,
      })
      // storytelling: Claude director (Workflow 2) when a key is stored, else the trained rules
      const story = job.format === 'storytelling'
      const hist0 = (await loadHistory())[job.owner_email] ?? {}
      const dir = !story ? null : await direct({ db, words: cards.words, sentences: cards.sentences, duration: cards.duration, orientation: landscape ? 'landscape' : 'portrait', seed, history: hist0, busy: plan.scenes.map((x) => [x.start, x.end]), log })
      if (dir) {
        const ds = storyAllowed(dir.d.scenes)
        cin = { scenes: ds, sfx: directedSfx(ds, plan.sfx.map((f) => f.t)), hide: [...dir.d.hide] }
        report.cost = dir.costEur
      } else if (story) {
        // trained K graphics (Workflow 1) + liquid glass plates by rule
        const k = planKfx({ sentences: cards.sentences, words: cards.words, duration: cards.duration, orientation: landscape ? 'landscape' : 'portrait', seed, busy: [...plan.scenes, ...cin.scenes].map((x) => [x.start, x.end]) })
        // no giant words / glass any more (user 2026-11-08); their sounds go with them
        const kept = storyAllowed(k.scenes)
        cin.scenes.push(...kept)
        cin.sfx.push(...k.sfx.filter((f) => kept.some((x) => f.t >= x.start - 0.3 && f.t <= x.end)))
        cin.hide.push(...kept.map((x) => [x.start, x.end]))
      } else {
        // Just cut like the references of 2026-11-12 (docs/video-style/REFERENZEN-2026-11-12.md): the trained K
        // graphics too (giant words, word masks, grids, number cards), all kinds, between the cards above
        // no K graphics any more (2026-11-14): the giant words ran off the top and the sides of the frame; the hook
        // graphics of storytelling take their place (planJustcutFx below)
      }
      // continuous kinetic captions (references K1/K2) replace the Studio captions, which are switched
      // off for this project; landscape: in the free space right of the speaker, portrait: lower middle
      placeGiants(cin.scenes, landscape ? 'landscape' : 'portrait')
      const capWords = dir ? dir.d.words.map((w) => ({ start: w.start, end: w.end, text: w.text })) : cards.words
      const captions = planCaptions({
        words: capWords,
        duration: cards.duration,
        // storytelling: clean captions that pause only under graphics showing the words (user 2026-11-08)
        skip: story ? captionSkip([...plan.scenes, ...cin.scenes]) : [...plan.scenes.map((x) => [x.start, x.end]), ...cin.hide],
        band: landscape ? 'right' : 'center',
        // the calm captions everywhere (no strobe, no karaoke, no block-out, always a key word): the old K1 mode
        // overlapped its small lines and flickered (user 2026-11-12: "mir passen die Untertitel nicht")
        clean: true,
        keyless: false,
        maxWords: story ? 4 : 3,
      })
      plan.scenes = [...plan.scenes, ...cin.scenes, ...captions].sort((a, b) => a.start - b.start)
      const hist = (await loadHistory())[job.owner_email] ?? {}
      const fontSet = dir?.d.fontSet ?? pickFontSet(seed, hist.fontSets ?? [])
      // storytelling: a different caption look per video (landscape keeps its place beside the speaker)
      // portrait Just cut (user 2026-11-12): the approved K1 caption variants of storytelling, on the chest
      // under his face (the K band sits across the eyes of a talking head); y is a share of that band
      // captions2: one generated caption variant per video (lib/capvariants.mjs, family C) instead of the hand-made
      // looks; Just cut keeps its K1 stack beside the head and its sizes. CAP_VARIANTS=off: the hand-made looks.
      const cv = process.env.CAP_VARIANTS === 'off' ? null : pickCapVariant(seed, hist.capVariants ?? [], { story: !story })
      const cvLook = cv ? capLookOf(cv) : null
      const capLook = cvLook
        ? story
          ? cvLook.look
          : { ...cvLook.look, motion: 'cut', anim: cvLook.look.anim ?? 'riseblur', ...(landscape ? { size: 0.036, keySize: 0.085, y: undefined } : { size: 0.03, keySize: 0.07, y: JC_CAP_Y }) }
        : story ? pickCapLook(seed, hist.capLooks ?? []) : { ...pickStoryLook(seed, hist.capLooks ?? []), motion: 'cut', anim: 'riseblur', ...(landscape ? { size: 0.036, keySize: 0.085 } : { size: 0.03, keySize: 0.07, y: JC_CAP_Y }) }
      if (capLook) plan.capLook = capLook.name
      if (cv) plan.capVariant = cv.id
      const caps = story || capLook
        ? applyCapLook((dir ? applyCaptionPlan(captions, dir.d, capWords) : captions).map((c) => ({ ...c, fontSet, strobe: undefined, blockOut: undefined, karaoke: undefined, accent: undefined })), landscape && story ? { ...capLook, y: undefined } : capLook).map((c) => (c.y === undefined ? (({ y, ...r }) => r)(c) : c))
        : dir ? applyCaptionPlan(captions, dir.d, capWords) : enhanceCaptions(captions, { fontSet })
      plan.fontSet = fontSet
      // Just cut: the caption systems of storytelling (stack / box / serif / punch), another than the last two videos
      let capsSet = story && cvLook && cvLook.system !== 'stack' ? capSystem(caps, cvLook.system) : caps
      let jcFaces = []
      if (!story) {
        // the storytelling stack beside the head (user 2026-11-15: "wie bei Storytelling ... neben dem Kopf ... mit
        // Flacker-Effekten manchmal"): the side without the face, at the height of the face; the key word of a strong
        // phrase flickers in about every 8 s
        plan.capSystem = 'stack'
        const faces = landscape || REF_EDIT ? await (early?.file === file ? early.faces : faceTrack(file)) : []
        jcFaces = faces
        let lastStrobe = -10
        let prevLeft = null
        capsSet = capsSet.map((c) => {
          const f = faces.length ? faces.reduce((a, b) => (Math.abs(b.t - c.start) < Math.abs(a.t - c.start) ? b : a)) : null
          // the side only changes when the face clearly crosses the middle (no jumping from phrase to phrase)
          const faceLeft = !f ? (prevLeft ?? true) : prevLeft === null ? f.cx < 0.5 : prevLeft ? f.cx < 0.58 : f.cx < 0.42
          prevLeft = faceLeft
          const side = !landscape ? {} : faceLeft
            ? { align: 'left', x: Math.round(Math.min(0.64, Math.max(0.5, (f?.cx ?? 0.3) + (f?.w ?? 0.2) * 0.8)) * 1000) / 1000, y: 0.47 }
            : { align: 'right', x: Math.round(Math.max(0.36, Math.min(0.5, f.cx - f.w * 0.8)) * 1000) / 1000, y: 0.47 }
          const kw = c.key >= 0 ? String(c.words?.[c.key]?.[0] ?? '') : ''
          const st = kw.replace(/[^\p{L}]/gu, '').length >= 7 && c.start - lastStrobe >= 14
          if (st) lastStrobe = c.start
          return { ...c, ...side, ...(st ? { strobe: true } : {}) }
        })
      }
      else if (!story) {
        plan.capSystem = pickCapSystem(seed ^ 0x2b7, hist.capSystems ?? [])
        capsSet = capSystem(caps, plan.capSystem)
      }
      // framed stretches (frame overlays / K4): landscape 2.35:1 bars, portrait a rounded 16:9 window
      // storytelling only (user, 2026-11-07: "lass Just Cut in Ruhe")
      const frames = [] // no frame boxes in storytelling (user 2026-11-08), Just Cut never had them
      plan.scenes = [...frames, ...plan.scenes]
      for (const x of cin.scenes) if (x.type === 'colorCard') x.fontSet = fontSet
      // Just cut (user 2026-11-14, Benya's voice memo): flash + click, the balance or a hook title in the first
      // seconds, hook graphics of every family, a cut effect combo
      const jc = story ? null : planJustcutFx({ cards, busy: plan.scenes.filter((x) => !x.caption && x.type !== 'letterbox').map((x) => [x.start, x.end]), seed, landscape, history: hist })
      if (jc) {
        plan.scenes = [...plan.scenes, ...jc.scenes].sort((a, b) => a.start - b.start)
        Object.assign(plan, jc.names)
      }
      // reference edit: no bars (it opens on the face), the amounts as red counter pills, a blue pill on the CTA word,
      // film-burn flashes into every graphic and on a few sentence changes, one invert into a close-up
      const ref = jc && REF_EDIT
      let refT = null
      const refSents = ref ? refSentencesFromCards(cards) : []
      if (ref) log(`  Referenz-Untertitel: ${refSents.reduce((a, x) => a + x.words.length, 0)} von ${cards.words?.length ?? 0} Wörtern, erstes bei ${refSents[0]?.s ?? '-'} s (früher ${sentencesFromCards(cards)[0]?.words[0]?.s ?? '-'} s)`)
      if (ref) {
        plan.scenes = plan.scenes.filter((x) => x.type !== 'letterbox')
        // rules (Benya 2026-11-16): a graphic in the first 3 s, fast short graphics, every video another style
        const style = pickRefStyle(seed, hist.refStyles ?? [])
        plan.refStyle = style.key
        if (LOOK !== 'ref') {
          // his look (user 2026-11-16: "1:1 so wie seine"): only his scenes, planned by his rules (josephPlan)
          const chs = refChapters(refSents, { dur: cards.duration })
          let ins = josephPlan({ sentences: refSents, dur: cards.duration, faces: jcFaces, seed, shown: showWindows(refSents), iconOf, parseAmount, chapters: chs, landscape })
          // the build of this video (owner 2026-11-29: "Jedes Video ist bei dir gleich aufgebaut"): a structure template
          // (hook type, density curve, face rhythm, graphic length, ending, 10-14 graphics per minute), never one of the
          // customer's last 5 (lib/structure.mjs); the line look only (the other looks keep their own rules)
          const structure = LOOK === 'line' && process.env.NLS_STRUCTURE !== 'off' ? pickStructure('justcut', seed, hist.structures ?? []) : null
          if (structure) {
            plan.structure = structureKey(structure)
            ins = shapeWindows(ins, { sentences: refSents, dur: cards.duration, structure, shown: showWindows(refSents), seed }).map((x) => ({ ...x, fixed: true, ...(x.role !== 'plan' && !['kommentar'].includes(x.comp) ? { comp: 'jpaper' } : {}) }))
            log(`  Aufbau: ${describeStructure(structure)} -> ${ins.length} Grafik-Fenster (${ins.map((x) => `${x.hint[0]}@${x.start}`).join(' ')})`)
          }
          // line look: the same plan drawn with the line-art scenes in the footage's own colours (user 2026-11-17)
          // one motion-graphic theme per video, never like the last 5 (owner 2026-11-28, local/RULES.md); MG_THEME=off = the
          // footage colours as before
          const theme = LOOK === 'line' && process.env.MG_THEME !== 'off' ? pickTheme(seed, hist.mgThemes ?? []) : null
          if (theme) {
            plan.mgTheme = themeKey(theme)
            plan.mgVars = themeVars(theme)
            log(`  Grafik-Theme: ${plan.mgTheme}`)
          }
          // 1.7.1: library and sequence camera are opt-in (MG_LIB=on, MG_SEQ=on) until the camera rebuild passes review
          // the motion-graphics library (owner 2026-11-29, lib/mglib.mjs): per video one look family; the owner's reference
          // families (clean UI, cinematic gradient) bring their own theme, which then dresses every graphic of the video
          const libOn = LOOK === 'line' && (process.env.MG_LIB ?? 'on') === 'on' && cards.height > cards.width && loadLibrary().length > 0
          const libHist = libOn ? readLibHistory(job.owner_email) : null
          const mgFamily = libOn ? pickFamily(seed, libHist.families, { only: process.env.MG_LIB_FAMILY || null }) : null
          if (mgFamily) {
            const fv = familyVars(mgFamily)
            if (fv) { plan.mgTheme = fv.key; plan.mgVars = fv.vars }
            plan.mgFamily = familyKey(mgFamily)
            log(`  Grafik-Familie: ${plan.mgFamily}${fv ? ` (Theme ${fv.key})` : ''} · Bibliothek ${libSummary().total} Grafiken`)
          }
          // colours in harmony with the video (Erik 2026-12-06): the theme / family keeps fonts, stroke and glow, its colours
          // follow the background's main hue (lib/mgtheme.mjs harmonizeVars); MG_HARMONY=off = the theme's own colours
          if (plan.mgVars && LOOK === 'line' && process.env.MG_HARMONY !== 'off') {
            const hues = await footageHues(file, cards.duration, cards.height > cards.width ? { w: 36, h: 64 } : { w: 64, h: 36 }).catch(() => null)
            if (hues) {
              plan.mgVars = harmonizeVars(plan.mgVars, hues, seed)
              if (plan.mgVars.mgTheme) plan.mgTheme = plan.mgVars.mgTheme
              log(`  Farben passend zum Video: Hintergrund ${hues.join('° / ')}° -> ${plan.mgVars.accent} / ${plan.mgVars.accent2} auf ${plan.mgVars.bg}`)
            }
          }
          const palette = LOOK === 'line' ? (plan.mgVars ? { ...plan.mgVars, hues: [] } : await footagePalette(file, cards.duration).catch(() => null)) : null
          if (palette) {
            // Claude plans which line scene shows each moment and writes the labels; the rule mapping is the fallback
            // a structure template's windows keep their own lengths (2.4-3.2 s); the old plan stretched every one to 3.2 s
            const windows = ins.map((x) => ({ start: x.start, end: x.fixed ? Math.max(x.end, x.start + 1.4) : Math.max(x.end, x.start + 3.2), ...(x.hint ? { hint: x.hint, role: x.role } : {}) }))
            windows.forEach((w, i) => { const nx = windows[i + 1]; if (nx) w.end = Math.min(w.end, nx.start - 0.3) })
            // the designs of this video, known before the plan so the dump can name them (and the planner may pick one)
            const designs = process.env.MG_DESIGN !== 'off' ? pickDesigns(seed, hist.mgDesigns ?? []) : null
            const ranked = designs ? rankDesigns(seed, designs, hist.mgDesigns ?? []) : null
            const recentDesigns = (hist.mgDesigns ?? []).map(parseDesign).filter(Boolean)
            const variety = {
              aufbau: structure ? describeStructure(structure) : null,
              regel: 'Jede Grafik ein anderes Design; Designs der letzten Videos (zuletzt_gezeigt) nur, wenn nichts anderes passt. Optional pro Szene "design": ein Name aus designs.',
              designs: Object.fromEntries(DESIGN_KINDS.map((k) => [k, ranked?.[k] ?? designsOf(k)])),
              zuletzt_gezeigt: Object.fromEntries(DESIGN_KINDS.map((k) => [k, [...new Set(recentDesigns.slice(-3).map((d) => d[k]))]])),
              theme: plan.mgTheme ?? null,
              bibliothek: plan.mgFamily ? `Familie ${plan.mgFamily}: ein Teil der Grafiken kommt aus der Motion-Graphics-Bibliothek (mograph/library), passend zum Satz` : null,
            }
            // a hand-written plan (LINE_PLAN_FILE) or a dump of the windows for one (LINE_DUMP)
            if (process.env.LINE_DUMP) {
              writeFileSync(process.env.LINE_DUMP, JSON.stringify({ topic: String(job.topic ?? ''), ...lineDump(windows, refSents, { dur: cards.duration, variety }) }, null, 1))
              if (process.env.LINE_DUMP_ONLY) throw new Error('LINE_DUMP_ONLY')
            }
            let choices = process.env.LINE_PLAN_FILE && existsSync(process.env.LINE_PLAN_FILE) ? JSON.parse(readFileSync(process.env.LINE_PLAN_FILE, 'utf8')).scenes : null
            const lineKey = choices ? null : await getAnthropicKey(db, { log }).catch(() => null)
            if (!choices && lineKey) choices = await planLineScenes({ plan: windows, sentences: refSents, apiKey: lineKey, topic: String(job.topic ?? ''), log })
            // NLS Local without an API key: Claude Code in the customer's session writes the plan (local/skills/plan-video.md);
            // after NLS_PLAN_WAIT_MIN without a plan the rule plan below takes over
            else if (!choices && NLS_LOCAL && process.env.NLS_PLAN_DIR) choices = await waitForPlan({ dir: process.env.NLS_PLAN_DIR, job, windows, sentences: refSents, db, report, log, isStopping: () => stopping, dur: cards.duration, progressAt: JC_STEP.waitPlan, variety })
            // the plan may correct misheard caption words too (Claude read what he says)
            if (choices && NLS_LOCAL && process.env.NLS_PLAN_DIR) job.capFixes = readPlanFixes(path.join(process.env.NLS_PLAN_DIR, `${String(job.id).slice(0, 8)}.plan.json`))
            // kinetic phrases land on their spoken words; one that is not said there (or does not fit) is left out
            const planned = choices ? applyLineScenes(windows, choices, { palette, sentences: refSents, dur: cards.duration, onSkip: (k) => log(`  Plan: Fenster ${k.i} (${k.comp} "${k.phrase}") weggelassen: ${k.reason}`) }) : null
            job.plannedByClaude = Boolean(planned?.length)
            ins = planned?.length ? planned : toLinePack(ins, refSents, { iconOf, palette, dur: cards.duration, kineticCap: (process.env.MG_LIB ?? 'on') === 'on' ? Infinity : 4 })
            // the density floor (1.7.2c, owner: >= 10 graphics a minute, never more than 6 s of face only except the
            // proof): a stretch the plan left gets the clause said there as a kinetic graphic (it then takes a design /
            // library graphic below like every other statement)
            const jcShown = showWindows(refSents)
            // owner 2026-11-30 "Texte ergeben keinen Sinn": fillers cut from the raw transcript stay off unless JC_DENSITY=on
            if (process.env.JC_DENSITY === 'on') {
              const fl = fillFaceGaps(ins, { words: refSents.flatMap((x) => x.words), dur: cards.duration, shown: jcShown, vars: { ...palette, cam: 0 } })
              ins = fl.inserts
              if (fl.added.length) log(`  Dichte: ${fl.added.length} Aussage(n) in lange Gesichts-Strecken gesetzt (${fl.added.map((x) => `@${x.start} "${x.vars.phrases[0][0]}"`).join(', ')})`)
            }
            // many graphic types: each line scene may become a designed scene of the same content, never twice a type
            // 1.7.2: with the library on, the n* scenes stay out (several stayed small: funnel, check list)
            if (process.env.MG_MIX !== 'off' && process.env.MG_LIB !== 'on') {
              const mixed = mixScenes(ins, { seed, recent: (hist.mgComps ?? []).slice(-2).flat(), palette }) // the last two videos (Erik 2026-12-09: "die Motion Graphics sind zu gleich")
              ins = mixed.inserts
              plan.mgComps = mixed.comps
              log(`  Grafik-Typen: ${mixed.comps.join(', ')}`)
            }
            // one DESIGN per scene kind (owner 2026-11-28: the same dial, stamp and gears in every video): the scenes that
            // stayed line scenes become the video's design of their kind, a set unlike the customer's last ones (RULES.md)
            // every graphic of the video another design (owner 2026-11-29): the n-th graphic of a kind takes the kind's n-th
            // ranked design (rankDesigns: the video's own first, then the ones the last videos did not show)
            if (designs) {
              ins = applyDesigns(ins, designs, plan.mgVars ?? palette, ranked)
              plan.mgDesign = designKey(designs)
              log(`  Grafik-Designs: ${Object.entries(designs).map(([k, d]) => `${k}=${designName(d)}`).join(', ')} | im Video: ${ins.map((x) => designName(x.comp)).join(', ')}`)
            }
            // 1.7.2 (owner): a graphic shows only what it can show right: no small or hourly money as income, no number
            // without the unit it was said with, a stamp / strike-through only for a whole clause the speaker negates.
            // Such a window keeps its place as a statement of the clause said there (the Just Cut density stays).
            if ((process.env.MG_LIB ?? 'on') === 'on') {
              const said = refSents.flatMap((x) => x.words)
              let fixed = 0
              ins = ins.map((x) => { const r = libReplaceWrong(x, said); if (r !== x) fixed++; return r }).filter(Boolean)
              if (fixed) log(`  ${fixed} Grafik(en) ohne passenden Inhalt als gesagte Aussage gezeigt (oder weggelassen)`)
            }
            // the library: a share of the graphics become library graphics of the video's family (topic, DNA, the customer's
            // history: no id again before 80 % of the matching pool was shown; no archetype twice in a row, >= 3 motions)
            if (mgFamily) {
              const res = mixLibrary(ins, { seed, used: libHist.used, family: mgFamily, palette: plan.mgVars ?? palette, words: refSents.flatMap((x) => x.words) })
              ins = res.inserts
              plan.mgLib = res.picked
              log(`  Bibliothek: ${res.picked.length} von ${ins.length} Grafiken (${res.log.join(', ') || '-'}) · ${res.motions?.length ?? 0} Bewegungen`)
            }
            // the hard rule: a designed graphic has started by 3 s (owner 2026-11-29); the planner's or the rules' first
            // window may have been left out, then the clause said there becomes a statement graphic in the theme
            if (LOOK === 'line' && process.env.NLS_FIRST_GRAPHIC !== 'off' && !graphicByStart(ins, JC_FIRST_BY)) {
              const used = new Set(ins.map((x) => x.comp))
              const comp = (ranked?.statement ?? ['jkinetic']).find((c) => !used.has(c)) ?? 'jkinetic'
              const fg = ensureFirstGraphic(ins, { words: refSents.flatMap((x) => x.words), dur: cards.duration, comp, palette: plan.mgVars ?? palette, from: structure?.hook === 'cold' ? 1.0 : 1.2 }) // the first second is his face (owner 2026-11-30)
              ins = fg.inserts
              if (fg.added) log(`  Grafik in den ersten 3 s ergänzt: ${designName(fg.added.comp)} @${fg.added.start} "${fg.added.vars.phrases[0][0]}"`)
              else (job.mgIssues ??= []).push('keine Grafik in den ersten 3 Sekunden (nichts gesagt)')
            }
            // clean Just Cut (Erik 2026-12-07 "nur ab und zu paar Motion Graphics ... nicht scammy"): only a few graphics,
            // far apart, the first and the strongest; JC_CLEAN=off keeps every planned one
            if (process.env.JC_CLEAN !== 'off') {
              const n0 = ins.length
              ins = cleanGraphics(ins, { dur: cards.duration })
              if (ins.length < n0) log(`  Clean: ${ins.length} von ${n0} Grafiken bleiben (${ins.map((x) => `${designName(x.comp)}@${x.start}`).join(', ')})`)
            }
            // the matched sounds of the graphics (owner 2026-11-29): 50-70 % of them, of their kind, from the pack, ducked
            if (LOOK === 'line' && process.env.MG_SFX !== 'off') {
              plan.mgSfx = graphicSfx(ins, { dir: SFX_DIR, seed, exists: existsSync })
              log(`  Grafik-Sounds: ${plan.mgSfx.length} von ${ins.length} Grafiken (${plan.mgSfx.map((f) => `${f.family}@${f.t}`).join(', ')})`)
            }
            // the sequence camera (owner 2026-11-29: "Kamerafahrten wie in den 4 Videos"): consecutive library graphics
            // become one sequence on a shared 3D canvas with a camera path the customer's recent sequences did not have
            // since the owner's review (2026-11-29) the sequences are the reference templates (lib/mgtpl.mjs), not
            // generated paths; the photos are stills of the take itself
            // the camera rig (owner 2026-12-01 "komplett was anderes, Kamerafahrten, Keyframes"): most graphics become a 3D
            // world with a keyframed camera, grammars the customer's last video did not have first (lib/mgcam.mjs)
            if (LOOK === 'line' && (process.env.MG_CAM ?? 'on') === 'on') {
              const es = job.editStyle
              if (es?.gap) { const n0 = ins.length; ins = thinToGap(ins, es.gap); if (ins.length < n0) log(`  Schnittstil ${es.label}: ${n0 - ins.length} Grafik(en) für mehr Abstand weggelassen`) }
              if (es) plan.editStyle = es.name
              const cr = mixCamera(ins, { seed, recent: hist.camRuns ?? [], palette: plan.mgVars ?? palette, share: es?.camShare, prefer: es?.grammars })
              ins = cr.inserts
              plan.camGrammars = cr.grammars
              log(`  Kamerafahrten: ${cr.grammars.length} von ${ins.length} Grafiken (${cr.log.join(', ') || '-'})`)
            }
            if (mgFamily && (process.env.MG_SEQ ?? 'on') === 'on') {
              // Benya 2026-12-01: the photo templates (stills of his own take as small cards, "stapel") read as a picture in
              // a picture instead of the full 9:16 video. No stills: the photo templates stay out (MG_TPL_PHOTOS=on restores)
              const photos = []
              for (const [k, ts] of (process.env.MG_TPL_PHOTOS === 'on' ? [0.15, 0.35, 0.55, 0.75] : []).entries()) {
                const f = path.join(TMP, `${tag}-still${k}.jpg`)
                try { await execFileP('ffmpeg', ['-v', 'error', '-y', '-ss', String(Math.round(cards.duration * ts * 100) / 100), '-i', file, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '5', f]); photos.push('data:image/jpeg;base64,' + readFileSync(f).toString('base64')); temps.push(f) } catch { /* a still that fails leaves the photo templates out */ }
              }
              const sq = buildTemplates(ins, { seed, photos, recent: libHist.seqs ?? [], world: plan.mgFamily?.endsWith(':dark') ? 'dark' : 'light', words: refSents.flatMap((x) => x.words), keepPlanned: Boolean(job.plannedByClaude) })
              ins = sq.inserts
              plan.mgSeqs = sq.used
              if (sq.used.length) log(`  Kamerafahrten (Vorlagen): ${sq.used.join(', ')}`)
            }
            // the floor again after every step that may drop or merge a window (replacements, the first-3-s rule)
            // owner 2026-11-30 "Texte ergeben keinen Sinn": fillers cut from the raw transcript stay off unless JC_DENSITY=on
            if (process.env.JC_DENSITY === 'on') {
              const fl = fillFaceGaps(ins, { words: refSents.flatMap((x) => x.words), dur: cards.duration, shown: jcShown, vars: { ...(plan.mgVars ?? palette), cam: 0 } })
              // 1.7.3 (5 fps check: three plain kinetics in 7 s): these late fills miss the design pass, so each takes a
              // statement design other than its neighbours' (all four show one whole phrase)
              const added = new Set(fl.added)
              ins = fl.inserts.map((x, i, a) => {
                if (!added.has(x)) return x
                const near = new Set([a[i - 1]?.comp, a[i + 1]?.comp, a[i - 2]?.comp])
                const opts = ['dtmarker', 'dtstack', 'dtblur', 'jkinetic'].filter((c) => !near.has(c))
                const comp = opts.length ? opts[(seed + i) % opts.length] : 'jkinetic'
                return comp === 'jkinetic' ? x : { ...x, base: 'jkinetic', comp }
              })
              if (fl.added.length) log(`  Dichte (nach Bibliothek): ${fl.added.length} Aussage(n) ergänzt (${fl.added.map((x) => `@${x.start}`).join(', ')})`)
            }
            const dens = densityOf(ins, { dur: cards.duration, shown: jcShown })
            plan.mgDensity = { perMin: dens.perMin, maxGap: dens.maxGap }
            log(`  Dichte: ${dens.count} Grafiken = ${dens.perMin}/min, längste Strecke nur Gesicht ${dens.maxGap} s`)
            plan.mgShownComps = ins.map((x) => x.comp)
            plan.scenes = plan.scenes.filter((x) => x.type !== 'hfInsert')
            log(`  Farben aus dem Bild: Töne ${palette.hues.join('° / ')}° -> ${palette.bg} ${palette.ink} ${palette.accent} ${palette.accent2}`)
          }
          // every graphic of the plan is rendered: one without a type was dropped silently (1.7.2b: 3 of 11)
          ins = ins.map((x) => (x.type ? x : { ...x, type: 'hfInsert' }))
          plan.scenes = [...plan.scenes.filter((x) => x.type !== 'hfInsert'), ...ins].sort((a, b) => a.start - b.start)
          const full = ins.filter((x) => JOSEPH_FULL.has(x.comp))
          const sides = ins.filter((x) => x.comp === 'sidehead')
          // no push-ins on his face any more (rule 29, Benya 2026-11-25 "er zoomt zu krass"; the old track went to 1.32x):
          // now and then one slow light zoom of <= 1.03 over 2.4-3.2 s, at most one per 15 s, never under a full-screen scene
          // on 4 cores or fewer (the Claude cloud) the camera stands still: the zoom filter (a per-frame perspective warp of
          // the whole video) was the costliest part of the one-pass finish there, for three barely visible 1.03x zooms.
          // NLS_LIGHT_ZOOMS=on|off forces it (rule 29 allows light zooms, it does not ask for them)
          const zoomsOn = process.env.NLS_LIGHT_ZOOMS === 'on' || (process.env.NLS_LIGHT_ZOOMS !== 'off' && cpuBudget() > 4)
          const track = zoomsOn ? lightZooms({ dur: cards.duration, seed, avoid: [...full, ...sides].map((x) => [x.start, x.end]), faces: jcFaces }) : []
          const frames = []
          const blurs = josephBlurs([...full, ...sides])
          const tileTimes = ins.flatMap((x) => x.comp === 'sidehead' ? (x.vars.tiles ?? []).map((t) => x.start + t[1]) : x.comp === 'uicard' ? [x.start + Number(x.vars?.keyAt ?? 0.25)] : x.comp === 'jpills' ? (x.vars.items ?? []).map((it) => x.start + Number(it[1] ?? 0)) : x.comp === 'jcircles' ? Array.from({ length: Number(x.vars.count ?? 3) }, (_, i) => x.start + 0.1 + i * 0.2) : [])
          refT = { palette, pills: [], style, trans: [], punches: [], burns: [], closeAt: null, look: 'joseph', frames, track, blurs, full, tileTimes, chapters: ins.filter((x) => x.comp === 'chapters'), first: ins[0] ?? null }
          log(`  Joseph-Plan: ${ins.map((x) => `${x.comp}@${x.start}`).join(', ')}`)
          log(`  Joseph-Look: ${track.filter((g) => g.z0 !== g.z1).length} leichte Zooms (höchstens ${Math.max(1, ...track.map((g) => g.z1))}x), ${full.length} Vollbild, ${ins.length - full.length} über dem Sprecher`)
        } else {
          const { pills, keep } = refPills(plan.scenes.filter((x) => x.type === 'hfInsert'), refSents, { landscape, dur: cards.duration, faces: jcFaces, width: cards.width, height: cards.height, lowLimit: LOOK === 'joseph' ? 0.7 : 1 })
          // chapters win over whatever else stands at their place (the same chapter scene every time he counts)
          const chs = refChapters(refSents, { dur: cards.duration })
          let ins = [...keep.filter((x) => !chs.some((c) => x.start < c.end + 0.3 && x.end > c.start - 0.3)), ...chs].sort((a, b) => a.start - b.start)
          if (chs.length) log(`  Kapitel: ${chs.map((c) => `${c.vars.active + 1}@${c.start}`).join(', ')} (${chs[0].vars.items.map((x) => x[0]).join(' / ')})`)
          const op = refOpener(refSents, ins, pills, { dur: cards.duration, iconOf })
          if (op) ins = [{ ...op, opener: true }, ...ins].sort((a, b) => a.start - b.start)
          const block = refIntroBlock(refSents, ins, { dur: cards.duration, iconOf })
          if (block.length) ins = [...ins, ...block.map((x) => ({ ...x, intro: true }))].sort((a, b) => a.start - b.start)
          ins = refPace(refVary(ins, refSents, { iconOf, seed, look: LOOK, faces: jcFaces }), seed)
          // never over the proof: graphics only where his face is in the picture (2026-11-16: a card covered the revenue screen)
          // overlays need his face; full-screen scenes only stay off the moments he talks about the screen / proof
          const shownW = showWindows(refSents)
          const noFace = ins.filter((x) => (['uicard', 'sidehead'].includes(x.comp) ? !faceAll(jcFaces, x.start, x.end) : !x.opener && !x.intro && shownW.some(([a, b]) => x.start < b && x.end > a)))
          ins = ins.filter((x) => !noFace.includes(x))
          if (noFace.length) log(`  Ohne Gesicht im Bild (Beweis), weggelassen: ${noFace.map((x) => `${x.comp}@${x.start}`).join(', ')}`)
          // full-screen scenes get the flashes and landings; the on-screen UI cards lie over the speaker
          const OVER = new Set(['uicard', 'sidehead'])
          const full = ins.filter((x) => !OVER.has(x.comp))
          const jo = LOOK === 'joseph'
          const tr = refTransitions({ sentences: refSents, inserts: full, pills, dur: cards.duration })
          if (jo) tr.closeAt = null // his close-ups are the 1.9x emphasis framings, no invert
          const fill = refFill({ sentences: refSents, inserts: ins, pills, dur: cards.duration, closeAt: tr.closeAt, shown: showWindows(refSents), iconOf, seed, faces: jcFaces })
          ins = [...ins, ...fill].sort((a, b) => a.start - b.start)
          plan.scenes = [...plan.scenes.filter((x) => x.type !== 'hfInsert'), ...ins, ...pills].sort((a, b) => a.start - b.start)
          const trans = jo ? [] : refTransitionKinds(tr.burns, style)
          const punches = jo ? [] : refPunches({ sentences: refSents, inserts: full, trans, closeAt: tr.closeAt, dur: cards.duration, seed, open: style.open === 'out' ? 1.9 : 1.2 })
          log(`  Grafiken: ${full.length} Vollbild, ${ins.length - full.length} UI-Karten (${fill.length} zum Füllen), ${pills.length} Pills`)
          const sides = ins.filter((x) => x.comp === 'sidehead')
          const frames = jo ? josephFrames({ sentences: refSents, inserts: full, sides, dur: cards.duration, faces: jcFaces, seed, iconOf }) : []
          const blurs = jo ? josephBlurs([...full, ...sides]) : []
          const tileTimes = jo ? ins.flatMap((x) => (x.comp === 'sidehead' ? (x.vars.tiles ?? []).map((t) => x.start + t[1]) : x.comp === 'uicard' ? [x.start + Number(x.vars?.keyAt ?? 0.25)] : [])) : []
          refT = { pills, style, trans, punches, burns: jo ? [] : tr.burns, closeAt: tr.closeAt, look: LOOK, frames, blurs, full, tileTimes, chapters: ins.filter((x) => x.comp === 'chapters'), first: [...full, ...sides].sort((a, b) => a.start - b.start)[0] ?? null }
          if (jo) log(`  Joseph-Look: ${frames.length} Einstellungen (${frames.filter((f) => f.emph).length} Close-up), ${sides.length} Seiten-Layouts, ${tileTimes.length} Kacheln`)
          log(`  Regeln: Stil ${style.key}${op ? `, Eröffnungs-Grafik @${op.start}` : ''}, ${punches.length} Zoom-Punches (${punches.map((x) => x.kind[0]).join('')}), Übergänge ${trans.map((x) => x.kind).join('/')}`)
          log(`  Referenz-Schnitt: ${keep.length} Grafiken, ${pills.length} Pills, Flashes ${refT.burns.join(', ')}, Close-up ${refT.closeAt ?? '-'}`)
        }
        // owner 2026-11-30: no effects and no filters ("macht immer so Effekte und Filter rein, das darf nicht"): no blur
        // cuts, film burns, flashes, invert, light leaks or zoom punches; clean cuts and the graphics only
        if (refT) Object.assign(refT, { trans: [], punches: [], burns: [], closeAt: null, blurs: [] })
      }
      // landscape: beside the speaker, but in the middle of the frame while a stock clip fills it (references)
      let stockWin = []
      // Just cut: no stock clips for now (user 2026-11-15: "die Stock-Videos sind nicht gut"); the 3D scenes fill the frame
      if (!story && pexels && (!jc || process.env.JUSTCUT_STOCK === '1')) {
        // stock on the word that is said, from the heard word times, never over a card
        const busyCards = plan.scenes.filter((x) => !x.caption && x.type !== 'letterbox').map((x) => [x.start, x.end])
        const rs = rng(seed + 11)
        const avoid = new Set()
        const shots = []
        // "viel zu viele Clips" (Benya 2026-11-14): at most two stock clips, 12 s apart
        for (const sh of planWordStock({ words: cards.words, busy: busyCards, duration: cards.duration, gap: 12 }).slice(0, 2)) {
          const clip = await pexels.clipFor('neutral', landscape ? 'landscape' : 'portrait', rs, avoid, { word: sh.word }).catch(() => null)
          if (clip) shots.push({ ...sh, file: clip.file })
        }
        // Just cut: the speaker camera (breaths, snaps, settles) replaces the static 112 % punches
        const punches = jc ? [] : planPunches({ words: cards.words, sentences: cards.sentences, busy: [...busyCards, ...shots.map((x) => [x.t0, x.t1])], duration: cards.duration })
        if (shots.length || punches.length) {
          const st = path.join(TMP, `${tag}-stock.mp4`)
          await overlayStock({ base: file, shots, out: st, width: cards.width, height: cards.height, punches })
          log(`  Zoom-Punch: ${punches.length} Sprecher-Einstellungen nah`)
          temps.push(st)
          file = st
          stockWin = shots.map((x) => [x.t0, x.t1])
          log(`  Stock auf dem Wort: ${shots.map((x) => `${x.word}@${x.t0}`).join(', ')}`)
        }
      }
      const onStock = (c) => stockWin.some(([a, b]) => c.start >= a - 0.05 && c.start < b)
      // punch splits captions into word beats: then the captions are replaced as a whole
      plan.scenes = plan.capSystem === 'punch'
        ? [...plan.scenes.filter((x) => !x.caption), ...capsSet.map((c) => (onStock(c) && landscape ? { ...c, x: 0.5 } : c))].sort((a, b) => a.start - b.start)
        : plan.scenes.map((x) => {
            if (!x.caption) return x
            const c = capsSet.find((k) => k.start === x.start && k.end === x.end) ?? x
            return onStock(c) ? { ...c, x: 0.5 } : c
          })
      // line look: one payoff-word look per video (refedit JC_CAP_STYLES), another than the last two, leaned by the DNA
      // Erik's recipe book (jcref JC_RECIPES, 2026-12-09): a whole approved look per video, another than the last six
      const recipe = ref && jc && process.env.JC_RECIPE !== 'off' ? pickRecipe(hist.jcRecipes ?? [], seed ^ 0x5ec, pickFresh) : null
      if (recipe) {
        plan.jcRecipe = recipe.id
        log(`  Rezept: ${recipe.id} (Grafiken ${recipe.gfx}, Untertitel ${recipe.caps}) · ${recipe.from}`)
      }
      const capEnv = recipe && !process.env.JC_CAP_LOOK ? { ...process.env, JC_CAP_LOOK: jcCapStyle(recipe.caps) ? 'classic' : recipe.caps } : process.env
      if (ref && LOOK === 'line' && process.env.JC_CAP_STYLE !== 'off') plan.jcCaps = jcCapStyle(process.env.JC_CAP_STYLE) ? process.env.JC_CAP_STYLE : recipe && jcCapStyle(recipe.caps) ? recipe.caps : pickFresh(jcCapRotation(capEnv, hist.jcCaps ?? []), hist.jcCaps ?? [], seed ^ 0xc4b, 12, 'capLook')
      if (ref) plan.scenes = [...plan.scenes.filter((x) => !x.caption), ...(refT.look === 'joseph' ? josephCaptions(refSents, { landscape, dur: cards.duration, faces: jcFaces, frames: refT.frames ?? [], ...(refT.palette ? { accent: refT.palette.accent } : {}), ...(plan.jcCaps ? { style: plan.jcCaps } : {}) }) : refCaptions(refSents, { landscape, faces: jcFaces, dur: cards.duration, seed, style: refT.style }))].sort((a, b) => a.start - b.start)
      // clean Just Cut after Erik's reference (2026-12-08, TikTok ZGd4yRpva): the reference graphics (3D phone hook,
      // number card, typed punchline, big word, comment phone). Erik: "mal solche Videos, mal solche": each video takes
      // a graphics look the last one did not have (jcref GFX_LOOKS): 'ref' leads with them and the planned graphics
      // only fill in, 'mix' puts a few between the planned ones, 'lib' keeps the planned ones with one number card.
      // Never over his proof (face in the picture), the captions step aside under them.
      if (ref && jc && LOOK === 'line' && process.env.JC_REFCARDS !== 'off') {
        const gl = GFX_LOOKS.includes(process.env.JC_GFX_LOOK) ? process.env.JC_GFX_LOOK : recipe ? recipe.gfx : pickFresh(GFX_LOOKS, hist.jcGfx ?? [], seed ^ 0x6f1, 1, 'jcGfx')
        plan.jcGfx = gl
        const allow = (a, b) => faceAll(jcFaces, a, b)
        const shownW = showWindows(refSents)
        const isIns = (x) => x.type === 'hfInsert'
        const busyOf = (xs) => xs.filter((x) => !x.caption && Number.isFinite(x.start) && Number.isFinite(x.end) && x.type !== 'letterbox').map((x) => [x.start, x.end])
        const anchors = anchorCards(refSents, { dur: cards.duration, look: gl, allow, parseAmount, seed })
        // 'ref': the cards are placed first and the planned graphics give way; else the cards fit between them
        const others = plan.scenes.filter((x) => gl === 'ref' ? !isIns(x) : true)
        const rc0 = refCards(refSents, { dur: cards.duration, look: gl, seed, allow, busy: [...busyOf(others.filter((x) => !anchors.some((k) => x.start < k.end && x.end > k.start) || !isIns(x))), ...anchors.map((k) => [k.start, k.end]), ...shownW] })
        const rc = [...anchors, ...rc0].sort((a, b) => a.start - b.start)
        if (rc.length) {
          const near = gl === 'ref' ? 2.5 : 0
          const gone = plan.scenes.filter((x) => isIns(x) && rc.some((k) => x.start < k.end + near && x.end > k.start - near))
          if (gone.length) {
            const g = new Set(gone)
            plan.scenes = plan.scenes.filter((x) => !g.has(x))
            const edge = (t) => gone.some((x) => Math.abs(t - x.start) < 0.05 || Math.abs(t - x.end) < 0.05)
            if (refT?.blurs) refT.blurs = refT.blurs.filter((b) => !edge(b.t))
            if (refT?.full) refT.full = refT.full.filter((x) => !g.has(x) && !gone.some((y) => y.start === x.start && y.end === x.end))
            if (plan.mgSfx) plan.mgSfx = plan.mgSfx.filter((f) => !gone.some((x) => f.t >= x.start - 0.4 && f.t <= x.end))
            log(`  Für die Referenz-Grafiken weichen: ${gone.map((x) => `${x.comp ?? x.type}@${x.start}`).join(', ')}`)
          }
          plan.scenes = capsAround([...plan.scenes, ...rc], rc).sort((a, b) => a.start - b.start)
          plan.mgSfx = [...(plan.mgSfx ?? []), ...refCardSfx(rc, SFX_DIR)].sort((a, b) => a.t - b.t)
          if (job) job.qaScenes = [...(job.qaScenes ?? []), ...rc.map((x) => ({ start: x.start, end: x.end }))]
        }
        log(`  Grafik-Look ${gl}: ${rc.map((x) => `${x.type}@${x.start}`).join(', ') || '-'}`)
      }
      // the stacked keyword collage (Benya 2026-11-23, TikTok reference): a few caption phrases become a script + sans
      // collage, beside / under the face, never over a graphic; coloured from the footage further down
      if (jc && KEYSTACK !== 'off') {
        const ks = captionStacks(plan.scenes, { dur: cards.duration, faces: jcFaces, portrait: !landscape, seed })
        plan.scenes = ks.scenes
        if (ks.stacks.length) log(`  Schlagwort-Collage: ${ks.stacks.map((x) => `${x.key}@${x.start}`).join(', ')}`)
      }
      if (jc) {
        // never the same word twice within 8 s (UNTERNEHMEN came three times in four seconds)
        plan.scenes = plan.scenes.filter((x, i, a) => x.caption || !(x.text ?? x.word) || !a.slice(0, i).some((y) => !y.caption && String(y.text ?? y.word ?? '').toUpperCase() === String(x.text ?? x.word).toUpperCase() && x.start - y.start < 8))
        // one look per style, one design pack and one sound kit per video (as in storytelling)
        spreadStyles(plan.scenes, seed)
        plan.mgPack = pickFresh(MG_PACKS, hist.mgPacks ?? [], seed ^ 0x9ac, 2, 'mgPack')
        const packFace = { block: 'anton', editorial: 'serif', tech: 'mono', capsule: 'round' }[plan.mgPack]
        for (const x of plan.scenes) {
          if (x.type === 'fullBack') x.pack = plan.mgPack
          if (x.caption || x.refCard || !(HOOK_FAMILIES.includes(x.type) || x.type === 'ctaEnd')) continue // the reference cards keep their clean face
          x.pack = plan.mgPack
          if (packFace && !['titleSlam', 'verdict', 'serifWord'].includes(x.type)) x.face = packFace
        }
        plan.soundKit = pickKit(seed, hist.soundKits ?? [])
        // captions pause under every graphic of ours and under the Studio's money cards
        plan.scenes = pauseCaptions(plan.scenes, plan.scenes.filter((x) => !x.caption && x.type !== 'openFlash' && x.type !== 'refPill').map((x) => [x.start, x.end]))
      }
      if (story) {
        // sounds only where a graphic visibly comes in (no caption swishes / fly-ins: "viel zu AI")
        const anchors = plan.scenes.filter((x) => !x.caption && !['letterbox', 'frameWindow'].includes(x.type)).map((x) => x.start)
        plan.sfx = visibleSfx([...plan.sfx, ...cin.sfx].filter((f) => !/typing|tick|clock/i.test(f.file)), anchors)
        plan.sfx = [...plan.sfx, ...textFlySfx(caps, cards.sentences, plan.sfx.map((f) => f.t))].sort((a, b) => a.t - b.t)
      } else {
        // Just cut (user 2026-11-12: "viel zu viele Sounds, irgendwelche komischen Sounds"): a sound only where a
        // card or graphic comes in, at most one every 4 s; nothing on captions, no boom on the first frame
        void captionSfx
        void flyInSfx
        const ours = new Set(jc?.scenes ?? [])
        // the keyword collages are captions too: no sound on them
        const anchors = plan.scenes.filter((x) => !x.caption && !ours.has(x) && !['letterbox', 'frameWindow', 'keyStack'].includes(x.type)).map((x) => x.start)
        // exactly two sounds (spec docs/video-style/dark-tech/05): a quiet whoosh into every stock clip, a thud on
        // every card; none of the planners' pops, glass taps and chimes (user: "irgendwelche komischen Sounds")
        const WH = `${ERIK_SOUNDS}/whoosh_fast_tight.wav`
        const TH = `${ERIK_SOUNDS}/pro_sub_drop_quick.wav`
        plan.sfx = [
          ...stockWin.map(([a]) => ({ t: Math.max(0, Math.round((a - 0.1) * 1000) / 1000), file: WH, gainDb: gainFor(WH, 20), maxDur: 0.3 })),
          ...anchors.map((t) => ({ t, file: TH, gainDb: gainFor(TH, 15), maxDur: 0.45 })),
          // our graphics bring their own fitting sound (flash click, pop, ding, whoosh ...)
          ...(jc?.sfx ?? []),
        ].filter((f) => existsSync(f.file)).sort((x, y) => x.t - y.t)
        // never two within 0.6 s (the earlier one wins); played by this video's sound kit
        plan.sfx = applySoundKit(plan.sfx.filter((f, i, a) => !a.slice(0, i).some((g) => f.t - g.t < 0.6)), plan.soundKit).filter((f) => existsSync(f.file))
        void visibleSfx
        // line look: the graphics' matched sounds (lib/mgsfx.mjs) replace Joseph's whoosh-on-every-scene
        if (ref && plan.mgSfx) plan.sfx = plan.mgSfx.filter((f) => existsSync(f.file))
        else if (ref) plan.sfx = (refT.look === 'joseph' ? josephSfx({ erik: ERIK_SOUNDS, nls: SFX_DIR, blurs: refT.blurs, full: refT.full, tiles: refT.tileTimes, chapters: refT.chapters, first: refT.first, pills: refT.pills }) : refSfx({ dir: SFX_DIR, burns: refT.burns, pills: refT.pills, closeAt: refT.closeAt })).filter((f) => existsSync(f.file))
      }
      if (job.capFixes?.length) {
        plan.scenes = fixCaptions(plan.scenes, job.capFixes)
        log(`  Untertitel korrigiert: ${job.capFixes.map(([a, b]) => `${a} -> ${b}`).join(', ')}`)
      }
      const tally = {}
      for (const x of plan.scenes) tally[x.type] = (tally[x.type] ?? 0) + 1
      log(`  Szenen: ${Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(', ')} | ${plan.sfx.length} SFX | ${plan.look.palette}/${plan.look.fonts}`)
      // video FX + frosted glass under the plates (Workflow 2), storytelling only
      // Just cut too (user 2026-11-14: "noch mehr Effekte"): one cut effect combo on the detected jump cuts
      // the camera on the talking head (references 2026-11-14): never still, punches on stressed words, settles
      // back in after every full-screen graphic
      // Just cut footage stays as it was filmed (user 2026-11-15: "auf die Videos keine Effekte ... ganz normal ... keine
      // Filter"): no speaker camera, no cut effects (flash, shake, glitch), no grade, no grain, no vignette, no lift
      const moves = null && jc ? planSpeakerCam({ words: cards.words, duration: cards.duration, blocked: plan.scenes.filter((x) => x.type === 'fullBack' || x.type === 'hfInsert').map((x) => [x.start, x.end]), width: cards.width, height: cards.height, portrait: !landscape, seed }) : null
      if (moves) log(`  Sprecher-Kamera: ${['breath', 'snap', 'settle'].map((k) => `${moves.filter((m) => m.kind === k).length} ${k}`).join(', ')}`)
      const filters = !story ? {} : await storyFilters({ scenes: plan.scenes, video: file, cuts: [], seed, sfx: existsSync(SFX_DIR) ? plan.sfx : null, ...(jc ? { cutFx: { name: jc.cutFxName, events: [] }, soundKit: plan.soundKit, moves } : {}), log }).catch((e) => (log(`  Video-FX übersprungen: ${e.message}`), {}))
      // dark footage (a speaker as a silhouette against the night city, 2026-11-14): a gentle lift before the grain
      let lift = ''
      if (false && jc) {
        const whole = sampleVideo(file, { y0: 0.1, y1: 0.9, fps: 0.5 })
        const ls = []
        for (let t = 0; t < cards.duration; t += 2) ls.push(whole(t)?.luma ?? 0.3)
        const mean = ls.reduce((a, b) => a + b, 0) / Math.max(1, ls.length)
        if (mean < 0.25) {
          const g = Math.min(1.45, 1 + (0.25 - mean) * 7)
          lift = `eq=gamma=${g.toFixed(2)}:saturation=1.05,`
          log(`  Dunkles Material (Helligkeit ${mean.toFixed(2)}): Gamma ${g.toFixed(2)}`)
        }
      }
      if (jc) {
        const ad = adaptScenes(plan.scenes, sampleVideo(file, landscape ? {} : { y0: 0.55, y1: 0.85 }))
        plan.hfAccent = ad.accent // the 3D scenes take the same accent as the rest (user 2026-11-15: the colours did not fit)
        for (const x of plan.scenes) if (x.caption && x.keyGlow && ad.accent) x.keyInk = ad.accent
        // the collages: orange in some videos and wherever the footage under them is warm, white elsewhere
        const stacks = plan.scenes.filter((x) => x.type === 'keyStack')
        if (stacks.length) {
          const warmth = sampleWarmth(file)
          const look = ['white', 'adapt', 'orange'].includes(KEYSTACK) ? KEYSTACK : pickStackLook(seed, hist.stackLooks ?? [], warmShare(warmth, cards.duration))
          plan.stackLook = inkStacks(stacks, look, warmth)
          log(`  Schlagwort-Collage: Look ${look} -> ${stacks.map((x) => x.ink).join(', ')}`)
        }
        log(`  Farbe aus dem Bild: Akzent ${ad.accent ?? 'Standard'}, ${ad.bright} Grafik(en) und ${ad.caps} Untertitel auf hellem Grund abgedunkelt`)
      }
      if (jc) log(`  Just cut: Untertitel ${plan.capSystem}:${plan.capLook} · Sound ${plan.soundKit} · Pack ${plan.mgPack}`)
      if (jc) log(`  Just cut: Effekt ${jc.cutFxName} · ${jc.scenes.length} eigene Grafiken (${[...new Set(jc.scenes.map((x) => x.type))].join(', ')})`)
      // Just cut keeps its grain + vignette after the video FX's own final chain (white flashes, glitches)
      // grain at 3 (was 7): moving grain at 7 ate most of the 20 MB and smeared text and graphics (user 2026-11-15)
      const grain = `[fin_in]${lift}null[fin_out]`
      const jcFinal = filters.finalFilter ? (k) => `${filters.finalFilter(k).replace('[fin_out]', '[fin_mid]')};${grain.replace('[fin_in]', '[fin_mid]')}` : () => grain
      // the HyperFrames scenes are laid over the finished video afterwards, the overlay engine does not draw them
      const hfIns = plan.scenes.filter((x) => x.type === 'hfInsert')
      plan.scenes = plan.scenes.filter((x) => x.type !== 'hfInsert')
      // reference edit: the zooms on the person go onto the footage first; the flashes, the invert and the blur cuts
      // go over the finished picture last
      let base = file
      const fps = Number(cards.fps) || 30
      // the camera on the footage (rule 29: no zoom over 1.04, none faster than 2 s, at most one per 15 s): the line /
      // Joseph look opens with a plain blur-in (no scale) and only moves on its light zooms; recorded for the QA gate
      const footage = ref ? { open: refT.look === 'joseph' ? 'blur' : refT.style.open, landings: refT.look === 'joseph' ? [] : hfIns.filter((x) => x.comp !== 'uicard').map((x) => x.end), closeAt: refT.closeAt, punches: refT.punches ?? [], frames: refT.frames ?? [], track: refT.track ?? [] } : null
      if (footage) job.zoomPlan = { dur: cards.duration, footage, fly: 0, scenes: [] }
      const stillCam = !footage || (footage.open === 'blur' && !footage.landings.length && footage.closeAt == null && !footage.punches.length && !footage.frames.length && !footage.track.some((g) => g.z0 !== 1 || g.z1 !== 1))
      const zoomLog = () => (stillCam ? 'keine Zooms (ruhige Kamera)' : `${footage.track.filter((g) => g.z0 !== g.z1).length} leichte Zooms (höchstens ${Math.max(1, ...footage.track.map((g) => g.z1))}x), ${footage.landings.length} Landungen, Close-up ${footage.closeAt ?? '-'}`)
      if (jc && ref && !hfIns.length && !plan.scenes.some((x) => x.refCard)) { // the reference cards are graphics too
        (job.mgIssues ??= []).push('keine Motion Graphics geplant (der Plan hatte keine Szene)')
        log('  WARNUNG: keine Motion Graphics geplant, das Video hat nur Untertitel')
      }
      /** What the graphics layers brought (both paths): shown count, the gate's scene windows and the scenes' cameras. */
      const shownLayer = (ins) => {
        job.mgShown = (job.mgShown ?? 0) + ins.length
        job.qaScenes = [...(job.qaScenes ?? []), ...ins.map((x) => ({ start: x.start, end: x.end }))]
        if (job.zoomPlan) job.zoomPlan.scenes = [...job.zoomPlan.scenes, ...ins.map((x) => ({ comp: x.comp, start: x.start, calm: !!x.calm, zmax: x.vars?.zmax }))]
      }
      // one pass (lib/onepass.mjs): zoom, captions, 3D scenes, UI cards and transitions in one ffmpeg run, the scenes
      // rendered while Chrome captures the captions; NLS_ONE_PASS=0 = the separate passes below
      if (ref && onePass() && !filters.finalFilter && !filters.baseFilter) {
        const uiIns = hfIns.filter((x) => x.comp === 'uicard' || JOSEPH_OVER.has(x.comp))
        prepHf(hfIns, plan, uiIns, refT)
        const fullIns = hfIns.filter((x) => !uiIns.includes(x))
        const tOne = performance.now()
        // the scenes render while Chrome captures the captions. Measured on the 4-core cloud box (2026-11-29, 63 s video, 6
        // scenes): side by side captions 67 s + scenes 64 s overlapping, one pass 168 s; scenes after the capture 52 + 52 s
        // in a row, one pass 206 s. So side by side stays the default; NLS_LAYERS=serial starts them after the capture
        const serial = process.env.NLS_LAYERS === 'serial'
        let layersP = null
        const startLayers = () => (layersP ??= renderLayers({ fullIns, uiIns, width: cards.width, height: cards.height, tmpDir: TMP, tag, log, temps }))
        if (!serial) startLayers()
        if (jc) report.set(JC_STEP.captions, 'Untertitel, Grafiken und Sounds', true)
        const post = { fps, burns: refT.burns, trans: refT.trans, closeAt: refT.closeAt, blurs: refT.blurs, blurIn: false } // no blur-in at the start: no effects (owner 2026-11-30)
        // 9:16-only formats: never a window / letterbox of another aspect in the picture (owner 2026-12-01)
        { const fr = dropFraming(job.format, plan.scenes); if (fr.dropped.length) log(`  Bildformat: ${fr.dropped.length} Fenster/Balken-Szene(n) entfernt`); plan.scenes = fr.scenes }
        r = await renderMotionRetry({
          cards: { scenes: plan.scenes, look: plan.look, seed: seed % 1_000_000 },
          video: file,
          out,
          tmpDir: TMP,
          log,
          sfx: existsSync(SFX_DIR) ? plan.sfx : [],
          sfxDir: SFX_DIR,
          master: true,
          baseFilter: zoomBase(stillCam ? null : { fps, ...footage }),
          // the only encode before the delivery encode: as good as the last of the five passes it replaces
          encode: [...midEncode('medium', 16), '-pix_fmt', 'yuv420p'],
          layers: async () => {
            if (jc) report.set(JC_STEP.graphics, 'Motion Graphics', true)
            return finishGraph({ layers: await startLayers(), width: cards.width, height: cards.height, hard: true, post, grain: lift ? lift.replace(/,$/, '') : 'null' })
          },
        })
        const layers = (await layersP) ?? { full: null, ui: null, issues: [] } // never left running (it never throws; a layer that failed twice is in .issues)
        if (layers.issues.length) (job.mgIssues ??= []).push(...layers.issues)
        if (r && layers.full) shownLayer(layers.full.inserts)
        if (r && layers.ui) shownLayer(layers.ui.inserts)
        log(`  Ein Durchgang: ${zoomLog()}, Untertitel, ${(layers.full?.inserts.length ?? 0) + (layers.ui?.inserts.length ?? 0)} von ${hfIns.length} Grafiken, Übergänge (${refT.burns.length} Film-Burns${refT.closeAt != null ? ', 1 Invert' : ''}) ⏱ ${((performance.now() - tOne) / 1000).toFixed(1)} s`)
        await remember(job.owner_email, { ...plan, captionStyle: job.captionStyle }).catch(() => undefined)
        if (!r) return file
        temps.push(out)
        return out
      }
      if (ref) {
        const zf = path.join(TMP, `${tag}-zoom.mp4`)
        if (jc) report.set(JC_STEP.zoom, 'Kamera-Zooms', true)
        const tZ = performance.now()
        if (!stillCam) {
          await refZoom({ video: file, out: zf, fps, ...footage })
          temps.push(zf)
          base = zf
        }
        log(`  Zooms: ${zoomLog()} ⏱ ${((performance.now() - tZ) / 1000).toFixed(1)} s`)
      }
      const refFinish = async (v) => {
        if (jc) report.set(JC_STEP.finish, 'Übergänge', true)
        const o = path.join(TMP, `${tag}-ref.mp4`)
        await refPost({ video: v, out: o, fps, burns: refT.burns, trans: refT.trans, closeAt: refT.closeAt, blurs: refT.blurs, blurIn: false }) // no blur-in at the start: no effects (owner 2026-11-30)
        temps.push(o)
        log(`  Referenz-Übergänge: ${refT.burns.length} Film-Burns${refT.closeAt != null ? ', 1 Invert' : ''}`)
        return o
      }
      if (jc) report.set(JC_STEP.captions, 'Untertitel und Sounds', true)
      r = await renderMotionRetry({ cards: { scenes: plan.scenes, look: plan.look, seed: seed % 1_000_000 }, video: base, out, tmpDir: TMP, log, sfx: existsSync(SFX_DIR) ? plan.sfx : [], sfxDir: SFX_DIR, master: true, ...filters, ...(story ? {} : { finalFilter: jcFinal }) })
      if (r && hfIns.length) {
        // the on-screen UI cards render with alpha and go over the speaker after the full-screen scenes
        const uiIns = ref ? hfIns.filter((x) => x.comp === 'uicard' || JOSEPH_OVER.has(x.comp)) : []
        prepHf(hfIns, plan, uiIns, refT)
        const fullIns = hfIns.filter((x) => !uiIns.includes(x))
        let cur = out
        // a pass that fails is tried once more (a browser that crashed, a slow first start of HyperFrames); a pass that
        // fails twice is never dropped silently: the job log and the delivery message say the video has no graphics
        // (cloud Just Cut 2026-11-28 went out without any graphics and nobody was told)
        const twice = (what, fn) => twiceLayer(what, fn, { log, issues: (job.mgIssues ??= []) })
        const tH = performance.now()
        if (jc) report.set(JC_STEP.graphics, 'Motion Graphics', true)
        if (fullIns.length) {
          const withHf = await twice('Motion Graphics (HyperFrames)', async () => {
            const clip = await renderHf(fullIns, { width: cards.width, height: cards.height, tmpDir: TMP, tag, log })
            // gate (customer test 2026-11-28): a scene window that rendered as nothing but stage colour is reported
            const blank = await blankWindows(clip, fullIns, { width: cards.width, height: cards.height }).catch(() => [])
            if (blank.length) log(`  WARNUNG leere Grafik: ${blank.map((x) => `${x.comp}@${x.start}`).join(', ')}`)
            if (blank.length === fullIns.length) throw new Error(`alle ${blank.length} Grafiken leer gerendert (nur Bühnenfarbe)`)
            const o = path.join(TMP, `${tag}-hf.mp4`)
            await overlayHf({ video: cur, clip, inserts: fullIns, out: o, width: cards.width, height: cards.height, hard: !!ref })
            temps.push(clip)
            return o
          })
          if (withHf) {
            temps.push(cur, withHf)
            cur = withHf
            shownLayer(fullIns)
            log(`  3D-Grafiken: ${fullIns.map((x) => `${x.comp}@${x.start}`).join(', ')} ⏱ ${((performance.now() - tH) / 1000).toFixed(1)} s`)
          }
        }
        if (uiIns.length) {
          const tU = performance.now()
          const withUi = await twice('UI-Karten (HyperFrames)', async () => {
            const clipU = await renderHf(uiIns, { width: cards.width, height: cards.height, tmpDir: TMP, tag: `${tag}-ui`, log, alpha: true })
            const o = path.join(TMP, `${tag}-ui.mp4`)
            await overlayUi({ video: cur, clip: clipU, inserts: uiIns, out: o, width: cards.width, height: cards.height })
            temps.push(clipU)
            return o
          })
          if (withUi) {
            temps.push(cur, withUi)
            cur = withUi
            shownLayer(uiIns)
            log(`  UI-Karten: ${uiIns.map((x) => `${x.vars?.mode}@${x.start}`).join(', ')} ⏱ ${((performance.now() - tU) / 1000).toFixed(1)} s`)
          }
        }
        if (cur !== out) {
          await remember(job.owner_email, { ...plan, captionStyle: job.captionStyle }).catch(() => undefined)
          return ref ? await refFinish(cur) : cur
        }
      }
      await remember(job.owner_email, { ...plan, captionStyle: job.captionStyle }).catch(() => undefined)
      if (r && ref) {
        temps.push(out)
        return await refFinish(out)
      }
    } else {
      r = await renderMotionRetry({ cards, video: file, out, tmpDir: TMP, log })
    }
    if (!r) return file
    temps.push(out)
    return out
  } catch (e) {
    // a video without its captions and graphics is not deliverable: the job fails instead of going out bare
    log(`  Motion Graphics fehlgeschlagen: ${e.message}`); if (process.env.WORKER_STACK) log(String(e.stack).split(String.fromCharCode(10)).slice(0, 6).join(" | "))
    throw new Error(`Grafik-Ebene fehlgeschlagen: ${String(e.message).slice(0, 160)}`)
  }
}

// ---------- no duplicate videos between people (lib/unique.mjs, schema-v13.sql) ---------------

function noTable() {
  if (comboTable) log('  Tabelle studio_used_combos fehlt (schema-v13.sql noch nicht ausgeführt): Doppel-Schutz nur über die letzten Jobs')
  comboTable = false
}
/**
 * Claims the combination in the permanent record (studio_used_combos) and writes the job's material. False when
 * that combination was ever handed out (to anyone): the caller then picks another one.
 */
async function claimCombo(job, counts, ids) {
  const key = comboKey(job.format, ids)
  if (!key || counts.combos.has(key)) return false
  if (comboTable) {
    try {
      await db.claimCombo(comboRow(job, ids, key))
      await db.releaseCombos(job.id, key) // an earlier attempt of this same job (viral retries) frees its claim
    } catch (e) {
      if (isComboClash(e)) {
        counts.combos.add(key)
        return false
      }
      if (!isMissingTable(e)) throw e
      noTable()
    }
  }
  await db.update(job.id, { source_ids: ids })
  counts.combos.add(key)
  return true
}

/** A failed or put-back job never delivered its video: its combination is free again. */
async function releaseJob(jobId) {
  if (!comboTable) return
  await db.releaseCombos(jobId).catch((e) => log(`  Kombination nicht freigegeben (${e.message})`))
}

const NO_FRESH = 'Kein neues Material frei: jede Kombination wurde schon an jemanden vergeben. Neues Material in den Drive-Ordner legen.'

// ---------- one job --------------------------------------------------------------------------

async function processJob(job) {
  const short = String(job.id).slice(0, 8)
  const report = reporter(job.id)
  const temps = []
  log(`Job ${short} (${job.format}) übernommen`)
  // Just Cut / Storytelling / Slideshow are 9:16 only (owner 2026-12-01)
  job.orientation = forcedOrientation(job.format, job.orientation)
  // one editing style per video, never one of the customer's last two (owner 2026-12-01, lib/editstyle.mjs)
  if (job.format === 'justcut' || job.format === 'storytelling') {
    job.editStyle = pickEditStyle(job.format, jobSeed(job), (await loadHistory().catch(() => ({})))[job.owner_email]?.editStyles ?? [])
    if (job.editStyle) log(`  Schnittstil: ${job.editStyle.label}`)
  }
  const tJob = performance.now()
  try {
    if (!job.owner_email) throw new UserError('Job ohne Besitzer')
    report.set(2, 'Material wird ausgewählt', true)
    let counts = usageCounts(await db.usage(), job.owner_email, job.id)
    // who got which material, all time (the job rows above only reach back to the 7-day cleanup)
    if (comboTable) {
      try {
        counts = withUsed(counts, await db.usedMaterial(job.owner_email))
      } catch (e) {
        if (isMissingTable(e)) noTable()
        else throw e
      }
    }

    if (job.format === 'slideshow') return await processSlideshow(job, counts, report, temps, short)

    let file
    if (job.format === 'viral') {
      file = await renderViralJob(job, counts, report, temps, short)
      if (file === null) return // photo post: delivered as its pictures (deliverViralSlides)
      // a photo story is delivered as the picture it is (Benya 2026-11-30: "wenn er Bilder nimmt, soll es als Bild rauskommen")
      if (file.endsWith('.png')) return await deliverImage(job, file, report)
    } else if (job.format === 'ki') {
      file = await renderKiJob(job, counts, report, temps, short)
    } else if (job.format === 'edits') {
      file = await renderEditsJob(job, report, temps, short)
    } else if (job.format === 'storytelling' && job.orientation !== 'landscape' && existsSync(path.join(ERIK_ROOT, 'tools', 'overlay.py'))) {
      file = await renderStoryErik(job, counts, report, short)
      if (file.endsWith('-cinema.mp4')) temps.push(file) // removed after the upload like every other temp
      // the project keeps cut.json (clip usage for the next stories) but not its 650 MB intermediate video and
      // tightened voice: 28 stories on an 8 GB Mac filled the disk (2026-12-02). Removed after the upload.
      const proj = path.join(process.env.ERIK_PROJECTS_DIR || path.join(ERIK_ROOT, 'projects'), `job-${short}`)
      temps.push(path.join(proj, 'final.mp4'), path.join(proj, 'voice-tight.wav'))
    } else {
    let studioFormat
    let sources
    let edits
    if (job.format === 'justcut') {
      // a landscape job takes a landscape recording (speaker beside free space, like the references),
      // a portrait job a portrait one; any take when none of that orientation is on disk
      const lib = await studio.library('justcut', true)
      // owner 2026-12-01: Just Cut is 9:16 only. A take in another format (landscape, 3:4, square) or with burned-in
      // bars is never used: it would come out letterboxed or cropped past his face
      const fitting = []
      for (const it of lib.filter((i) => i.kind === 'video' && i.local?.path)) {
        const sh = await mediaShape(it.local.path)
        if (sh && takeFits(sh.w, sh.h, sh.picture)) fitting.push(it)
      }
      if (!fitting.length) throw new UserError('Im Ordner „Just cut“ liegt kein Hochformat-Video (9:16) ohne Balken')
      // a re-render (or a job that names its take in source_ids) keeps that take
      const preset = (job.source_ids ?? []).find((id) => lib.some((i) => i.id === id && i.kind === 'video'))
      let { takeId, ranked } = preset ? { takeId: preset, ranked: [preset] } : pickJustcut(fitting, counts)
      // landscape gets its stock later from the spoken words, so the take alone is the video: one per take, ever
      if (job.orientation === 'landscape') {
        takeId = null
        for (const id of ranked) {
          if (await claimCombo(job, counts, [id])) {
            takeId = id
            break
          }
        }
        if (!takeId) throw new UserError(NO_FRESH)
      } else if (process.env.JC_BROLL !== 'on') {
        // clean Just Cut (Erik 2026-12-08: "die Clips haben einfach manchmal nicht gepasst", reference ZGd4yRpva): no
        // b-roll clips, only him and our graphics. A take nobody has used first; when every take was used, the take
        // again with a look of its own (other captions, graphics and cards from this job's seed)
        const fresh = []
        for (const id of ranked) if (await claimCombo(job, counts, [id])) { fresh.push(id); break }
        if (fresh.length) takeId = fresh[0]
        else if (!(await claimCombo(job, counts, [takeId, `look:${jobSeed(job)}`]))) throw new UserError(NO_FRESH)
        log('  Clean: keine Clips, nur Sprecher und Grafiken')
      }
      log(`  Aufnahme: 9:16 (${fitting.length} passende)`)
      studioFormat = 'justcut'
      sources = [{ id: takeId, folder: 'justcut' }]
      // dropRetakes must be sent explicitly: the Studio reads a missing value as false.
      // brollMax: each b-roll shows 1.8 s, then the speaker is back (references: a new shot every 1-2 s)
      edits = { justcut: { takeIds: [takeId], silenceMin: job.editStyle?.silenceMin ?? 0.45, dropRetakes: true, brollMax: job.editStyle?.brollMax ?? 1.8 } }
    } else if (job.format === 'storytelling') {
      const [audios, anonym] = await Promise.all([studio.library('audios', true), anonymLibrary()])
      const picked = pickStorytelling(audios, anonym, counts)
      const voiceoverId = picked.voiceoverId
      // The Studio plays the pool round-robin in this order: shuffle per job for a new cut every time.
      const poolIds = shuffleSeeded(picked.poolIds, jobSeed(job))
      studioFormat = 'anonym'
      sources = [{ id: voiceoverId, folder: 'audios' }, ...poolIds.map((id) => ({ id, folder: 'anonym' }))]
      // keywords and beat are left out so the Studio keeps its defaults.
      // beat 1.5 s: the Studio's fastest, closest to the references' shot every 1.0-1.4 s
      edits = { anonym: { voiceoverId, poolIds, beat: 1.5 } }
    } else {
      throw new UserError('Unbekanntes Format')
    }
    if (job.format === 'storytelling') {
      // voiceover + its shuffled pool of 16-20 clips: practically always new; never handed out twice
      if (!(await claimCombo(job, counts, sources.map((s) => s.id)))) throw new UserError(NO_FRESH)
    } else if (job.orientation !== 'landscape') await db.update(job.id, { source_ids: sources.map((s) => s.id) }) // combo after the b-roll
    log(`  ${sources.length} Quelle(n) gewählt`)

    report.set(3, 'Material wird geladen', true)
    const tStage = performance.now()
    const stage = (what) => log(`  ⏱ ${what} ${((performance.now() - tStage) / 1000).toFixed(0)} s seit Materialstart`)
    await downloadAll(sources, report)
    stage('Material geladen')

    // No background music (owner, 2026-11-06): voice, sound effects and motion graphics only.
    // Just cut: none of the Studio's own sounds in the base video (measured 2026-11-12: a cinematic impact at
    // 0:00 at -10 dB, louder than the voice, baked in; user: "die Audio verkackt"). Our overlay adds the two
    // sounds of the spec.
    const music = null
    const name = String(job.title ?? '').trim() || `${job.format} ${short}`
    const project = await studio.createProject(name, studioFormat)
    // seed: same job renders the same way, every job differs (SFX choice, punch-in rhythm). Older Studios ignore it.
    await studio.updateProject(project.id, { ...edits, captions: { enabled: false, position: 'lower', style: (job.captionStyle = await nextCaptionStyle(job.owner_email)) }, music, sfx: job.format !== 'justcut', cards: 'json', orientation: job.orientation === 'landscape' ? 'landscape' : 'portrait', seed: jobSeed(job) % 1_000_000 })
    log(`  Studio-Projekt ${project.id}${music ? ' mit Musik' : ''}`)

    report.set(job.format === 'justcut' ? 3 : 5, 'Vorbereiten', true)
    const jcJob = job.format === 'justcut'
    const analyze = await studio.analyze(project.id)
    await waitStudioJob(analyze.id, jcJob ? JC_ANALYZE_MAP : ANALYZE_MAP, ANALYZE_TIMEOUT_MS, report)
    // landscape: the stock goes in later, on the spoken word (lib/wordstock.mjs), not per sentence
    stage('Analyse')
    if (job.format === 'justcut' && job.orientation !== 'landscape' && process.env.JC_BROLL === 'on') await placeBroll(job, project.id, counts, sources, report)
    if (job.format === 'storytelling') await placeStory(job, project.id, counts, sources, report)
    stage('B-Roll gesetzt')
    report.set(jcJob ? JC_STEP.render : 40, 'Rendern', true)
    const render = await studio.render(project.id)
    // Just cut: the Studio writes the soundtrack before the picture; its words are heard while the picture renders
    // (cached by the sound's content: addMotion finds them when the video's sound is that same sound)
    const onAudio = (audio) => {
      temps.push(audio)
      log('  Ton fertig vor dem Bild: Wörter werden schon gehört')
      job.earlyHeard = heardWords(audio, { erikRoot: ERIK_ROOT, tmpDir: TMP, cacheDir: path.join(WORKER_CACHE, 'heard') }).catch((e) => log(`  Ton vorab nicht gehört (${String(e.message).slice(0, 80)})`))
    }
    const rendered = await waitStudioJob(render.id, jcJob ? JC_RENDER_MAP : RENDER_MAP, RENDER_TIMEOUT_MS, report, jcJob ? onAudio : null)

    stage('Studio-Render')
    report.set(jcJob ? JC_STEP.check : 90, 'Video wird geprüft', true)
    file = await locateOutput(rendered, project.id, temps, short)
    file = await addMotion(file, project.id, temps, short, report, job)
    }
    // the finished picture checked before delivery: black, flashes, odd single frames, the zoom budget (lib/qagate.mjs)
    // the app outro of the take (CapCut logo on black) never ends the video (Erik 2026-12-08)
    if (job.format === 'justcut' && process.env.NLS_OUTRO_CUT !== 'off') {
      const cutFile = path.join(TMP, `${short}-outro.mp4`)
      const t = await trimOutro(file, cutFile, { scenes: job.qaScenes ?? [], log }).catch((e) => (log(`  Abspann-Prüfung fehlgeschlagen: ${String(e.message).slice(0, 120)}`), file))
      if (t !== file) { temps.push(t); file = t }
    }
    if (job.format === 'justcut') file = await qaDeliver(job, file, { temps, short })
    // a real song quietly under the voice (owner 2026-12-01; lib/musicbed.mjs); MUSIC_BED=off keeps the voice alone
    if (['justcut', 'storytelling', 'ki'].includes(job.format) && process.env.MUSIC_BED !== 'off' && !job.kiOwnSound) {
      const hist = (await loadHistory())[job.owner_email]?.beds ?? []
      const mb = await addMusicBed(file, { format: job.format, seed: jobSeed(job), recent: hist, tmp: TMP, probe: probeDuration, log }).catch((e) => (log(`  Musik unter der Stimme übersprungen: ${String(e.message).slice(0, 120)}`), { file, song: null }))
      if (mb.song) {
        temps.push(mb.file)
        file = mb.file
        const all = await loadHistory()
        all[job.owner_email] = { ...(all[job.owner_email] ?? {}), beds: [...hist, path.basename(mb.song)].slice(-40) }
        mkdirSync(path.dirname(HISTORY_FILE), { recursive: true })
        await writeFile(HISTORY_FILE, JSON.stringify(all))
      }
    }
    const duration = await probeDuration(file)
    // quality checks: WORKER_KEEP_MASTER=<folder> keeps a copy of the video before the delivery encode
    if (process.env.WORKER_KEEP_MASTER) {
      mkdirSync(process.env.WORKER_KEEP_MASTER, { recursive: true })
      await copyFile(file, path.join(process.env.WORKER_KEEP_MASTER, `${short}-master${path.extname(file)}`)).catch(() => undefined)
    }
    let size = await sizeOf(file)
    // a file already encoded at the target bitrate is as small as shrink() would make it
    const cap = capBytes(duration)
    if (highQuality()) log(`  Hohe Qualität (eigener Rechner): ${(size / MB).toFixed(1)} MB, ${((size * 8) / duration / 1e6).toFixed(1)} Mbit/s`)
    if (size > cap && !(atTarget.has(file) && (highQuality() || size < HARD_LIMIT))) {
      log(`  ${(size / MB).toFixed(1)} MB > ${(cap / MB).toFixed(0)} MB, komprimiere …`)
      report.set(job.format === 'justcut' ? JC_STEP.shrink : 91, 'Komprimieren', true)
      const tShrink = performance.now()
      // small machines (the Claude cloud, 4 cores): one pass at the same bitrate; over the cap it is done in two passes
      let small = fastFinal() ? await shrinkFast(file, duration, TMP, short).catch((e) => (log(`  Ein-Pass-Kodierung fehlgeschlagen: ${String(e.message).slice(0, 120)}`), null)) : null
      if (small && (await sizeOf(small)) > cap) {
        log(`  Ein-Pass-Kodierung ${((await sizeOf(small)) / MB).toFixed(1)} MB über der Grenze, zwei Durchgänge`)
        temps.push(small)
        small = null
      }
      const how = small ? `ein Durchgang (${fastFinalPreset()})` : 'zwei Durchgänge'
      file = small ?? (await shrink(file, duration, TMP, short))
      log(`  ⏱ Komprimieren ${((performance.now() - tShrink) / 1000).toFixed(1)} s, ${how}`)
      temps.push(file)
      size = await sizeOf(file)
      log(`  komprimiert auf ${(size / MB).toFixed(1)} MB`)
      if (size >= HARD_LIMIT && !highQuality()) throw new UserError('Video ist auch komprimiert zu groß für den Upload')
    }

    // hard format gate (owner 2026-12-01): a video in a picture format its format does not allow is never delivered
    {
      const sh = await mediaShape(file)
      if (sh && !outputOk(job.format, sh.w, sh.h)) throw new Error(`Bildformat ${sh.w}x${sh.h} ist für ${job.format} nicht erlaubt`)
    }
    report.set(job.format === 'justcut' ? JC_STEP.upload : 95, NLS_LOCAL ? 'Speichern' : 'Hochladen', true)
    const storagePath = `${job.owner_email}/${job.id}.mp4`
    // a short network drop must not throw away a finished video: retry with growing pauses
    for (let attempt = 1; ; attempt++) {
      try {
        await db.upload(storagePath, file)
        break
      } catch (err) {
        log(`  Upload Versuch ${attempt}: ${err.message}`)
        if (attempt >= 5) throw new UserError('Hochladen fehlgeschlagen')
        await new Promise((r) => setTimeout(r, attempt * 15_000))
      }
    }
    await uploadStill(job, file, duration, temps)
    await report.close()
    await db.update(job.id, {
      status: 'fertig',
      progress: 100,
      message: deliveryMessage(job),
      storage_path: storagePath,
      duration: Math.round(duration * 10) / 10,
      size_bytes: size,
      finished_at: new Date().toISOString(),
    })
    log(`Job ${short} fertig (${duration.toFixed(1)} s, ${(size / MB).toFixed(1)} MB) ⏱ ${((performance.now() - tJob) / 1000).toFixed(0)} s gesamt`)
    if (job.mgIssues?.length || job.qaIssues?.length) log(`  Meldung an den Kunden: ${deliveryMessage(job)}`)
  } finally {
    await report.close()
    for (const t of temps) await rm(t, { force: true, recursive: true }).catch(() => undefined)
  }
}

/**
 * The QA gate on the finished Just Cut (ported from video-quality, owner 2026-11-24 "manchmal wird es schwarz, flackert"):
 * single bad frames are replaced by the frame before them and the file is checked again. What is still wrong is
 * written to the log and to the delivery message (job.qaIssues), never hidden.
 */
async function qaDeliver(job, file, { temps, short }) {
  const scenes = job.qaScenes ?? []
  const gate = (f) => qaGate(f, { scenes, zoom: job.zoomPlan ?? null, log })
  let r = await gate(file).catch((e) => (log(`  QA nicht gelaufen: ${String(e.message).slice(0, 160)}`), null))
  if (!r) { (job.qaIssues ??= []).push('Qualitätsprüfung lief nicht'); return file }
  if (!r.ok && (r.flashes.length || r.odd.length || r.black.length)) {
    for (const t of [...r.flashes.map((f) => f.t), ...r.odd.map((f) => f.t), ...r.black.map((b) => b.start)]) log(`  QA-Stelle ${t.toFixed(2)} s: ${scenes.filter((x) => t >= x.start - 0.3 && t <= x.end + 0.3).map((x) => `Grafik ${x.start}-${x.end}`).join(', ') || 'keine Grafik (Schnitt oder Kamera)'}`)
    const fixed = await repairFrames(file, path.join(TMP, `${short}-qa.mp4`), r).catch((e) => (log(`  QA-Reparatur fehlgeschlagen: ${e.message}`), null))
    if (fixed) {
      temps.push(fixed)
      file = fixed
      r = await gate(fixed)
      if (r.ok) log('  QA: einzelne Bilder ersetzt, jetzt bestanden')
    }
  }
  if (!r.ok) (job.qaIssues ??= []).push(...r.reasons)
  return file
}

/** Face boxes per photo (normalised, worker/tools/face_boxes.py) so the slide text sits off the face; [] each when unreadable. */
async function faceBoxes(files) {
  if (!files.length) return []
  try {
    const { stdout } = await execFileP(SYS_PY, ['-I', path.join(WORKER_DIR, 'tools', 'face_boxes.py'), ...files], { maxBuffer: 4 * 1024 * 1024, timeout: 120_000 })
    const d = JSON.parse(stdout)
    log(`  Gesichter: ${d.map((f) => f.length).join(', ')}`)
    return Array.isArray(d) ? d : []
  } catch (e) {
    log(`  Gesichter nicht erkannt (${String(e.message).slice(0, 80)}), Text in die Mitte`)
    return []
  }
}

/** Slideshow: a viral text from the bank (least used by this customer), photos only from the Slideshow folder,
 *  3:4 slides with the text off the face. */
/**
 * Viral video (Erik's format): a story from the bank, own clips from "Anonym" (or one photo), the hit's original sound,
 * rendered by worker/viral/clip_build.py and checked by test_sync.py. Another story, other clips and another sound
 * than the customer's last videos; a story whose material does not fit is skipped for the next one.
 */
async function renderViralJob(job, counts, report, temps, short) {
  // Erik 2026-12-05 ("Ja, wie im Paket"): the viral format of the package NLS-Viral-Slideshow-Format (FORMAT.md):
  // remixes of viral originals, text and sound 1:1, his clips / photos that fit the text, 8-10 s, CTA slide where the
  // template has one. The old generator only when the package is missing or NLS_VIRAL_PAKET=off.
  const paket = process.env.NLS_VIRAL_PAKET || path.join(process.env.NLS_HOME || path.join(process.env.HOME || '', 'NLS'), 'Viral-Vorlagen', 'NLS-Viral-Slideshow-Format')
  const paketReady = () => existsSync(path.join(paket, 'renderer', 'remix.mjs')) && existsSync(path.join(paket, 'renderer', 'beats.mjs')) && existsSync(path.join(paket, 'renderer', 'node_modules'))
  // A customer who orders on the page before the next start: set the package up now (install/viral-paket.mjs, idempotent).
  const setup = path.join(WORKER_DIR, '..', '..', 'install', 'viral-paket.mjs')
  if (process.env.NLS_VIRAL_PAKET !== 'off' && !paketReady() && existsSync(setup)) {
    try {
      await execFileP(process.execPath, [setup], { cwd: path.join(WORKER_DIR, '..', '..'), maxBuffer: 8 * 1024 * 1024, timeout: 15 * 60 * 1000 })
    } catch (e) {
      log(`  Viral-Paket einrichten: ${String(e.stderr || e.message).trim().split('\n').slice(-2).join(' | ')}`)
    }
  }
  if (process.env.NLS_VIRAL_PAKET !== 'off' && paketReady()) {
    report.set(10, 'Vorlage wird gewählt', true)
    const outDir = path.join(WORKER_DIR, 'cache', 'viral-paket', short)
    mkdirSync(outDir, { recursive: true })
    const topic = String(job.topic ?? '').trim()
    const extra = /^[ABC]$/i.test(topic) ? ['--art', topic.toUpperCase()] : /^\d{2}/.test(topic) ? ['--vorlage', topic] : []
    report.set(30, 'Video wird gebaut', true)
    try {
      const { stdout, stderr } = await execFileP(process.execPath, [path.join(paket, 'renderer', 'remix.mjs'), '--out', outDir, '--seed', String(jobSeed(job) % 1e9), ...extra], { cwd: path.join(paket, 'renderer'), maxBuffer: 32 * 1024 * 1024, timeout: 15 * 60 * 1000 })
      if (stderr.trim()) log(`  Paket: ${stderr.trim().split('\n').slice(-3).join(' | ')}`)
      const res = JSON.parse(stdout.trim().split('\n').pop())
      log(`  Viral (Paket): Vorlage ${res.name} (${res.art}) „${String(res.text).replace(/\n/g, ' ').slice(0, 80)}“${res.cta ? ` + CTA „${res.cta}“` : ''}`)
      temps.push(outDir)
      if (res.bilder?.length) {
        await deliverViralSlides(job, res, report, temps, short)
        return null
      }
      return res.file
    } catch (e) {
      throw new UserError(`Kein Viral-Video möglich: ${String(e.stderr || e.message).trim().split('\n').slice(-2).join(' ')}`)
    }
  }
  report.set(10, 'Story wird gewählt', true)
  // sounds: the owner's sound pot first (NLS_HOME/Material/Sounds/Viral, lib/soundpool.mjs), the delivered video carries
  // the sound. The seller's server may still have the hits' own sounds prepared. Without any sound there is no drop
  // edit at all (Benya 2026-11-30: a drop without sound reads as random effects): calm cuts and photo pictures only.
  const pot = listPool('viral')
  const viralDir = process.env.NLS_VIRAL_SOUNDS || path.join(WORKER_DIR, 'cache', 'viral-sounds')
  const hits = !NLS_LOCAL && process.env.NLS_VIRAL_GRID !== '1' && loadSounds().some((s) => existsSync(path.join(viralDir, s.file)))
  const modes = pot.length || hits ? undefined : ['cuts', 'photo']
  if (!pot.length && !hits) log('  Sound-Topf leer (Material/Sounds/Viral): keine Drop-Edits, Schnitte ohne Sound')
  const python = venvPython(ERIK_ROOT)
  if (!existsSync(python)) throw new UserError(`Python des Storytelling-Editors fehlt (${python})`)
  const all = await loadHistory()
  const h = { stories: [], clips: [], sounds: [], ...(all[job.owner_email]?.viral ?? {}) }
  const [anonym, fotos] = await Promise.all([anonymLibrary(), studio.library('fotos', true)])
  const seed = jobSeed(job)
  // stories other people already got stay out while any other is free (lib/unique.mjs)
  const takenStories = new Set([...(counts.owners ?? new Map()).keys()].filter((id) => othersOf(counts, id) > 0))
  const badSounds = []
  const remember = async (story, used, sound) => {
    h.stories = [...h.stories, story.id].slice(-30)
    h.clips = [...h.clips, ...used].slice(-40)
    // the clip that really opened the video (the face check may have moved another one first)
    const op = story._opener ?? used[0]
    if (op) h.openers = [...(h.openers ?? []), op].slice(-12)
    if (sound) h.sounds = [...(h.sounds ?? []), path.basename(sound)].slice(-60)
    all[job.owner_email] = { ...(all[job.owner_email] ?? {}), viral: h }
    mkdirSync(path.dirname(HISTORY_FILE), { recursive: true })
    await writeFile(HISTORY_FILE, JSON.stringify(all))
  }
  let lastErr
  for (let attempt = 0; attempt < 6; attempt++) {
    const story = pickStory(seed + attempt * 7919, h, { taken: takenStories, modes, family: FAMILIES[String(job.topic ?? '').trim().toLowerCase()] ? String(job.topic).trim().toLowerCase() : null })
    if (!story) break
    if (story.mode === 'photo') {
      const pic = await viralPicture(story, fotos, counts, seed + attempt, report, temps, short)
      if (!pic) {
        log(`  ${story.id}: kein Foto, das zum Text passt, nächste Story`)
        h.stories.push(story.id)
        continue
      }
      if (!(await claimCombo(job, counts, [story.id, pic.photoId]))) {
        log(`  ${story.id}: diese Kombination hat schon jemand, nächste`)
        h.stories.push(story.id)
        continue
      }
      await remember(story, [], null)
      log(`  Viral: ${story.id} als Bild (Foto ${pic.photoId}, ${pic.faces} Gesicht(er))`)
      return pic.file
    }
    // clips shorter than a shot (old 1-2 s snippets) make clip_build fail: left out before choosing
    const clips = pickClips(anonym, story, seed + attempt, { recent: h.clips, openers: h.openers ?? [], exclude: { ...EXCLUDE, ...(await shortClips(anonym, 2.2)) }, excludeOld: { ...EXCLUDE, ...(await shortClips(anonym, 1)) } })
    const ids = [...clips.before, ...clips.after].map((c) => c.id)
    report.set(20, 'Clips werden geladen', true)
    const byId = await downloadAll(ids.map((id) => ({ id, folder: 'anonym' })), report)
    for (const c of [...clips.before, ...clips.after]) c.file = byId.get(c.id)?.local?.path ?? null
    clips.before = clips.before.filter((c) => c.file)
    clips.after = clips.after.filter((c) => c.file)
    // owner 2026-11-30: the first second always shows his face: the first clip with a face found in its opening frame
    // goes first (the tag "gesicht" is on too few clips to rely on)
    const opening = story.mode === 'drop' ? clips.before : clips.after
    // owner 2026-12-04: never the clip that opened one of the last videos (the night car clip opened five in a row)
    const recentOpen = new Set((h.openers ?? []).slice(-8))
    const freshIdx = opening.map((c, i) => (recentOpen.has(c.id) ? -1 : i)).filter((i) => i >= 0)
    const hit = await firstWithFace(freshIdx.map((i) => opening[i].file), short)
    const faceAt = hit >= 0 ? freshIdx[hit] : -1
    if (faceAt > 0) opening.unshift(...opening.splice(faceAt, 1))
    else if (faceAt < 0 && recentOpen.has(opening[0]?.id) && freshIdx.length) opening.unshift(...opening.splice(freshIdx[0], 1))
    story._opener = opening[0]?.id
    if (faceAt < 0) log(`  ${story.id}: kein Clip mit Gesicht am Anfang gefunden`)
    if (!enough(story, clips, null)) {
      log(`  ${story.id}: zu wenig passendes Material, nächste Story`)
      h.stories.push(story.id)
      continue
    }
    // generated stories: the drop comes before the old clips run out (each old shot at most ~1.9 s, his old clips are 2-3 s)
    // owner 2026-12-03: "mehrere alte Clips aneinander, beim Beat-Drop neue Clips" - every old shot fits the
    // shortest old clip, the drop comes when the old clips are used up
    if (String(story.id).startsWith('gen:') && story.drop_window) {
      const lens = await Promise.all(clips.before.map((c) => (clipLen.has(c.file) ? clipLen.get(c.file) : probeDuration(c.file).catch(() => 3))))
      const shot = Math.max(0.7, Math.min(1.9, Math.min(...lens) - 0.2))
      story.pre_shot = [Math.min(1, shot), shot]
      const cap = Math.round(clips.before.length * shot * 10) / 10
      story.drop_window = [Math.max(1.5, Math.min(story.drop_window[0], cap - 0.6)), Math.max(2, Math.min(story.drop_window[1], cap))]
      log(`  Früher-Teil: ${clips.before.length} alte Clips, Schnitt bis ${shot.toFixed(1)} s, Drop ${story.drop_window.join('-')} s`)
    }
    if (!(await claimCombo(job, counts, [story.id, ...ids]))) {
      log(`  ${story.id}: diese Kombination hat schon jemand, nächste`)
      h.stories.push(story.id)
      continue
    }
    const out = path.join(TMP, `${short}-viral.mp4`)
    const jobFile = path.join(TMP, `${short}-viral.json`)
    temps.push(jobFile, `${out}.plan.json`, out)
    // only sounds that still play the whole edit once the drop is moved (a 3.5 s video came from a short song)
    // music from the first frame too: the sound's own drop must come later than the switch (else silence is padded
    // in front, owner test 2026-11-30: no music in the first second)
    const longEnough = pot.filter((f) => (potLength(f, dropTarget(story)) ?? Infinity) >= (story.max_len ?? 12) + 0.5 && (potDrop(f) ?? Infinity) >= dropTarget(story) + 0.3)
    const potSound = pot.length ? pickSound(longEnough.length ? longEnough : pot, seed + attempt, h.sounds ?? [], badSounds) : null
    const grid = !potSound && !hits ? gridFor(story, loadSounds(), seed + attempt) : null
    // the pot sound starts so that its measured drop lands on the switch of this edit (lib/viral.mjs alignArgs)
    let potFile = potSound
    const drop = potSound ? potDrop(potSound) : null
    if (drop != null) {
      potFile = path.join(TMP, `${short}-sound.wav`)
      await execFileP('ffmpeg', alignArgs(potSound, drop, dropTarget(story), potFile), { maxBuffer: 16 * 1024 * 1024 })
      temps.push(potFile)
      log(`  Drop des Sounds ${drop.toFixed(2)} s auf ${dropTarget(story)} s gelegt`)
    }
    const sound = potFile ?? (grid ? await writeGrid(grid, path.join(TMP, `${short}-grid.wav`)) : soundFor(story))
    const spec = makeJob(story, { clips, photo: null, sound, out: grid ? path.join(TMP, `${short}-viral-grid.mp4`) : out })
    if (grid) temps.push(path.join(TMP, `${short}-grid.wav`), spec.out, `${spec.out}.plan.json`)
    report.set(40, 'Video wird geschnitten', true)
    try {
      await renderViral(spec, { python, jobFile, log })
      // the grid only timed calm cuts (no drop story without a sound): the delivered video is silent
      if (grid) await silence(spec.out, out)
      // never deliver a stub (owner test 2026-11-30: a 3.5 s viral)
      const got = await probeDuration(out).catch(() => 0)
      if (got < 7) throw new Error(`Video nur ${got.toFixed(1)} s lang`)
    } catch (e) {
      lastErr = e
      if (potSound) badSounds.push(potSound)
      log(`  ${story.id}: ${String(e.message).split('\n').slice(-2).join(' ')}`)
      h.stories.push(story.id)
      continue
    }
    await remember(story, ids, potSound)
    log(`  Viral: ${story.id} (${story.mode}), ${potSound ? `Sound aus dem Topf: ${path.basename(potSound)}` : grid ? `ohne Sound, ruhige Schnitte (${SOUND_HINT})` : `Sound ${spec.sound}`}`)
    return out
  }
  throw new UserError(`Kein Viral-Video möglich${lastErr ? `: ${String(lastErr.message).slice(0, 160)}` : ''}`)
}

const clipFace = new Map()
/** Index of the first clip whose opening frame (0.4 s) shows a face, -1 when none does. Cached per file. */
async function firstWithFace(files, short) {
  for (let i = 0; i < files.length; i++) {
    const f = files[i]
    if (!clipFace.has(f)) {
      const jpg = path.join(TMP, `${short}-face${i}.jpg`)
      try {
        await execFileP('ffmpeg', ['-v', 'error', '-y', '-ss', '0.4', '-i', f, '-frames:v', '1', '-vf', 'scale=-2:640', jpg])
        // a real, readable face: sure detection and at least 10 % of the frame width (a tiny face on a screen does
        // not count; customer test 2026-11-30 opened on a monitor)
        clipFace.set(f, ((await faceBoxes([jpg]))[0] ?? []).some((b) => (b.score ?? 1) >= 0.75 && b.w >= 0.1))
      } catch {
        clipFace.set(f, false)
      }
      await rm(jpg, { force: true }).catch(() => undefined)
    }
    if (clipFace.get(f)) return i
  }
  return -1
}

const clipLen = new Map()
const clipBars = new Map()
/**
 * Height share of the real picture (black bars burned into the source give < 1). A bar row is uniform and dark in three
 * frames of the clip; a night sky is never that uniform (cropdetect took dark night clips for bars).
 */
async function pictureShare(file, dur) {
  const W = 54
  const H = 96
  const rows = Array.from({ length: H }, () => ({ min: 255, max: 0, sum: 0 }))
  try {
    for (const f of [0.25, 0.5, 0.75]) {
      const { stdout } = await execFileP('ffmpeg', ['-v', 'error', '-ss', String(dur * f), '-i', file, '-frames:v', '1', '-vf', `scale=${W}:${H},format=gray`, '-f', 'rawvideo', '-'], { encoding: 'buffer', maxBuffer: 1 << 20, timeout: 60_000 })
      if (stdout.length < W * H) return 1
      for (let y = 0; y < H; y++) {
        const r = rows[y]
        for (let x = 0; x < W; x++) {
          const v = stdout[y * W + x]
          if (v < r.min) r.min = v
          if (v > r.max) r.max = v
          r.sum += v
        }
      }
    }
  } catch {
    return 1
  }
  const bar = (r) => r.max - r.min <= 8 && r.sum / (3 * W) < 40
  let top = 0
  while (top < H && bar(rows[top])) top++
  let bottom = 0
  while (bottom < H - top && bar(rows[H - 1 - bottom])) bottom++
  return (H - top - bottom) / H
}
/**
 * Display size and picture share of a media file, cached on disk per path + size + mtime (WORKER_CACHE/shapes.json):
 * the bar probe reads three frames, a 4K HEVC clip takes ~1 s, so a library is probed once per install.
 */
const SHAPES_FILE = path.join(WORKER_CACHE, 'shapes.json')
let shapes = null
async function mediaShape(file) {
  if (!shapes) { try { shapes = JSON.parse(await readFile(SHAPES_FILE, 'utf8')) } catch { shapes = {} } }
  let key
  try { const st = statSync(file); key = `${file}|${st.size}|${Math.round(st.mtimeMs)}` } catch { return null }
  if (shapes[key]) return shapes[key]
  try {
    const { stdout } = await execFileP('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:stream_side_data=rotation:format=duration', '-of', 'json', file])
    const j = JSON.parse(stdout)
    const [w, h] = displaySize(j.streams?.[0] ?? {})
    const dur = Number(j.format?.duration) || 0
    const out = { w, h, dur, picture: dur > 0 ? await pictureShare(file, dur) : 1 }
    shapes[key] = out
    mkdirSync(WORKER_CACHE, { recursive: true })
    writeFileSync(SHAPES_FILE, JSON.stringify(shapes))
    return out
  } catch {
    return null
  }
}
/** Items (library entries with local.path) whose picture fits a 9:16 video (lib/aspect.mjs clipFits). */
/** Only clips that were looked at and tagged, none blocked there (selfie, UI, burned-in foreign text, party): owner
 *  2026-12-05, Just Cut opened on a phone recording with "Beide gerade 500€ gemacht" that did not fit at all. */
function checkedOnly(items) {
  return items.filter((it) => {
    if (it.kind && it.kind !== 'video') return true
    const base = it.local?.path ? path.basename(it.local.path) : null
    const sc = (base && sceneOf(base)) || sceneOf(`${it.id}__${it.name ?? it.title ?? ''}`)
    return !!sc && !sc.exclude && !!sc.tags?.length && !isParty(sc.tags)
  })
}

async function portraitOnly(items) {
  const out = []
  for (const it of items) {
    const p = it.local?.path
    if (!p || (it.kind && it.kind !== 'video')) { out.push(it); continue }
    const sh = await mediaShape(p)
    if (sh && clipFits(sh.w, sh.h, sh.picture)) out.push(it)
  }
  return out
}

/** ids of local library clips that make a broken shot: under 3 s, or with black bars in the source (owner 2026-11-30
 *  test). Probed once per file, kept for the worker's lifetime. */
async function shortClips(items, min = 3) {
  const out = {}
  for (const it of items) {
    const p = it.local?.path
    if (!p || (it.kind && it.kind !== 'video')) continue
    if (!clipLen.has(p)) clipLen.set(p, await probeDuration(p).catch(() => Infinity))
    if (clipLen.get(p) < min) out[it.id] = true
    else {
      if (!clipBars.has(p)) clipBars.set(p, await pictureShare(p, clipLen.get(p)))
      if (clipBars.get(p) < 0.85) out[it.id] = true
    }
  }
  return out
}

/**
 * Viral photo story as a picture (9:16 PNG, the slideshow look, text off the face). The photo must fit the text
 * (lib/photofit.mjs): a "Bro" text needs a second person, a plain quote needs him in the picture; screenshots and money
 * shots never. Fresh photos first, matching ones ahead. null when none of the first candidates fits.
 */
async function viralPicture(story, fotos, counts, seed, report, temps, short) {
  const text = story.texts[0]
  const needs = photoNeeds(text)
  const meta = loadSlidePhotos()
  const allowed = fotos.filter((i) => i.kind === 'image' && tagsAllow(needs, meta[i.id]))
  const order = pickPhotos(allowed, 16, counts, seed)
  const ranked = order.map((id, k) => ({ id, k, s: fitScore(needs, meta[id]) })).sort((a, b) => b.s - a.s || a.k - b.k)
  report.set(20, 'Foto wird geprüft', true)
  for (const { id } of ranked.slice(0, 5)) {
    const byId = await downloadAll([{ id, folder: 'fotos' }], report)
    let file = byId.get(id)?.local?.path ?? null
    if (file && isHeif(file)) {
      const jpg = path.join(TMP, `${short}-vp.jpg`)
      file = await heicToJpg(file, jpg).catch(() => null)
      if (file) temps.push(jpg)
    }
    if (!file) continue
    const faces = (await faceBoxes([file]))[0] ?? []
    if (!photoFits(needs, meta[id], faces)) {
      log(`  Foto ${id} passt nicht zum Text (${faces.length} Gesicht(er), Tags ${(meta[id]?.tags ?? []).join(',') || '-'})`)
      continue
    }
    // a deep line needs a dark photo (owner 2026-12-02), measured: the tags alone called a bright golf photo "night"
    if (needs.dark) {
      const luma = await meanLuma(file)
      if (luma != null && luma > DARK_LUMA) {
        log(`  Foto ${id} zu hell für einen tiefen Spruch (Helligkeit ${Math.round(luma)})`)
        continue
      }
    }
    report.set(60, 'Bild wird gestaltet', true)
    const [png] = await renderSlides([text], [await readFile(file)], { ratio: '9:16', faces: [faces], safe: TIKTOK_SAFE })
    const out = path.join(TMP, `${short}-viral.png`)
    await writeFile(out, png)
    temps.push(out)
    return { file: out, photoId: id, faces: faces.length }
  }
  return null
}

/** Mean brightness of a picture (0-255, ffmpeg signalstats YAVG on a small copy), null when unreadable. */
const DARK_LUMA = 72
async function meanLuma(file) {
  try {
    const { stderr } = await execFileP('ffmpeg', ['-hide_banner', '-i', file, '-vf', 'scale=270:-2,signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-frames:v', '1', '-f', 'null', '-'], { maxBuffer: 4 * 1024 * 1024 })
    const m = /YAVG=([\d.]+)/.exec(stderr)
    return m ? Number(m[1]) : null
  } catch {
    return null
  }
}

/** A finished picture (viral photo story): saved as PNG, its own still. */
/** Erik 2026-12-05: a photo post of the viral package is slid in TikTok, so it goes out as its pictures (01.png, 02.png ...)
 *  with the template's original sound in one zip, like the slideshows; never as a video. */
async function deliverViralSlides(job, res, report, temps, short) {
  report.set(90, NLS_LOCAL ? 'Speichern' : 'Hochladen', true)
  const pngs = await Promise.all(res.bilder.map((f) => readFile(f)))
  const extra = res.sound && existsSync(res.sound) ? { [`sound${path.extname(res.sound).toLowerCase()}`]: await readFile(res.sound) } : {}
  const zipFile = path.join(TMP, `${short}-slides.zip`)
  const pngFile = path.join(TMP, `${short}-preview.png`)
  await writeFile(zipFile, zipSlides(pngs, '', extra))
  await writeFile(pngFile, pngs[0])
  temps.push(zipFile, pngFile)
  const base = `${job.owner_email}/${job.id}`
  const size = await db.upload(`${base}.zip`, zipFile, 'application/zip')
  await db.upload(`${base}.png`, pngFile, 'image/png')
  await report.close()
  await db.update(job.id, { status: 'fertig', progress: 100, message: `Fertig: ${pngs.length} Bilder zum Sliden in TikTok`, storage_path: `${base}.zip`, duration: null, size_bytes: size, finished_at: new Date().toISOString() })
  log(`Job ${short} fertig (Viral als ${pngs.length} Bilder)`)
}

async function deliverImage(job, file, report) {
  report.set(95, NLS_LOCAL ? 'Speichern' : 'Hochladen', true)
  const storagePath = `${job.owner_email}/${job.id}.png`
  const size = await db.upload(storagePath, file, 'image/png')
  await report.close()
  await db.update(job.id, { status: 'fertig', progress: 100, message: 'Fertig: Bild zum Posten in TikTok', storage_path: storagePath, duration: null, size_bytes: size, finished_at: new Date().toISOString() })
  log(`Job ${String(job.id).slice(0, 8)} fertig (Viral als Bild)`)
}

// ---------- KI-Story (ki-story/ANLEITUNG.md, lib/kistory.mjs + lib/kirender.mjs) ---------------------------

// Erik's narrator voices: the Studio's "KI-Audios" Drive folder (KI_AUDIOS_DRIVE_ID) and/or a local drop-in folder
// (the drop-in folders first; Erik's ten voices in the repo, ki-story/material/stimmen, as the last resort)
const KI_AUDIO_DIRS = [...new Set([process.env.KI_AUDIO_DIR, path.join(TIKTOK_DIR, 'media', 'ki-audios'), path.resolve(outputDir, '..', 'media', 'ki-audios'), path.join(KI_MATERIAL, 'stimmen')].filter(Boolean).map((d) => path.resolve(d)))]
// Erik's fonts from the repo (same files as the Studio's fonts folder, 2026-11-22), the Studio's as fallback
const KI_FONTS_DIR = process.env.KI_FONTS_DIR || (existsSync(path.join(KI_MATERIAL, 'fonts', 'Anton-Regular.ttf')) ? path.join(KI_MATERIAL, 'fonts') : path.resolve(outputDir, '..', 'fonts'))
const AUDIO_EXT = /\.(mp3|m4a|wav|aac|mp4)$/i

/** Every KI voice there is: [{ id, title, folder?, file? }]; Drive ones carry the Studio id, local ones "kiaudio:<name>". */
async function kiAudios() {
  const out = []
  try {
    for (const it of await studio.library('kiaudios', true)) if (it.kind === 'audio' || AUDIO_EXT.test(it.title ?? '')) out.push({ id: it.id, title: it.title, folder: 'kiaudios', file: it.local?.path ?? null })
  } catch {
    // the Studio has no KI-Audios folder (KI_AUDIOS_DRIVE_ID not set): only the local folder counts
  }
  for (const dir of KI_AUDIO_DIRS) {
    if (!existsSync(dir)) continue
    for (const f of readdirSync(dir)) if (AUDIO_EXT.test(f) && !out.some((x) => x.id === `kiaudio:${f}` || x.title === f)) out.push({ id: `kiaudio:${f}`, title: f, file: path.join(dir, f) })
  }
  return out
}

/**
 * KI-Story: one of Erik's narrator voices (the one this person heard least, other people's last), transcribed with
 * word times; cuts every 1.2-3 s shortly before a word, clips of him filmed by others matched to what is said, faces
 * kept whole by the crop, word-by-word captions, the voice alone at -14 LUFS. Layout, caption style and tension
 * technique rotate per person (ANLEITUNG §1 Abwechslung); voice + layout + captions + clips are claimed as one
 * combination, so a voice comes back only with other clips or another look.
 */
/**
 * Beat-Edit (Erik's edit format, 2026-12-06): talk of the base video in the square, a short pause, then the beat drop
 * with clip changes exactly on the beats. The Python engine lives in local/edit-paket (kit.py + engine/edit.py, run by
 * run_edit.py); the material (lib/, sounds/, tools/fonts) in NLS_EDIT_PAKET, default <NLS_HOME>/Edit-Paket.
 * Every combination of base video and sound only once per customer (<NLS_HOME>/edits-verlauf.json, like
 * KOMBIS_BENUTZT.md). No effects and no colour grade (NLS_EDIT_FX=on brings Erik's old transitions back).
 * job.topic may name a base video ("Burj14") or "Grundvideo+Sound" ("Ziele+Sky").
 */
async function renderEditsJob(job, report, temps, short) {
  const home = process.env.NLS_HOME || path.join(process.env.HOME || '', 'NLS')
  const paket = process.env.NLS_EDIT_PAKET || path.join(home, 'Edit-Paket')
  if (!existsSync(path.join(paket, 'lib', 'words.json')) || !existsSync(path.join(paket, 'sounds'))) {
    throw new UserError('Das Material für Beat-Edits fehlt noch (Edit-Paket). Es kommt mit dem nächsten Material-Update.')
  }
  const runner = path.join(WORKER_DIR, '..', 'local', 'edit-paket', 'run_edit.py')
  const python = process.env.NLS_EDIT_PYTHON || venvPython(ERIK_ROOT)
  const work = path.join(WORKER_DIR, 'cache', 'edits', short)
  mkdirSync(work, { recursive: true })
  temps.push(work)
  const [base, sound] = String(job.topic ?? '').trim().split('+').map((x) => x.trim())
  const extra = [...(/^[\w-]+$/.test(base ?? '') ? ['--grundvideo', base] : []), ...(/^[\w-]+$/.test(sound ?? '') ? ['--sound', sound] : [])]
  report.set(15, 'Grundvideo und Sound werden gewählt', true)
  report.set(30, 'Edit wird geschnitten', true)
  let stdout
  try {
    ;({ stdout } = await execFileP(python, [runner, '--paket', paket, '--state', path.join(home, 'edits-verlauf.json'), '--work', work, '--seed', String(jobSeed(job) % 1e9), '--name', `E${short.slice(0, 6)}`, ...extra], {
      env: { ...process.env, ...threadEnv(), PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
      maxBuffer: 32 * 1024 * 1024,
      timeout: 30 * 60 * 1000,
    }))
  } catch (e) {
    const msg = String(e.stderr || e.stdout || e.message)
    if (msg.includes('KEINE_KOMBI')) throw new UserError('Alle Kombinationen aus Grundvideo und Sound sind schon benutzt. Neue Sounds oder Grundvideos kommen mit dem nächsten Material-Update.')
    throw new Error(`Beat-Edit fehlgeschlagen: ${msg.trim().split('\n').slice(-4).join(' | ').slice(0, 600)}`)
  }
  const res = JSON.parse(stdout.trim().split('\n').pop())
  log(`  Beat-Edit: ${res.grundvideo} + ${res.sound}, Untertitel-Stil ${res.stil}, Beat-Abweichung ${res.onset_median ?? '?'} s`)
  report.set(85, 'Edit wird geprüft', true)
  return res.file
}

async function renderKiJob(job, counts, report, temps, short) {
  report.set(4, 'KI-Stimme wird gewählt', true)
  const voices = await kiAudios()
  if (!voices.length) throw new UserError(`Noch keine KI-Stimmen hinterlegt: Eriks KI-Audios in den Drive-Ordner „KI-Audios“ (KI_AUDIOS_DRIVE_ID) oder nach ${KI_AUDIO_DIRS[0]} legen`)
  const python = venvPython(ERIK_ROOT)
  if (!existsSync(python)) throw new UserError(`Python des Storytelling-Editors fehlt (${python})`)
  const all = await loadHistory()
  const hist = all[job.owner_email]?.ki ?? {}
  const seed = jobSeed(job)
  const rand = rng(seed)
  // a re-render keeps its voice; else the one heard least: other people's last, then this person's, then the oldest
  const earlier = voices.find((v) => (job.source_ids ?? [])[0] === v.id)
  const lastHeard = (id) => (hist.audios ?? []).lastIndexOf(id)
  const ranked = voices
    .map((v) => ({ v, k: othersOf(counts, v.id) * 100 + (counts.mine.get(v.id) ?? 0) * 10 + (lastHeard(v.id) + 1) + rand() }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.v)
  const order = earlier ? [earlier, ...ranked.filter((v) => v !== earlier)] : ranked

  report.set(8, 'Clips werden geladen', true)
  // the whole Anonym folder: kiPool drops the storytelling exclusions except the clips Erik named for KI (#81)
  const anonym = (await studio.library('anonym', true)).filter((i) => i.kind === 'video' && kiRole(i.id, i.title))
  const missing = anonym.filter((i) => i.local?.state !== 'local')
  const byId = missing.length ? await downloadAll(missing.map((i) => ({ id: i.id, folder: 'anonym' })), report) : new Map()
  const items = []
  for (const i of anonym) {
    const file = i.local?.path ?? byId.get(i.id)?.local?.path
    if (!file) continue
    try {
      items.push({ id: i.id, name: i.title, file, ...(await probeClip(file)) })
    } catch (e) {
      log(`  ${i.title}: nicht lesbar (${String(e.message).slice(0, 60)})`)
    }
  }
  const pool = kiPool(items, { exclude: EXCLUDE })
  if (pool.length < 12) throw new UserError(`Zu wenig Clips für eine KI-Story (${pool.length}): neue Clips von ihm in den Anonym-Ordner legen`)
  log(`  KI-Story: ${voices.length} Stimme(n), ${pool.length} Clips`)

  let lastErr
  for (const [k, voice] of order.slice(0, 4).entries()) {
    let file = voice.file
    if (!file && voice.folder) file = (await downloadAll([{ id: voice.id, folder: voice.folder }], report)).get(voice.id)?.local?.path ?? null
    if (!file) continue
    report.set(15, 'Stimme wird transkribiert', true)
    const dur = await probeDuration(file)
    let words
    try {
      const r = kiWords(await transcribeVoice(file, { python, log, dur }), scriptFor(file))
      words = r.words
      if (r.matched) log(`  Text der Stimme bekannt: ${Math.round(r.matched * 100)} % der Wörter erkannt, Untertitel nach dem Text`)
    } catch (e) {
      lastErr = e
      log(`  ${voice.title}: Transkript fehlgeschlagen (${String(e.message).slice(0, 120)})`)
      continue
    }
    if (words.length < 5) {
      log(`  ${voice.title}: kein Text erkannt, nächste Stimme`)
      continue
    }
    const workDir = path.join(TMP, `${short}-ki`)
    temps.push(workDir)
    // KI-Audio 10 (owner 2026-12-04 §6): 1:1, its own TwoFaced song and a beat edit after the drop up to 17.3 s
    const a10 = isAudio10(voice.title) || isAudio10(path.basename(file))
    const a10Song = a10 ? listPool('ki').find((f) => /twofaced/i.test(path.basename(f))) ?? null : null
    if (a10 && !a10Song) log('  Audio 10: TwoFaced-Sound fehlt im KI-Story-Topf, Video ohne Beat-Edit')
    const special10 = a10 && !!a10Song
    const vdur = special10 ? A10.end : dur
    // the same voice with other clips or another look until a combination is free (lib/unique.mjs); the faces go
    // first because they can swap a clip, and the combination claimed is the one that is rendered
    let picked = null
    for (let attempt = 0; attempt < 8 && !picked; attempt++) {
      let p
      try {
        p = planKi({ words, dur: vdur, pool, hist, seed: seed + k * 104729, attempt, ...(special10 ? { force: { layout: 'sq' }, tail: beatTail() } : {}) })
      } catch (e) {
        lastErr = e
        continue
      }
      await rm(workDir, { recursive: true, force: true })
      mkdirSync(workDir, { recursive: true })
      report.set(30, 'Gesichter werden gesucht', true)
      await faceCrops(p.plan, { layout: p.variant.layout, tmpDir: workDir, log, python: SYS_PY, pool: p.variant.layout === 'full' ? pool.filter((c) => c.h > c.w) : pool })
      if (await claimCombo(job, counts, comboIds(voice.id, p.variant, p.plan))) picked = p
      else log(`  ${voice.title}: Kombination schon vergeben, neuer Plan`)
    }
    if (!picked) continue
    const { variant, plan } = picked
    log(`  KI-Story: ${voice.title} (${dur.toFixed(1)} s), ${variant.layout === 'sq' ? '1:1-Fenster' : '9:16'}, Untertitel ${variant.capStyle}, ${variant.technique.join(' + ')}, ${plan.length} Schnitte`)
    report.set(40, 'Video wird geschnitten', true)
    const out = path.join(TMP, `${short}-ki.mp4`)
    temps.push(out)
    await renderKi({ plan, words, dur: vdur, voice: file, variant, fontsDir: KI_FONTS_DIR, workDir, out, encode: finalEncodeArgs(vdur), log })
    const check = await checkKi(out, vdur, { voice: file })
    if (!check.ok) throw new UserError(`KI-Story fehlerhaft: ${check.bad.join(', ')}`)
    let done = out
    if (special10) {
      done = path.join(TMP, `${short}-ki-a10.mp4`)
      temps.push(done)
      await execFileP('ffmpeg', dropMixArgs({ video: out, song: a10Song, out: done, dur: vdur, songFrom: A10.songFrom, pauseAt: A10.pauseAt, drop: A10.drop, under: A10.under, after: A10.after }), { maxBuffer: 16 * 1024 * 1024 })
      job.kiOwnSound = true
      log(`  Audio 10: ${path.basename(a10Song)} ab ${A10.songFrom} s, Drop bei ${A10.drop} s, Beat-Edit bis ${A10.end} s`)
    } else atTarget.add(out)
    all[job.owner_email] = { ...(all[job.owner_email] ?? {}), ki: rememberKi(hist, variant, voice.id, plan.filter((s) => s.clip).map((s) => s.clip.id)) }
    mkdirSync(path.dirname(HISTORY_FILE), { recursive: true })
    await writeFile(HISTORY_FILE, JSON.stringify(all))
    return done
  }
  throw new UserError(`Keine KI-Story möglich${lastErr ? `: ${String(lastErr.message).slice(0, 160)}` : ': jede Kombination ist schon vergeben'}`)
}

async function processSlideshow(job, counts, report, temps, short) {
  const [texts, fotos] = await Promise.all([db.slideTexts(), studio.library('fotos', true)])
  // text + photos must be a combination nobody has: other photos first, then the next text
  let text = null
  let photoIds = []
  // every second order (and every one without bank texts) is a doubter slideshow (lib/doubter.mjs): colleague's
  // line, the answer, the money photo, START; with a viral sound. No money photo in the folder: a bank text instead.
  const seed = jobSeed(job)
  // owner 2026-12-05: every slideshow is a doubter slideshow (DOUBTER_EVERY 1), the other texts were "kacke"
  if (wantsDoubter(seed, true)) {
    for (let k = 0; k < 12 && !text; k++) {
      const story = makeDoubter(seed, counts, Math.floor(k / 3))
      const ids = pickDoubterPhotos(fotos, counts, seed + 1 + k * 7919, story)
      if (!ids) break
      if (await claimCombo(job, counts, [story.id, ...ids])) {
        text = { ...story, sound: pickDoubterSound(seed, loadSounds(), story.slides.length) }
        photoIds = ids
      }
    }
    if (text) log(`  Zweifler-Slideshow ${text.id}${text.sound ? `, Sound ${text.sound.id}` : ''}`)
  }
  // the team's text bank only when no doubter slideshow is possible (no money photo, every combination taken)
  for (let k = 0; k < 12 && !text; k++) {
    text = pickSlideText(texts, counts, jobSeed(job), Math.floor(k / 3))
    if (!text) throw new UserError('Keine Slideshow möglich: der Foto-Ordner braucht ein Geld-Foto (Umsatz/Dashboard) und mindestens 3 weitere Fotos mit Tags')
    photoIds = pickPhotos(fotos, text.slides.length, counts, jobSeed(job) + 1 + k * 7919)
    if (!photoIds.length) throw new UserError('Keine Fotos im Slideshow-Ordner')
    if (await claimCombo(job, counts, [text.id, ...photoIds])) break
    text = null
  }
  if (!text) throw new UserError(NO_FRESH)
  report.set(10, 'Fotos werden geladen', true)
  const byId = await downloadAll(photoIds.map((id) => ({ id, folder: 'fotos' })), report)
  const photos = []
  const photoFiles = []
  for (const id of photoIds) {
    let file = byId.get(id).local.path
    if (isHeif(file)) {
      // iPhone photos: the canvas cannot read HEIC
      const jpg = path.join(TMP, `${short}-${photos.length}.jpg`)
      file = await heicToJpg(file, jpg).catch((e) => (log(`  HEIC nicht lesbar (${e.message})`), null))
      if (file) temps.push(jpg)
    }
    if (file) {
      photos.push(await readFile(file))
      photoFiles.push(file)
    }
  }
  report.set(55, 'Gesichter werden gesucht', true)
  const faces = await faceBoxes(photoFiles)
  report.set(60, 'Slides werden gestaltet', true)
  // the text style (shared/slideStyles.js): never one of this customer's last two slideshows, else by the job's seed
  const hist = await loadHistory()
  // captions2: the five hand-made styles plus the generated pool (shared/slideVariants.js, family A); a style comes
  // back only when most of the pool has been used; SLIDE_STYLE forces one (an id like A0123 or a hand-made name)
  const eigenA = loadEigene('A', A_AXES, { log })
  // the hand-made white-box style is out (owner 2026-11-29: never a background behind text)
  const slidePool = [...Object.keys(SLIDE_STYLES).filter((id) => SLIDE_STYLES[id].treat !== 'box').map((id) => ({ id })), ...slideVariants(), ...eigenA.filter((v) => !A_BACKGROUND.has(v.treat))]
  // owner 2026-12-05: one fixed look, the lab's TikTok Classic (the random pool made the slideshows look bad);
  // SLIDE_VARIANTS=on brings the pool back
  const style = process.env.SLIDE_STYLE && (SLIDE_STYLES[process.env.SLIDE_STYLE] || slideVariantById(process.env.SLIDE_STYLE)) ? process.env.SLIDE_STYLE : process.env.SLIDE_VARIANTS === 'on' ? pickTextVariant(slidePool, hist[job.owner_email]?.slideStyles ?? [], seed, (v) => variantWeight('A')(v) * (TOP_TREATS.has(v.treat) ? 6 : SLIDE_STYLES[v.id] ? 0.2 : 1)).id : 'classic'
  const info = []
  // owner 2026-12-01: slideshows are 9:16 (lib/aspect.mjs FORMAT_ASPECTS), not the old 3:4 default
  const pngs = await renderSlides(text.slides, photos, { ratio: '9:16', faces, size: text.size, style: eigenA.find((v) => v.id === style) ?? style, positions: text.positions, info })
  const fell = info.filter((x) => x.treatment?.fellBack).length
  log(`  Schrift ${SLIDE_STYLES[style]?.label ?? `Variante ${style}`}${fell ? ` (${fell} Slide(s) mit Kontur statt Schatten: Foto zu hell)` : ''}`)
  // a sound from the owner's pot (Material/Sounds/Slideshow) goes into the zip to post with; else the hint
  const potSound = pickSound(listPool('slideshow'), jobSeed(job), hist[job.owner_email]?.slideSounds ?? [])
  const fresh = await loadHistory()
  fresh[job.owner_email] = { ...(fresh[job.owner_email] ?? {}), slideStyles: [...(fresh[job.owner_email]?.slideStyles ?? []), style].slice(-2400), slideSounds: [...(fresh[job.owner_email]?.slideSounds ?? []), ...(potSound ? [path.basename(potSound)] : [])].slice(-60) }
  mkdirSync(path.dirname(HISTORY_FILE), { recursive: true })
  await writeFile(HISTORY_FILE, JSON.stringify(fresh))
  const zipFile = path.join(TMP, `${short}-slides.zip`)
  const pngFile = path.join(TMP, `${short}-preview.png`)
  const extra = potSound ? { [`sound${path.extname(potSound).toLowerCase()}`]: await readFile(potSound) } : { 'sound.txt': soundNote(text.sound) }
  if (potSound) log(`  Sound aus dem Topf: ${path.basename(potSound)}`)
  await writeFile(zipFile, zipSlides(pngs, text.caption, extra))
  await writeFile(pngFile, pngs[0])
  temps.push(zipFile, pngFile)
  // the slideshow as an mp4 too (lib/slidevideo.mjs, the lab's export): hard cuts, the pot's sound under it
  report.set(75, 'Video wird gerendert', true)
  const slideFiles = []
  for (const [i, png] of pngs.entries()) {
    const f = path.join(TMP, `${short}-slide${i + 1}.png`)
    await writeFile(f, png)
    slideFiles.push(f)
  }
  temps.push(...slideFiles)
  const mp4File = path.join(TMP, `${short}-slideshow.mp4`)
  const mp4 = await execFileP('ffmpeg', slideshowMp4Args(slideFiles, potSound, mp4File), { maxBuffer: 16 * 1024 * 1024, timeout: 300_000 })
    .then(() => (temps.push(mp4File), true))
    .catch((e) => (log(`  MP4 nicht erstellt (${String(e.message).slice(0, 160)}), nur ZIP`), false))
  report.set(90, 'Hochladen', true)
  const base = `${job.owner_email}/${job.id}`
  const size = await db.upload(`${base}.zip`, zipFile, 'application/zip')
  await db.upload(`${base}.png`, pngFile, 'image/png')
  if (mp4) await db.upload(`${base}.mp4`, mp4File, 'video/mp4')
  await report.close()
  await db.update(job.id, { status: 'fertig', progress: 100, message: 'Fertig', storage_path: `${base}.zip`, duration: null, size_bytes: size, finished_at: new Date().toISOString() })
  log(`Job ${short} fertig (Slideshow, ${pngs.length} Slides)${NLS_LOCAL ? ' · Sound in TikTok beim Posten hinzufügen' : ''}`)
}

/** Just Cut: cut matching Storytelling clips into the talking head (past → old clips, money → money clips, …). */
async function placeBroll(job, projectId, counts, sources, report) {
  report.set(38, 'Clips werden ausgewählt', true)
  const [project, anonymAll] = await Promise.all([studio.getProject(projectId), anonymLibrary()])
  // 9:16 video: only portrait clips without bars as b-roll (owner 2026-12-01)
  const anonym = checkedOnly(await portraitOnly(anonymAll))
  const usage = {}
  for (const [id, n] of counts.mine) usage[id] = (usage[id] ?? 0) + n * 10
  for (const [id, n] of counts.all) usage[id] = (usage[id] ?? 0) + n
  // a take that starts dark (the phone still setting its exposure) gets a clip over those sentences (lib/darkstart.mjs)
  const cover = []
  for (const src of sources) {
    const file = (await studio.library('justcut', true)).find((i) => i.id === src.id)?.local?.path
    if (!file) continue
    const stretches = darkStretches(await lumaTrack(file))
    const ids = sentencesOver((project.sentences ?? []).filter((s) => !s.sourceId || s.sourceId === src.id), stretches)
    if (ids.length) log(`  Dunkler Anfang in der Aufnahme (${stretches.map(([a, b]) => `${a}-${b} s`).join(', ')}): ${ids.length} Satz/Sätze bekommen einen Clip darüber`)
    cover.push(...ids)
  }
  // the take with this set of clips must be a combination nobody has: other seeds give other clips
  let edits
  let clipIds = []
  for (let k = 0; ; k++) {
    if (k >= 8) throw new UserError(NO_FRESH)
    ;({ edits, clipIds } = brollEdits(project, anonym, catalog, usage, jobSeed(job) + k * 7919, undefined, { sparse: true, cover }))
    if (await claimCombo(job, counts, [...sources.map((s) => s.id), ...clipIds])) break
    if (!clipIds.length) throw new UserError(NO_FRESH) // no clips fit and the take alone is taken
  }
  if (!clipIds.length) return
  await finishClips(job, project, edits, anonym)
  const own = [...new Set(edits.sentences.flatMap((r) => [r.brollId, ...(r.brollBurst ?? [])]).filter((id) => id && !String(id).startsWith('stock:') && clipIds.includes(id)))]
  if (own.length) await downloadAll(own.map((id) => ({ id, folder: 'anonym' })), report)
  const runs = edits.sentences.filter((r) => r.brollBurst?.length)
  if (runs.length) log(`  Schnelle Clip-Folge: ${runs.map((r) => 1 + r.brollBurst.length).join(', ')} Clips à 0,5 s mit Klick`)
  await studio.updateProject(projectId, edits)
  // which sentences carry a clip: the overlay centres the captions there (landscape)
  job.brollIds = edits.sentences.filter((r) => r.brollId).map((r) => r.id)
  log(`  ${clipIds.length} Clip(s) eingeblendet`)
}

/**
 * Storytelling through Erik's editor: Benya's voiceover, his transcript-driven cuts every 2-3 s,
 * proven inserts, caption styles and -14 LUFS mix. Uses the clips already on this PC plus up to
 * 20 more from Drive (least used), so every video can pick from a wide pool.
 */
/** Files the overlay pass wrote directly at the final bitrate (finalEncodeArgs). */
const atTarget = new Set()

async function renderStoryErik(job, counts, report, short) {
  const [audios, anonym] = await Promise.all([studio.library('audios', true), anonymLibrary()])
  // a re-render of the same job keeps its voiceover (otherwise the cut, captions and graphics change)
  const earlier = (job.source_ids ?? []).find((id) => audios.some((a) => a.id === id))
  const voiceoverId = earlier ?? pickStorytelling(audios, anonym, counts).voiceoverId
  const videos = anonym.filter((i) => i.kind === 'video')
  const local = videos.filter((i) => i.local?.state === 'local')
  const score = (id) => (counts.mine.get(id) ?? 0) * 10 + (counts.all.get(id) ?? 0)
  const more = videos.filter((i) => i.local?.state !== 'local').sort((a, b) => score(a.id) - score(b.id) || driveTime(b.modified) - driveTime(a.modified)).slice(0, 20)
  await db.update(job.id, { source_ids: [voiceoverId] })
  report.set(3, 'Material wird geladen', true)
  const byId = await downloadAll([{ id: voiceoverId, folder: 'audios' }, ...[...local, ...more].map((i) => ({ id: i.id, folder: 'anonym' }))], report)
  const voiceFile = byId.get(voiceoverId)?.local?.path
  if (!voiceFile) throw new UserError('Voiceover konnte nicht geladen werden')
  // 9:16 only: no clip with burned-in bars, no landscape / 3:4 / square clip (owner 2026-12-01)
  const library = checkedOnly(await portraitOnly([...local, ...more].map((i) => byId.get(i.id) ?? i).filter((i) => i.local?.path)))
    .map((i) => ({ file: i.local.path, categories: categoriesOf(i.title, catalog) }))
  const usage = {}
  // newest clips first (user 2026-11-09: "nur mit den neuesten Clips"): a clip from today counts 2.5 uses
  // less, one from 30 days ago nothing; so new Drive material carries the next videos, older clips fill in
  const freshness = (i) => {
    const days = (Date.now() - driveTime(i.modified)) / 86_400_000
    return driveTime(i.modified) && days < 30 ? 2.5 * (1 - Math.max(0, days) / 30) : 0
  }
  for (const i of videos) if (i.local?.path) usage[path.basename(i.local.path)] = score(i.id) / 10 - freshness(i)
  report.set(10, 'Transkript, Schnitt und Effekte', true)
  const owner = job.owner_email
  const hist = (await loadHistory())[owner] ?? {}
  const tErik = performance.now()
  const { final, project, cinema } = await renderErik({
    root: ERIK_ROOT,
    editStyle: job.editStyle,
    projDir: path.join(process.env.ERIK_PROJECTS_DIR || path.join(ERIK_ROOT, 'projects'), `job-${short}`),
    voiceFile,
    library,
    seed: jobSeed(job),
    history: hist,
    usage,
    log,
    direct: (x) => direct({ db, ...x, orientation: 'portrait', seed: jobSeed(job), history: hist, log }),
  })
  log(`  ⏱ Erik gesamt ${((performance.now() - tErik) / 1000).toFixed(1)} s: ${stepTimes().map(([l, t]) => `${l} ${t}`).join(' · ')}`)
  if (cinema?.costEur != null) report.cost = cinema.costEur
  // the story (voiceover) with exactly these clips must be new for everyone; a clash is practically impossible
  // with 16+ clips from a big pool, but then the video is not delivered rather than handed out twice
  const cutIds = [...new Set((project?.edl ?? []).map((r) => (Array.isArray(r) ? r[1] : null)).filter((x) => x != null).map((x) => `erik:${x}`))]
  if (!(await claimCombo(job, counts, [voiceoverId, ...cutIds]))) throw new UserError('Dieses Video hätte jemand anderes schon: bitte nochmal starten')
  await remember(owner, { erikStyle: project.style, fontSet: cinema?.fontSet, capLook: cinema?.capLook, capAnim: cinema?.capAnim, erikDesign: cinema?.erikDesign, cutFxName: cinema?.cutFxName, moneyLook: cinema?.moneyLook, openFlash: cinema?.openFlash, hookFams: cinema?.hookFams, verdict: cinema?.verdict, cta: cinema?.cta, opener: cinema?.opener, openKind: cinema?.openKind, profile: cinema?.profile, soundKit: cinema?.soundKit, mgPack: cinema?.mgPack, capSystem: cinema?.capSystem, stackLook: cinema?.stackLook, structure: cinema?.structure, storyDesign: cinema?.storyDesign, storyTheme: cinema?.storyTheme, mgShownComps: cinema?.hf?.map((x) => x.comp), capVariant: cinema?.capVariant, camGrammars: cinema?.camGrammars, editStyle: job.editStyle?.name }).catch(() => undefined)
  if (cinema?.profile) log(`  Profil: ${cinema.profile} · Untertitel ${cinema.capSystem}:${cinema.capLook} / ${cinema.capAnim} · Sound ${cinema.soundKit} · Pack ${cinema.mgPack} · Grafik ${cinema.erikDesign} · Effekt ${cinema.cutFxName}`)
  // our designed graphics over his render (lib/storymg.mjs), with their matched sounds; a failed pass is reported, the
  // video keeps his own inserts for the other moments
  if (cinema?.hf?.length) {
    report.set(90, 'Motion Graphics', true)
    log(`  Storytelling-Aufbau: ${describeStructure(cinema.structureInfo)} | ${cinema.hf.length} Design-Grafiken: ${cinema.hf.map((x) => `${designName(x.comp)}@${x.start}`).join(', ')}`)
    const withHf = await storyOverlay(final, cinema.hf, { short, seed: jobSeed(job), job })
    if (withHf) {
      job.mgShown = (job.mgShown ?? 0) + cinema.hf.length
      job.qaScenes = [...(job.qaScenes ?? []), ...cinema.hf.map((x) => ({ start: x.start, end: x.end }))]
      return withHf
    }
  }
  if (!cinema?.scenes?.length) return final
  // the cinema layer on top of his render (his captions are already blanked in those windows)
  report.set(92, 'Motion Graphics', true)
  try {
    const out = path.join(TMP, `${short}-cinema.mp4`)
    log(`  Kino-Ebene: ${cinema.scenes.map((x) => x.type + (x.variant ? ':' + x.variant : '')).join(', ')} | ${cinema.sfx.length} SFX`)
    const tMotion = performance.now()
    // no switch to black words over bright pictures any more (user 2026-11-10: "du wechselst einfach die
    // Schriftfarbe mitten im Video"): one caption colour from start to end
    void markLight
    // colours follow the footage (voice memo R3): one accent from its hue, dark plate / scrim on bright patches
    const ad = adaptScenes(cinema.scenes, sampleVideo(final))
    log(`  Farbe aus dem Bild: Akzent ${ad.accent ?? 'Standard'}, ${ad.bright} Grafik(en) und ${ad.caps} Untertitel auf hellem Grund abgedunkelt`)
    const r = await renderMotionRetry({
      cards: { scenes: cinema.scenes, look: { palette: 'navy-mint', fonts: 'A', transition: 'none', frame: 'none' }, seed: jobSeed(job) % 1_000_000 },
      video: final,
      out,
      tmpDir: TMP,
      log,
      sfx: existsSync(SFX_DIR) ? cinema.sfx : [],
      sfxDir: SFX_DIR,
      master: false, // his mix is already at -14 LUFS; a second loudnorm pumped under every sound
      // written once at the final size and quality: no fast intermediate, no second two-pass encode
      encode: finalEncodeArgs(await probeDuration(final)),
      ...(await storyFilters({ scenes: cinema.scenes, video: final, cuts: cinema.cuts ?? [], seed: jobSeed(job), sfx: existsSync(SFX_DIR) ? cinema.sfx : null, fxScale: cinema.fxScale ?? 1, cutFx: cinema.cutFx ?? null, soundKit: cinema.soundKit ?? null, log }).catch((e) => (log(`  Video-FX übersprungen: ${e.message}`), {}))),
    })
    log(`  ⏱ Kino-Ebene ${((performance.now() - tMotion) / 1000).toFixed(1)} s`)
    if (r) atTarget.add(out)
    return r ? out : final
  } catch (e) {
    log(`  Kino-Ebene übersprungen: ${e.message}`)
    return final
  }
}

/**
 * Storytelling: our designed graphics (lib/storymg.mjs) laid over his finished render, then their matched sounds mixed
 * in (picture copied). A pass that fails twice is reported and the video goes out with his inserts only.
 */
async function storyOverlay(video, hf, { short, seed, job }) {
  const issues = (job.mgIssues ??= [])
  const out = await twiceLayer('Storytelling-Grafiken (HyperFrames)', async () => {
    const { width, height } = await probeVideo(video)
    const clip = await renderHf(hf, { width, height, tmpDir: TMP, tag: `${short}-story`, log })
    const blank = await blankWindows(clip, hf, { width, height }).catch(() => [])
    if (blank.length) log(`  WARNUNG leere Grafik: ${blank.map((x) => `${x.comp}@${x.start}`).join(', ')}`)
    if (blank.length === hf.length) throw new Error(`alle ${blank.length} Grafiken leer gerendert (nur Bühnenfarbe)`)
    const o = path.join(TMP, `${short}-mg-cinema.mp4`) // *-cinema.mp4: removed after the upload (processJob)
    await overlayHf({ video, clip, inserts: hf, out: o, width, height, hard: false })
    return o
  }, { log, issues })
  if (!out) return null
  const sfx = storySfx(hf, { dir: SFX_DIR, seed, exists: existsSync })
  if (!sfx.length) return out
  log(`  Grafik-Sounds: ${sfx.length} von ${hf.length} Grafiken (${sfx.map((f) => `${f.family}@${f.t}`).join(', ')})`)
  const o2 = path.join(TMP, `${short}-mgsfx-cinema.mp4`)
  try {
    await execFileP('ffmpeg', mixSfxArgs({ video: out, sfx, out: o2 }), { maxBuffer: 16 * 1024 * 1024 })
    rmSync(out, { force: true })
    return o2
  } catch (e) {
    log(`  Grafik-Sounds übersprungen (${String(e.message).slice(0, 120)})`)
    return out
  }
}

/** Storytelling: one clip per voiceover sentence, matched to what is said (old clips on the past). */
async function placeStory(job, projectId, counts, sources, report) {
  report.set(38, 'Clips werden ausgewählt', true)
  const [project, anonym] = await Promise.all([studio.getProject(projectId), anonymLibrary()])
  if (!(project.sentences ?? []).length) return // older Studio: keeps its round-robin pool
  const usage = {}
  for (const [id, n] of counts.mine) usage[id] = (usage[id] ?? 0) + n * 10
  for (const [id, n] of counts.all) usage[id] = (usage[id] ?? 0) + n
  const { edits, clipIds } = storyEdits(project, anonym, catalog, usage, jobSeed(job))
  if (!clipIds.length) return
  await finishClips(job, project, edits, anonym)
  const own = [...new Set(edits.sentences.map((r) => r.brollId).filter((id) => id && !String(id).startsWith('stock:') && clipIds.includes(id)))]
  if (own.length) await downloadAll(own.map((id) => ({ id, folder: 'anonym' })), report)
  await studio.updateProject(projectId, edits)
  await db.update(job.id, { source_ids: [...new Set([...sources.map((s) => s.id), ...clipIds])] })
  log(`  Storytelling: ${clipIds.length} Clips pro Satz geplant`)
}

function shuffleSeeded(list, seed) {
  const rand = rng(seed)
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

async function failJob(job, err) {
  const msg = reason(err)
  log(`Job ${String(job.id).slice(0, 8)} fehlgeschlagen: ${err instanceof UserError ? msg : err?.message ?? String(err)}`)
  if (!(err instanceof UserError)) {
    const file = writeErrorLog(process.env.WORKER_LOG_DIR || path.join(WORKER_DIR, 'logs'), formatEntry({ worker: WORKER_NAME, job, err, reason: msg }))
    if (file) log(`  Ursache steht in ${path.relative(WORKER_DIR, file)}`)
  }
  try {
    if (!(await db.update(job.id, { status: 'fehler', message: msg, finished_at: new Date().toISOString() }))) {
      log(`  Job ${String(job.id).slice(0, 8)} gehört diesem Worker nicht mehr: nicht als Fehler markiert`)
      return
    }
  } catch (e) {
    log(`  Status "fehler" nicht gespeichert: ${e.message}`)
  }
  await releaseJob(job.id)
}

// ---------- shutdown -------------------------------------------------------------------------

async function shutdown(signal) {
  if (stopping) process.exit(130)
  stopping = true
  heartbeat.stop()
  log(`${signal} empfangen, Worker stoppt …`)
  const job = current
  if (job) {
    try {
      if (await db.update(job.id, { status: 'wartet', progress: 0, message: 'Worker gestoppt', worker: '', started_at: null, source_ids: [] })) {
        await releaseJob(job.id)
        log(`Job ${String(job.id).slice(0, 8)} zurück in die Warteschlange gestellt`)
      }
    } catch (e) {
      log(`Job konnte nicht zurückgestellt werden: ${e.message}`)
    }
  }
  process.exit(0)
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) process.on(sig, () => void shutdown(sig))

// ---------- dry run --------------------------------------------------------------------------

function toolVersion(cmd) {
  const r = spawnSync(cmd, ['-version'], { encoding: 'utf8', windowsHide: true })
  return r.status === 0 ? r.stdout.split(/\r?\n/)[0] : null
}

async function dryRun() {
  log(`Probelauf (--dry) auf ${WORKER_NAME}: es wird kein Job übernommen, nichts hochgeladen`)
  let ok = true
  if (env.missing.length) {
    ok = false
    log(`.env: fehlt oder leer: ${env.missing.join(', ')}`)
  }
  if (!env.supabaseUrl || !env.secret) {
    log('Supabase: übersprungen (URL oder Schlüssel fehlt)')
  } else try {
    const n = await db.probe()
    log(`Supabase: OK, studio_video_jobs lesbar (${n} Zeile bei limit=1)`)
  } catch (err) {
    ok = false
    log(`Supabase: FEHLER ${err.message}`)
  }
  const up = await studio.healthy()
  log(`Studio ${env.studioUrl}: ${up ? 'OK, /api/health antwortet' : 'nicht erreichbar (der echte Start würde es mit "npm start" starten)'}`)
  log(`Studio gebaut (dist/index.html): ${env.studioDir && studioBuilt(env.studioDir) ? 'ja' : 'nein (der echte Start baut es einmal)'}`)
  log(`Studio-Ausgabeordner: ${existsSync(outputDir) ? 'vorhanden' : 'fehlt'}`)
  for (const t of ['ffmpeg', 'ffprobe']) {
    const v = toolVersion(t)
    if (!v) ok = false
    log(`${t}: ${v ?? 'NICHT gefunden'}`)
  }
  log(ok ? 'Probelauf OK' : 'Probelauf mit Fehlern')
  return ok
}

// ---------- main loop ------------------------------------------------------------------------

async function runLocal() {
  const { randomUUID } = await import('node:crypto')
  const { copyFile } = await import('node:fs/promises')
  const usage = await db.usage()
  const owner = usage.find((r) => r.owner_email)?.owner_email ?? 'lokal'
  // read-only against the database: progress and the finished row are logged, the file is copied, not uploaded
  db.update = async (_id, patch) => patch.message && log(`  [lokal] ${patch.message}`)
  db.upload = async (_p, file) => {
    // the thumbnail is uploaded after the video: it must not overwrite out.mp4 (1.7.3: out.mp4 ended up a JPEG)
    if (!/\.(mp4|mov|webm)$/i.test(file)) return 0
    mkdirSync(path.dirname(LOCAL.out), { recursive: true })
    await copyFile(file, LOCAL.out)
    log(`  [lokal] gespeichert: ${LOCAL.out}`)
    return 0
  }
  log(`Lokaler Render ${LOCAL.format} ${LOCAL.orientation}`)
  await ensureStudio(studio, { studioDir: env.studioDir, tmpDir: TMP, log })
  // a given take (the n-th recording of this orientation): local renders are not counted, so without it every
  // test would use the same recording
  let source = []
  if (LOCAL.format === 'justcut' && Number.isInteger(LOCAL.take)) {
    const lib = await studio.library('justcut', true)
    const fit = []
    for (const it of lib.filter((x) => x.kind === 'video' && x.local?.path)) if ((await orientationOf(it.local.path)) === LOCAL.orientation) fit.push(it)
    log(`  [lokal] ${fit.length} Aufnahmen ${LOCAL.orientation}: ${fit.map((x, k) => `${k}=${path.basename(x.local.path)}`).join(', ')}`)
    if (fit[LOCAL.take]) source = [fit[LOCAL.take].id]
  }
  const job = { id: randomUUID(), owner_email: owner, format: LOCAL.format, orientation: LOCAL.orientation, title: LOCAL.title, status: 'laeuft', progress: 0, source_ids: source }
  current = job
  await processJob(job)
  current = null
}

async function main() {
  if (DRY) process.exit((await dryRun()) ? 0 : 1)
  // many generated sound kits so every customer's videos sound different (built once, in the background)
  if (!DRY && process.env.NLS_SFX_GEN !== 'off') void ensureGenKits({ python: venvPython(ERIK_ROOT), tools: path.join(ERIK_ROOT, 'tools'), log })
  if (LOCAL) return runLocal()

  log(`Render-Worker "${WORKER_NAME}" startet${ONCE ? ' (--once)' : ''}`)
  try {
    const orphans = await db.requeueOrphans()
    for (const id of orphans) await releaseJob(id)
    if (orphans.length) log(`${orphans.length} liegengebliebene(r) Job(s) dieses Workers zurück in die Warteschlange gestellt`)
  } catch (err) {
    log(`Liegengebliebene Jobs nicht geprüft (${err.message})`)
  }
  await sweepChromes(CHROME_PROFILES, { log })
  heartbeat.start()
  await startWhatsApp()
  const how = await ensureStudio(studio, { studioDir: env.studioDir, tmpDir: TMP, log })
  log(`Studio ${how}, warte auf Jobs (alle ${IDLE_MS / 1000} s)`)

  while (!stopping) {
    if (!(await studio.healthy())) {
      try {
        log(`Studio ${await ensureStudio(studio, { studioDir: env.studioDir, tmpDir: TMP, log })}`)
      } catch (err) {
        log(`Studio: ${err.message}; neuer Versuch in ${RETRY_MS / 1000} s`)
        await sleep(RETRY_MS)
        continue
      }
    }
    await housekeeping()
    // a nearly full drive fails a render half way (ENOSPC): no claim until there is room again
    const disk = await diskReady([TMP, outputDir, tmpdir()])
    if (!disk.ok) {
      if (Date.now() - lastDiskWarn > 10 * 60_000) {
        lastDiskWarn = Date.now()
        log(`Nur noch ${(disk.free / GB).toFixed(1)} GB frei: kein neuer Job, bis wieder Platz ist (WORKER_MIN_FREE_GB)`)
      }
      await sleep(IDLE_MS)
      continue
    }
    let job = null
    try {
      job = await db.claim(WORKER_NAME)
    } catch (err) {
      log(`Job abholen fehlgeschlagen: ${err.message}; neuer Versuch in ${RETRY_MS / 1000} s`)
      await sleep(RETRY_MS)
      continue
    }
    if (!job) {
      if (ONCE) {
        log('Kein Job in der Warteschlange')
        break
      }
      await sleep(IDLE_MS)
      continue
    }
    current = job
    try {
      await processJob(job)
    } catch (err) {
      if (!stopping) await failJob(job, err)
    } finally {
      if (!stopping) current = null
    }
    if (ONCE) break
  }
}

main().catch((err) => {
  log(`Worker abgebrochen: ${err?.message ?? String(err)}`)
  process.exit(1)
})
