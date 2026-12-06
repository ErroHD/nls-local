// Which parts of the material pack a format needs, so the first video can start before all 7 GB are there.
// Paths are the pack paths (nls-studio/local/ASSETS.md); a part is needed when it holds any file under a needed folder.
// What each format reads (worker, local-edition dd98317):
//   slideshow     media/fotos (photos), fonts                                      -> v1: p04 (214 MB)
//   viral         media/anonym (clip pool), fonts, sfx-nls
//   ki            media/ki-audios (KI voices), media/anonym, fonts, sfx-nls, hf (faster-whisper)
//   storytelling  media/audios (voiceovers), media/anonym, fonts, sfx-nls, hf (faster-whisper)
//   edits         nothing from the pack: its material (Edit-Paket) is a material delta into <NLS_HOME>/Edit-Paket
//   justcut       models (whisper.cpp for the transcript), media/anonym (B-roll), fonts, sfx-nls, hf, and the sample
//                 takes (parts p07+ "formats":["justcut"], "pool": the first part is enough, the rest follows)
// "minimal": the clip pool is useful from its first part on (51 clips in v1 p01), the rest can follow in the background.
// A manifest may also name the formats per part ("formats": [...]); that wins over the folder rule.

export const FORMATS = ['slideshow', 'viral', 'ki', 'storytelling', 'justcut', 'edits']

export const FORMAT_NEEDS = {
  slideshow: ['media/fotos/', 'fonts/'],
  viral: ['media/anonym/', 'fonts/', 'sfx-nls/'],
  ki: ['media/ki-audios/', 'media/anonym/', 'fonts/', 'sfx-nls/', 'hf/'],
  storytelling: ['media/audios/', 'media/anonym/', 'fonts/', 'sfx-nls/', 'hf/'],
  justcut: ['models/', 'media/anonym/', 'fonts/', 'sfx-nls/', 'hf/'],
  edits: [],
}

/** Folders whose first part is enough to start (the rest of them can come later). */
const POOLS = ['media/anonym/']

export function normalizeFormats(list) {
  const out = []
  for (const f of String(list ?? '').split(/[,\s]+/).filter(Boolean)) {
    const k = f.toLowerCase().replace(/[^a-z]/g, '')
    const name = { slideshow: 'slideshow', slides: 'slideshow', viral: 'viral', ki: 'ki', kistory: 'ki', storytelling: 'storytelling', story: 'storytelling', justcut: 'justcut', edits: 'edits', edit: 'edits', beatedits: 'edits', beatedit: 'edits' }[k]
    if (!name) throw new Error(`Unbekanntes Format: ${f} (möglich: ${FORMATS.join(', ')})`)
    if (!out.includes(name)) out.push(name)
  }
  return out
}

/**
 * Parts (manifest order) a set of formats needs. minimal: of a clip pool only the first part that holds it.
 * Returns the part objects; parts for another platform are left out by the caller.
 */
export function partsFor(manifest, formats, { minimal = true } = {}) {
  const prefixes = new Set(formats.flatMap((f) => FORMAT_NEEDS[f] ?? []))
  const filesByPart = new Map()
  for (const f of manifest.files) {
    if (!filesByPart.has(f.part)) filesByPart.set(f.part, [])
    filesByPart.get(f.part).push(f.path)
  }
  const picked = []
  const poolTaken = new Set()
  for (const p of manifest.parts) {
    if (Array.isArray(p.formats)) {
      if (!p.formats.some((f) => formats.includes(f))) continue
      // a pool part (sample takes): the first one of its group is enough to start
      if (minimal && p.pool && poolTaken.has(`group:${p.group}`)) continue
      if (p.pool) poolTaken.add(`group:${p.group}`)
      picked.push(p)
      continue
    }
    const paths = filesByPart.get(p.file) ?? []
    const hits = [...prefixes].filter((pre) => paths.some((x) => x.startsWith(pre)))
    if (!hits.length) continue
    // a part only needed for a pool whose first part we already have: later
    const onlyPools = hits.every((h) => POOLS.includes(h))
    if (minimal && onlyPools && hits.every((h) => poolTaken.has(h))) continue
    for (const h of hits) if (POOLS.includes(h)) poolTaken.add(h)
    picked.push(p)
  }
  return picked
}

/** After the wanted formats, unlock the others in this order (most ordered first). */
const NEXT = ['slideshow', 'storytelling', 'viral', 'ki', 'justcut']

/**
 * Download order for the whole pack: what the wanted formats need (minimal set first), then the minimal sets of the
 * other formats, then the rest of the clip pool, smaller parts before bigger ones.
 */
export function downloadOrder(manifest, wantedFormats = []) {
  const order = []
  const add = (list) => {
    for (const p of list) if (!order.includes(p)) order.push(p)
  }
  add(partsFor(manifest, wantedFormats, { minimal: true }))
  add(partsFor(manifest, wantedFormats, { minimal: false }))
  for (const f of NEXT) add(partsFor(manifest, [f], { minimal: true }))
  add([...manifest.parts].sort((a, b) => a.size - b.size))
  return order
}
