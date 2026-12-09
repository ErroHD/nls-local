// NLS Local: checks everything a render needs and says in plain German what is missing (npm run local:check, and
// the Einstellungen page). Never changes anything.
import { execFile } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statfsSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { viaCmd } from '../../worker/lib/cmdline.mjs'
import { ERIK_ROOT, findPython, readSettings, REPO, SITE_DIR, STUDIO_APP, TIKTOK_STUDIO, WORKER_DIR } from './config.mjs'

const run = promisify(execFile)
const isWin = process.platform === 'win32'

const MEDIA = /\.(mov|mp4|m4v|webm|mkv)$/i
const AUDIO = /\.(m4a|mp3|wav|aac|ogg|flac|mp4)$/i
const IMAGE = /\.(jpe?g|png|heic|heif|webp)$/i
function count(dir, re) {
  try {
    return readdirSync(dir).filter((n) => re.test(n) && !n.startsWith('.')).length
  } catch {
    return 0
  }
}

async function tool(cmd, args, timeout = 20_000, extra = {}) {
  try {
    const { stdout, stderr } = await run(cmd, args, { timeout, windowsHide: true, maxBuffer: 8 * 1024 * 1024, ...extra })
    return { ok: true, out: `${stdout}${stderr}` }
  } catch (e) {
    return { ok: false, out: String(e?.stdout ?? '') + String(e?.stderr ?? e?.message ?? '') }
  }
}

const INSTALL = {
  ffmpeg: isWin ? 'winget install Gyan.FFmpeg' : process.platform === 'darwin' ? 'brew install ffmpeg' : 'sudo apt install ffmpeg (Version 8 mit whisper)',
  python: isWin ? 'winget install Python.Python.3.11' : process.platform === 'darwin' ? 'brew install python@3.11' : 'sudo apt install python3.11 python3.11-venv',
}

/**
 * @returns {Promise<{ ok: boolean, items: { key: string, ok: boolean, level: 'fehler'|'warnung'|'info', text: string, hint?: string }[] }>}
 * `fehler` blocks rendering, `warnung` limits a format or needs the internet once.
 */
