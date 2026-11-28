// Slideshow and photo-video texts for the local lab, written after reading every slide of the 70 slideshows of
// @elitecoreg and @nls.gen (nls-studio SPEC section 8): a conflict on slide 1 (a doubter's quote „…“, a hot take, a
// 9-5 number, a setup ending in "..."), the payoff on the last photo, 1-5 slides, lines broken by hand after 2-5 words,
// "Du" or "Ich", light slang (Bro, Idk, Macher), emoji only as markers. No earnings numbers, no promises.
// Every slide carries text (the user, 2026-11-18: a slide without text reads as broken), the payoff photo gets a short
// line at the top like their "Goal Achieved".
// Photos: "life" (him in his everyday), "start" (the beginning, at the desk), "payoff" (his mother, family).
// Style: size s|m|l, y = preferred centre (share of the height), column = narrow column beside him.

export const MOODS = { familie: 'Familie', business: 'Business mit Bro', realtalk: 'Realtalk', deep: 'Deep' }

const M = { size: 'm', y: 0.45 }
const MID = { size: 'm', y: 0.5 }
const UP = { size: 'm', y: 0.32 }
const L = { size: 'l', y: 0.36 }
const COL = { size: 'l', y: 0.4, column: true }
const TOP = { size: 'l', y: 0.17 } // a short payoff line at the top, like "Goal Achieved"

const s = (text, photo, style = M, aside = '') => ({ text, photo, style, aside }) // aside: Demian's small green line in brackets
const pick = (r, list) => list[Math.floor(r() * list.length)]
function shuffle(r, list) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export function slideYear(now = new Date()) {
  return now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear()
}

// ---------------------------------------------------------------- Familie
const DOUBT_QUOTES = [
  '„Warum arbeitest du so\nviel, du bist noch so jung?“',
  '„Warum gehst du nie\nmit uns feiern?“',
  '„Wieso sitzt du jeden\nAbend am Laptop?“',
  '„Chill doch mal,\ndu bist erst 19“',
  '„Für wen machst du\ndas eigentlich alles?“',
  '„Hast du keine Lust,\neinfach mal jung zu sein?“',
  '„Warum schläfst du\nso wenig?“',
]
const MISDIRECTS = [
  'Es gibt nichts Schöneres\nals verliebt zu sein...',
  'Sie war die Erste, die\nan mich geglaubt hat...',
  'Der schönste Moment\nin meinem Leben...',
  'Ich hab heute eine Frau\nzum Weinen gebracht...',
  'Heute hab ich mein\nVersprechen gehalten...',
]
const DOUBTER_LISTS = [
  '🗣️„Hör einfach auf damit“\n\n🧓„Mach eine Ausbildung“\n\n👩‍🏫„Aus dir wird nichts“',
  '🗣️„Das klappt eh nicht“\n\n🧓„Such dir was Sicheres“\n\n👩‍🏫„Konzentrier dich auf die Schule“',
  '🗣️„Bro, lass das“\n\n🧓„Erst mal Ausbildung“\n\n👩‍🏫„Das ist doch kein Beruf“',
  '🗣️„Wieder so eine Idee?“\n\n🧓„Sei mal realistisch“\n\n👩‍🏫„Damit verdient keiner was“',
]
const TURNS = ['Ich hab nur gelächelt.', 'Ich hab nichts gesagt.', 'Ich hab weitergemacht.', 'Falsch gedacht.', 'Ich wusste, wofür.']
const FAMILY_PAYOFFS = ['Deshalb.', 'Darum.', 'Für sie.', 'Mama ein Traum\nermöglicht', 'Das war der Grund.', 'Hab es ihr\nversprochen.', 'Es hat sich gelohnt.']
const FAMILY_TITLES = ['Mama ein Traum ermöglicht', 'Für sie.', 'Zieh dein Ding durch.', 'Es hat sich gelohnt', 'Hab es ihr versprochen']

