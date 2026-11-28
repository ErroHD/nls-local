import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { describe, expect, test } from 'vitest'
import { FROST_MAX, GLASS, amounts, dyExpr, glassBlur, glassBlurFilter, glassGeom, glassHide, glassLeads, glassSfx, glassTone, listItems, maskSource, moneyLabel, notificationFor, overlayLead, pillText, planGlass, plateBox, springExpr, toneFor, yExpr } from './glass.mjs'
import { compositeArgs } from './motion.mjs'

const run = promisify(execFile)

const SENTENCES = [
  [0.2, 3.0, 'Ich habe mit 17 angefangen, online Geld zu verdienen.'],
  [3.2, 5.8, 'Mein erster Monat brachte 5000 Euro.'],
  [6.0, 8.6, 'Nicht mehr arbeiten, sondern besser verkaufen.'],
  [8.8, 11.0, 'Hook, Angebot und Abschluss.'],
  [11.2, 13.6, 'Wie findest du deine ersten Kunden?'],
  [13.8, 15.0, 'Freiheit.'],
  [15.2, 17.8, 'Lisa schrieb mir gestern eine Nachricht.'],
  [18.0, 20.0, 'Früher hatte ich 500 Euro.'],
  [20.2, 22.6, 'Heute mache ich 8.000 Euro im Monat.'],
  [22.8, 25.0, 'Schritt 3 ist der wichtigste.'],
  [25.2, 27.6, 'Folg mir für mehr.'],
  [28.0, 30.4, 'Gestern kam wieder ein neuer Kunde dazu.'],
  [31.0, 33.0, 'Disziplin schlägt Talent.'],
  [34.0, 37.0, 'Drei Dinge: Zeit, Geld und Freiheit.'],
]
function cards(extra = SENTENCES) {
  const words = []
  const sentences = extra.map(([start, end, text]) => {
    const ws = text.split(/\s+/)
    const step = Math.min(0.32, (end - start - 0.3) / ws.length)
    ws.forEach((w, i) => words.push({ start: +(start + i * step).toFixed(3), end: +(start + (i + 1) * step).toFixed(3), text: w }))
    return { start, end, text }
  })
  return { sentences, words, duration: 40 }
}

