import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'vitest'
import { overlayStamp, withOverlay } from '../../worker/lib/data-overlay.mjs'
import { deltaFiles, fetchFile, isSoundFile, localPath, mergedMeta, pendingFiles, readState, runUpdate, staleFiles } from './material.mjs'

const sha = (b) => createHash('sha256').update(b).digest('hex')
const CLIP = Buffer.from('fake clip bytes '.repeat(64))
const PHOTO = Buffer.from('fake photo')

function manifest() {
  return {
    material: {
      version: 2,
      deltas: [
        {
          id: '2026-11-29',
          files: [
            { path: 'media/anonym/idA__IMG_1.mov', size: CLIP.length, sha256: sha(CLIP), url: 'delta/2026-11-29/media/anonym/idA__IMG_1.mov' },
            { path: 'media/fotos/idB__IMG_2.jpg', size: PHOTO.length, sha256: sha(PHOTO), url: 'delta/2026-11-29/media/fotos/idB__IMG_2.jpg' },
          ],
          meta: { 'clip-scenes.json': { 'idA__IMG_1.mov': { tags: ['dubai'] } }, 'clip-exclude.json': { idX: { grund: 'feiern' } } },
        },
        { id: '2026-12-01', files: [], meta: { 'clip-scenes.json': { 'idA__IMG_1.mov': { tags: ['dubai', 'pool'] } }, '../evil.json': { a: 1 } } },
      ],
    },
  }
}
const tmp = () => mkdtempSync(path.join(os.tmpdir(), 'nls-mat-'))

test('manifest diff: only files not installed with that hash', () => {
  const m = manifest()
  assert.equal(deltaFiles(m).length, 2)
  assert.equal(pendingFiles(m, { installed: {} }).length, 2)
  assert.equal(pendingFiles(m, { installed: { 'media/anonym/idA__IMG_1.mov': sha(CLIP) } }).length, 1)
  // same path with a new hash in the manifest = needed again
  assert.equal(pendingFiles(m, { installed: { 'media/anonym/idA__IMG_1.mov': 'old', 'media/fotos/idB__IMG_2.jpg': sha(PHOTO) } }).length, 1)
  assert.deepEqual(pendingFiles({}, { installed: {} }), [])
})

test('pack paths: home/ goes to NLS_HOME, unsafe paths are refused', () => {
  const L = { home: path.resolve('/h'), assets: path.resolve('/a') }
  assert.equal(localPath('home/Material/JustCut/x.mov', L), path.join(L.home, 'Material', 'JustCut', 'x.mov'))
  assert.equal(localPath('media/anonym/x.mov', L), path.join(L.assets, 'media', 'anonym', 'x.mov'))
  for (const bad of ['../x', 'media/../../x', '/etc/x', 'C:/x', 'media\\x', '']) assert.equal(localPath(bad, L), null)
})

test('merge: later deltas win, foreign file names are dropped, overlay merges over the shipped catalog', () => {
  const { files, ids } = mergedMeta(manifest())
  assert.deepEqual(ids, ['2026-11-29', '2026-12-01'])
  assert.deepEqual(files['clip-scenes.json']['idA__IMG_1.mov'].tags, ['dubai', 'pool'])
  assert.ok(!files['../evil.json'])
  const home = tmp()
  const env = { NLS_HOME: home }
  assert.equal(overlayStamp('clip-scenes.json', env), 0)
  mkdirSync(path.join(home, 'material-update', 'data'), { recursive: true })
  writeFileSync(path.join(home, 'material-update', 'data', 'clip-scenes.json'), JSON.stringify(files['clip-scenes.json']))
  const merged = withOverlay('clip-scenes.json', { 'old.mov': { tags: ['meer'] } }, env)
  assert.deepEqual(Object.keys(merged).sort(), ['idA__IMG_1.mov', 'old.mov'])
  assert.ok(overlayStamp('clip-scenes.json', env) > 0)
  writeFileSync(path.join(home, 'material-update', 'data', 'clip-scenes.json'), '{broken')
  assert.deepEqual(withOverlay('clip-scenes.json', { a: 1 }, env), { a: 1 })
  rmSync(home, { recursive: true, force: true })
})

