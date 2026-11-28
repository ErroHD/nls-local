export type SlideSound = {
  id: string
  title: string
  author: string
  group: "own" | "original" | "licensed"
  link: string
  uses: number
  bestViews: number
  duration: number | null
  file: string | null
  example: { url: string; hook: string } | null
}
// The sounds of other creators are not shipped (public repo): the sound is picked in TikTok when posting.
export const SLIDE_SOUNDS: SlideSound[] = []
