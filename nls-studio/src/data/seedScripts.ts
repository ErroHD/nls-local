import type { Script } from "@/lib/types"

/** Starting templates. Built from Benya's Lehrplan (calls 3 and 4), his "SKILL" opener and
 *  the qualification note, plus a general setting playbook rewritten for the NLS process:
 *  setters never name prices, Benya takes the call. Everything is editable in the app;
 *  Benya's own Google-Doc scripts should replace these once they are pasted in. */
type Seed = Omit<Script, "id">

const s = (category: Script["category"], title: string, body: string): Omit<Seed, "sort"> => ({ category, title, body })

const list: Omit<Seed, "sort">[] = [
  s("opener", "Kommentar „SKILL“", "Hey 🙌 hab deinen Kommentar unterm Video gesehen ; ) Was hat dich dazu gebracht Online Geld verdienen zu wollen ?"),
  s("opener", "Like anschreiben (Entwurf nach Lehrplan)", "Hey {NAME}, danke dir fürs Liken 🙏\n\nInteressierst du dich auch dafür, online Geld zu verdienen? Was wäre dein Grund dafür?"),
  s("opener", "Hat selbst „SKILL“ geschrieben", "Hey, freut mich, dass du dich meldest 👋\n\nKurz damit ich dir nichts Allgemeines schicke: wo stehst du gerade, Schule, Ausbildung, Job oder gerade nichts davon?"),
  s("opener", "Knapp", "Hey! Hast du kurz Zeit für ein paar Fragen, damit ich sehen kann, ob das für dich überhaupt Sinn macht?"),

  s("qualifizieren", "Wo stehst du gerade?", "Wo stehst du gerade beruflich, Schule, Ausbildung, Job oder gerade nichts davon?"),
  s("qualifizieren", "Warum jetzt?", "Und warum gerade jetzt, was soll sich bei dir verändern?"),
  s("qualifizieren", "Wie viel Zeit?", "Wie viele Stunden am Tag könntest du realistisch reinstecken?"),
  s("qualifizieren", "Alter klären", "Darf ich kurz fragen, wie alt du bist? Hat einen Grund: wir arbeiten nur mit Volljährigen oder mit Zustimmung der Eltern."),
  s("qualifizieren", "Startkapital (nur bei Schülern)", "Kurz vorab, damit wir uns beide Zeit sparen: das Ganze ist eine Investition in dich, kein Nebenjob mit Gehalt. Hättest du aktuell etwas Startkapital zur Verfügung oder eher nicht?"),

  s("termin", "Zwei Uhrzeiten anbieten", "Passt soweit alles 👌\n\nDann machen wir einen kurzen Call mit Benya, 15–20 Minuten. Da schaut ihr konkret auf deine Situation und er sagt dir ehrlich, ob und wie das bei dir funktioniert.\n\nWann passt es dir besser, heute Abend 19 Uhr oder morgen 17 Uhr?"),
  s("termin", "Termin fixieren", "Top, dann {TAG} um {UHRZEIT} 🤝\n\nSchick mir bitte kurz deine E-Mail und Handynummer, dann trag ich dich ein. Und sei bitte an einem ruhigen Ort mit gutem Empfang."),

  s("erinnerung", "Am Vortag", "Hey {NAME}, kurze Erinnerung: dein Call mit Benya ist {TAG} um {UHRZEIT}. Passt das noch bei dir? Kurz „ja“ reicht 👍"),
  s("erinnerung", "Eine Stunde vorher", "In einer Stunde ist dein Call mit Benya ✅ Falls was dazwischenkommt, sag einfach kurz Bescheid."),
  s("erinnerung", "Nicht erreicht", "Benya hat dich gerade nicht erreicht. Wollen wir direkt einen neuen Termin machen, heute später oder morgen?"),

  s("einwand", "Was kostet das?", "Das hängt davon ab, was bei dir Sinn macht, genau dafür ist der Call da. Benya klärt das mit dir ganz offen, ohne Kleingedrucktes."),
  s("einwand", "Ist das seriös?", "Verstehe die Frage, es wird viel Mist erzählt in dem Bereich. Deswegen: der Call ist kostenlos und unverbindlich, du verpflichtest dich zu nichts. Wenn es nicht passt, sagt er dir das selbst."),
  s("einwand", "Kein Geld gerade", "Alles gut, dann ist es einfach noch nicht der richtige Zeitpunkt, das ist kein Problem. Meld dich, wenn sich das ändert."),
  s("einwand", "Muss ich mir überlegen", "Klar. Damit du nicht ins Blaue überlegst: der Call dauert 20 Minuten und danach weißt du, ob es überhaupt was für dich ist. Was hältst du von {TAG} um {UHRZEIT}?"),
  s("einwand", "Wie viel verdient man?", "Da sag ich dir bewusst keine Fantasiezahl. Das hängt komplett an deinem Einsatz. Im Call zeigt Benya dir realistisch, was möglich ist und was dafür nötig ist."),
  s("einwand", "Schick mir Infos", "Mach ich lieber im Call, dann kann Benya dir gezielt sagen, was bei deiner Situation Sinn macht, statt dir ein Standard-PDF zu schicken. 15 Minuten, {TAG} um {UHRZEIT}?"),

  s("absage", "Passt gerade nicht", "Danke für deine Offenheit 🙏 Ganz ehrlich: ich glaube, aktuell passt es bei dir noch nicht.\n\nIch will dir nichts verkaufen, was dir gerade nicht hilft. Meld dich gern, wenn sich das ändert."),
  s("absage", "Unter 18", "Danke dir! Für die Zusammenarbeit müsstest du volljährig sein oder deine Eltern müssten ausdrücklich zustimmen. Sprich das gerne mal an, dann können wir danach reden 👍"),
  s("absage", "Meint es nicht ernst", "Danke dir für die ehrlichen Antworten 🙏 Ich glaube, im Moment ist das nicht das Richtige für dich, und das ist völlig okay. Alles Gute dir!"),

  s("followup", "Tag 2", "Hey, hast du meine Nachricht gesehen? 👀"),
  s("followup", "Tag 4", "Kurze Frage: ist das Thema aktuell noch relevant für dich oder eher gerade nicht? Beides völlig ok, dann weiß ich Bescheid."),
  s("followup", "Tag 8 (letzte)", "Ich lass dich in Ruhe 🙌 Falls du irgendwann starten willst, schreib einfach."),

  s("weiterleiten", "Dem Lead Bescheid geben", "Perfekt, ich hab dich bei Benya eingetragen ✅ Er meldet sich zum Termin bei dir. Bis dahin, und meld dich, falls was ist!"),
]

export const SEED_SCRIPTS: Seed[] = list.map((x, i) => ({ ...x, sort: (i + 1) * 10 }))
