import { readFileSync } from 'node:fs'

const OLD_LIFE = /^alte[rs]?[ _](clip|video|bild)\b/i

/** Categories of a Storytelling clip by its Drive title. Old-life titles are always
 *  "vergangenheit"; clips that are not in the catalog yet (new Drive material) count as "alltag". */
export function categoriesOf(title, catalog) {
  const clean = String(title || '').replace(/_+$/, '').trim()
  if (OLD_LIFE.test(clean)) return ['vergangenheit']
  const lower = clean.toLowerCase()
  const hit = catalog[lower] ?? Object.entries(catalog).find(([k]) => k.toLowerCase() === lower)?.[1]
  return hit?.length ? hit : ['alltag']
}

export function loadCatalog(file = new URL('../data/clip-tags.json', import.meta.url)) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return {}
  }
}
