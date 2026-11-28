/** One light source, any number of surfaces it falls on. Anything with a picture can light it. */
export type AmbientSource = HTMLImageElement | HTMLVideoElement

const painters = new Set<(src: AmbientSource) => void>()
let last: AmbientSource | null = null

export const ambient = {
  /** A surface that mounts late still gets the current light. */
  attach(paint: (src: AmbientSource) => void): () => void {
    painters.add(paint)
    if (last) paint(last)
    return () => {
      painters.delete(paint)
    }
  },
  show(src: AmbientSource): void {
    last = src
    for (const paint of painters) paint(src)
  },
}