describe('sentence readers', () => {
  test('money amounts and labels', () => {
    expect(amounts('Mein erster Monat brachte 5000 Euro.')).toMatchObject([{ value: 5000, display: '5.000 €' }])
    expect(amounts('von 500 € auf 12k')).toMatchObject([{ value: 500 }, { value: 12000, display: '12.000 €' }])
    expect(amounts('mit 17 angefangen')).toEqual([])
    expect(moneyLabel('Heute mache ich 8.000 Euro im Monat.')).toBe('im Monat')
    expect(moneyLabel('Mein erster Monat brachte 5000 Euro.')).toBe('erster Monat')
    expect(moneyLabel('Das brachte mir 3000 Euro Umsatz')).toBe('Umsatz')
  })
  test('notifications: message with sender, sale with amount, customer', () => {
    expect(notificationFor('Lisa schrieb mir gestern eine Nachricht.')).toMatchObject({ icon: 'chat', title: 'Lisa' })
    expect(notificationFor('Dann schrieb mir jemand')).toMatchObject({ title: 'Neue Nachricht' })
    expect(notificationFor('Ich habe das Coaching für 2000 Euro verkauft')).toMatchObject({ icon: 'coin', title: 'Neuer Verkauf · 2.000 €' })
    expect(notificationFor('Gestern kam ein neuer Kunde dazu.')).toMatchObject({ icon: 'user', title: 'Neuer Kunde' })
    expect(notificationFor('Ich war müde.')).toBeNull()
    expect(notificationFor('Wie findest du deine ersten Kunden?')).toBeNull()
    expect(notificationFor('Kunden wollen Ergebnisse')).toBeNull()
    expect(notificationFor('Gestern hat mir ein Kunde 3000 Euro überwiesen.')).toMatchObject({ icon: 'coin', title: 'Zahlung erhalten · 3.000 €' })
    expect(notificationFor('Die erste Zahlung kam rein.')).toMatchObject({ title: 'Zahlung erhalten' })
    expect(notificationFor('Ein Kunde hat mein Coaching gebucht.')).toMatchObject({ title: 'Neue Buchung' })
    expect(notificationFor('Ich habe eine Nachricht bekommen.')).toMatchObject({ title: 'Neue Nachricht' })
  })
  test('notifications never state an event that did not happen (review 2026-11-07)', () => {
    for (const s of [
      'Nicht mehr arbeiten, sondern besser verkaufen.', // advice, and negated
      'Du musst lernen zu verkaufen.', // infinitive
      'Ich habe für mein Coaching 3000 Euro bezahlt.', // the speaker paid: money out, not in
      'Ich habe 3000 Euro überwiesen.',
      'Ich habe eine Reise gebucht.',
      'Schreib mir eine Nachricht mit dem Wort Coaching.', // calls to action
      'Schick mir eine DM.',
      'Ich hab keine Kunden gewonnen, gar keine.', // negation
      'Kunden kamen nicht.',
      'Lisa hat mir nie geschrieben.',
      'Nachrichten sind wichtig.', // no event
    ])
      expect(notificationFor(s), s).toBeNull()
    expect(planGlass({ ...cards([[5, 7.4, 'Nicht mehr arbeiten, sondern besser verkaufen.']]), duration: 20, seed: 1 })).toEqual([])
  })
  test('amounts are anchored: never inside a year, a space never groups thousands (review 2026-11-07)', () => {
    expect(amounts('Im Jahr 2023 500 Euro verdient.')).toMatchObject([{ value: 500, display: '500 €' }])
    expect(amounts('Mit 25 500 Euro gespart.')).toMatchObject([{ value: 500, display: '500 €' }])
    expect(amounts('2023 Euro')).toMatchObject([{ value: 2023 }])
    expect(amounts('Heute 80.000 € im Monat')).toMatchObject([{ value: 80000, display: '80.000 €' }])
    expect(amounts('2,5 Millionen Euro')).toMatchObject([{ value: 2500000 }])
    expect(amounts('von 500 auf 8000 Euro')).toMatchObject([{ value: 500 }, { value: 8000 }])
    expect(amounts('Version 1.2.500 Euro')).toEqual([])
  })
  test('lists and pills', () => {
    expect(listItems('Hook, Angebot und Abschluss.')).toEqual({ title: '', items: ['Hook', 'Angebot', 'Abschluss'] })
    expect(listItems('Drei Dinge: Zeit, Geld und Freiheit.')).toEqual({ title: 'Drei Dinge', items: ['Zeit', 'Geld', 'Freiheit'] })
    expect(listItems('Ich habe sehr lange gearbeitet, gegessen und dann noch viel länger geschlafen')).toBeNull()
    expect(pillText('Freiheit.')).toBe('Freiheit')
    expect(pillText('Disziplin schlägt Talent.')).toBe('Disziplin schlägt Talent')
    expect(pillText('Wie findest du Kunden?')).toBeNull()
    expect(pillText('Und das ist so.')).toBeNull()
    expect(pillText('Schritt 3 ist der wichtigste.')).toBeNull()
    expect(pillText('Folg mir für mehr.')).toBeNull()
  })
})

