import { AudioLines, Clapperboard, Flame, Images, Music, Scissors, type LucideIcon } from "lucide-react"
import type { JobFormat } from "./types"

/**
 * Every video format in one place: the Videos page, Heute, the autopilot and the library read from here.
 *
 * Adding a format (the last one added: Erik's Beat-Edits, 2026-12-06, NLS Local only so far):
 * 1. add its id to JobFormat in lib/types.ts (TypeScript then asks for the entry below),
 * 2. widen the format checks in a new supabase/schema-v*.sql (see schema-v12.sql),
 * 3. add the worker branch in worker/worker.mjs processJob (and its combo in claimCombo, lib/unique.mjs),
 * 4. add a base render time in lib/eta.ts.
 */
export type FormatInfo = {
  id: JobFormat
  label: string
  /** One line for the picker. */
  text: string
  icon: LucideIcon
  /** Only exists in 9:16 (TikTok photo posts, viral edits, KI-Story). */
  portraitOnly: boolean
  /** Delivered as a ZIP of images instead of an MP4. */
  zip: boolean
  /** What it does, floating around the phone preview on desktop. */
  chips: string[]
}

export const FORMAT_INFO: Record<JobFormat, FormatInfo> = {
  storytelling: { id: "storytelling", label: "Storytelling", text: "Voiceover über passende Clips, mit Untertiteln, Effekten und Sounds.", icon: Clapperboard, portraitOnly: false, zip: false, chips: ["Voiceover", "Hook in 2 s", "Schnitt alle 2,5 s"] },
  justcut: { id: "justcut", label: "Just Cut", text: "Sprecher-Take, Pausen raus, Untertitel und Grafiken drauf.", icon: Scissors, portraitOnly: false, zip: false, chips: ["Dein Take", "Pausen raus", "Untertitel drauf"] },
  slideshow: { id: "slideshow", label: "Slideshow", text: "Viraler Text auf Fotos: Bilder zum Hochladen in TikTok, kein Video.", icon: Images, portraitOnly: true, zip: true, chips: ["Textbank", "3 bis 9 Slides", "Fotos aus Drive"] },
  viral: { id: "viral", label: "Viral", text: "Ein Satz über schnelle Clips, Schnitt auf dem Drop des Sounds.", icon: Flame, portraitOnly: true, zip: false, chips: ["Schnitt auf dem Drop", "Ein Satz", "Eigene Clips"] },
  edits: { id: "edits", label: "Beat-Edits", text: "Erst spricht er, dann der Beat-Drop: Clips wechseln genau im Takt des Sounds.", icon: Music, portraitOnly: true, zip: false, chips: ["Beat-Drop", "Schnitt im Takt", "Jede Kombi nur 1×"] },
  ki: { id: "ki", label: "KI-Story", text: "Eine Erzählerstimme erzählt deine Geschichte wie eine Doku, darunter Clips von dir, Wort für Wort untertitelt.", icon: AudioLines, portraitOnly: true, zip: false, chips: ["Erzählerstimme", "Doku-Clips", "Wort für Wort"] },
}

/** Picker order. */
export const FORMATS: FormatInfo[] = [FORMAT_INFO.storytelling, FORMAT_INFO.justcut, FORMAT_INFO.slideshow, FORMAT_INFO.viral, FORMAT_INFO.ki, FORMAT_INFO.edits]
export const formatLabel = (f: JobFormat) => FORMAT_INFO[f]?.label ?? f

/** "1 Video", "3 Videos"; a slideshow is a set of images to post, not a video (customer test 2026-11-28). */
export const unitText = (f: JobFormat, n: number) => (f === "slideshow" ? (n === 1 ? "1 Slideshow" : `${n} Slideshows`) : n === 1 ? "1 Video" : `${n} Videos`)
