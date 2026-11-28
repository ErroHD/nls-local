import type { Lead, ScriptCategory, Stage } from "./types"
import { daysSince } from "@/components/ui"

/** Days after the last contact before the next follow-up is due (1st, 2nd, 3rd). */
const FOLLOWUP_GAP = [2, 2, 4]

export function followupDue(l: Lead): boolean {
  if (l.stage !== "angeschrieben" && l.stage !== "gespraech") return false
  if (l.followups >= 3) return false
  return daysSince(l.last_contact) >= FOLLOWUP_GAP[l.followups]
}

export function blockedByAge(l: Lead): boolean {
  return l.age === "u18_ohne"
}

export type NextStep = {
  title: string
  text: string
  categories: ScriptCategory[]
  urgent: boolean
}

export function nextStep(l: Lead): NextStep {
  if (blockedByAge(l) && l.stage !== "abgesagt")
    return {
      title: "Erst die Eltern fragen lassen",
      text: "Unter 18 und ohne Zustimmung der Eltern: kein Termin, nicht weiterleiten. Freundlich erklären und abwarten.",
      categories: ["absage"],
      urgent: false,
    }
  switch (l.stage) {
    case "neu":
      return { title: "Erste Nachricht schicken", text: "Schnell sein: innerhalb von Minuten antworten. Nur eine Frage, keine Textwand.", categories: ["opener"], urgent: true }
    case "angeschrieben":
      if (followupDue(l))
        return {
          title: `Nachfassen (${l.followups + 1} von 3)`,
          text: "Keine Antwort seit ein paar Tagen. Kurz nachfragen, nach dem dritten Mal in Ruhe lassen.",
          categories: ["followup"],
          urgent: true,
        }
      if (l.followups >= 3)
        return { title: "In Ruhe lassen", text: "Drei Mal nachgefasst, keine Antwort. Als abgesagt markieren.", categories: [], urgent: false }
      return { title: "Auf Antwort warten", text: "Sobald er antwortet: „Hat geantwortet“ drücken und qualifizieren.", categories: ["followup"], urgent: false }
    case "gespraech":
      return {
        title: "Qualifizieren",
        text: "Eine Frage pro Nachricht, auf die Antwort eingehen. Alter klären. Wer arbeitet: direkt weiterleiten. Schüler: Kapital abfragen. Keine Preise verhandeln.",
        categories: ["qualifizieren", "einwand"],
        urgent: followupDue(l),
      }
    case "qualifiziert":
      return { title: "Termin setzen", text: "Sofort terminieren: zwei konkrete Uhrzeiten anbieten, dann unten in Calendly eintragen.", categories: ["termin", "einwand"], urgent: true }
    case "termin": {
      const future = l.call_at && new Date(l.call_at).getTime() > Date.now()
      return {
        title: "An Benya schicken",
        text: future
          ? "Termin steht. Jetzt Name, E-Mail, Nummer und Digistore-ID an Benya schicken und den Lead am Vortag erinnern."
          : "Termin steht. Jetzt an Benya schicken.",
        categories: ["weiterleiten", "erinnerung"],
        urgent: true,
      }
    }
    case "weitergeleitet":
      return { title: "Erledigt", text: "Benya hat alles. Bei Bedarf am Vortag erinnern.", categories: ["erinnerung"], urgent: false }
    case "abgesagt":
      return { title: "Abgesagt", text: "Kein weiterer Schritt.", categories: [], urgent: false }
  }
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? ""
}

/** Fills {NAME}, {TAG}, {UHRZEIT}, {NUMMER}. Unknown placeholders stay visible on purpose. */
export function fillTemplate(body: string, l: Lead | null): string {
  if (!l) return body
  const call = l.call_at ? new Date(l.call_at) : null
  const map: Record<string, string> = {
    NAME: firstName(l.name),
    NUMMER: l.phone,
    TAG: call ? call.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" }) : "",
    UHRZEIT: call ? call.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) + " Uhr" : "",
  }
  return body.replace(/\{([A-ZÄÖÜ]+)\}/g, (all, key: string) => map[key] || all)
}

export function missingForBenya(l: Lead): string[] {
  const miss: string[] = []
  if (!l.name.trim()) miss.push("Name")
  if (!l.email.trim()) miss.push("E-Mail")
  if (!l.phone.trim()) miss.push("Nummer")
  if (!l.digistore_id.trim()) miss.push("Digistore-ID")
  return miss
}

/** Benya's WhatsApp format and the call time line live in shared/benya.js (also used by /api). */
export { benyaMessage, callLine } from "../../shared/benya.js"

export function whatsappLink(number: string, text: string): string {
  const digits = number.replace(/[^\d]/g, "").replace(/^00/, "")
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

export const STAGE_TONE: Record<Stage, "accent" | "signal" | "warn" | "ok" | "muted" | "alert"> = {
  neu: "accent",
  angeschrieben: "signal",
  gespraech: "signal",
  qualifiziert: "warn",
  termin: "ok",
  weitergeleitet: "ok",
  abgesagt: "muted",
}
