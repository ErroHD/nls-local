// The variation status of an NLS Local install (template CLAUDE.md "Variation"): NLS_HOME/variation.json tells the
// customer's Claude, before every batch, what the last videos looked like and whether a NEW look is due (every 5th
// video). Claude appends what it invents to `erfunden` (the worker keeps that list when it rewrites the file).
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { eigeneDesigns } from './mgdesign.mjs'
import { eigeneCurves, parseStructure, describeStructure } from './structure.mjs'

export const INVENT_EVERY = 5
export const STATUS_FILE = 'variation.json'

export function readVariationStatus(home) {
  try {
    return JSON.parse(readFileSync(path.join(home, STATUS_FILE), 'utf8'))
  } catch {
    return {}
  }
}

/** The status from a customer's history `h` (worker remember()); `erfunden` stays as Claude wrote it. */
export function variationStatus(h, prev = {}) {
  const videos = Number(h?.videos) || 0
  const erfunden = Array.isArray(prev.erfunden) ? prev.erfunden : []
  const lastAt = Math.max(0, ...erfunden.map((e) => Number(e?.bei_video) || 0))
  return {
    hinweis: 'Von NLS Local geschrieben. Claude: vor jeder Video-Serie lesen (CLAUDE.md "Variation"). In "erfunden" trägst du jeden neuen Look ein.',
    videos,
    neuer_look_faellig: videos - lastAt >= INVENT_EVERY,
    naechster_neuer_look_bei_video: lastAt + INVENT_EVERY,
    zuletzt: {
      aufbau: (h?.structures ?? []).map((k) => describeStructure(parseStructure(k)) || k),
      grafik_designs: h?.shownComps ?? [],
      themes: h?.mgThemes ?? [],
      sound_kits: h?.soundKits ?? [],
      storytelling_designs: h?.storyDesigns ?? [],
    },
    eigene: { designs: eigeneDesigns(), kurven: Object.keys(eigeneCurves()) },
    erfunden,
  }
}

export function writeVariationStatus(home, h, { log = () => {} } = {}) {
  try {
    const file = path.join(home, STATUS_FILE)
    const s = variationStatus(h, readVariationStatus(home))
    writeFileSync(`${file}.tmp`, JSON.stringify(s, null, 1))
    renameSync(`${file}.tmp`, file)
    if (s.neuer_look_faellig) log(`  Variation: ${s.videos} Videos, ein neuer Look ist fällig (CLAUDE.md "Variation")`)
  } catch (e) {
    log(`  Variation-Status nicht geschrieben (${e.message})`)
  }
}