const familie = [
  {
    id: 'zweifel-auflösung',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, DOUBT_QUOTES)
      const slides = [s(hook, 'life', M)]
      if (r() < 0.4) slides.push(s(pick(r, TURNS), 'start', MID))
      slides.push(s(pick(r, FAMILY_PAYOFFS), 'payoff', TOP))
      return { hook, slides, title: pick(r, FAMILY_TITLES) }
    },
  },
  {
    id: 'falsche-fährte',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, MISDIRECTS)
      return { hook, slides: [s(hook, 'life', MID), s(pick(r, ['Mama.', 'Meine Mutter.', 'Für Mama.', 'Mama ein Traum\nermöglicht']), 'payoff', TOP)], title: pick(r, ['Hab meiner Mutter ihren Traum erfüllt', 'Für Mama', 'Das war der Moment']) }
    },
  },
  {
    id: 'zweifler',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, DOUBTER_LISTS)
      const slides = [s(hook, 'life', MID)]
      if (r() < 0.4) slides.push(s(pick(r, TURNS), 'start', MID))
      slides.push(s(pick(r, ['Und heute?', 'Heute:', ...FAMILY_PAYOFFS]), 'payoff', TOP))
      return { hook, slides, title: 'Zieh dein Ding durch.' }
    },
  },
  {
    id: 'zwei-optionen',
    kind: 'slideshow',
    build: (r) => {
      const v = Math.floor(r() * 3)
      return {
        hook: `zwei-optionen-${v}`,
        slides: [
          s('Du hast zwei Optionen...', 'life', MID),
          s(['9-5 arbeiten bis du 67 bist\nund 30 Tage Urlaub im Jahr.', 'Jeden Tag den gleichen Weg\nfür jemand anderen gehen.', 'Warten, bis das Leben\nvon allein besser wird.'][v], 'start', MID),
          s(['Einen echten Skill lernen\nund deine Eltern\nstolz machen', 'Etwas Eigenes aufbauen\nund Mama etwas\nzurückgeben', 'Heute anfangen\nund deine Familie\nglücklich machen'][v], 'payoff', UP),
        ],
        title: 'Deine Entscheidung',
      }
    },
  },
  {
    id: 'ziel-vergleich',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, ['Ihr Ziel...', 'Was die Schule\nfür ein Ziel hält...', 'Was alle für\nErfolg halten...'])
      return { hook, slides: [s(hook, 'start', MID), s(pick(r, ['Mein Ziel', 'Mein Erfolg', 'Goal achieved']), 'payoff', TOP)], title: 'Glaubt an eure Ziele' }
    },
  },
  {
    id: 'für-sie',
    kind: 'foto-video',
    build: (r) => {
      const hook = pick(r, ['Ich mach das nicht\nfür mich.\nIch mach das für sie.', 'Irgendwann muss sie\nnie wieder auf\nPreise schauen.', 'Das schönste Geschenk\nist, wenn deine Mutter\nstolz auf dich ist.', 'Sie hat alles für mich\ngegeben.\nJetzt bin ich dran.'])
      return { hook, slides: [s(hook, 'payoff', UP)] }
    },
  },
]

familie.push(
  {
    // @highticket.demian: "👦🏼: „Mama, ich bin in 10 Jahren Millionär!“" -> "Werde es sogar schon früher..." (15.7k views, 206 comments)
    id: 'mama-versprechen',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, ['👦🏼: „Mama, irgendwann musst\ndu nie wieder arbeiten!“', '👦🏼: „Mama, ich kauf dir\nirgendwann dein Traumhaus!“', '👦🏼: „Mama, du musst dir\nbald keine Sorgen mehr machen!“'])
      return { hook, slides: [s(hook, 'start', M), s(pick(r, ['Werde es sogar\nschon früher schaffen...🤫', 'Bin auf dem Weg...🤫', 'Fast geschafft...🤫']), 'payoff', MID, pick(r, ['(Plan steht.)', '(Nächstes Jahr)', '(Versprochen.)']))] }
    },
  },
  {
    id: 'eltern-stolz',
    kind: 'foto-video',
    build: (r) => {
      const hook = pick(r, ['Mach deine Eltern stolz,\ndeine Feinde neidisch,\ndeine Freunde erfolgreich\nund deine Familie glücklich.', 'Wird Zeit, locked in zu gehen\nund Mama und Papa\nin Rente zu schicken.'])
      return { hook, slides: [s(hook, 'payoff', UP)] }
    },
  },
)

