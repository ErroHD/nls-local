// Tags for clips and photos nobody has looked at yet (new files from the owner's material updates that came without
// tags, files the customer drops into the pool, uploaded photos). Viral and Storytelling cut only tagged clips, the
// slideshow check "does the text fit the photo" reads the photo tags, so an untagged file is useless until it has them.
//
//   1. With an Anthropic key (settings page or ANTHROPIC_API_KEY): Claude looks at 3 frames / the photo and answers
//      with tag words from the fixed lists below (same words and rules as the owner's sync, nls-kit clipsync/tag.mjs).
//   2. Without a key: contact sheets go to <NLS_HOME>/eigene/tags/OFFEN/ with OFFEN.md; the customer's own Claude
//      looks at them and writes the entries (format in OFFEN.md).
//   Either way the result lands in <NLS_HOME>/eigene/tags/<catalog>.json (worker/lib/data-overlay.mjs merges it).
//   Never unsuitable: until a file has tags it stays out; party, a face talking into the camera, burned-in text and
//   dark clips are blocked, never cut.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const CLIP_WORDS = 'nacht luxus gehen handy freiheit auto meer geld fuenfstellig dubai business hotel aussicht laptop abend sonnenuntergang vergangenheit terrasse pool stadt fahren gesicht app restaurant jung gang strasse sitzen nachdenken freunde essen strand verkauf hochhaus fenster lifestyle dashboard jetski mall shopping reisen lounge freizeit benachrichtigung whirlpool treppe ruhe schwimmen wasser familie umarmung brunnen arbeit sonne parkplatz berge indoor arbeit-ueberall draussen stehen flugzeug hafen spiegel golf bildschirm umsatz motivation haende tisch spass dach zimmer urlaub scrollen energy cockpit bargeld scheine frust gym disziplin training badewanne balkon boot erfolg'.split(' ')
export const PHOTO_WORDS = 'dubai pool car sea sunset golf sunrise hotel travel city lifestyle fun bro everyday desk start call phone selfie back alone night calm business discipline jet laptop geld dashboard app handy screenshot verkauf fuenfstellig family young payoff gift'.split(' ')
const PARTY = new Set(['feiern', 'champagner', 'shisha', 'club', 'party', 'zigarre'])
const PHOTO_RULE = 'PFLICHT Personenzahl (Viral-Texte werden gegen diese Tags geprüft): genau eine Person sichtbar = "alone"; zwei oder mehr Personen = "bro"; niemand sichtbar (Ort, Auto, Screenshot) = weder "alone" noch "bro"; Selfie in die Kamera = "selfie"; von hinten = "back"; Nacht/dunkle Abendstimmung = "night". Dazu Ort/Szene.'

export const PROMPT = {
  clip: `Drei Bilder aus einem Hochkant-Clip für TikTok-Videos eines diszipliniert wirkenden Unternehmers. Antworte NUR mit JSON:
{"tags":[3-6 Wörter NUR aus: ${CLIP_WORDS.join(' ')}],"exclude":null|"face"|"dark"|"text"|"ui","party":true|false,"grund":"kurz"}
exclude "face" = er spricht in die Kamera / Selfie-Video; "dark" = fast schwarz; "text" = eingebrannter Fremdtext; "ui" = Sperrbildschirm/Snapchat-Oberfläche.
party = true bei Feiern, Club, Alkohol, Gläsern mit Drinks, Champagner, Shisha, Zigarre (Regel: nichts mit Party).`,
  photo: `Ein Foto für TikTok-Slideshows eines diszipliniert wirkenden Unternehmers. Antworte NUR mit JSON:
{"tags":[2-6 Wörter NUR aus: ${PHOTO_WORDS.join(' ')}],"skip":null|"kurzer Grund","money":true|false}
${PHOTO_RULE}
skip bei Party, Alkohol, Drinks, Shisha, Zigarre, unscharf, zu dunkel oder fremdem Text. money = Umsatz-Dashboard/App mit Geldbetrag lesbar.`,
}