test('hash verify: a wrong download is thrown away', async () => {
  const dir = tmp()
  const f = { path: 'media/anonym/x.mov', size: CLIP.length, sha256: sha(Buffer.from('other')), url: 'u' }
  await assert.rejects(fetchFile(f, path.join(dir, 'x.mov'), { download: async (_u, part) => writeFileSync(part, CLIP) }), /Prüfsumme/)
  assert.ok(!existsSync(path.join(dir, 'x.mov.nlspart')))
  rmSync(dir, { recursive: true, force: true })
})

test('resume: a partial .nlspart is continued, not restarted', async () => {
  const dir = tmp()
  const dest = path.join(dir, 'x.mov')
  writeFileSync(`${dest}.nlspart`, CLIP.subarray(0, 100))
  let from = -1
  const f = { path: 'media/anonym/x.mov', size: CLIP.length, sha256: sha(CLIP), url: 'u' }
  const part = await fetchFile(f, dest, {
    download: async (_u, p) => {
      from = readFileSync(p).length
      writeFileSync(p, CLIP.subarray(from), { flag: 'a' })
    },
  })
  assert.equal(from, 100)
  assert.equal(sha(readFileSync(part)), sha(CLIP))
  rmSync(dir, { recursive: true, force: true })
})

test('update pass: catalog first, files verified into place, busy stops it, nothing deleted', async () => {
  const home = tmp()
  const assets = path.join(home, 'assets')
  const bodies = { 'idA__IMG_1.mov': CLIP, 'idB__IMG_2.jpg': PHOTO }
  const download = async (url, part) => writeFileSync(part, bodies[path.basename(url)])
  // busy from the start: catalog written, no file touched
  let r = await runUpdate({ home, assets, busy: () => true, fetchJson: async () => manifest(), download })
  assert.equal(r.installed, 0)
  assert.equal(r.pending, 2)
  assert.ok(existsSync(path.join(home, 'material-update', 'data', 'clip-scenes.json')))
  // idle: both land, the clip counts as a new clip
  writeFileSync(path.join(home, 'keep.txt'), 'x')
  r = await runUpdate({ home, assets, fetchJson: async () => manifest(), download })
  assert.deepEqual([r.installed, r.pending, r.newClips], [2, 0, 1])
  assert.equal(sha(readFileSync(path.join(assets, 'media', 'anonym', 'idA__IMG_1.mov'))), sha(CLIP))
  assert.ok(existsSync(path.join(home, 'keep.txt')))
  // idempotent
  r = await runUpdate({ home, assets, fetchJson: async () => manifest(), download: async () => assert.fail('no download') })
  assert.equal(r.installed, 0)
  assert.equal(readState(home).version, 2)
  rmSync(home, { recursive: true, force: true })
})

test('files the team removed from the download leave the machine (replaced sound delta)', () => {
  const manifest = { material: { deltas: [{ id: 'b', files: [{ path: 'home/Material/Sounds/Viral/neu.mp3', sha256: 'x' }] }] } }
  const state = { installed: { 'home/Material/Sounds/Viral/neu.mp3': 'x', 'home/Material/Sounds/Storytelling/alt.mp3': 'y' } }
  assert.deepEqual(staleFiles(manifest, state), ['home/Material/Sounds/Storytelling/alt.mp3'])
})

test('songs come first, so a video in a fresh session has music', () => {
  const f = (p) => ({ path: p, size: 1, sha256: 'x' })
  const m = { material: { deltas: [{ id: 'a', files: [f('media/anonym/a.mov'), f('home/Material/Sounds/JustCut/s.mp3')] }, { id: 'b', files: [f('home/Viral-Vorlagen/x/sound.m4a')] }] } }
  assert.deepEqual(pendingFiles(m, { installed: {} }).map((x) => x.path), ['home/Material/Sounds/JustCut/s.mp3', 'home/Viral-Vorlagen/x/sound.m4a', 'media/anonym/a.mov'])
  assert.equal(isSoundFile('media/fotos/a.jpg'), false)
})