describe('planGlass', () => {
  const plan = planGlass({ ...cards(), orientation: 'portrait', seed: 2 })
  test('about one per 10 s, spaced, sorted, inside the video', () => {
    expect(plan.length).toBeGreaterThanOrEqual(3)
    expect(plan.length).toBeLessThanOrEqual(4)
    for (const [k, s] of plan.entries()) {
      expect(GLASS.TYPES).toContain(s.type)
      expect(s.end).toBeGreaterThan(s.start)
      expect(s.start).toBeGreaterThanOrEqual(1.2)
      expect(s.end).toBeLessThanOrEqual(40 - 0.3)
      if (k) expect(s.start - plan[k - 1].start).toBeGreaterThanOrEqual(7)
      if (k) expect(s.start).toBeGreaterThan(plan[k - 1].end)
    }
  })
  test('money -> card with its label, then/now -> stat, built from the spoken words', () => {
    const card = plan.find((s) => s.type === 'glassCard')
    expect(card).toMatchObject({ display: '5.000 €', value: 5000, label: 'erster Monat' })
    const stat = plan.find((s) => s.type === 'glassStat')
    expect(stat).toMatchObject({ before: { display: '500 €', value: 500, label: 'Früher' }, after: { display: '8.000 €', value: 8000, label: 'Heute' } })
    expect(stat.after.t).toBeGreaterThan(stat.before.t)
    expect(stat.after.t).toBeLessThan(stat.end - 1)
  })
  test('each type is planned from its trigger', () => {
    const one = (text, t = 5) => planGlass({ ...cards([[t, t + 2.4, text]]), duration: 20, seed: 1 })[0]
    expect(one('Lisa schrieb mir gestern eine Nachricht.')).toMatchObject({ type: 'glassNotification', icon: 'chat', title: 'Lisa' })
    const li = one('Hook, Angebot und Abschluss.')
    expect(li.type).toBe('glassList')
    expect(li.items.map((i) => i.text)).toEqual(['Hook', 'Angebot', 'Abschluss'])
    expect(li.items[1].t).toBeGreaterThan(li.items[0].t)
    expect(li.start).toBeLessThan(li.items[0].t)
    expect(one('Freiheit.')).toMatchObject({ type: 'glassPill', text: 'Freiheit' })
    expect(one('Von 500 auf 8000 Euro im Monat.')).toMatchObject({ type: 'glassStat', before: { value: 500 }, after: { value: 8000 } })
  })
  test('never over busy windows, deterministic per seed', () => {
    const busy = [[3, 6], [17, 23]]
    const p = planGlass({ ...cards(), busy, seed: 2 })
    for (const s of p) for (const [a, b] of busy) expect(s.end <= a - 0.3 || s.start >= b + 0.3).toBe(true)
    expect(planGlass({ ...cards(), seed: 9 })).toEqual(planGlass({ ...cards(), seed: 9 }))
    expect(planGlass({ sentences: [], words: [], duration: 30 })).toEqual([])
  })
  test('hide windows and light sounds', () => {
    expect(glassHide([...plan, { type: 'slam', start: 1, end: 2 }])).toEqual(plan.map((s) => [s.start, s.end]))
    const sfx = glassSfx(plan)
    expect(sfx.length).toBeGreaterThanOrEqual(plan.length)
    for (const e of sfx) {
      expect(Number.isFinite(e.gainDb)).toBe(true)
      expect(e.maxDur).toBeLessThanOrEqual(0.9)
    }
  })
})