// ---------------------------------------------------------------- Business mit Bro
const POVS = [
  'POV:\nDie 03:00 Uhr\nNachts\nBusiness Idee\nmit Bro\nhat doch\ngeklappt',
  'POV:\nDie Idee,\nüber die alle\ngelacht haben,\nhat doch\ngeklappt',
  'POV:\nDu und dein Bro\nhabt einfach\nangefangen,\nstatt nur\ndrüber zu reden',
  'POV:\nAus „lass mal\nirgendwann“\nwurde\n„lass jetzt“',
  'POV:\nDer Plan\nvom Schulhof\nist kein Plan\nmehr',
]
const FIRSTS = [
  ['„Erster Kuss“', '„Erste Freundin“', '„Erstes Auto“', '„Erster eigener Kunde“'],
  ['Erste Liebe...', 'Erstes Mal Feiern...', 'Erster Urlaub...', 'Erstes eigenes Business 🚀'],
  ['„Erster Job“', '„Erste Kündigung“', '„Erster Monat allein“', '„Erster Tag als eigener Chef“'],
]
const COUNTDOWNS = [
  {
    category: 'Business Modelle',
    losers: [
      ['Trading', ['hohes Startkapital', 'zu viel Risiko', 'sehr zeitaufwendig'], 'lernst den Markt'],
      ['Dropshipping', ['hohe Konkurrenz', 'viel Startkapital', 'Ware nie gesehen'], 'schnell gestartet'],
      ['Affiliate Marketing', ['geringer Verdienst', 'zu viel Zeitaufwand', 'braucht Reichweite'], 'wenig Startkapital'],
      ['Eigene Modemarke', ['teure Produktion', 'volles Lager', 'lange Anlaufzeit'], 'macht Spaß'],
    ],
    winner: ['High Ticket Sales', ['ohne Startkapital', 'von überall arbeiten', 'echter Skill', 'keine Vorerfahrung']],
  },
  {
    category: 'Skills',
    losers: [
      ['Programmieren', ['dauert Jahre', 'viel Konkurrenz', 'KI holt auf'], 'sehr gefragt'],
      ['Video Editing', ['schlecht bezahlt', 'viele Revisionen', 'lange Nächte'], 'kreativ'],
      ['Grafikdesign', ['viel Konkurrenz', 'KI holt auf', 'Preisdruck'], 'schönes Portfolio'],
      ['Social Media', ['ständig online', 'Algorithmus-Lotto', 'keine Pause'], 'überall gefragt'],
    ],
    winner: ['Verkaufen', ['braucht jede Firma', 'überall anwendbar', 'schnell lernbar', 'bleibt für immer']],
  },
  {
    category: 'Nebenjobs',
    losers: [
      ['Lieferdienst', ['jedes Wetter', 'wenig pro Stunde', 'kein Skill'], 'sofort startklar'],
      ['Kellnern', ['späte Schichten', 'immer stehen', 'Trinkgeld-Lotto'], 'nette Leute'],
      ['Nachhilfe', ['wenig Schüler', 'immer neu planen', 'kaum skalierbar'], 'macht Sinn'],
      ['Promoter', ['stundenlang stehen', 'ständig Absagen', 'kein Aufstieg'], 'lernst reden'],
    ],
    winner: ['Sales von zuhause', ['freie Zeiteinteilung', 'echter Skill', 'nur Laptop nötig', 'wächst mit dir']],
  },
]

