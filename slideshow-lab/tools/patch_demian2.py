import io, os
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'texts.mjs')
s = io.open(p, encoding='utf-8').read()
if "id: 'mama-versprechen'" not in s:
    anchor = '// ---------------------------------------------------------------- Business'
    block = r"""familie.push(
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

"""
    i = s.index(anchor)
    s = s[:i] + block + s[i:]
    io.open(p, 'w', encoding='utf-8').write(s)
print('ok')