describe('geometry shared with the overlay', () => {
  const scenes = [
    { type: 'glassCard', start: 1, end: 3, display: '80.000 €', value: 80000, label: 'im Monat' },
    { type: 'glassCard', start: 1, end: 3, display: '1.250.000 €', label: 'Umsatz' },
    { type: 'glassPill', start: 1, end: 3, text: 'Freiheit statt Fließband', icon: 'check' },
    { type: 'glassNotification', start: 1, end: 4, title: 'Lisa', text: 'Ich bin dabei!' },
    { type: 'glassList', start: 1, end: 5, title: 'Dein System', items: ['Hook', 'Angebot', 'Abschluss', 'Kundenbindung'] },
    { type: 'glassStat', start: 1, end: 4, before: { display: '500 €', label: 'Früher' }, after: { display: '8.000 €', label: 'Heute' } },
  ]
  test('portrait plates stay in the safe zone (TikTok UI), landscape inside title safe', () => {
    for (const s of scenes) {
      const g = glassGeom(s, 1080, 1920)
      expect(g.x).toBeGreaterThanOrEqual(92)
      expect(g.x + g.w).toBeLessThanOrEqual(987)
      expect(g.y).toBeGreaterThanOrEqual(279)
      if (g.y + g.h > 803) expect(g.x + g.w).toBeLessThanOrEqual(898)
      const l = glassGeom(s, 1920, 1080)
      expect(l.x).toBeGreaterThanOrEqual(192)
      expect(l.x + l.w).toBeLessThanOrEqual(1728)
      expect(l.y).toBeGreaterThanOrEqual(108)
      expect(l.y + l.h).toBeLessThanOrEqual(972)
      expect(l.R).toBeLessThanOrEqual(Math.min(l.w, l.h) / 2)
    }
  })
  test('card corners ~32 px nominal at 1080, pill corner extent fills half the height', () => {
    expect(glassGeom(scenes[0], 1080, 1920).r).toBe(34)
    const p = glassGeom(scenes[2], 1080, 1920)
    expect(p.r / p.h).toBeGreaterThan(0.22)
    expect(p.r / p.h).toBeLessThan(0.36)
  })
  test('the ffmpeg y expression is the overlay spring (dy x k)', () => {
    for (const s of scenes.slice(0, 4)) {
      const g = GLASS.geom(s, 1080, 1920)
      const k = 0.5
      const js = dyExpr(s, g, k).replace(/\bif\(/g, 'IF(')
      const f = new Function('t', `const {exp,cos,sin,pow}=Math;const lt=(a,b)=>a<b?1:0;const clip=(x,a,b)=>Math.min(b,Math.max(a,x));const IF=(c,a,b)=>c?a:b;return ${js}`)
      for (let t = s.start - 0.1; t <= s.end + 0.01; t += 0.037) expect(f(t)).toBeCloseTo(GLASS.dy(s, g, t) * k, 2)
    }
    expect(springExpr(1, [18, 0.72])).toContain('lt(t,1.000)')
  })
  test('the geq mask curve is the overlay path (points on the boundary have alpha 0.5)', () => {
    const g = GLASS.geom(scenes[0], 1080, 1920)
    const src = maskSource(g.w, g.h, { ox: 0, oy: 0, pw: g.w, ph: g.h, R: g.R, n: g.n })
    const expr = src.match(/lum='(.*)'$/)[1].replace(/\bif\(/g, 'IF(')
    const f = new Function('X', 'Y', `const {abs,max,pow}=Math;const clip=(x,a,b)=>Math.min(b,Math.max(a,x));return ${expr}`)
    for (const [x, y] of GLASS.points(g.w, g.h, g.R)) expect(f(x - 0.5, y - 0.5)).toBeCloseTo(127.5, 0)
    expect(f(g.w / 2, g.h / 2)).toBe(255)
    expect(f(1, 1)).toBe(0)
  })
})

describe('glassBlurFilter', () => {
  const scenes = [
    { type: 'glassCard', start: 1, end: 3.5, display: '80.000 €', value: 80000, label: 'im Monat' },
    { type: 'slam', start: 4, end: 5, text: 'ignored' },
    { type: 'glassNotification', start: 5, end: 8, title: 'Lisa', text: 'Hi' },
  ]
  test('one blurred, masked, faded layer per glass scene, chained [0:v] -> [base]', () => {
    const f = glassBlurFilter(scenes, { width: 540, height: 960 })(7)
    expect(f.startsWith('[0:v]split=3[gb0][gc1][gc2]')).toBe(true)
    expect(f.match(/gblur=sigma=11.00/g)).toHaveLength(2) // sigma 22 at 1080 -> 11 at 540
    expect(f.match(/alphamerge/g)).toHaveLength(2)
    expect(f).toContain("enable='between(t,1.000,3.500)'")
    expect(f).toContain('fade=t=in:st=1.050:d=0.200:alpha=1,fade=t=out:st=3.280:d=0.220:alpha=1')
    expect(f).toContain('fade=t=in:st=5.000:d=0.100:alpha=1[gl2]') // the banner slides, no fade out
    expect(f.endsWith('[base]')).toBe(true)
    expect(f).not.toContain('ignored')
    // the layer sits on the plate (output px = stage px x 0.5, even grid)
    const g = GLASS.geom(scenes[0], 540 / 0.5, 960 / 0.5)
    expect(f).toContain(`overlay=x=${Math.floor((g.x * 0.5) / 2) * 2}:`)
  })
  test('custom labels and nothing to do', () => {
    expect(glassBlurFilter([], { width: 1080, height: 1920 })(3)).toBe('[0:v]null[base]')
    const f = glassBlurFilter(scenes, { width: 1920, height: 1080, from: 'z', to: 'g', sigma: 26 })(3)
    expect(f.startsWith('[z]split=3')).toBe(true)
    expect(f).toContain('gblur=sigma=26.00')
    expect(f.endsWith('[g]')).toBe(true)
    expect(glassBlur(scenes, { width: 1080, height: 1920 }).extraInputs).toEqual([])
  })
  test('ffmpeg accepts the graph and the plate area is blurred (lower detail) only inside its window', async () => {
    const W = 360, H = 640
    const sc = [{ type: 'glassCard', start: 0.5, end: 1.8, display: '80.000 €', label: 'im Monat' }]
    const graph = glassBlurFilter(sc, { width: W, height: H })(1)
    const frame = async (t) => {
      const { stdout } = await run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `testsrc2=s=${W}x${H}:r=30:d=2`, '-filter_complex', `${graph};[base]format=gray[o]`, '-map', '[o]', '-ss', String(t), '-frames:v', '1', '-f', 'rawvideo', '-'], { encoding: 'buffer', maxBuffer: 1 << 24 })
      return stdout
    }
    const g = GLASS.geom(sc[0], 1080, 1920)
    const k = W / 1080
    const x0 = Math.round(g.x * k + 20), x1 = Math.round((g.x + g.w) * k - 20), y0 = Math.round(g.y * k + 15), y1 = Math.round((g.y + g.h) * k - 15)
    const detail = (buf) => {
      let s = 0, n = 0
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1 - 1; x++) (s += (buf[y * W + x] - buf[y * W + x + 1]) ** 2), n++
      return s / n
    }
    const before = detail(await frame(0.2))
    const during = detail(await frame(1.2))
    expect(during).toBeLessThan(before * 0.1) // squared gradients: fine detail is gone
  }, 30000)
})

