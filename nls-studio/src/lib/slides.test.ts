import { describe, expect, test } from "vitest"
import { lintViral, parseSlideshows, slideLines } from "./slides"

// Benya's reference [S1] as the viral prompt asks the AI to write it
const S1 = `Video 1 (viral)
1. 🚨 Die Top 4 Business Modelle für 2026: 🚨
2. Platz 4: Trading
.
❌ hohes Startkapital
❌ zu viel Risiko
❌ sehr zeitaufwendig
3. Platz 3: Affiliate Marketing
.
❌ geringer Verdienst
❌ zu viel Zeitaufwand
✅ wenig Startkapital
4. Platz 2: Dropshipping
❌ viel Startkapital
❌ hohe Konkurrenz
❌ Kontakte und Skill notwendig
✅ wenig Risiko
5. Platz 1: PDF-Reading 🏆
.
✅ minimaler Zeitaufwand
✅ hohes Einkommen
✅ ohne Startkapital
✅ keine Vorerfahrung
Caption: Welcher Platz überrascht dich? Schreib mir Skill per DM #business #geld #2026

**Video 2 (viral)**
1. „Warum arbeitest du so viel, du bist noch so jung?“
2. Falsch gedacht.
3. Damit Mama nie wieder auf Preise schauen muss.
Caption: Für sie. #mama #ziele #fyp`

describe("parseSlideshows: multi-line viral slides", () => {
  const shows = parseSlideshows(S1)
  test("two shows, five and three slides", () => {
    expect(shows.map((s) => [s.n, s.kind, s.slides.length])).toEqual([
      [1, "viral", 5],
      [2, "viral", 3],
    ])
  })
  test("bullets stay on their slide, '.' is the empty line", () => {
    expect(shows[0].slides[1]).toBe("Platz 4: Trading\n\n❌ hohes Startkapital\n❌ zu viel Risiko\n❌ sehr zeitaufwendig")
    expect(shows[0].slides[4].split("\n")).toHaveLength(6)
  })
  test("caption keeps its hashtags, the hook keeps its emoji", () => {
    expect(shows[0].caption).toBe("Welcher Platz überrascht dich? Schreib mir Skill per DM #business #geld #2026")
    expect(shows[0].slides[0]).toBe("🚨 Die Top 4 Business Modelle für 2026: 🚨")
  })
  test("old one-line format still parses", () => {
    const old = parseSlideshows("Video 1 (deep)\n1. Erste Zeile\n2. Zweite Zeile\n3. Dritte\nCaption: Text\n#a #b #c")
    expect(old[0].slides).toEqual(["Erste Zeile", "Zweite Zeile", "Dritte"])
    expect(old[0].caption).toBe("Text #a #b #c")
  })
})

describe("slideLines", () => {
  test("a title directly followed by bullets gets the empty line", () => {
    expect(slideLines("Platz 2: Dropshipping\n❌ viel Startkapital")).toEqual(["Platz 2: Dropshipping", "", "❌ viel Startkapital"])
  })
  test("no doubled empty line when it is already there", () => {
    expect(slideLines("Platz 4: Trading\n\n❌ a")).toEqual(["Platz 4: Trading", "", "❌ a"])
  })
})

describe("lintViral", () => {
  const shows = parseSlideshows(S1)
  test("the reference passes", () => expect(lintViral(shows[0].slides)).toEqual([]))
  test("the twist passes", () => expect(lintViral(shows[1].slides)).toEqual([]))
  test("a CTA slide, a missing trophy and a long slide are named", () => {
    const hints = lintViral(["🚨 Die Top 3 Nebenjobs für 2027: 🚨", "Platz 1: Sales\n✅ a", "Schreib mir eine DM mit Skill und ich sende dir meine kostenlose Anleitung heute noch zu bitte"])
    expect(hints.join(" | ")).toMatch(/🏆/)
    expect(hints.join(" | ")).toMatch(/Call to Action/)
    expect(hints.join(" | ")).toMatch(/Wörter/)
  })
})