const business = [
  {
    id: 'pov',
    kind: 'foto-video',
    build: (r) => {
      const hook = pick(r, POVS)
      return { hook, slides: [s(hook, 'life', COL)] }
    },
  },
  {
    id: 'erste-male',
    kind: 'slideshow',
    build: (r) => {
      const set = pick(r, FIRSTS)
      const steps = r() < 0.5 ? [set[0], set[1], set[3]] : set
      return { hook: steps.join('|'), slides: steps.map((t, i) => s(t, i === 0 ? 'start' : 'life', i === steps.length - 1 ? { size: 'l', y: 0.3 } : { size: 'm', y: 0.3 })), title: 'Zieht durch ☝🏽' }
    },
  },
  {
    id: 'alleine-vs-bro',
    kind: 'slideshow',
    build: (r) => {
      const v = Math.floor(r() * 3)
      const a = ['Alleine Business\ndurchziehen', 'Alleine anfangen', 'Allein nachts\nam Laptop'][v]
      return { hook: a, slides: [s(a, 'start', UP), s(['Mit Bro Business\ndurchziehen.', 'Mit Bro\nweitermachen.', 'Mit Bro\nnachts am Laptop.'][v], 'life', TOP)] }
    },
  },
  {
    id: 'galerie',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, ['Ich lösche paar Bilder\naus meiner Galerie', 'Hab heute alte Fotos\ngefunden', 'Mein Handy hat mir heute\neine Erinnerung gezeigt'])
      return { hook, slides: [s(hook, 'life', UP), s(pick(r, ['Der Anfang.', 'Da hat alles\nangefangen.', 'Der erste Abend\nam Schreibtisch.']), 'start', TOP)], title: 'Das war der Anfang' }
    },
  },
  {
    id: 'countdown',
    kind: 'slideshow',
    build: (r) => {
      const c = pick(r, COUNTDOWNS)
      const n = r() < 0.5 ? 3 : 4 // Top 3 or Top 4: another slide count
      const losers = shuffle(r, c.losers).slice(0, n - 1)
      const hook = `🚨 Die Top ${n} ${c.category}\nfür ${slideYear()}: 🚨`
      const slides = [s(hook, 'life', MID)]
      losers.forEach(([name, cons, pro], i) => {
        const place = n - i
        const lines = cons.map((x) => `❌ ${x}`)
        if (place <= 3) lines[1 + Math.floor(r() * 2)] = `✅ ${pro}`
        slides.push(s(`Platz ${place}: ${name}\n\n${lines.join('\n')}`, place === n ? 'start' : 'life', MID))
      })
      slides.push(s(`Platz 1: ${c.winner[0]} 🏆\n\n${c.winner[1].map((x) => `✅ ${x}`).join('\n')}`, 'life', MID))
      return { hook: hook + losers.map((l) => l[0]).join(), slides }
    },
  },
]

business.push(
  {
    // @highticket.demian: "Mit Bro feiern gehen." -> "Mit Bro Business-maxxen." (36.1k views, 1,879 shares)
    id: 'mit-bro-kontrast',
    kind: 'slideshow',
    build: (r) => {
      const [a, b] = pick(r, [['Mit Bro feiern gehen.', 'Mit Bro Business machen.'], ['Mit Bro zocken.', 'Mit Bro Kunden callen.'], ['Mit Bro chillen.', 'Mit Bro Pläne machen.']])
      return { hook: a, slides: [s(a, 'life', MID), s(b, 'life', MID)] }
    },
  },
  {
    id: 'arbeitsplatz',
    kind: 'slideshow',
    build: (r) => {
      const y = pick(r, ['2023', '2024'])
      return { hook: `Arbeitsplatz ${y}`, slides: [s(`Arbeitsplatz ${y}`, 'start', UP), s('Arbeitsplatz heute', 'life', UP, pick(r, ['(Laptop + WLAN)', '(egal wo)', '(jeden Tag woanders)']))] }
    },
  },
  {
    // "Was in meinem Kopf spielt, wenn ich in der Schule sitze" (1,885 views)
    id: 'kopf-kino',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, ['Was in meinem Kopf\nspielt, wenn ich in der\nSchule sitze', 'Woran ich denke,\nwenn mein Chef\nmich anschreit', 'Was ich sehe, wenn\njemand sagt, es ist\nunrealistisch'])
      return { hook, slides: [s(hook, 'start', MID), s(pick(r, ['Das hier.', 'Genau das.', 'Nur das.']), 'life', TOP)] }
    },
  },
)

