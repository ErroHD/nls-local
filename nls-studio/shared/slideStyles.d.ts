export type SlideStyleId = "classic" | "heavy" | "serif" | "glow" | "box"
export type SlideStyle = {
  label: string
  family: string
  weight: number
  size: number
  pitch: number
  tracking: number
  treat: "outline" | "shadow" | "box"
  outline: number
  shadow: number
}
export type BgStats = { p10: number; p50: number; p90: number }
export type Treatment = {
  kind: "outline" | "shadow" | "box"
  fill: string
  stroke?: string
  box?: string
  outline: number
  shadow: number
  contrast: number
  fellBack: boolean
}
export const SLIDE_STYLES: Record<SlideStyleId, SlideStyle>
export const SLIDE_STYLE_IDS: SlideStyleId[]
export const DEFAULT_SLIDE_STYLE: SlideStyleId
export const SLIDE_SAFE_X: { left: number; right: number }
export const BOX: { padX: number; padY: number; radius: number }
export function styleOf(id?: string): SlideStyle
export function fontOf(style: SlideStyle, px: number): string
export function maxTextWidth(style: SlideStyle): number
export function seeded(seed: number): () => number
export function pickSlideStyle(recent?: string[], seed?: number): SlideStyleId
export function luminance(r: number, g: number, b: number): number
export function hexLuminance(hex: string): number
export function contrast(a: number, b: number): number
export function bgStats(data: ArrayLike<number>): BgStats
export function treatmentFor(style: SlideStyle, stats?: BgStats): Treatment
export function drawStyledRows(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  o: { x: number; y0: number; pitch: number; size: number; style: SlideStyle; t: Treatment },
): [number, number, number, number] | null
