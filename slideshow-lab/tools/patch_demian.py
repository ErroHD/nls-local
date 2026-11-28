# One-off patch: adds @highticket.demian's formats (adapted, no money claims), his warm CTA wording and the green
# aside line to texts.mjs, and passes the aside through server.mjs. Idempotent: skips when already applied.
import io
import os

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def patch(name, pairs):
    p = os.path.join(HERE, name)
    s = io.open(p, encoding='utf-8').read()
    for old, new in pairs:
        if new.strip()[:60] in s:
            continue
        assert old in s, f'{name}: not found: {old[:60]}'
        s = s.replace(old, new, 1)
    io.open(p, 'w', encoding='utf-8').write(s)


patch('texts.mjs', [
    ("const s = (text, photo, style = M) => ({ text, photo, style })",
     "const s = (text, photo, style = M, aside = '') => ({ text, photo, style, aside }) // aside: Demian's small green line in brackets"),
    # Familie
    ("      return { hook, slides: [s(hook, 'payoff', UP)] }\n    },\n  },\n]\n\n// ---------------------------------------------------------------- Business",
     """      return { hook, slides: [s(hook, 'payoff', UP)] }
    },
  },
  {
    // @highticket.demian: "👦🏼: „Mama, ich bin in 10 Jahren Millionär!“" -> "Werde es sogar schon früher..." (15.7k views, 206 comments)
    id: 'mama-versprechen',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, ['👦🏼: „Mama, irgendwann musst\\ndu nie wieder arbeiten!“', '👦🏼: „Mama, ich kauf dir\\nirgendwann dein Traumhaus!“', '👦🏼: „Mama, du musst dir\\nbald keine Sorgen mehr machen!“'])
      return { hook, slides: [s(hook, 'start', M), s(pick(r, ['Werde es sogar\\nschon früher schaffen...🤫', 'Bin auf dem Weg...🤫', 'Fast geschafft...🤫']), 'payoff', MID, pick(r, ['(Plan steht.)', '(Nächstes Jahr)', '(Versprochen.)']))] }
    },
  },
  {
    id: 'eltern-stolz',
    kind: 'foto-video',
    build: (r) => {
      const hook = pick(r, ['Mach deine Eltern stolz,\\ndeine Feinde neidisch,\\ndeine Freunde erfolgreich\\nund deine Familie glücklich.', 'Wird Zeit, locked in zu gehen\\nund Mama und Papa\\nin Rente zu schicken.'])
      return { hook, slides: [s(hook, 'payoff', UP)] }
    },
  },
]

// ---------------------------------------------------------------- Business"""),
    # Business
    ("// ---------------------------------------------------------------- Realtalk\nconst realtalk = [",
     """business.push(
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
      const hook = pick(r, ['Was in meinem Kopf\\nspielt, wenn ich in der\\nSchule sitze', 'Woran ich denke,\\nwenn mein Chef\\nmich anschreit', 'Was ich sehe, wenn\\njemand sagt, es ist\\nunrealistisch'])
      return { hook, slides: [s(hook, 'start', MID), s(pick(r, ['Das hier.', 'Genau das.', 'Nur das.']), 'life', TOP)] }
    },
  },
)

// ---------------------------------------------------------------- Realtalk
const realtalk = ["""),
    # Realtalk
    ("// ---------------------------------------------------------------- Deep",
     """realtalk.push(
  {
    // @highticket.demian: "„Du bist jung.“ „Genieß die Jugend bro“ „Komm heute saufen!“" (10.3k views)
    id: 'freunde-stimmen',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, ['„Du bist jung.“\\n\\n„Genieß die Jugend bro“\\n\\n„Komm heute feiern!“', '„Feierabend, komm Bro“\\n\\n„Komm Club, lass feiern“\\n\\n„Heute Abend zocken?“', '„Geh studieren.“\\n\\n„Geh auf Nummer sicher.“\\n\\n„Bleib realistisch.“'])
      return { hook, slides: [s(hook, 'life', MID), s(pick(r, ['Ich: am Laptop.', 'Ich:', 'Ich: weitermachen.']), 'start', TOP, pick(r, ['(Jeden Abend.)', '(Seit 2 Jahren.)', '(Noch.)']))] }
    },
  },
  {
    id: 'traumjob',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, ['„Was ist dein Traumjob?“', '🗣️: what\\'s your dream job?', '„Und was willst du\\nspäter mal werden?“'])
      return { hook, slides: [s(hook, 'start', MID), s(pick(r, ['Kein Job.', 'Frei.', 'Mein eigener Chef.']), 'life', { size: 'l', y: 0.3 })] }
    },
  },
  {
    id: 'clown',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, ['„Ich bin noch zu jung“🤡', '„Ich starte morgen“🤡', '„Ich hab keine Zeit“🤡'])
      return { hook, slides: [s(hook, 'life', MID), s(pick(r, ['Jeder hat mal\\nangefangen.', 'Morgen sagst du\\ndas Gleiche.', 'Du hast Zeit für TikTok.']), 'start', MID)] }
    },
  },
  {
    // "Du hast 2020 Krypto verpasst." -> warm: speaks to people who already want to start something
    id: 'verpasst',
    kind: 'slideshow',
    build: (r) => {
      const hook = pick(r, ['Du hast 2017\\nDropshipping verpasst...', 'Du hast 2020\\nKrypto verpasst...', 'Du hast 2021\\nNFTs verpasst...'])
      return { hook, slides: [s(hook, 'start', MID), s('Aber das hier fängt\\ngerade erst an.', 'life', MID)] }
    },
  },
)

// ---------------------------------------------------------------- Deep"""),
    # Deep: Demian quotes + quote reveal
    ("  ['Disziplin ist,\\nwenn du es machst,\\nobwohl keiner zuschaut.', L],\n]",
     """  ['Disziplin ist,\\nwenn du es machst,\\nobwohl keiner zuschaut.', L],
  // @highticket.demian's quotes (his most frequent format, 51 posts)
  ['Dein Umfeld entscheidet\\nüber deine Zukunft.', MID],
  ['Niemand interessiert sich\\nfür deinen Anfang,\\nalle interessieren sich\\nfür deine Ergebnisse.', UP],
  ['Du musst nicht schneller sein\\nals alle anderen,\\ndu musst nur länger durchhalten.', UP],
  ['Fall 4 Mal runter,\\nsteh 5 Mal auf.', L],
  ['Lieber scheitere ich mit 20,\\nals mit 40 zu bereuen,\\nes nicht versucht zu haben.', UP],
  ['Die meisten werden dich\\nerst bemerken, wenn du\\netwas erreicht hast.', MID],
  ['Freiheit\\nist das Ziel.', COL],
]"""),
    ("const deep = [",
     """const REMINDERS = ['Dieses Zitat musste ich\\nzweimal lesen:', 'Kleine Erinnerung:', 'Tägliche Erinnerung...', 'Lies das nochmal:']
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
  },"""),
    # warm CTAs with Demian's wording, warm formats
    ("  warm: [\n",
     """  warm: [
    'Schreib „GO“ und ich zeige dir,\\nwie du starten kannst.',
    'Kommentiere „Wie“\\nund ich zeige es dir!',
    'Kommentiere „Start“\\nund ich zeige dir, wie es geht.',
    'Schreib „SKILL“ in die Kommentare\\nund ich helfe dir zu starten.',
    'Schreib mir „GO“ als DM,\\nwenn du eine Anleitung brauchst.',
"""),
    ("const WARM_FORMATS = new Set(['countdown', 'zwei-optionen', 'frage-antwort', 'gedanken'])",
     "const WARM_FORMATS = new Set(['countdown', 'zwei-optionen', 'frage-antwort', 'gedanken', 'verpasst'])"),
    ("    deep: ['Speicher dir das\\nfür später.',",
     "    deep: ['Schreib\\'s in die Kommentare...', 'Speicher dir das\\nfür später.',"),
])

patch('server.mjs', [
    ("{ faces: faces[i], crop, cta: last ? text.cta : '' })",
     "{ faces: faces[i], crop, cta: last ? text.cta : '', aside: sl.aside })"),
    ("slides.push({ url: `/out/${id}/${name}`, text: sl.text, cta:",
     "slides.push({ url: `/out/${id}/${name}`, text: sl.text, aside: sl.aside, cta:"),
])
print('patched')
