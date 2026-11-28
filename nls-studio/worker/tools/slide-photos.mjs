// Builds worker/data/slide-photos.json: what every photo of the Drive "Fotos" folder (the slideshow folder) shows,
// how catchy it is as a first slide and whether it may be used. Source: the Slideshow Lab's look at the same folder
// (slideshow-lab/drive-fotos/photos.json tags + quality.json sharpness/brightness/face size, same Drive ids).
//
//   node worker/tools/slide-photos.mjs
//
// The lab keeps money screenshots out of its stories. The doubter slideshow needs exactly those on its flex slide
// (Benya's reference 2026-11-23: phone with the revenue at night), so the readable ones are tagged here as money
// photos (geld, dashboard, fuenfstellig, verkauf, app). They are used on the flex slide only.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const LAB = path.join(HERE, '..', '..', '..', 'slideshow-lab', 'drive-fotos')
const OUT = path.join(HERE, '..', 'data', 'slide-photos.json')

// the lab's catchy() (slideshow-lab/server.mjs): "das erste Bild muss immer sehr catchy sein"
const WOW = { dubai: 6, pool: 6, car: 5, sea: 4, sunset: 4, golf: 4, sunrise: 3, hotel: 3, travel: 3, city: 2, lifestyle: 2, fun: 1, bro: 1 }
const DULL = { everyday: -5, desk: -4, start: -4, call: -2, phone: -2, selfie: -2, back: -2, alone: -1, night: -1 }
export function catchy(tags = [], q) {
  let k = tags.reduce((n, t) => n + (WOW[t] ?? 0) + (DULL[t] ?? 0), 0)
  if (q) k += Math.min(4, Math.max(-4, (q.luma - 80) / 15)) + Math.min(2, (q.sharp - 180) / 150) // bright and sharp
  return k
}

// looked at one by one (2026-11-23); the dark, blurred and app-switcher screenshots stay out
const MONEY = {
  '1BpVQl8AUuDPoMSCuluynKZgN16uc3rPo': ['geld', 'dashboard', 'app', 'handy', 'pool', 'night'], // phone with the dashboard, in the whirlpool at night
  '1EvV9r-oFj7DFZXLQyjaCU_-1vlGVJD76': ['geld', 'dashboard', 'fuenfstellig', 'laptop', 'business'], // revenue dashboard on the monitor
  '1OVY0XbNb35FrzuSvvcYsg_1nHuL_2GoQ': ['geld', 'dashboard', 'app', 'handy', 'night'], // holds up the phone with the dashboard
  // screenshot: busy with its own text, so only on a slide without words
  '1PbKApKLTMPgvZ_DARyeUw-KBTVVff9rC': ['geld', 'verkauf', 'app', 'handy', 'screenshot'], // "Neuer Verkauf" notification over the camera
  '1Wz_kUIyAO7pDLCrBz_yb_6j8gP2w2mXe': ['geld', 'dashboard', 'fuenfstellig', 'verkauf', 'app', 'screenshot'], // dashboard screenshot, "Neuer Verkauf"
  '1zzm-EQNPO_nUJ9YMiKG3FRO4Er3QdD_E': ['geld', 'dashboard', 'app', 'handy', 'night', 'city'], // two phones with the revenue, at night outside
}

const read = (f) => JSON.parse(readFileSync(path.join(LAB, f), 'utf8'))
const photos = read('photos.json')
const quality = read('quality.json')
const out = {}
for (const p of photos) {
  const q = quality[p.id]
  const money = MONEY[p.id]
  const entry = { tags: money ?? p.tags ?? [], catchy: Math.round(catchy(p.tags, q) * 10) / 10 }
  if (money) entry.money = true
  // the lab's own filter: sharp enough, not very dark, no face close-up, nothing it excluded
  else if (p.exclude) entry.skip = p.exclude
  else if (q && q.sharp < 180) entry.skip = 'unscharf'
  else if (q && q.luma < 30) entry.skip = 'zu dunkel'
  else if (q && q.face > 0.28) entry.skip = 'Gesicht zu groß'
  out[p.id] = entry
}
writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n')
const n = Object.values(out)
console.log(`${n.length} Fotos: ${n.filter((e) => !e.skip && !e.money).length} nutzbar, ${n.filter((e) => e.money).length} Geld-Fotos, ${n.filter((e) => e.skip).length} aussortiert -> ${path.relative(process.cwd(), OUT)}`)