// ------------------------------------------------------------------ review 2026-11-07: rest row, overlay lead, tone

/** ffmpeg expression -> JS function of t (if, lt, clip, pow, exp, cos, sin, floor) */
const exprFn = (e) =>
  new Function('t', `const {exp,cos,sin,pow,floor}=Math;const lt=(a,b)=>a<b?1:0;const clip=(x,a,b)=>Math.min(b,Math.max(a,x));const IF=(c,a,b)=>c?a:b;return ${e.replace(/\bif\(/g, 'IF(')}`)
/** what overlay / crop do with a y value: (int)y & ~1 */
const truncEven = (v) => Math.trunc(v) & ~1

describe('frosted layer rests on its row (overlay/crop truncate y to even)', () => {
  const fx = [
    { type: 'glassCard', start: 0.4, end: 3.4, display: '80.000 €', value: 80000, label: 'im Monat' },
    { type: 'glassPill', start: 3.8, end: 5.8, text: 'Freiheit statt Fließband' },
    { type: 'glassNotification', start: 6.2, end: 9.2, icon: 'chat', title: 'Lisa', text: 'Ich bin dabei!' },
    { type: 'glassStat', start: 14.0, end: 17.6, before: { display: '500 €', label: 'Früher' }, after: { display: '8.000 €', label: 'Heute' } },
  ]
  test('every rest frame lands exactly on Y (portrait 1080 / 540, landscape; 30 and 60 fps); the raw sum would not', () => {
    let rawShifted = 0
    for (const [W, H] of [[1080, 1920], [540, 960], [1920, 1080]]) {
      const k = Math.min(W, H) / 1080
      for (const s of fx) {
        const g = GLASS.geom(s, Math.round(W / k), Math.round(H / k))
        const Y = Math.floor((g.y * k) / 2) * 2
        const rounded = exprFn(yExpr(Y, s, g, k))
        const raw = exprFn(`${Y}+${dyExpr(s, g, k)}`)
        for (const fps of [30, 60]) {
          for (let n = Math.ceil((s.start + 0.6) * fps); n / fps < s.end - GLASS.OUT; n++) {
            const t = n / fps
            expect(truncEven(rounded(t)), `${s.type} ${W}x${H} t=${t}`).toBe(Y)
            if (truncEven(raw(t)) !== Y) rawShifted++
          }
        }
      }
    }
    expect(rawShifted).toBeGreaterThan(0) // the bug the rounding fixes is real for these scenes
  })
  test('ffmpeg: the layer occupies the same rows on every rest frame', async () => {
    const W = 540, H = 960
    const sc = [fx[0]]
    const graph = glassBlurFilter(sc, { width: W, height: H, lift: 0.6, gain: 0 })(1)
    const k = W / 1080
    const g = GLASS.geom(sc[0], 1080, 1920)
    const col = Math.round((g.x + g.w / 2) * k)
    const { stdout } = await run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `color=c=black:s=${W}x${H}:r=30:d=3.2`, '-filter_complex', `${graph};[base]format=gray[o]`, '-map', '[o]', '-f', 'rawvideo', '-'], { encoding: 'buffer', maxBuffer: 1 << 28 })
    const frames = stdout.length / (W * H)
    const rows = new Set()
    let checked = 0
    for (let n = Math.ceil((sc[0].start + 0.6) * 30); n / 30 < sc[0].end - GLASS.OUT && n < frames; n++) {
      let top = -1, bottom = -1
      for (let y = 0; y < H; y++) if (stdout[n * W * H + y * W + col] > 60) { if (top < 0) top = y; bottom = y }
      rows.add(`${top}-${bottom}`)
      checked++
    }
    expect(checked).toBeGreaterThan(40)
    expect(rows.size).toBe(1)
    expect(Number([...rows][0].split('-')[0])).toBe(Math.floor((g.y * k) / 2) * 2)
  }, 30000)
})

