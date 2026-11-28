import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { HOOK_FAMILIES, hookSounds, planHooks } from './hookfx.mjs'
import { CTA_STYLES, TITLE_STYLES, VERDICT_STYLES, varyErik } from './erikvary.mjs'

const sent = (s, text) => {
  const parts = text.split(' ')
  return { s, e: s + parts.length * 0.3, text, words: parts.map((w, i) => ({ w, s: s + i * 0.3, e: s + i * 0.3 + 0.28 })) }
}
const STORY = [
  sent(0.5, 'Ich mache heute 480 Euro pro Tag mit meinem Business.'),
  sent(7.5, 'Davon gehen 30 Prozent an Steuern.'),
  sent(14.5, 'Mein Umsatz ist dann einfach explodiert.'),
  sent(21.5, 'Es gibt drei Schritte die du brauchst.'),
  sent(28.5, 'Gestern hat mir ein Kunde geschrieben.'),
  sent(35.5, 'Mein Video ging viral mit 200.000 Views.'),
  sent(42.5, 'Ich habe ChatGPT gefragt wie man startet.'),
  sent(49.5, 'Diese Woche lief richtig gut für mich.'),
  sent(56.5, 'Am Ende geht es nur um Freiheit.'),
  sent(63.5, 'Danach kam die Unternehmensberatung dazu und alles wurde anders.'),
  sent(70.5, 'Und dann habe ich meine Selbstständigkeit gestartet.'),
]

