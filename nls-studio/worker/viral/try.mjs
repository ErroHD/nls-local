// Local test without Supabase/Studio: renders viral videos from the clips already on this PC.
//   node worker/viral/try.mjs <count> [storyId ...]
// Clips: NLS_ANONYM_DIR (default <tiktok-videos>/media/anonym), photos: slideshow-lab/drive-fotos/jpg.
// Python: NLS_PY or the storytelling editor's venv. Output: worker/tmp/viral-try/.
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { enough, makeJob, offFace, pickClips, pickStory, renderViral, soundFor, STORIES } from '../lib/viral.mjs'
import { TIKTOK_DIR } from '../lib/paths.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ANONYM = process.env.NLS_ANONYM_DIR || path.join(TIKTOK_DIR, 'media', 'anonym')
const PHOTOS = path.join(HERE, '..', '..', '..', 'slideshow-lab', 'drive-fotos', 'jpg')
const win = process.platform === 'win32'
const PY = process.env.NLS_PY || path.join(TIKTOK_DIR, 'erik-editor', '.venv', win ? 'Scripts' : 'bin', win ? 'python.exe' : 'python')
const OUT = path.join(HERE, '..', 'tmp', 'viral-try')
mkdirSync(OUT, { recursive: true })

const exclude = JSON.parse(readFileSync(path.join(HERE, '..', 'data', 'clip-exclude.json'), 'utf8'))
const items = readdirSync(ANONYM).filter((f) => /\.(mov|mp4)$/i.test(f)).map((f) => ({ id: f.split('__')[0], name: f.split('__').slice(1).join('__'), kind: 'video', local: { path: path.join(ANONYM, f) } }))
const photos = existsSync(PHOTOS) ? readdirSync(PHOTOS).filter((f) => /\.jpe?g$/i.test(f)).map((f) => path.join(PHOTOS, f)) : []
const count = Number(process.argv[2] || 3)
const only = process.argv.slice(3)
const h = { stories: [], clips: [] }
console.log(`${items.length} Clips, ${photos.length} Fotos, Python ${PY}`)
let made = 0
for (let i = 0; made < count && i < count * 4; i++) {
  const seed = 4242 + i * 7919 + Number(process.env.SEED || 0)
  let story = only.length ? STORIES.find((s) => s.id === only[made % only.length]) : pickStory(seed, h)
  const clips = pickClips(items, story, seed, { recent: h.clips, exclude })
  const photo = story.mode === 'photo' ? photos[seed % photos.length] : null
  if (photo) {
    const { execFileSync } = await import('node:child_process')
    const faces = JSON.parse(execFileSync('python', ['-I', path.join(HERE, '..', 'tools', 'face_boxes.py'), photo], { encoding: 'utf8' }))[0] ?? []
    story = offFace(story, faces)
  }
  if (!enough(story, clips, photo)) {
    console.log(`- ${story.id}: zu wenig Material`)
    h.stories.push(story.id)
    continue
  }
  const out = path.join(OUT, `${String(made + 1).padStart(2, '0')}-${story.id}.mp4`)
  try {
    await renderViral(makeJob(story, { clips, photo, sound: soundFor(story), out }), { python: PY, jobFile: `${out}.job.json`, log: console.log })
    console.log(`OK ${path.basename(out)}`)
    h.stories.push(story.id)
    h.clips.push(...[...clips.before, ...clips.after].map((c) => c.id))
    made++
  } catch (e) {
    console.log(`- ${story.id}: ${String(e.message).split('\n').slice(-3).join(' | ')}`)
    h.stories.push(story.id)
  }
}
console.log(`${made} Videos in ${OUT}`)