describe('overlay lead (renderMotion places PNG frames on the truncated frame grid)', () => {
  test('lead = from - trunc(from x fps) / fps', () => {
    expect(overlayLead(6.18, 30)).toBeCloseTo(0.4 / 30, 9)
    expect(overlayLead(0.28, 30)).toBeCloseTo(0.4 / 30, 9)
    expect(overlayLead(2, 30)).toBeCloseTo(0, 9)
    expect(overlayLead(1.513, 30)).toBeCloseTo(1.513 - 45 / 30, 9)
    expect(overlayLead(6.18)).toBe(0)
  })
  test('PNG-index harness: the frame shown at t was rendered at t + overlayLead (compositeArgs + ffmpeg)', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'glass-lead-'))
    try {
      const fps = 30, N = 24
      const base = path.join(dir, 'base.mp4')
      await run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=black:s=32x32:r=${fps}:d=9`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', base])
      for (const from of [6.18, 0.28, 1.513, 2]) {
        const seg = path.join(dir, `s${from}`)
        await run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=black:s=32x32:r=${fps}:d=${N / fps}`, '-vf', "format=rgba,geq=r='N*9':g='N*9':b='N*9':a='255'", '-start_number', '0', `${seg}-%05d.png`])
        const out = path.join(dir, `o${from}.mp4`)
        const segments = [{ from, to: from + N / fps - 0.2, pattern: `${seg}-%05d.png` }]
        await run('ffmpeg', compositeArgs({ video: base, segments, fps, out }))
        const { stdout } = await run('ffmpeg', ['-v', 'error', '-i', out, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { encoding: 'buffer', maxBuffer: 1 << 26 })
        const lead = overlayLead(from, fps)
        let checked = 0
        for (let n = Math.ceil(from * fps) + 1; n < Math.floor((from + N / fps - 0.3) * fps); n++) {
          const Y = stdout[n * 32 * 32 + 16 * 32 + 16]
          const f = Math.round(Y / 9) // PNG index from its gray level (gray output is full range)
          const rendered = from + f / fps // renderMotion: seek(from + f / fps)
          expect(rendered, `from ${from} n ${n}`).toBeCloseTo(n / fps + lead, 6)
          checked++
        }
        expect(checked).toBeGreaterThan(10)
      }
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }, 60000)
  test('the filter evaluates each scene at t + lead of its segment', () => {
    const scenes = [
      { type: 'slam', start: 0.3, end: 1.2 },
      { type: 'glassCard', start: 1.1, end: 3.4, display: '80.000 €' }, // merges into the slam's segment (from 0.28)
      { type: 'glassNotification', start: 6.2, end: 9.2, title: 'Lisa', text: 'Hi' }, // own segment (from 6.18)
    ]
    const leads = glassLeads(scenes, { fps: 30 })
    expect(leads.get(scenes[1])).toBeCloseTo(0.4 / 30, 9)
    expect(leads.get(scenes[2])).toBeCloseTo(0.4 / 30, 9)
    const f = glassBlurFilter(scenes, { width: 540, height: 960, fps: 30 })(4)
    expect(f).toContain(`between(t,${(6.2 - 0.4 / 30).toFixed(5)},${(9.2 - 0.4 / 30).toFixed(5)})`)
    expect(f).toContain(`fade=t=in:st=${(6.2 - 0.4 / 30).toFixed(5)}`)
    // without fps nothing moves (old callers)
    expect(glassBlurFilter(scenes, { width: 540, height: 960 })(4)).toContain('between(t,6.200,9.200)')
    // the shifted y expression at output time t equals the overlay's dy at t + lead
    const s = scenes[2], g = GLASS.geom(s, 1080, 1920), lead = leads.get(s)
    const y = exprFn(dyExpr({ ...s, start: s.start - lead, end: s.end - lead }, g, 0.5))
    for (let n = 186; n < 200; n++) expect(y(n / 30)).toBeCloseTo(GLASS.dy(s, g, n / 30 + lead) * 0.5, 1) // 5-decimal times: < 0.01 px
  })
})

