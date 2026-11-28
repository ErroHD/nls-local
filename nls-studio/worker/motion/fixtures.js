/* Fixture scene lists for the preview (overlay.html?fixture=all) and worker/lib/overlay-fixtures.mjs.
   Classic script on purpose: file:// pages cannot import ES modules. Times in output seconds. */
;(function (root) {
  const seq = (list, gap = 0.45) => {
    let t = 0.2
    return list.map((s) => {
      const d = s.dur || 1.3
      const out = { ...s, start: +t.toFixed(3), end: +(t + d).toFixed(3) }
      delete out.dur
      if (out.words) out.words = out.words.map((w) => ({ text: w.text, t: +(t + w.t).toFixed(3) }))
      t += d + gap
      return out
    })
  }
  const words = (text, step = 0.2, lead = 0.05) => text.split(' ').map((w, i) => ({ text: w, t: lead + i * step }))

  const all = seq([
    { type: 'wordTicker', dur: 1.5, words: words('Wie verdienst du online Geld?', 0.22) },
    { type: 'twoLine', dur: 1.5, lines: ['Du arbeitest nicht zu wenig.', 'Du verkaufst zu wenig.'], words: words('Du arbeitest nicht zu wenig. Du verkaufst zu wenig.', 0.11) },
    { type: 'slam', variant: 'slam', over: 'dim', dur: 0.9, text: 'FREIHEIT.' },
    { type: 'slam', variant: 'rise', over: 'fullbleed', dur: 0.8, text: 'ABER.' },
    { type: 'strike', dur: 1.4, wrong: 'Mehr arbeiten', right: 'Besser verkaufen.' },
    { type: 'count', variant: 'ease', dur: 1.4, value: 5000, display: '5.000 €', text: 'im ersten Monat' },
    { type: 'count', variant: 'roll', dur: 1.4, value: 12480, display: '12.480', text: 'Aufrufe', band: 'top' },
    { type: 'count', variant: 'stack', dur: 1.4, items: ['+37 Kunden', '12.000 €', '3 Jahre'] },
    { type: 'pill', dur: 1.3, text: 'Zahlung erhalten ✓' },
    { type: 'message', dur: 1.4, sub: 'Lisa', text: 'Hab heute meinen ersten Kunden gewonnen!' },
    { type: 'list', variant: 'cycle', dur: 1.5, items: ['Hook', 'Angebot', 'Abschluss'] },
    { type: 'list', variant: 'flash', over: 'fullbleed', dur: 1.4, items: ['TikTok', 'Reels', 'Shorts', 'LinkedIn', 'Überall gleichzeitig'] },
    { type: 'list', variant: 'stack', dur: 1.5, items: ['Nische finden', 'Angebot bauen', 'Verkaufen'], band: 'lower' },
    { type: 'typing', dur: 1.5, text: 'Mehr Kunden finden' },
    { type: 'iris', over: 'fullbleed', dur: 0.9, text: 'JEDER' },
    { type: 'whip', over: 'fullbleed', dur: 0.36 },
    { type: 'titleLine', dur: 1.3, text: 'Einmal aufnehmen.' },
    { type: 'lowerThird', dur: 1.4, text: 'Benya', sub: 'Gründer von NLS' },
    { type: 'progress', dur: 1.2, progress: { from: 0, to: 0.72 }, text: 'Schritt 3' },
    { type: 'progress', variant: 'steps', dur: 1.2, progress: { from: 0, to: 3, total: 10 }, text: 'Videos' },
    { type: 'note', dur: 1.2, text: "so geht's" },
    { type: 'whip', variant: 'flash', over: 'fullbleed', dur: 0.36 },
    { type: 'endCard', over: 'dim', dur: 2.6, text: 'NLS', sub: 'Folg für Teil 2', words: words('Folg für Teil 2', 0.15, 0.3) },
  ])

  const house = [
    { type: 'slotNumber', start: 0.1, end: 2.0, text: '2.595 €', lock0: 0.9, lock_dt: 0.15 },
    { type: 'balanceCard', start: 2.3, end: 6.5, v0: 184, v1: 1840, t_count: 3.6, t_end: 5.0, label0: 'KONTOSTAND', label1: '3 WOCHEN SPÄTER', badge: '×10' },
    { type: 'bigTitle', start: 7.0, end: 8.6, text: '0,00 €', sub: 'VERDIENT', col: [239, 68, 68], punch: 7.1 },
    { type: 'checklist', start: 9.0, end: 12.0, items: [['Produkt', 9.2, false], ['Startkapital', 9.9, false], ['Handy', 10.8, true]] },
    { type: 'chips', start: 12.4, end: 15.6, items: [['Dropshipping', 12.5], ['Trading', 13.0], ['Krypto', 13.5]], strike: 14.3, label: 'HIGH TICKET SALES', label_col: [34, 197, 94] },
    { type: 'stamp', start: 16.0, end: 17.2, text: 'SCAM' },
    { type: 'commentCard', start: 17.6, end: 20.2, items: [['Ich, früher', 'Fake.', 17.8], ['Ich, früher', 'Alles gekauft.', 18.6]] },
    { type: 'wordPop', start: 20.6, end: 23.0, words: [['KRYPTO', 20.7], ['TRADING', 21.4], ['DROPSHIPPING', 22.1]] },
    { type: 'barCompare', start: 23.4, end: 27.0, l0: 'VOR 1 JAHR', v0txt: '< 1.873 €', t_a: 25.4, l1: 'HEUTE', v1txt: '18.732 €', t_b: 23.6 },
    { type: 'splitLabels', start: 27.4, end: 29.6, top: 'FRÜHER', bottom: 'HEUTE', t_bottom: 28.0 },
    { type: 'stackTitle', start: 30.0, end: 31.8, lines: [['MARKETING', 30.1], ['VERTRIEB', 30.5]] },
    { type: 'strikeTitle', start: 32.2, end: 34.0, text: 'Nebenjob', strike: 33.0, sub: 'reicht nicht' },
    { type: 'bigTitle', start: 34.4, end: 36.0, text: '30.000 €', sub: 'JEDEN MONAT', col: [34, 197, 94], punch: 34.5 },
  ]

  const templates = [
    { type: 'logoSting', start: 0.1, end: 8.1, over: 'fullbleed', text: 'NLS', sub: 'nls-studio.de' },
    { type: 'posterQuote', start: 8.5, end: 17.5, over: 'fullbleed', text: 'Du brauchst kein Glück. Du brauchst ein System.', sub: 'Benya' },
    { type: 'stairChart', start: 17.9, end: 23.9, over: 'fullbleed', values: [0, 400, 400, 1200, 1900, 3000], display: '3.000 €', text: 'Monatsumsatz Lisa', example: true },
  ]

  const W = (start, text) => text.split(' ').map((w, i) => [w, +(start + 0.08 + i * 0.22).toFixed(2)])
  const cinema = [
    { type: 'colorCard', start: 0.2, end: 1.4, variant: 'light', words: W(0.2, 'Deine Eltern, deine Stadt,') },
    { type: 'colorCard', start: 1.6, end: 2.9, variant: 'blue', words: W(1.6, 'kein Kurs, kein Coaching,'), strike: [1, 3] },
    { type: 'colorCard', start: 3.1, end: 4.3, variant: 'huge', words: W(3.1, '100%') },
    { type: 'colorCard', start: 4.5, end: 5.9, variant: 'blue', words: W(4.5, 'nur ein System.'), key: 2, icon: 'coin' },
    { type: 'wordCluster', caption: true, blockOut: true, strobe: true, start: 6.1, end: 7.5, band: 'right', words: W(6.1, 'dann fängt alles an'), key: 2 },
    { type: 'chapterCard', start: 7.7, end: 8.9, n: 2, label: 'Drei Fehler' },
    { type: 'letterbox', start: 9.0, end: 9.8 },
  ]
  root.NLS_FIXTURES = {
    cinema: { seed: 3, look: { palette: 'navy-mint', fonts: 'A', transition: 'none' }, scenes: cinema },
    all: { seed: 11, look: { palette: 'navy-mint', fonts: 'A', transition: 'iris' }, scenes: all },
    house: { seed: 5, look: { palette: 'black-orange', fonts: 'A', transition: 'whip' }, scenes: house },
    templates: { seed: 7, look: { palette: 'night-ember', fonts: 'A', transition: 'iris' }, scenes: templates },
    laut: { seed: 21, look: { palette: 'black-orange', fonts: 'B', transition: 'whip' }, scenes: all },
    weiss: { seed: 31, look: { palette: 'white-navy', fonts: 'C', transition: 'flash' }, scenes: all },
  }
})(typeof window !== 'undefined' ? window : globalThis)
