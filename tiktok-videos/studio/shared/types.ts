export type FolderKey = 'justcut' | 'anonym' | 'audios' | 'fotos' | 'kiaudios'
/** Drive folders plus the local stock clips (`stock:<file>` ids, always local). */
export type LibraryFolder = FolderKey | 'stock'
export type EntryKind = 'video' | 'image' | 'audio' | 'folder' | 'other'

export interface DriveEntry {
  id: string
  title: string
  kind: EntryKind
  thumb: string | null
  modified: string
}

export type LocalState =
  | { state: 'remote' }
  | { state: 'downloading'; received: number; total: number | null }
  | { state: 'local'; path: string }
  | { state: 'error'; message: string }

export interface LibraryItem extends DriveEntry {
  folder: LibraryFolder
  size: number | null
  oldLife: boolean
  local: LocalState
}

export interface MediaInfo {
  duration: number
  width: number
  height: number
  hasAudio: boolean
  hasVideo: boolean
  hdr: boolean
  isImage: boolean
}

export interface Range {
  start: number
  end: number
}

export interface Segment {
  start: number
  end: number
  text: string
}

export interface Word {
  start: number
  end: number
  text: string
}

export interface Shot {
  sourceId: string
  kind: 'video' | 'image'
  start: number
  duration: number
}

export type Format = 'justcut' | 'anonym'

export interface SentenceRow {
  id: string
  sourceId: string
  start: number
  end: number
  text: string
  brollId: string | null
  auto: boolean
  dropped: boolean
  /** Set once the user ticks or unticks "im Video"; re-analysis then keeps their choice. */
  manualDrop?: boolean
  /** 'past' = the B-roll is an old-life clip: the cut into it gets the camera shutter. */
  brollMark?: 'past'
  /** More clips right after brollId as a quick run of ~0.5 s shots, each on a click (owner 2026-12-03: "4 schnelle
   *  Clips ... tak, tak, tak, tak", only now and then for variety). */
  brollBurst?: string[]
}

export interface TakeAnalysis {
  id: string
  duration: number
  keeps: Range[]
  hdr: boolean
}

export interface Analysis {
  format: Format
  signature: string
  takes: TakeAnalysis[]
  /** Spoken length of the voiceover after trimming dead air (seconds). */
  voiceoverDuration: number | null
  /** Where the spoken part starts in the voiceover file; older analyses lack it (= 0). */
  voiceoverStart?: number
  warnings: string[]
}

export type Quality = 'preview' | 'final'
export type CardsMode = 'ass' | 'json' | 'off'
export type Orientation = 'portrait' | 'landscape'
/** Caption looks: 'classic' = big three-word TikTok captions; the rest are the NLS house presets. */
export const CAPTION_STYLES = ['classic', 'anton-yellow-slide', 'poppins-green-karaoke', 'montserrat-orange-bounce', 'barlow-red-bar', 'poppins-yellow-marker'] as const
export type CaptionStyle = (typeof CAPTION_STYLES)[number]
export const ORIENTATIONS: Orientation[] = ['portrait', 'landscape']
export const CARDS_MODES: CardsMode[] = ['ass', 'json', 'off']

export interface RenderRecord {
  file: string
  url: string
  quality: Quality
  createdAt: string
  duration: number
  /** `<render>.cards.json` in the same folder, written when the cards mode is 'json'. */
  cardsFile?: string
}

export interface Project {
  id: string
  name: string
  format: Format
  /** brollMax: longest b-roll insert in seconds (the references cut b-roll after 1-2 s); unset = whole sentence */
  justcut: { takeIds: string[]; silenceMin: number; dropRetakes: boolean; brollMax?: number }
  anonym: { voiceoverId: string | null; poolIds: string[]; keywords: string[]; beat: number }
  captions: {
    enabled: boolean
    position: 'center' | 'lower'
    /** Output-time [start, end] ranges without captions (while a big graphic is up); missing = none. */
    hide?: [number, number][]
    /** Missing = 'classic'. The worker rotates the presets per video. */
    style?: CaptionStyle
  }
  hook: string
  /** File name in the `musik/` folder, ducked under the voice; null or missing = no music. */
  music?: string | null
  /** Sound effects on cuts, the hook and money lines; missing = on. */
  sfx?: boolean
  /** Drives every random render choice (SFX files, punch-in rhythm); missing = 0. */
  seed?: number
  /**
   * Motion-graphics cards (hook, amounts, chapters, progress, end card): 'json' exports the event
   * timeline next to the render for the HTML overlay, 'ass' burns them in, 'off' neither. Missing = 'json'.
   */
  cards?: CardsMode
  /** 9:16 for TikTok/Reels or 16:9; missing = portrait. */
  orientation?: Orientation
  /** End-card call to action, at most 40 characters; missing = DEFAULT_CTA. */
  cta?: string
  analysis: Analysis | null
  sentences: SentenceRow[]
  renders: RenderRecord[]
  createdAt: string
  updatedAt: string
}

export type Phase = 'laden' | 'transkribieren' | 'schneiden' | 'rendern'
export const PHASES: Phase[] = ['laden', 'transkribieren', 'schneiden', 'rendern']
export type PhaseState = 'pending' | 'active' | 'done' | 'error' | 'skip'
export type JobKind = 'analyze' | Quality

export interface JobState {
  id: string
  projectId: string
  kind: JobKind
  status: 'queued' | 'running' | 'done' | 'error'
  phase: Phase
  phases: Record<Phase, PhaseState>
  percent: number
  etaSeconds: number | null
  message: string | null
  log: string[]
  output: string | null
  /** The finished soundtrack, on disk before the picture (Just cut final renders; removed by whoever takes the video). */
  audio?: string | null
  createdAt: string
}

export type ServerEvent =
  | { type: 'job'; job: JobState }
  | { type: 'download'; id: string; folder: FolderKey; local: LocalState }
  | { type: 'disk'; free: number }
  | { type: 'project'; projectId: string }
