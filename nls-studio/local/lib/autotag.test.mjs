import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { sceneOf } from '../../worker/lib/clip-match.mjs'
import { overlayStamp, withOverlay } from '../../worker/lib/data-overlay.mjs'
import { entryFromAnswer, findUntagged, makeSheet, queueMarkdown, runTagging } from './autotag.mjs'

function setup() {
  const home = mkdtempSync(path.join(os.tmpdir(), 'nls-tag-'))
  const clips = path.join(home, 'anonym')
  const fotos = path.join(home, 'fotos')
  mkdirSync(clips)
  mkdirSync(fotos)
  for (const n of ['idA__a.mov', 'idB__b.mov', 'idC__c.mov', 'idD__half.mov.part']) writeFileSync(path.join(clips, n), 'x')
  for (const n of ['p1__a.jpg', 'p2__b.jpg']) writeFileSync(path.join(fotos, n), 'x')
  const scenes = { 'idA__a.mov': { tags: ['meer', 'freiheit'] }, 'idB__b.mov': { exclude: 'ungeprueft' } }
  const photos = { p1: { tags: ['alone'], catchy: 0 } }
  const find = () => findUntagged({ clipDirs: [clips], photoDirs: [fotos], scenes, photos, sceneOf })
  return { home, clips, fotos, scenes, photos, find }
}

test('findUntagged: ohne Eintrag oder nur "ungeprueft"; getaggte und halbe Dateien nicht', () => {
  const s = setup()
  assert.deepEqual(s.find().map((i) => i.key).sort(), ['idB__b.mov', 'idC__c.mov', 'p2'])
  rmSync(s.home, { recursive: true, force: true })
})

test('entryFromAnswer: nur erlaubte Wörter, Party/Gesicht gesperrt, zu wenig Tags = nicht benutzbar', () => {
  assert.deepEqual(entryFromAnswer('clip', { tags: ['MEER', 'erfunden', 'strand'] }), { tags: ['meer', 'strand'] })
  assert.equal(entryFromAnswer('clip', { tags: ['meer'] }), null)
  assert.deepEqual(entryFromAnswer('clip', { tags: ['meer', 'strand'], party: true }), { exclude: 'party', tags: ['meer', 'strand'] })
  assert.deepEqual(entryFromAnswer('clip', { tags: ['club', 'nacht'] }), { exclude: 'party', tags: ['nacht'] })
  assert.equal(entryFromAnswer('clip', { exclude: 'face', tags: [] }).exclude, 'face')
  assert.equal(entryFromAnswer('clip', { exclude: 'ungeprueft', tags: ['meer', 'strand'] }).exclude, undefined)
  assert.deepEqual(entryFromAnswer('photo', { tags: ['bro', 'night', 'xyz'], money: true }), { tags: ['bro', 'night'], catchy: 0, money: true })
  assert.equal(entryFromAnswer('photo', { tags: ['xyz'] }), null)
  assert.equal(entryFromAnswer('photo', null), null)
})

test('mit Schlüssel: Antwort wird in eigene/tags geschrieben und vom Overlay gelesen; unbrauchbare Antwort kommt in die Warteschlange', async () => {
  const s = setup()
  const answers = { 'clip-idB__b.mov.jpg': { tags: ['stadt', 'nacht'] }, 'clip-idC__c.mov.jpg': { exclude: 'face' }, 'photo-p2.jpg': { tags: ['zzz'] } }
  const r = await runTagging({
    home: s.home,
    find: s.find,
    key: 'k',
    sheet: async (f, k, out) => (mkdirSync(path.dirname(out), { recursive: true }), writeFileSync(out, 'jpg')),
    ask: async (out) => answers[path.basename(out)],
  })
  assert.deepEqual([r.tagged, r.queued, r.failed], [2, 1, 0])
  const env = { NLS_HOME: s.home }
  const merged = withOverlay('clip-scenes.json', s.scenes, env)
  assert.deepEqual(merged['idB__b.mov'], { tags: ['stadt', 'nacht'] }) // ersetzt "ungeprueft"
  assert.equal(merged['idC__c.mov'].exclude, 'face')
  assert.ok(overlayStamp('clip-scenes.json', env) > 0)
  assert.match(readFileSync(path.join(s.home, 'eigene', 'tags', 'OFFEN', 'OFFEN.md'), 'utf8'), /p2/)
  rmSync(s.home, { recursive: true, force: true })
})

test('ohne Schlüssel: Kontaktbögen + OFFEN.md, nichts wird geraten; fertig getaggt räumt auf', async () => {
  const s = setup()
  let asked = 0
  const r = await runTagging({ home: s.home, find: s.find, sheet: async (f, k, out) => (mkdirSync(path.dirname(out), { recursive: true }), writeFileSync(out, 'jpg')), ask: async () => asked++ })
  assert.deepEqual([r.tagged, r.queued, asked], [0, 3, 0])
  assert.equal(existsSync(path.join(s.home, 'eigene', 'tags', 'clip-scenes.json')), false)
  const md = readFileSync(path.join(s.home, 'eigene', 'tags', 'OFFEN', 'OFFEN.md'), 'utf8')
  assert.match(md, /Personenzahl/)
  assert.match(md, /idC__c\.mov/)
  const none = await runTagging({ home: s.home, find: () => [] })
  assert.equal(none.untagged, 0)
  assert.equal(existsSync(path.join(s.home, 'eigene', 'tags', 'OFFEN')), false)
  rmSync(s.home, { recursive: true, force: true })
})

test('busy stoppt vor der nächsten Datei; Bild-Fehler zählt, bricht nicht ab', async () => {
  const s = setup()
  let n = 0
  const r = await runTagging({ home: s.home, find: s.find, busy: () => n > 0, sheet: async () => { n++; throw new Error('kein Bild') } })
  assert.deepEqual([r.failed, r.tagged], [1, 0])
  rmSync(s.home, { recursive: true, force: true })
})

test('queueMarkdown nennt Clips und Fotos', () => {
  const md = queueMarkdown([{ kind: 'clip', key: 'a.mov', sheet: '/x/clip-a.jpg' }, { kind: 'photo', key: 'p9', sheet: null }])
  assert.match(md, /Clip `a\.mov`/)
  assert.match(md, /Foto `p9`/)
})

test('makeSheet: Kachel-HEIC (ffmpeg 8+ lehnt -vf ab) wird über die Kachelgruppe verkleinert; andere Fehler bleiben Fehler', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'sheet-'))
  const calls = []
  const heic = async (cmd, args) => {
    calls.push(args)
    if (args.includes('-vf')) throw new Error('ffmpeg 234: ering cannot be used together for the same stream.\nError opening output files: Invalid argument')
  }
  await makeSheet('/x/a.heic', 'photo', path.join(dir, 'a.jpg'), { run: heic })
  assert.equal(calls.length, 2)
  assert.ok(calls[1].includes('[0:g:0]scale=-2:512') && calls[1].includes('-update'))
  await assert.rejects(makeSheet('/x/b.jpg', 'photo', path.join(dir, 'b.jpg'), { run: async () => { throw new Error('ffmpeg 1: kaputt') } }), /kaputt/)
  rmSync(dir, { recursive: true, force: true })
})
