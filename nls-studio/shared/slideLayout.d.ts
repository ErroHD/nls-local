export type SlideRatio = "3:4" | "9:16"
export type SlidePosition = "auto" | "top" | "middle" | "bottom"
/** A face box normalised to the photo (or slide): left, top, width, height in 0..1. */
export type FaceBox = { x: number; y: number; w: number; h: number }
type Ctx = Pick<CanvasRenderingContext2D, "measureText" | "font">

export const SLIDE_SIZES: Record<SlideRatio, { w: number; h: number }>
export const SLIDE_FONT_STACK: string
export const SLIDE_LAYOUT: { size: number; pitch: number; maxWidth: number; stroke: number; top: number; bottom: number; minSize: number }
export const SLIDE_POSITIONS: Record<"top" | "middle" | "bottom", number>
export function slideLines(text: string): string[]
export function wrapBalanced(ctx: Ctx, text: string, maxWidth: number): string[]
export function layoutText(ctx: Ctx, text: string, W: number, H: number, start?: number, styleId?: string): { rows: string[]; size: number; pitch: number; height: number }
export function coverRect(iw: number, ih: number, W: number, H: number): { s: number; x: number; y: number; w: number; h: number }
export function placeBlock(blockH: number, H: number, faces?: FaceBox[], prefer?: number): number
export function drawViralSlide(
  ctx: CanvasRenderingContext2D,
  text: string,
  img: CanvasImageSource | null,
  opts: { W: number; H: number; dim?: number; faces?: FaceBox[]; position?: SlidePosition; size?: number; style?: string; info?: Record<string, unknown> },
): number
export function lintViral(slides: string[]): string[]