// ---------------------------------------------------------------- Realtalk
const realtalk = [
  {
    id: 'zahlen-statement',
    kind: 'foto-video',
    build: (r) => {
      const v = Math.floor(r() * 4)
      const hook = ['Ich bin nicht für 9 to 5,\n2,5k netto und 30 Urlaubstage\nauf die Welt gekommen', 'Ich bin sicherlich nicht für\n45 Jahre Stechuhr\nauf die Welt gekommen.', 'Ein Business\naufbauen\nist hart.\nAber 40 Jahre\ndeinen\nChef nach\nUrlaub\nfragen ist härter.', '30 Tage Urlaub\nim Jahr.\nDer Rest gehört\njemand anderem.'][v]
      return { hook, slides: [s(hook, 'life', v === 2 ? COL : UP)], title: 'Vielleicht ihr, ich aber nicht.' }
    },
  },
  {
    id: 'witz-liste',
    kind: 'foto-video',
    build: (r) => {
      const hook = pick(r, ['Top 3 Horrorfilme:\n\n- 2,5k netto pro Monat\n- Lebenslang 9-5\n- 30 Urlaubstage', 'Top 3 Ängste.\n1. Montag.\n2. Montag.\n3. Montag.', 'Wie du Leute nervst\nTutorial\n\n1) sei jünger\n2) mach dein eigenes Ding', 'Top 3 Lügen:\n\n- „Nur noch ein Jahr“\n- „Ab Montag“\n- „Später hab ich Zeit“'])
      return { hook, slides: [s(hook, 'life', UP)] }
    },
  },
  {
    id: 'hast-recht-bro',
    kind: 'foto-video',
    build: (r) => {
      const hook = pick(r, ['Hast recht bro,\nSelbstständigkeit ist zu\nriskant, lass 45 Jahre in\neinem Job arbeiten,\nden wir hassen', 'Hast recht bro,\nlieber sicher unglücklich\nals unsicher frei', 'Hast recht bro,\nwarten wir einfach\nnoch zehn Jahre'])
      return { hook, slides: [s(hook, 'life', UP)] }
    },
  },
  {
    id: 'frage-antwort',
    kind: 'slideshow',
    build: (r) => {
      const qa = pick(r, [['Ausbildung oder Studium?', 'Frei sein.'], ['„Abi oder Ausbildung?“', 'Eigener Weg.'], ['Sicherer Job\noder eigenes Ding?', 'Du kennst die Antwort.'], ['Feiern oder\nam Laptop sitzen?', 'Jetzt Laptop.\nSpäter feiern.']])
      return { hook: qa[0], slides: [s(qa[0], 'start', { size: 'l', y: 0.34 }), s(qa[1], 'life', { size: 'l', y: 0.3 })] }
    },
  },
  {
    id: 'was-wenn',
    kind: 'foto-video',
    build: (r) => {
      const hook = pick(r, ['„Was machst du wenn es\nnicht klappt?“\n\nIdk so eine Realität existiert\nnichtmal in meinem Kopf.', '„Und wenn du scheiterst?“\n\nDann hab ich wenigstens\nnicht nur zugeschaut.', '„Hast du keinen Plan B?“\n\nPlan B lenkt nur\nvon Plan A ab.'])
      return { hook, slides: [s(hook, 'life', { size: 'm', y: 0.6 })], title: '🤷‍♂️' }
    },
  },
  {
    id: 'hot-take',
    kind: 'foto-video',
    build: (r) => {
      const hook = pick(r, ['„Geld macht nicht glücklich.“\nist das Dümmste, was ich\njemals gehört habe', '„Sei realistisch.“\nist der Grund, warum\nso viele aufgeben', '„Das machen doch alle so.“\nGenau deswegen\nmach ich es anders'])
      return { hook, slides: [s(hook, 'life', UP)] }
    },
  },
  {
    id: 'damals-heute',
    kind: 'slideshow',
    build: (r) => {
      const v = Math.floor(r() * 2)
      const slides = [s(['2020\nAusbildung gestartet', '2022\nJeden Tag\ndas Gleiche'][v], 'start', UP)]
      if (r() < 0.4) slides.push(s(['2023\nNachts gelernt', '2024\nEinfach angefangen'][v], 'life', UP))
      slides.push(s(['Heute\nGemerkt, ich bin\nnicht von da', 'Heute\nmein eigener Weg'][v], 'life', UP))
      return { hook: `damals-${v}-${slides.length}`, slides }
    },
  },
  {
    id: 'loser-macher',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, ['Alle Loser scrollen jetzt weiter...', 'Wer jetzt weiterscrollt,\nwill es nicht wirklich...'])
      return { hook, slides: [s(hook, 'life', MID), s('Alle Macher: beschreibt\nmit einem Wort, wieso\nihr es schaffen wollt!', 'life', { size: 'l', y: 0.45 })], ctaBuiltIn: true }
    },
  },
]