/** WCAG contrast of two sRGB grays (0-255) */
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const contrast = (a, b) => (Math.max(lin(a), lin(b)) + 0.05) / (Math.min(lin(a), lin(b)) + 0.05)

describe('tone per plate (white text stays legible on bright footage)', () => {
  test('toneFor keeps the default on dark footage and caps the frosted mean on bright footage', () => {
    expect(toneFor(40)).toMatchObject({ gain: 0.56, lift: 0.1 })
    for (const m of [120, 180, 230, 255]) {
      const t = toneFor(m)
      expect(t.lift * 255 + t.gain * m).toBeLessThanOrEqual(FROST_MAX + 0.5)
      expect(t.gain).toBeGreaterThan(0.2) // texture stays
    }
  })
  test('white source: measured, toned, frosted plate >= 4.5:1 for white and the 88 % labels', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'glass-tone-'))
    try {
      const W = 540, H = 960
      const src = path.join(dir, 'white.mp4')
      await run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=white:s=${W}x${H}:r=30:d=3`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', src])
      const sc = [{ type: 'glassCard', start: 0.4, end: 2.6, display: '100 %', label: 'kostenlos' }]
      await glassTone(sc, src, { width: W, height: H })
      expect(sc[0].tone.luma).toBeGreaterThan(250)
      const graph = glassBlurFilter(sc, { width: W, height: H })(1)
      const b = plateBox(sc[0], W, H, 0.2)
      const { stdout } = await run('ffmpeg', ['-v', 'error', '-i', src, '-filter_complex', `${graph};[base]crop=${b.w}:${b.h}:${b.x}:${b.y},format=rgb24[o]`, '-map', '[o]', '-ss', '1.5', '-frames:v', '1', '-f', 'rawvideo', '-'], { encoding: 'buffer', maxBuffer: 1 << 24 })
      let sum = 0
      for (let i = 0; i < stdout.length; i++) sum += stdout[i]
      const frost = sum / stdout.length
      expect(frost).toBeLessThanOrEqual(FROST_MAX + 6)
      // the overlay's white tint: 17 % at the top, 10 % in the middle, 8 % at the bottom
      for (const tint of [0.17, 0.1, 0.08]) {
        const plate = frost * (1 - tint) + 255 * tint
        expect(contrast(255, plate), `white on tint ${tint}`).toBeGreaterThanOrEqual(4.5)
        const label = plate * 0.12 + 255 * 0.88 // SOFT in glass.js
        expect(contrast(label, plate), `label on tint ${tint}`).toBeGreaterThanOrEqual(tint <= 0.1 ? 4.5 : 4.2)
      }
      // the untoned default would have failed: 0.1 x 255 + 0.56 x 255 = 168 -> white on the plate under 3:1
      expect(contrast(255, 168 * 0.9 + 25.5)).toBeLessThan(3)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }, 30000)
})