const VIDEO = /\.(mov|mp4|m4v|mkv|webm)$/i
const IMAGE = /\.(jpe?g|png|webp|heic|heif)$/i
/** Drive id of "<id>__<name>": ids may end in "_" or hold "__" themselves, real ones are 20+ characters. */
export function idOf(file) {
  const name = path.basename(file)
  for (let i = name.indexOf('__'); i >= 0; i = name.indexOf('__', i + 1)) if (i >= 20 && name[i + 2] !== '_') return name.slice(0, i)
  return name.split('__')[0]
}
const listFiles = (dir, re) => {
  try {
    return readdirSync(dir).filter((n) => re.test(n) && !n.endsWith('.part') && !n.endsWith('.nlspart'))
  } catch {
    return []
  }
}

/**
 * Files without usable tags: no catalog entry, or one that only says "ungeprüft". scenes = clip-scenes.json merged
 * with the overlays, photos = slide-photos.json merged; sceneOf = worker/lib/clip-match.mjs sceneOf.
 * Returns [{ kind: 'clip' | 'photo', file, key }] (key = catalog key: clip basename, photo Drive id).
 */
export function findUntagged({ clipDirs, photoDirs, scenes, photos, sceneOf }) {
  const out = []
  for (const dir of clipDirs)
    for (const n of listFiles(dir, VIDEO)) {
      const sc = sceneOf(n, scenes)
      if (!sc || sc.exclude === 'ungeprueft') out.push({ kind: 'clip', file: path.join(dir, n), key: n })
    }
  for (const dir of photoDirs)
    for (const n of listFiles(dir, IMAGE)) {
      const e = photos[idOf(n)]
      if (!e || e.skip === 'ungeprüft') out.push({ kind: 'photo', file: path.join(dir, n), key: idOf(n) })
    }
  return out
}

const sanitize = (tags, allowed) => [...new Set((Array.isArray(tags) ? tags : []).map((t) => String(t).toLowerCase().trim()).filter((t) => allowed.includes(t)))]

/** Catalog entry from an answer ({ tags, exclude?, party?, skip?, money? }); null = not usable, stays untagged. */
export function entryFromAnswer(kind, a) {
  if (!a || typeof a !== 'object') return null
  if (kind === 'clip') {
    const tags = sanitize(a.tags, CLIP_WORDS)
    if (a.exclude && a.exclude !== 'ungeprueft') return { exclude: String(a.exclude).slice(0, 20), ...(tags.length ? { tags } : {}) }
    const raw = (Array.isArray(a.tags) ? a.tags : []).map((t) => String(t).toLowerCase().trim())
    if (a.party || raw.some((t) => PARTY.has(t))) return { exclude: 'party', tags }
    return tags.length >= 2 ? { tags } : null
  }
  const tags = sanitize(a.tags, PHOTO_WORDS)
  if (!tags.length) return null
  const entry = { tags, catchy: Number(a.catchy) || 0 }
  if (a.skip) entry.skip = String(a.skip).slice(0, 60)
  if (a.money) entry.money = true
  return entry
}

/** Merges entries into <home>/eigene/tags/<name>.json (atomic). */
export function writeOwn(home, name, entries) {
  const dir = path.join(home, 'eigene', 'tags')
  mkdirSync(dir, { recursive: true })
  const file = path.join(dir, name)
  let cur = {}
  try {
    cur = JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    /* new file */
  }
  writeFileSync(`${file}.tmp`, JSON.stringify({ ...cur, ...entries }, null, 1))
  renameSync(`${file}.tmp`, file)
}

const CATALOG = { clip: 'clip-scenes.json', photo: 'slide-photos.json' }

/** low-priority child process, stdout as Buffer */
function exec(cmd, args, { input, onSpawn } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { windowsHide: true, stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'] })
    try { os.setPriority(p.pid, os.constants.priority.PRIORITY_LOW) } catch { /* normal priority then */ }
    onSpawn?.(p)
    const out = []
    let err = ''
    p.stdout.on('data', (b) => out.push(b))
    p.stderr.on('data', (b) => (err += b))
    p.on('error', reject)
    p.on('exit', (c) => (c === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`${cmd} ${c}: ${err.trim().slice(-200)}`))))
    if (input) p.stdin.end(input)
  })
}

