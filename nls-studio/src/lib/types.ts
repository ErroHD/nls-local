export const STAGES = ["neu", "angeschrieben", "gespraech", "qualifiziert", "termin", "weitergeleitet", "abgesagt"] as const
export type Stage = (typeof STAGES)[number]

export const STAGE_LABEL: Record<Stage, string> = {
  neu: "Neu",
  angeschrieben: "Angeschrieben",
  gespraech: "Im Gespräch",
  qualifiziert: "Qualifiziert",
  termin: "Termin steht",
  weitergeleitet: "Weitergeleitet",
  abgesagt: "Abgesagt",
}

export const SOURCES = ["kommentar", "like", "follower", "dm", "sonstiges"] as const
export type Source = (typeof SOURCES)[number]
export const SOURCE_LABEL: Record<Source, string> = {
  kommentar: "Kommentar",
  like: "Like",
  follower: "Follower",
  dm: "Hat selbst geschrieben",
  sonstiges: "Sonstiges",
}

export const AGES = ["unbekannt", "18plus", "u18_einwilligung", "u18_ohne"] as const
export type Age = (typeof AGES)[number]
export const AGE_LABEL: Record<Age, string> = {
  unbekannt: "Alter unbekannt",
  "18plus": "18 oder älter",
  u18_einwilligung: "Unter 18, Eltern haben zugestimmt",
  u18_ohne: "Unter 18, ohne Zustimmung",
}

export type Lead = {
  id: string
  owner_email: string
  name: string
  handle: string
  source: Source
  account: string
  stage: Stage
  age: Age
  email: string
  phone: string
  digistore_id: string
  notes: string
  followups: number
  last_contact: string | null
  call_at: string | null
  call_end: string | null
  call_host: string
  call_title: string
  booking_ref: string
  benya_sent_at: string | null
  benya_error: string
  created_at: string
  updated_at: string
}

export const SCRIPT_CATEGORIES = ["opener", "qualifizieren", "termin", "erinnerung", "einwand", "absage", "followup", "weiterleiten"] as const
export type ScriptCategory = (typeof SCRIPT_CATEGORIES)[number]
export const CATEGORY_LABEL: Record<ScriptCategory, string> = {
  opener: "Erste Nachricht",
  qualifizieren: "Qualifizieren",
  termin: "Termin setzen",
  erinnerung: "Erinnerung vor dem Call",
  einwand: "Einwände",
  absage: "Freundlich absagen",
  followup: "Nachfassen",
  weiterleiten: "An den Closer weiterleiten",
}

export type Script = {
  id: string
  category: ScriptCategory
  title: string
  body: string
  sort: number
}

export const VIDEO_FORMATS = ["storytelling", "just_cut", "viral", "slideshow"] as const
export type VideoFormat = (typeof VIDEO_FORMATS)[number]
export const FORMAT_LABEL: Record<VideoFormat, string> = {
  storytelling: "Storytelling",
  just_cut: "Just Cut",
  viral: "Virales Format",
  slideshow: "Slideshow",
}
export type VideoStatus = "offen" | "in_arbeit" | "fertig"
export const VIDEO_STATUS_LABEL: Record<VideoStatus, string> = { offen: "Offen", in_arbeit: "In Arbeit", fertig: "Fertig" }

export type VideoRequest = {
  id: string
  requester_email: string
  format: VideoFormat
  topic: string
  material: string
  account: string
  status: VideoStatus
  result_url: string
  notes: string
  created_at: string
  updated_at: string
}

export type JobFormat = "justcut" | "storytelling" | "slideshow" | "viral" | "ki" | "edits"
export type JobStatus = "wartet" | "laeuft" | "fertig" | "fehler"
export type Orientation = "portrait" | "landscape"

export type VideoJob = {
  id: string
  orientation?: Orientation
  owner_email: string
  format: JobFormat
  title: string
  /** NLS Local: the title/topic typed on the order page (context for the plan; empty when none). */
  topic?: string
  status: JobStatus
  progress: number
  message: string
  storage_path: string
  duration: number | null
  size_bytes: number | null
  created_at: string
  started_at?: string | null
  finished_at: string | null
  /** NLS Local, Claude in the loop: the worker waits for a plan file written by Claude Code. */
  plan?: { state: "wartet" | "fertig" | "regeln"; dump: string; plan: string; until?: string; since?: string; waited_s?: number }
}
export type VideoSchedule = { active: boolean; per_day: number; formats: JobFormat[]; run_hour: number; last_run: string | null; orientation?: Orientation }
export const DEFAULT_SCHEDULE: VideoSchedule = { active: false, per_day: 3, formats: ["storytelling", "justcut"], run_hour: 20, last_run: null }
export type Customer = { email: string; name: string; status: "aktiv" | "gesperrt"; activated_at: string | null; created_at: string; order_id: string }

export type Role = "admin" | "coach" | "setter"
export type TeamMember = { email: string; name: string; role: Role }

export type Settings = {
  benya_whatsapp?: string
  calendly_event_type?: string
  calendly_url?: string
  /** How Benya gets new leads: "pc" = render PC over the linked WhatsApp (automatic), else share button. */
  benya_channel?: "pc" | "teilen"
  /** Fixed at 25 per person and day since schema-v13 (kept only for old rows). */
  daily_video_limit?: number
  /** How Claude plans storytelling videos (worker/lib/director.mjs directorMode). Default opus-low-batch. */
  director_model?: DirectorChoice
}

export type DirectorChoice = "opus-low-batch" | "opus-low" | "opus" | "sonnet-batch" | "sonnet" | "haiku"

export type SecretName = "anthropic_api_key"
export type SecretStatus = { name: SecretName; hint: string; updated_at: string; updated_by: string }
