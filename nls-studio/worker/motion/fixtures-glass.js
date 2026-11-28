/* Fixtures for the liquid glass scenes (scenes/glass.js). Render with the frosted blur:
   node <scratch>/render-glass.mjs glass --bg <busy clip>  (render-fixture.mjs draws the plates without the blur) */
;(function (root) {
  root.NLS_FIXTURES = Object.assign(root.NLS_FIXTURES || {}, {
    glass: {
      seed: 7,
      look: { palette: 'night-ember', fonts: 'A', transition: 'iris' },
      scenes: [
        { type: 'glassCard', start: 0.4, end: 3.4, display: '80.000 €', value: 80000, label: 'im Monat' },
        { type: 'glassPill', start: 3.8, end: 5.8, text: 'Freiheit statt Fließband' },
        { type: 'glassNotification', start: 6.2, end: 9.2, icon: 'chat', title: 'Lisa', text: 'Ich bin dabei! Wann können wir starten?', time: 'jetzt' },
        { type: 'glassList', start: 9.6, end: 13.6, title: 'Dein System', items: [{ text: 'Hook', t: 10.0 }, { text: 'Angebot', t: 10.6 }, { text: 'Abschluss', t: 11.2 }] },
        { type: 'glassStat', start: 14.0, end: 17.6, before: { display: '500 €', value: 500, label: 'Früher', t: 14.1 }, after: { display: '8.000 €', value: 8000, label: 'Heute', t: 14.8 } },
      ],
    },
    glassMore: {
      seed: 8,
      look: { palette: 'night-ember', fonts: 'A', transition: 'iris' },
      scenes: [
        { type: 'glassNotification', start: 0.3, end: 3.3, icon: 'coin', title: 'Neuer Verkauf · 2.000 €', text: 'Coaching Paket, Zahlung eingegangen', time: 'jetzt' },
        { type: 'glassPill', start: 3.7, end: 5.7, text: 'Nur 3 Plätze', icon: 'check' },
        { type: 'glassCard', start: 6.1, end: 9.0, display: '100 %', value: 100, label: 'kostenlos' },
        { type: 'glassList', start: 9.4, end: 13.6, items: [{ text: 'Kein Kurs', t: 9.8 }, { text: 'Keine Upsells', t: 10.4 }, { text: 'Kein Bullshit', t: 11.0 }, { text: 'Nur Ergebnisse', t: 11.6 }] },
        { type: 'glassNotification', start: 14.0, end: 17.0, icon: 'user', title: 'Neue Anfrage', text: 'Markus möchte einen Termin buchen', time: 'vor 2 Min.' },
      ],
    },
  })
})(typeof window !== 'undefined' ? window : globalThis)