describe('planHooks', () => {
  const { scenes, families } = planHooks({ sentences: STORY, dur: 80, seed: 7, look: { accent: '#4ADE80', face: 'anton' } })
  it('turns what is said into its graphic', () => {
    for (const f of ['liveKpi', 'ringGauge', 'lineSpike', 'badges', 'chatToast', 'postMetric', 'promptBar', 'weekGrid', 'serifWord']) expect(families).toContain(f)
    expect(scenes.find((x) => x.type === 'liveKpi').v).toBe(480)
    expect(scenes.find((x) => x.type === 'ringGauge').pct).toBe(30)
    expect(scenes.find((x) => x.type === 'badges').n).toBe(3)
  })
  it('only knows registered families, one skin per video', () => {
    expect(scenes.every((x) => HOOK_FAMILIES.includes(x.type))).toBe(true)
    expect(new Set(scenes.map((x) => x.surface)).size).toBe(1)
    expect(scenes.every((x) => x.accent === '#4ADE80')).toBe(true)
  })
  it('never overlaps another graphic and keeps a gap between its own', () => {
    const busy = [[14.5, 18]]
    const { scenes: sc } = planHooks({ sentences: STORY, dur: 80, seed: 7, busy })
    expect(sc.some((x) => x.start < 18 + 1.2 && x.end > 14.5 - 0.35)).toBe(false)
    for (let i = 1; i < sc.length; i++) expect(sc[i].start - sc[i - 1].end).toBeGreaterThanOrEqual(2.2 - 1e-9)
  })
  it('fills long stretches without graphics with a key word (serif, pill or slam)', () => {
    const quiet = [sent(1, 'Das war damals eine harte Phase.'), sent(9, 'Ich habe jeden Abend an meiner Unternehmensberatung gearbeitet.'), sent(17, 'Irgendwann kam dann die Veränderung.')]
    const { scenes: sc } = planHooks({ sentences: quiet, dur: 24, seed: 3 })
    expect(sc.length).toBeGreaterThanOrEqual(1)
    expect(sc.every((x) => ['serifWord', 'keyPill', 'titleSlam', 'verdict'].includes(x.type))).toBe(true)
  })
  it('reads how the voiceovers really talk', () => {
    const real = [
      sent(0.5, 'Es liegt daran, dass du Zeit gegen Geld tauschst.'),
      sent(8, 'Ich habe kein Startkapital gebraucht, kein eigenes Produkt.'),
      sent(16, 'Ich habe einmal Crypto, Trading, Dropshipping probiert.'),
      sent(24, 'Ich dachte mir, das sind alles Scammer, alles Faker.'),
      sent(32, 'Kommentiere dafür einfach mal Skill.'),
      sent(40, 'Folg mir für mehr.'),
      sent(48, 'Ich bin knapp 18 und jeden Tag am Arbeiten.'),
      sent(56, 'Feste Zeit gegen festes Geld, außer du kriegst 0,33% mehr.'),
      sent(64, 'Es ist der 25. des Monats.'),
    ]
    const { scenes: sc } = planHooks({ sentences: real, dur: 72, seed: 2 })
    const by = (t) => sc.filter((x) => x.type === t)
    expect(by('versusCard')[0]).toMatchObject({ a: 'Zeit', b: 'Geld' })
    expect(by('noList')[0].items).toEqual(['Startkapital', 'Produkt'])
    expect(by('badges')[0].items).toEqual(['Crypto', 'Trading', 'Dropshipping'])
    expect(by('chatToast')[0].text).toBe('SKILL')
    expect(by('followCard')).toHaveLength(1)
    expect(by('liveKpi')).toHaveLength(0) // an age is no income
    expect(by('versusCard').map((x) => [x.a, x.b])).toContainEqual(['Zeit', 'Geld'])
    expect(by('ringGauge')).toHaveLength(0) // 0,33 % is no 33 %
    expect(by('chatToast').some((x) => x.kind === 'calendar' && x.day === 25)).toBe(true)
    expect(sc.filter((x) => x.type === 'badges' && x.items?.includes('Ich dachte mir'))).toHaveLength(0)
  })
  it('only uses sound files that exist (a missing one drops the whole graphics layer)', () => {
    const files = new Set()
    for (const type of HOOK_FAMILIES) for (const kind of ['chat', 'calendar', 'toast']) for (const f of hookSounds({ type, kind, start: 1, text: 'abc', style: 'slam' }, () => 0.5)) files.add(f.file)
    const ins = [
      ...VERDICT_STYLES.map(() => ({ kind: 'Stamp', t0: 1, t1: 2, text: 'SCAM' })),
      ...TITLE_STYLES.map(() => ({ kind: 'BigTitle', t0: 3, t1: 4, text: 'X', col: [255, 255, 255] })),
      { kind: 'BigTitle', t0: 5, t1: 6, text: 'SKILL', sub: 'IN DIE KOMMENTARE' },
    ]
    for (let seed = 1; seed < 40; seed++) for (const f of varyErik(ins, { seed }).sfx) files.add(f.file)
    expect(CTA_STYLES.length).toBe(6)
    for (const f of files) expect(existsSync(f), f).toBe(true)
  })
  it('hooks in the first 3 s: a title on the word (an amount first), then a second beat when its word is said', () => {
    const open = [sent(0.3, 'Ich habe 497 Euro mit meinem Handy verdient, ganz entspannt.'), sent(3.5, 'Und das ohne Startkapital und ohne Erfahrung.')]
    const { scenes: sc } = planHooks({ sentences: open, dur: 20, seed: 4, opener: true })
    // "497" is said at 0.9 s: the title lands with it, never ahead (Benya 2026-11-14)
    expect(sc[0]).toMatchObject({ type: 'titleSlam', start: 0.78, text: '497 €' })
    // a second beat only when its own word is said after the title; no hook stands before its word
    const words = open.flatMap((x) => x.words)
    for (const x of sc.filter((y) => y.start < 3 && (y.type === 'keyPill' || y.type === 'titleSlam'))) {
      const key = String(x.word ?? x.text).replace(/ €$/, '').toUpperCase()
      const w = words.find((y) => y.w.replace(/[^\p{L}\p{N}]/gu, '').toUpperCase() === key)
      expect(w.s - x.start).toBeLessThanOrEqual(0.13)
    }
  })
})

describe('hook words that would say the wrong thing (Just cut 2026-11-14)', () => {
  const S = (text, s = 4) => ({ s, e: s + 3, text, words: text.split(' ').map((w, i) => ({ w, s: s + i * 0.25, e: s + i * 0.25 + 0.2 })) })
  it('no "Verkauft" toast on a denied sale, no "UND" as the comment, no filler titles', () => {
    const r = planHooks({ sentences: [S('Ich werde jetzt nicht meinen Kurs verkauft haben.', 3), S('Kommentiere das und das wäre es.', 9), S('Das ist ziemlich einfach so.', 15)], dur: 25, seed: 3, opener: false })
    expect(r.scenes.some((x) => x.type === 'chatToast' && x.kind === 'toast')).toBe(false)
    expect(r.scenes.some((x) => x.type === 'chatToast' && x.text === 'UND')).toBe(false)
    expect(r.scenes.some((x) => /ZIEMLICH/i.test(String(x.text ?? x.word ?? '')))).toBe(false)
  })
})