realtalk.push(
  {
    // @highticket.demian: "„Du bist jung.“ „Genieß die Jugend bro“ „Komm heute saufen!“" (10.3k views)
    id: 'freunde-stimmen',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, ['„Du bist jung.“\n\n„Genieß die Jugend bro“\n\n„Komm heute feiern!“', '„Feierabend, komm Bro“\n\n„Komm Club, lass feiern“\n\n„Heute Abend zocken?“', '„Geh studieren.“\n\n„Geh auf Nummer sicher.“\n\n„Bleib realistisch.“'])
      return { hook, slides: [s(hook, 'life', MID), s(pick(r, ['Ich: am Laptop.', 'Ich:', 'Ich: weitermachen.']), 'start', TOP, pick(r, ['(Jeden Abend.)', '(Seit 2 Jahren.)', '(Noch.)']))] }
    },
  },
  {
    id: 'traumjob',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, ['„Was ist dein Traumjob?“', '🗣️: what\'s your dream job?', '„Und was willst du\nspäter mal werden?“'])
      return { hook, slides: [s(hook, 'start', MID), s(pick(r, ['Kein Job.', 'Frei.', 'Mein eigener Chef.']), 'life', { size: 'l', y: 0.3 })] }
    },
  },
  {
    id: 'clown',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, ['„Ich bin noch zu jung“🤡', '„Ich starte morgen“🤡', '„Ich hab keine Zeit“🤡'])
      return { hook, slides: [s(hook, 'life', MID), s(pick(r, ['Jeder hat mal\nangefangen.', 'Morgen sagst du\ndas Gleiche.', 'Du hast Zeit für TikTok.']), 'start', MID)] }
    },
  },
  {
    // "Du hast 2020 Krypto verpasst." -> warm: speaks to people who already want to start something
    id: 'verpasst',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, ['Du hast 2017\nDropshipping verpasst...', 'Du hast 2020\nKrypto verpasst...', 'Du hast 2021\nNFTs verpasst...'])
      return { hook, slides: [s(hook, 'start', MID), s('Aber das hier fängt\ngerade erst an.', 'life', MID)] }
    },
  },
)

// ---------------------------------------------------------------- Deep
const QUOTES = [
  ['Du wirst\ndich nie\nbereit fühlen,\nweil bereit\nzu sein\nkein Gefühl ist.\nSondern eine\nEntscheidung.', COL],
  ['Vielleicht dauert es ein Jahr.\nVielleicht zehn.\nAber am Ende endet meine Geschichte\ngenau so, wie ich es mir\nselbst versprochen habe', UP],
  ['Es ist übrigens ein Privileg\nmüde zu sein, weil man\neinem Traum hinterherjagt', L],
  ['Nur wer nichts Eigenes\nzu bieten hat, redet\nandere schlecht.', MID],
  ['In ein paar Jahren werden wir\nsehen, wer in seiner Jugend\nSpaß hatte und wer für den Rest\nseines Lebens Spaß haben wird', UP],
  ['Auf Nummer sicher zu\ngehen könnte das Risiko\nsein, das du eingehst...', MID],
  ['Lieber keinen Schlaf für\nmeine Ziele, als nur\nvon ihnen zu träumen.', MID],
  ['Die Schule\nlehrt dich,\ndass\nScheitern\nschlecht ist.\nIn Wirklichkeit\nist Scheitern\ndie beste\nLehre.', COL],
  ['Du hast noch so viel\nLeben vor dir,\nalso lass die Vergangenheit\nweg', L],
  ['Niemand kommt,\num dich zu retten.\nUnd das ist\ndie gute Nachricht.', COL],
  ['Disziplin ist,\nwenn du es machst,\nobwohl keiner zuschaut.', L],
]
const REFLECTIONS = [
  ['Gestern Abend hast du kurz\nnachgedacht.', 'Über diesen Plan,\nden du mal hattest.', 'Dieses „später“\nrückt nicht näher.', 'Und du fragst dich,\nwann du endlich anfängst.'],
  ['Jeden Morgen\nder gleiche Kaffee.', 'Jeden Abend\ndie gleiche Serie.', 'Die Tage verschwimmen.', 'Irgendwann hab ich gemerkt:\ndas reicht mir nicht.'],
  ['Du guckst aus dem Fenster,\nder Tag war wieder mal so...', 'Du hast funktioniert,\nalles abgehakt.', 'Aber dieses leise Gefühl\nbleibt.', 'Da steckt mehr in dir,\nals du gerade lebst.'],
]
const METAPHORS = [
  ['Weißt du, was das\nProblem ist...', 'Sie liebt Spiderman...', 'Aber sie liebt nicht\nPeter Parker.'],
  ['Alle wollen das Ergebnis...', 'Den Laptop am Meer...', 'Aber keiner will die Abende\nam Schreibtisch.'],
  ['Alle sehen den Gipfel...', 'Keiner sieht\nden Aufstieg.'],
]
const REMINDERS = ['Dieses Zitat musste ich\nzweimal lesen:', 'Kleine Erinnerung:', 'Tägliche Erinnerung...', 'Lies das nochmal:']
const deep = [
  {
    // "Dieses Zitat musste ich zweimal lesen:" -> the quote on slide 2
    id: 'zitat-reveal',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, REMINDERS)
      const [q] = pick(r, QUOTES)
      return { hook: hook + q, slides: [s(hook, 'life', MID), s(q, 'life', UP)] }
    },
  },
  {
    id: 'zitat',
    kind: 'foto-video',
    build: (r) => {
      const [hook, style] = pick(r, QUOTES)
      return { hook, slides: [s(hook, 'life', style)] }
    },
  },
  {
    id: 'gedanken',
    kind: 'slideshow',
    build: (r) => {
      const set = pick(r, REFLECTIONS)
      const lines = r() < 0.5 ? [set[0], set[1], set[3]] : set // 3 or 4 slides
      return { hook: lines.join('|'), slides: lines.map((t, i) => s(t, i === lines.length - 1 ? 'start' : 'life', MID)), title: 'Mehr aus dir machen' }
    },
  },
  {
    id: 'metapher',
    kind: 'slideshow',
    build: (r) => {
      const set = pick(r, METAPHORS)
      return { hook: set[0], slides: set.map((t, i) => s(t, i === set.length - 1 ? 'start' : 'life', MID)), title: 'Der Anfang ist immer der schwerste' }
    },
  },
]