/** One JPEG for the look: a photo scaled down, a clip as three frames side by side (20 %, 50 %, 80 %). */
export async function makeSheet(file, kind, out, { run = exec } = {}) {
  mkdirSync(path.dirname(out), { recursive: true })
  if (kind === 'photo') {
    try {
      await run('ffmpeg', ['-y', '-v', 'error', '-i', file, '-frames:v', '1', '-vf', 'scale=-2:512', out])
    } catch (e) {
      // a tiled HEIC (iPhone) is joined by ffmpeg 8+ in its own filter graph, where -vf is refused: scale the tile group
      // exec keeps only the last 200 characters of ffmpeg's message: match its tail
      if (!/cannot be used together for the same stream/i.test(String(e.message))) throw e
      await run('ffmpeg', ['-y', '-v', 'error', '-i', file, '-filter_complex', '[0:g:0]scale=-2:512', '-frames:v', '1', '-update', '1', out])
    }
    return out
  }
  const d = Number((await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file])).toString()) || 3
  const a = ['-y', '-v', 'error']
  for (const q of [0.2, 0.5, 0.8]) a.push('-ss', (d * q).toFixed(2), '-i', file)
  a.push('-filter_complex', '[0:v]scale=-2:384[a];[1:v]scale=-2:384[b];[2:v]scale=-2:384[c];[a][b][c]hstack=3', '-frames:v', '1', out)
  await run('ffmpeg', a)
  return out
}

/** Claude's answer for one sheet via curl (honours HTTPS_PROXY); the key goes in a header file, not on the command line. */
export async function askClaude(sheet, kind, key, { run = exec, tmp = os.tmpdir(), model = process.env.NLS_TAG_MODEL || 'claude-haiku-4-5' } = {}) {
  const id = `nls-tag-${process.pid}-${Date.now()}`
  const body = path.join(tmp, `${id}.json`)
  const head = path.join(tmp, `${id}.hdr`)
  try {
    const data = readFileSync(sheet).toString('base64')
    writeFileSync(body, JSON.stringify({ model, max_tokens: 300, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }, { type: 'text', text: PROMPT[kind] }] }] }))
    writeFileSync(head, `x-api-key: ${key}\nanthropic-version: 2023-06-01\ncontent-type: application/json\n`, { mode: 0o600 })
    const res = JSON.parse((await run('curl', ['-fsS', '--max-time', '90', '-H', `@${head}`, '--data-binary', `@${body}`, 'https://api.anthropic.com/v1/messages'])).toString())
    const text = res.content?.find((c) => c.type === 'text')?.text ?? ''
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  } finally {
    rmSync(body, { force: true })
    rmSync(head, { force: true })
  }
}

export const queueDir = (home) => path.join(home, 'eigene', 'tags', 'OFFEN')