export async function doctor(L, { slow = true } = {}) {
  const items = []
  const add = (key, ok, text, hint, level = 'fehler') => items.push({ key, ok, level: ok ? 'info' : level, text, ...(ok || !hint ? {} : { hint }) })

  const major = Number(process.versions.node.split('.')[0])
  add('node', major >= 22, `Node.js ${process.versions.node}`, 'Node.js 22 oder neuer installieren (nodejs.org, LTS)')

  const ff = await tool('ffmpeg', ['-hide_banner', '-filters'])
  add('ffmpeg', ff.ok, ff.ok ? 'ffmpeg gefunden' : 'ffmpeg fehlt', `ffmpeg installieren: ${INSTALL.ffmpeg}, danach Terminal neu öffnen`)
  if (ff.ok) add('whisper', /\bwhisper\b/.test(ff.out), 'ffmpeg kann Sprache erkennen (whisper)', 'ffmpeg 8 mit whisper nötig (Just Cut): neuere ffmpeg-Version installieren')
  const fp = await tool('ffprobe', ['-version'])
  add('ffprobe', fp.ok, fp.ok ? 'ffprobe gefunden' : 'ffprobe fehlt', `kommt mit ffmpeg: ${INSTALL.ffmpeg}`)

  const py = findPython(L)
  add('python', Boolean(py), py ? `Python: ${py}` : 'Python-Umgebung fehlt', `Python 3.11 installieren (${INSTALL.python}), dann die Umgebung anlegen: siehe local/ASSETS.md, Abschnitt Python`)
  if (py) {
    const mods = await tool(py, ['-c', 'import faster_whisper, cv2, numpy; print("ok")'], 60_000)
    add('python-pakete', mods.ok && mods.out.includes('ok'), 'Python-Pakete (faster-whisper, OpenCV, numpy)', `in der Umgebung fehlt etwas: "${py}" -m pip install -r tiktok-videos/erik-editor/requirements.txt "opencv-python-headless<5"`)
    // the face tools need OpenCV 4 (CascadeClassifier, removed in OpenCV 5); NLS_FACE_PYTHON may name another Python
    const facePy = process.env.NLS_FACE_PYTHON || readSettings(L.home).facePython || py
    const face = await tool(facePy, ['-c', 'import cv2; cv2.CascadeClassifier; cv2.FaceDetectorYN; print("ok")'], 60_000)
    add('gesichter', face.ok && face.out.includes('ok'), 'Gesichtserkennung (OpenCV 4)', `OpenCV 4 nötig: "${facePy}" -m pip install "opencv-python-headless<5"`)
  }

  add('pakete-seite', existsSync(path.join(STUDIO_APP, 'node_modules', 'puppeteer')), 'Node-Pakete der Seite', 'im Ordner nls-studio einmal "npm ci" ausführen')
  add('pakete-studio', existsSync(path.join(TIKTOK_STUDIO, 'node_modules', 'tsx', 'dist', 'cli.mjs')), 'Node-Pakete des TikTok Studios', 'im Ordner tiktok-videos/studio einmal "npm ci" ausführen')
  try {
    const { default: puppeteer } = await import('puppeteer')
    const exe = puppeteer.executablePath()
    add('chrome', existsSync(exe), 'Chrome für die Grafiken', 'im Ordner nls-studio "npx puppeteer browsers install chrome" ausführen (einmal Internet)')
  } catch {
    add('chrome', false, 'Chrome für die Grafiken', 'im Ordner nls-studio "npm ci" ausführen')
  }
  if (slow) {
    // HyperFrames (3D/line scenes of Just Cut) comes through npx: offline it only works once it is in the npm cache
    // npx.cmd through cmd.exe, no shell option (Node's DEP0190 warning in the middle of the check)
    const [npx, npxArgs, how] = viaCmd(isWin ? 'npx.cmd' : 'npx', ['--offline', '-y', 'hyperframes@0.8.225', '--version'])
    const hf = await tool(npx, npxArgs, 90_000, how).catch(() => ({ ok: false }))
    add('hyperframes', hf.ok, 'HyperFrames (Grafik-Szenen) bereit', 'einmal mit Internet: "npx -y hyperframes@0.8.225 --version" (lädt das Werkzeug und seinen Browser)', 'warnung')
  }

  // ---- the asset pack (local/ASSETS.md)
  const a = L.a
  add('assets', existsSync(L.assets), `Asset-Paket: ${L.assets}`, 'Asset-Paket fehlt: entpacken nach NLS_ASSETS (Standard: <NLS-Ordner>/assets), siehe local/ASSETS.md')
  const models = ['ggml-large-v3-turbo-q5_0.bin', 'ggml-silero-v5.1.2.bin'].filter((f) => !existsSync(path.join(a.models, f)))
  add('modelle', !models.length, 'Sprach-Modelle (whisper.cpp)', `fehlt in ${a.models}: ${models.join(', ')}`)
  const hfDirs = [path.join(a.hf, 'hub'), path.join(process.env.HF_HOME || path.join(process.env.USERPROFILE || process.env.HOME || '', '.cache', 'huggingface'), 'hub')]
  const hasHf = (m) => hfDirs.some((d) => existsSync(path.join(d, `models--Systran--faster-whisper-${m}`)))
  const missHf = ['medium', 'base'].filter((m) => !hasHf(m))
  add('faster-whisper', !missHf.length, 'Sprach-Modelle (faster-whisper)', `fehlt: ${missHf.join(', ')} (in ${path.join(a.hf, 'hub')}); ohne sie lädt der erste Render sie aus dem Internet`, 'warnung')
  const nAnon = count(a.anonym, MEDIA)
  add('clips', nAnon >= 12, `Clip-Pool (Storytelling, Viral, KI-Story): ${nAnon} Clips`, `zu wenig Clips in ${a.anonym} (mindestens 12)`)
  const nAud = count(a.audios, AUDIO) + count(L.material.audios, AUDIO)
  add('voiceovers', nAud > 0, `Voiceovers (Storytelling): ${nAud}`, `keine Voiceovers: in ${a.audios} oder auf der Seite unter Material hochladen`)
  const nFot = count(a.fotos, IMAGE) + count(L.material.fotos, IMAGE)
  add('fotos', nFot >= 3, `Fotos (Slideshow, Viral): ${nFot}`, `zu wenig Fotos: in ${a.fotos} oder auf der Seite unter Material hochladen`)
  const nKi = count(a.kiAudios, AUDIO) + count(path.join(REPO, 'ki-story', 'material', 'stimmen'), AUDIO)
  add('ki-stimmen', nKi > 0, `KI-Stimmen (KI-Story): ${nKi}`, `keine KI-Stimmen in ${a.kiAudios}`)
  add('sfx', count(a.sfx, /\.(wav|mp3)$/i) > 0, 'Soundeffekte', `fehlen in ${a.sfx}`, 'warnung')
  add('fonts', existsSync(path.join(a.fonts, 'Anton-Regular.ttf')), 'Schriften', `fehlen in ${a.fonts} (Anton, Poppins, Montserrat, Barlow Condensed)`)
  let viral = 0
  try {
    const cat = JSON.parse(readFileSync(path.join(WORKER_DIR, 'data', 'viral-sounds.json'), 'utf8'))
    viral = cat.filter((s) => !s.speech && existsSync(path.join(a.viralSounds, s.file))).length
  } catch {
    viral = 0
  }
  // the sound pot (NLS_HOME/Material/Sounds, worker/lib/soundpool.mjs): viral videos carry a song with its drop on the switch
  let pot = 0
  try {
    const root = path.join(L.home, 'Material', 'Sounds')
    for (const d of readdirSync(root, { withFileTypes: true })) if (d.isDirectory()) pot += readdirSync(path.join(root, d.name)).filter((n) => /.(mp3|wav|m4a|aac|ogg)$/i.test(n)).length
  } catch {
    pot = 0
  }
  add('viral-sounds', viral > 0 || pot > 0, pot ? `Sound-Topf: ${pot} Songs (Viral mit Drop, Slideshow mit Sound)` : viral ? `Viral-Sounds: ${viral} (nur Team-PC)` : 'Sound-Topf noch leer: die Songs laden gerade mit dem Material-Update (zuerst, auch während Videos laufen); neue Videos warten kurz darauf, ein Video ohne Musik neu machen, sobald sie da sind', '', 'info')
  items.at(-1).ok = true
  const nTakes = count(L.material.justcut, MEDIA)
  add('takes', nTakes > 0, `Eigene Just-Cut-Takes: ${nTakes}`, 'für Just Cut eigene Takes auf der Seite unter Material hochladen (oder in Material/JustCut legen)', 'warnung')
  add('erik', existsSync(path.join(ERIK_ROOT, 'tools', 'overlay.py')), 'Storytelling-Editor', 'tiktok-videos/erik-editor fehlt im Programmordner')

  try {
    const st = statfsSync(L.home)
    const free = (st.bavail * st.bsize) / 1e9
    add('platz', free >= 15, `Freier Speicher: ${free.toFixed(0)} GB`, 'weniger als 15 GB frei: ein Render braucht Platz für Zwischendateien', 'warnung')
  } catch {
    /* unknown */
  }
  add('seite', existsSync(path.join(SITE_DIR, 'index.html')), 'Seite gebaut', '"npm run local" baut sie beim Start', 'info')

  return { ok: items.every((i) => i.ok || i.level !== 'fehler'), items }
}
