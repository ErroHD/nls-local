# Erik 2026-12-05: "Du musst extrem viel Variation reinbringen ... sonst wird jedes Video gleich sein."
# Writes "varianten" into every template: alternative texts (never the original 1:1, Erik's rule 8: minimal or more
# changed, same meaning, same sound). One entry per variant; for templates with several slides/captions a list with
# one text per slide (a dict {"text", "sub"} when the slide has a sub line). remix.mjs picks a variant not used lately.
# Run: python3 vorlagen/varianten.py  (from the package folder)
import json, pathlib

V = {
 '01-bro-business': [
  ['Mit den Jungs feiern gehen.', 'Mit den Jungs Business-maxxen.'],
  ['Mit Freunden Party machen.', 'Mit Freunden ein Business aufbauen.'],
  ['Mit dem besten Freund feiern.', 'Mit dem besten Freund Business-maxxen.'],
  ['Wochenende mit den Jungs feiern.', 'Montag mit den Jungs Business-maxxen.'],
 ],
 '02-mama-millionaer': [
  ['😊: „Mama, ich bin in 10 Jahren Millionär!“', 'Werde es wohl schon früher…', 'Erste Rolex mit 18'],
  ['😊: „Mama, mit 30 bin ich Millionär!“', 'Sieht aus, als wird es früher…', 'Erste Rolex mit 18'],
  ['😊: „Mama, ich werde mal Millionär!“', 'Bin schon auf dem Weg…', 'Erste Rolex mit 18'],
  ['😊: „Mama, ich bin in 10 Jahren Millionär!“', 'Dauert wohl doch nicht so lange…', 'Rolex mit 18 war erst der Anfang'],
  ['😊: „Mama, irgendwann bin ich Millionär!“', 'Irgendwann kommt früher als gedacht…', 'Erste Rolex mit 18'],
 ],
 '03-erste-male': [
  ['„Erstes Date“', '„Erste Freundin“', '„Erste Rolex mit 18“'],
  ['„Erster Kuss“', '„Erstes Date“', '„Erste Rolex mit 18“'],
  ['„Erster Urlaub allein“', '„Erste Freundin“', '„Erste Rolex mit 18“'],
  ['„Erster Kuss“', '„Erstes Dinner zu zweit“', '„Erste Rolex mit 18“'],
 ],
 '05-phobie': [
  ['Hab meinen Freunden erzählt, dass ich eine Phobie habe', '🗣️: „Angst vor Höhe oder was?“', 'Peniaphobie:\ndie Angst, arm zu sein.'],
  ['Ich habe eine Phobie, sag ich zu meinen Kollegen', '🗣️: „Vor Spinnen oder was?“', 'Peniaphobie:\ndie Angst, arm zu sein.'],
  ['Ich hab ihnen gesagt, ich habe eine Phobie', '🗣️: „Angst vor Clowns oder was?“', 'Peniaphobie:\ndie Angst, arm zu sein.'],
  ['Hab erzählt, dass ich eine Phobie habe', '🗣️: „Angst im Dunkeln oder was?“', 'Peniaphobie:\ndie Angst, kein Geld zu haben.'],
 ],
 '06-haerter': [
  'Ein Business aufbauen ist hart.\nDein Leben lang nach Urlaub fragen ist härter.',
  'Selbstständig sein ist hart.\n40 Jahre lang deinen Chef um Urlaub bitten ist härter.',
  'Ein Business starten ist schwer.\nBis zur Rente für Urlaub betteln ist schwerer.',
  'Ein eigenes Business ist hart.\n40 Jahre für einen fremden Traum arbeiten ist härter.',
  'Business aufbauen ist hart.\nJedes Jahr deinen Chef nach Urlaub fragen ist härter.',
 ],
 '07-angst-liste': [
  'Drei Dinge, die mir Angst machen:\n\n1. kein Geld\n2. kein Geld\n3. kein Geld',
  'Meine drei größten Ängste:\n\n1. pleite sein\n2. pleite sein\n3. pleite sein',
  'Drei Dinge, vor denen ich Angst habe:\n\n1. 9to5\n2. 9to5\n3. 9to5',
  'Top 3 Ängste:\n\n1. kein Geld\n2. kein Geld\n3. Montag',
 ],
 '08-business-ideen': [
  ['Business-Ideen für 2026, die wirklich klappen:', '❌Trading', '❌Dropshipping', '✅High-Ticket Sales'],
  ['Online-Business 2026, was wirklich funktioniert:', '❌Crypto', '❌Dropshipping', '✅High-Ticket Sales'],
  ['Was 2026 wirklich Geld bringt:', '❌Trading', '❌Print on Demand', '✅High-Ticket Sales'],
  ['Business-Ideen 2026, ehrlich bewertet:', '❌Dropshipping', '❌Trading', '✅High-Ticket Sales'],
 ],
 '09-video-bro': [
  'Wenn dir das jemand geschickt hat, will er dich erfolgreich sehen',
  'Wenn dein bester Freund dir das schickt, will er dich erfolgreich sehen',
  'Wer dir das schickt, will dich erfolgreich sehen',
  'Wenn dir das dein Kumpel geschickt hat, glaubt er an dich',
 ],
 '10-video-umsatz': [
  '„Was ist dein Lieblingssatz?“',
  '„Was ist dein Lieblingswort?“',
  '„Was hörst du am liebsten?“',
  '„Welcher Satz macht dich glücklich?“',
 ],
 '11-rolex-reinzeigen': [
  ['-morgens 5 Uhr aufstehen\n\n-9to5 arbeiten\n\n-30 Urlaubstage\n\n-2-3k netto/Monat', {'text': 'Spaß, während ihr arbeitet, kaufe ich mir eine Rolex ;)', 'sub': '(Hat mich 6 High-Ticket Sales gekostet)'}],
  ['-5 Uhr Wecker\n\n-9to5 im Büro\n\n-30 Tage Urlaub\n\n-2-3k netto/Monat', {'text': 'Späßchen, ich kaufe mir gerade eine Rolex ;)', 'sub': '(Waren 6 High-Ticket Sales)'}],
  ['-früh aufstehen\n\n-9to5 arbeiten\n\n-30 Urlaubstage im Jahr\n\n-2-3k netto/Monat', {'text': 'Kleiner Spaß, während ihr arbeitet, hole ich mir eine Rolex ;)', 'sub': '(Hat mich 6 High-Ticket Sales gekostet)'}],
  ['-um 5 raus\n\n-9to5 schuften\n\n-30 Urlaubstage\n\n-2-3k netto/Monat', {'text': 'Nur Spaß, während ihr arbeitet, kaufe ich mir eine Rolex ;)', 'sub': '(6 High-Ticket Sales)'}],
 ],
 '12-besteuert': [
  '„Besteuert die Reichen“\nÜbersetzt:\n„Ich bin arm und neidisch“',
  '„Reiche sollen mehr zahlen“\nÜbersetzt:\n„Ich bin neidisch“',
  '„Die Reichen haben nur Glück“\nÜbersetzt:\n„Ich hab nie angefangen“',
  '„Geld macht nicht glücklich“\nÜbersetzt:\n„Ich hab keins“',
 ],
 '13-unrealistisch': [
  'Wenn es andere schaffen, ist es nicht unrealistisch...',
  'Wenn andere es haben, ist es möglich...',
  'Es ist nicht unrealistisch, wenn es schon andere geschafft haben...',
  'Unrealistisch ist nur, was noch keiner geschafft hat...',
 ],
 '14-nicht-traurig': [
  'Du bist nicht traurig, du machst einfach nur zu wenig Geld',
  'Du bist nicht depressiv, du verdienst nur zu wenig',
  'Du bist nicht traurig, dein Kontostand ist es',
  'Du bist nicht unglücklich, du hast nur zu wenig Geld',
 ],
 '15-trip': [
  '„Ey wie teuer war der Trip?“\n\nKeine Ahnung, vielleicht 2-3 High-Ticket Sales.',
  '„Was hat der Urlaub gekostet?“\n\nWeiß nicht, so 2 High-Ticket Sales.',
  '„Wie viel hast du für die Reise bezahlt?“\n\nKeine Ahnung, 2-3 High-Ticket Sales vielleicht.',
  '„Wie teuer war Dubai?“\n\nKeine Ahnung, vielleicht 3 High-Ticket Sales.',
 ],
 '16-traumauto': [
  'Noch nie jemanden gesehen, der nach 3 Jahren 9to5 sein Traumauto fährt...',
  'Kenne keinen, der nach 3 Jahren 9to5 sein Traumauto hat...',
  'Zeig mir einen, der nach 3 Jahren 9to5 sein Traumauto fährt...',
  'Nach 3 Jahren 9to5 fährt noch keiner sein Traumauto...',
 ],
 '17-story-70': [
  ['„Ich will nicht bis 70 arbeiten..“', 'Also habe ich online was gestartet', 'Neue Leute kennengelernt', 'Gelernt, etwas Eigenes aufzubauen', 'Jetzt lebe ich frei.'],
  ['„Ich will nicht arbeiten, bis ich 70 bin..“', 'Also hab ich online angefangen', 'Die richtigen Menschen getroffen', 'Etwas Eigenes aufgebaut', 'Jetzt lebe ich in Freiheit.'],
  ['„Bis 70 arbeiten? Nein danke..“', 'Also habe ich online etwas gestartet', 'Neue Menschen kennengelernt', 'Lerne, mir etwas aufzubauen', 'Heute bin ich frei.'],
 ],
 '18-realitaet': [
  'Was heute Realität ist, war früher ein Traum',
  'Was heute normal ist, war früher nur ein Traum',
  'Heute Realität, früher nur ein Traum',
  'Was ich heute lebe, war früher nur ein Traum',
 ],
 '19-bros': [
  'Mit deinen Freunden reich werden > alleine',
  'Mit den Jungs reich werden > alleine',
  'Zusammen reich werden > alleine',
  'Mit deinen besten Freunden erfolgreich werden > alleine',
 ],
 '20-business-skill': [
  ['„Lass mal ein Business starten“', {'text': 'Trading❌', 'sub': 'Die meisten verlieren Geld, bevor sie es verstehen.'}, {'text': 'Dropshipping❌', 'sub': 'Werbekosten, Retouren und am Ende kein Gewinn.'}, 'Und dann gibt es High-Ticket Sales...'],
  ['„Wir sollten ein Business starten“', {'text': 'Crypto❌', 'sub': 'Hoch, runter und am Ende ist das Geld weg.'}, {'text': 'Dropshipping❌', 'sub': 'Werbekosten, Retouren und trotzdem nichts übrig.'}, 'Und dann gibt es High-Ticket Sales...'],
  ['„Komm, wir starten ein Business“', {'text': 'Trading❌', 'sub': 'Die meisten verlieren mehr, als sie verdienen.'}, {'text': 'Dropshipping❌', 'sub': 'Viel Arbeit, wenig Gewinn.'}, 'Und dann gibt es High-Ticket Sales...'],
 ],
 '21-waehrend-sie-schlafen': [
  ['Arbeite, während sie schlafen, damit du später leben kannst, während sie arbeiten.'],
  ['Arbeite, wenn sie schlafen. Leb später, wenn sie arbeiten.'],
  ['Arbeite heute, während sie schlafen, damit du eines Tages lebst, während sie arbeiten.'],
  ['Während sie schlafen, arbeitest du. Bald lebst du, während sie arbeiten.'],
 ],
 '22-zwei-bros': [
  'Es gibt keine stärkere Kombination als zwei Freunde mit Business Mindset.',
  'Nichts ist stärker als zwei Freunde mit einem Business Mindset.',
  'Die stärkste Kombination: zwei Freunde mit Business Mindset.',
  'Zwei Freunde mit Business Mindset sind nicht zu stoppen.',
 ],
 '23-alle-reposten': [
  'Alle reposten Luxus Lifestyle, aber 99% von euch tun nichts dafür.',
  'Jeder liked Luxus Lifestyle, aber 99% tun nichts, um ihn zu erreichen.',
  'Alle wollen den Luxus Lifestyle, aber 99% von euch tun nichts dafür.',
  'Alle speichern Luxus-Videos, aber 99% fangen nie an.',
 ],
 '24-traeume': [
  'Lass dir nicht von jemandem mit 9to5 Job deine Träume zerstören…',
  'Lass dir bitte nicht von jemandem, der seinen Job hasst, deine Träume zerstören…',
  'Hör nicht auf jemanden, der seit 20 Jahren 9to5 arbeitet, wenn es um deine Träume geht…',
  'Lass dir deine Träume nicht von jemandem mit 9to5 Job ausreden…',
 ],
 '25-drei-monate': [
  ['Kumpel: Lass mal mit High-Ticket Sales anfangen', '3 Monate später...📈'],
  ['„Lass uns mit High-Ticket Sales anfangen“', '3 Monate später...📈'],
  ['Mein Freund: Lass mal High-Ticket Sales lernen', '3 Monate später...📈'],
  ['„Komm, wir starten mit High-Ticket Sales“', 'Ein paar Monate später...📈'],
 ],
 '26-frei-sein': [
  '9to5 oder frei sein?',
  'Büro oder Freiheit?',
  '9to5 oder frei leben?',
  'Chef oder frei sein?',
 ],
 '27-hoer-lieber-auf': [
  ['„Hör lieber auf“', '„Bleib lieber im Job“', '„Gib auf“', '„Du schaffst das nicht“'],
  ['„Lass es lieber“', '„Bleib im Job“', '„Gib auf“', '„Du wirst es nicht schaffen“'],
  ['„Hör auf damit“', '„Such dir lieber was Sicheres“', '„Das bringt nichts“', '„Du schaffst das nie“'],
 ],
 '28-sorry-mama': [
  'Sorry Mama, aber ich nehme lieber 100k Monate mit 18 als einen 9to5, der mir zeigt, dass ich durchschnittlich bleibe.',
  'Sorry Mama, ich will lieber 100k Monate mit 18 als einen 9to5, der mir bestätigt, dass ich durchschnittlich werde.',
  'Sorry Mama, aber 100k Monate mit 18 sind mir lieber als ein 9to5, der mich durchschnittlich macht.',
 ],
 '29-insolvent': [
  '„Lieber sozial inkompetent als privat insolvent“',
  '„Lieber keine Freizeit als kein Geld“',
  '„Lieber jetzt verzichten als später pleite“',
  '„Lieber unsozial als insolvent“',
 ],
 '30-risiko': [
  'Ein Risiko, und das könntest du sein',
  'Ein Schritt, und das könntest du sein',
  'Eine Entscheidung, und das könntest du sein',
  'Ein Risiko eingehen, und das könntest du sein',
 ],
 '31-dein-schwer': [
  'Reich werden ist schwer. Arm bleiben auch. Such dir dein „schwer“ aus.',
  'Erfolg ist schwer. Pleite sein auch. Such dir dein „schwer“ aus.',
  'Business ist schwer. 9to5 auch. Such dir dein „schwer“ aus.',
  'Reich werden ist hart. Arm bleiben auch. Wähl dein „hart“.',
 ],
 '32-ohne-vollzeitjob': [
  'Leben ohne Vollzeitjob btw.',
  'Leben ohne 9to5 btw.',
  'So sieht Leben ohne Vollzeitjob aus btw.',
  'Dienstag ohne Vollzeitjob btw.',
 ],
 '33-zu-riskant': [
  ['Hast recht, Selbstständigkeit ist zu riskant, lass lieber 50 Jahre in einem Job sitzen, den wir hassen ;)'],
  ['Stimmt, Business ist zu riskant, lass lieber 40 Jahre einen Job machen, den wir hassen ;)'],
  ['Hast recht, selbstständig ist zu unsicher. Lieber bis zur Rente in einem Job, den wir hassen ;)'],
 ],
 '34-milliardaer': [
  ['Vergiss nicht, der durchschnittliche Milliardär ist nicht 25, sondern 67', 'Aber wer will schon durchschnittlich sein.'],
  ['Der durchschnittliche Milliardär ist nicht 25, sondern 67', 'Aber wer will schon Durchschnitt sein.'],
  ['Nicht vergessen: der durchschnittliche Milliardär ist 67, nicht 25', 'Aber wer will schon durchschnittlich sein.'],
 ],
 '35-einen-von-diesen': [
  ['„Bleib im Job.“\n„Geh auf Nummer sicher.“\n„Business ist zu riskant.“\n„Bleib realistisch.“', '„Sorry, ich kann mir das nicht mehr anhören. Ich brauche einen von diesen.“'],
  ['„Bleib realistisch.“\n„Such dir was Sicheres.“\n„Das ist zu riskant.“\n„Bleib im Job.“', '„Sorry, ich brauche einen von diesen.“'],
  ['„Geh auf Nummer sicher.“\n„Bleib im Job.“\n„Business ist nichts für dich.“', '„Sorry, kann ich mir nicht anhören. Ich will einen von diesen.“'],
 ],
 '36-horrorfilme': [
  ['Top 3 Horrorfilme (2026):\n-9to5 Job😓\n-30 Urlaubstage😓\n-bis zur Rente💀'],
  ['Meine Top 3 Horrorfilme:\n-Montag 6 Uhr😓\n-30 Urlaubstage😓\n-Rente mit 67💀'],
  ['Top 3 Horrorfilme:\n-9to5😓\n-Chef fragt nach Überstunden😓\n-bis 67 arbeiten💀'],
  ['Die gruseligsten Filme 2026:\n-9to5 Job😓\n-Urlaubsantrag abgelehnt😓\n-bis zur Rente💀'],
 ],
 '37-kein-looser': [
  ['Leben ist hart, aber wenigstens bin ich kein Loser…'],
  ['Hartes Leben, aber wenigstens kein Loser…'],
  ['Mein Leben ist schwer, aber wenigstens bin ich kein Loser…'],
  ['Leben hart, aber immerhin kein Loser…'],
 ],
 '38-stuck-im-9to5': [
  ['2023\nBroke.\n4-stellig im Minus.\nStuck im 9to5.', '3 Jahre später 1 Mio Umsatz.'],
  ['2023\nPleite.\nIm Minus.\nGefangen im 9to5.', '3 Jahre später: 1 Mio Umsatz.'],
  ['2023\nBroke.\nDispo voll.\nStuck im 9to5.', 'Heute 1 Mio Umsatz.'],
 ],
}

here = pathlib.Path(__file__).parent
for f in sorted(here.glob('*.json')):
    v = json.loads(f.read_text())
    var = V.get(v['name'])
    if not var:
        print('ohne Varianten:', v['name'])
        continue
    n = len(v.get('slides') or v.get('captions') or [None])
    if (v.get('slides') or v.get('captions')) and n == 1: var = [[x] if isinstance(x, str) else x for x in var]
    for x in var:
        assert (isinstance(x, str) and not (v.get('slides') or v.get('captions'))) or (isinstance(x, list) and len(x) == n), (v['name'], x)
    v['varianten'] = var
    f.write_text(json.dumps(v, ensure_ascii=False, indent=1) + '\n')
print('ok', len(V))