/** OFFEN.md: what the customer's Claude does with the contact sheets. */
export function queueMarkdown(items) {
  const clips = items.filter((i) => i.kind === 'clip')
  const photos = items.filter((i) => i.kind === 'photo')
  return `# Neue Clips und Fotos ohne Tags

Diese Dateien sind neu und noch ungeprüft. Solange sie keine Tags haben, nutzt NLS sie nicht (Viral und Storytelling
schneiden nur getaggte Clips, die Slideshow prüft den Text gegen die Foto-Tags). Schau dir jedes Bild an und trag das
Ergebnis ein, dann sind sie sofort nutzbar.

## So geht's

1. Öffne die Bilddatei neben dem Eintrag (bei Clips: drei Bilder nebeneinander = Anfang, Mitte, Ende).
2. Schreib pro Datei einen Eintrag in die Datei \`eigene/tags/clip-scenes.json\` (Clips) oder \`eigene/tags/slide-photos.json\`
   (Fotos), beide im NLS-Ordner. Die Dateien sind ein JSON-Objekt \`{ "Schlüssel": { … } }\`; vorhandene Einträge stehen lassen.
3. Danach diese Datei \`OFFEN.md\` und die Bilder löschen (NLS legt sie bei Bedarf neu an).

**Clip** (Schlüssel = Dateiname): \`{ "tags": ["meer", "freiheit", "sonnenuntergang"] }\` mit 3 bis 6 Wörtern NUR aus:
${CLIP_WORDS.join(' ')}.
Gesperrt wird so: \`{ "exclude": "face" }\` (er spricht in die Kamera / Selfie-Video), \`"dark"\` (fast schwarz), \`"text"\`
(eingebrannter Fremdtext), \`"ui"\` (Sperrbildschirm, App-Oberfläche), \`"party"\` (Feiern, Club, Alkohol, Drinks, Champagner,
Shisha, Zigarre). Im Zweifel sperren, nie raten.

**Foto** (Schlüssel = Zahlen-/Buchstaben-ID vor den zwei Unterstrichen): \`{ "tags": ["alone", "dubai", "night"], "catchy": 0 }\`
mit 2 bis 6 Wörtern NUR aus: ${PHOTO_WORDS.join(' ')}.
Pflicht ist die Personenzahl: genau eine Person = \`alone\`, zwei oder mehr = \`bro\`, niemand sichtbar = keins von beiden;
Selfie = \`selfie\`, von hinten = \`back\`, Nacht = \`night\`. Party, Alkohol, Drinks, unscharf, zu dunkel oder fremder Text:
\`"skip": "Grund"\` dazuschreiben. Umsatz-Dashboard mit lesbarem Betrag: \`"money": true\`.

## Offen (${items.length})

${[...clips, ...photos].map((i) => `- ${i.kind === 'clip' ? 'Clip' : 'Foto'} \`${i.key}\`: ${i.sheet ? `\`OFFEN/${path.basename(i.sheet)}\`` : '(Bild konnte nicht erstellt werden, Datei selbst öffnen)'}`).join('\n')}
`
}

/**
 * One pass: look for untagged files, tag up to `max` of them. With a key: Claude answers and the entry is written.
 * Without: contact sheets + OFFEN.md. busy() stops the pass between files. Returns { untagged, tagged, queued, failed }.
 */
export async function runTagging({ home, find, key = '', busy = () => false, log = () => {}, max = 12, sheet = makeSheet, ask = askClaude }) {
  const todo = find()
  const res = { untagged: todo.length, tagged: 0, queued: 0, failed: 0 }
  const dir = queueDir(home)
  if (!todo.length) {
    if (existsSync(path.join(dir, 'OFFEN.md'))) rmSync(dir, { recursive: true, force: true })
    return res
  }
  const queued = []
  for (const item of todo.slice(0, key ? max : 60)) {
    if (busy()) break
    const out = path.join(dir, `${item.kind}-${item.key.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80)}.jpg`)
    try {
      if (!existsSync(out) || statSync(out).size === 0) await sheet(item.file, item.kind, out)
      if (key) {
        const entry = entryFromAnswer(item.kind, await ask(out, item.kind, key))
        if (entry) {
          writeOwn(home, CATALOG[item.kind], { [item.key]: entry })
          rmSync(out, { force: true })
          res.tagged++
          log(`Tags für ${item.key}: ${entry.exclude ? `gesperrt (${entry.exclude})` : entry.tags.join(', ')}`)
          continue
        }
      }
      queued.push({ ...item, sheet: out })
    } catch (e) {
      res.failed++
      log(`Tags für ${item.key} nicht möglich: ${e.message}`)
    }
  }
  // what stays open (no key, or the answer was unusable) goes to the customer's Claude
  const open = [...queued, ...(key ? [] : todo.slice(60).map((i) => ({ ...i, sheet: null })))]
  if (open.length) {
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, 'OFFEN.md'), queueMarkdown(open))
    res.queued = open.length
  } else if (existsSync(dir)) rmSync(dir, { recursive: true, force: true })
  return res
}