export const FORMATS = { familie, business, realtalk, deep }

const CAPTIONS = {
  familie: [['Für sie.', 'Glaubt an eure Träume', 'Es hat sich gelohnt', ''], ['#mama', '#familie', '#traum', '#story', '#ziele']],
  business: [['Es hat doch geklappt', 'Alles mit bro', 'Zieht durch', 'Das war der Anfang'], ['#business', '#bro', '#realtalk', '#skill', '#ziele']],
  realtalk: [['Stimmt doch einfach', 'Merkt euch das', 'es ist doch so', 'Frei sein', ''], ['#realtalk', '#skill', '#9to5', '#leben', '#story']],
  deep: [['Man ist nie bereit', 'Fang einfach an', 'Merkt euch das', ''], ['#deep', '#leben', '#ziele', '#realtalk', '#entscheidung']],
}

// Calls to action for the last slide, in the forms their posts use (comment a word, DM a word, follow, save, tag a
// friend, link in bio), matched to the mood. The user wants one on every last slide (2026-11-18). Note from the
// analysis: posts with a CTA on a slide had fewer views (median 537 vs 931), so they are short and low on the photo.
// COLD = someone who doesn't know him yet (relatable hook, curiosity): a soft CTA that only asks for a follow, a
// comment or a save. WARM = someone already into money/skills/business (a countdown of business models, "learn a
// skill"): a direct CTA with a keyword for the free guide. Wording from @elitecoreg / @nls.gen and @highticket.demian
// ("Sag in einem Wort warum du Millionär werden willst", 206 comments; "DM mir „Skill“ & ich schicke sie dir").
const CTAS = {
  cold: {
    familie: ['Folg mir, wenn du es\nauch für deine Familie machst', 'Kommentiere „Mama“,\nwenn du es auch für sie machst', 'Schick das deiner Mama ❤️', 'Folg für Teil 2'],
    business: ['Markier deinen Bro 👇', 'Folg für Teil 2', 'Sag in einem Wort,\nwarum du es schaffen willst ✅', 'Kommentiere „Bro“, wenn ihr\nauch zusammen anfangen wollt'],
    realtalk: ['Stimmst du zu?\nSchreib „Ja“ in die Kommentare', 'Markier jemanden,\nder das hören muss', 'Folg mir für mehr Realtalk', 'Sag in einem Wort,\nwarum du frei sein willst ✅'],
    deep: ['Schreib\'s in die Kommentare...', 'Speicher dir das\nfür später.', 'Schick das jemandem,\nder es heute braucht.', 'Folg mir, wenn du\nauch anfangen willst.', 'Kommentiere „Start“,\nwenn heute dein Tag 1 ist'],
  },
  warm: [
    'Schreib „GO“ und ich zeige dir,\nwie du starten kannst.',
    'Kommentiere „Wie“\nund ich zeige es dir!',
    'Kommentiere „Start“\nund ich zeige dir, wie es geht.',
    'Schreib „SKILL“ in die Kommentare\nund ich helfe dir zu starten.',
    'Schreib mir „GO“ als DM,\nwenn du eine Anleitung brauchst.',
    'Kommentiere „Skill“ und ich\nschick dir die Anleitung',
    'DM mir „Skill“ &\nich schicke sie dir',
    'Kommentiere „Skill“ für die\nkostenlose Anleitung',
    'Schreib mir „Start“ per DM\nund ich zeig dir den ersten Schritt',
    'Link in Bio:\nkostenlose Anleitung',
  ],
}
// formats that speak to people already interested in skills / business -> warm; the rest cold (with a small chance of warm)
const WARM_FORMATS = new Set(['countdown', 'zwei-optionen', 'frage-antwort', 'gedanken', 'verpasst'])


export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fingerprint of the whole text of an output (all slides), to never show the same text twice. */
export const textKey = (slides) => slides.map((x) => x.text).join('␞')

/**
 * The next text for a sound's mood. history = { texts: [textKey], hooks: [hook], formats: [id], kinds: [kind] }, newest last.
 * Tries candidates from strict to loose: a new full text, a hook not among the last 8, a format not among the last 2,
 * and the other kind (photo video vs slideshow) than last time.
 */
export function makeText(mood, seed, history = {}) {
  const rand = rng(seed)
  const pool = FORMATS[mood] ?? FORMATS.realtalk
  const texts = new Set((history.texts ?? []).slice(-40))
  const hooks = new Set((history.hooks ?? []).slice(-8))
  // format and kind memory per mood: the same sound never gets the same format twice in a row (last 3 of this mood)
  const mine = (history.formats ?? []).filter((x) => String(x).startsWith(mood + '/'))
  const formats = new Set(mine.slice(-3).map((x) => x.split('/')[1]))
  const lastKind = (history.kinds ?? []).filter((x) => String(x).startsWith(mood + '/')).at(-1)?.split('/')[1]
  const cands = []
  for (let i = 0; i < 80; i++) {
    const f = pick(rand, pool)
    const out = f.build(rand)
    cands.push({ f, out, key: textKey(out.slides) })
  }
  const tiers = [
    (c) => !texts.has(c.key) && !hooks.has(c.out.hook) && !formats.has(c.f.id) && c.f.kind !== lastKind,
    (c) => !texts.has(c.key) && !hooks.has(c.out.hook) && !formats.has(c.f.id),
    (c) => !texts.has(c.key) && !hooks.has(c.out.hook),
    (c) => !texts.has(c.key),
    () => true,
  ]
  const { f, out, key } = tiers.map((t) => cands.filter(t)).find((l) => l.length)[0]
  const [phrases, tags] = CAPTIONS[mood] ?? CAPTIONS.realtalk
  const caption = [pick(rand, phrases), pick(rand, ['#fy', '#fyp']), '#viral', ...shuffle(rand, tags).slice(0, 2)].filter(Boolean).join(' ')
  // audience of this output, then its CTA (not one of the last 3)
  const audience = WARM_FORMATS.has(f.id) ? (rand() < 0.8 ? 'warm' : 'cold') : rand() < 0.2 ? 'warm' : 'cold'
  const recentCtas = new Set((history.ctas ?? []).slice(-3))
  const all = audience === 'warm' ? CTAS.warm : CTAS.cold[mood] ?? CTAS.cold.realtalk
  const ctaPool = all.filter((c) => !recentCtas.has(c))
  const cta = out.ctaBuiltIn ? '' : pick(rand, ctaPool.length ? ctaPool : all)
  return { key, hook: out.hook, mood, format: f.id, kind: f.kind, slides: out.slides, title: out.title ?? '', caption, cta, audience: out.ctaBuiltIn ? 'cold' : audience, ctaText: out.ctaBuiltIn ? out.slides.at(-1).text : cta }
}
