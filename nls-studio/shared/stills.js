// The small still that stands for a finished video in the folder, next to the file in storage:
// a slideshow ZIP has its first slide as .png (since the slideshow worker), an MP4 has a 360 px .jpg frame
// (worker since 2026-11-23; older videos have none and show their format's poster).

/** Storage path of the still for a finished file, or "" when there is none. */
export function stillOf(storagePath) {
  if (!storagePath) return ""
  if (storagePath.endsWith(".zip")) return storagePath.replace(/\.zip$/, ".png")
  if (storagePath.endsWith(".mp4")) return storagePath.replace(/\.mp4$/, ".jpg")
  // a picture (viral photo story) is its own still
  if (storagePath.endsWith(".png")) return storagePath
  return ""
}

/** Every object that belongs to a finished file: the file itself and its still. */
export function filesOf(storagePath) {
  if (!storagePath) return []
  const still = stillOf(storagePath)
  return still && still !== storagePath ? [storagePath, still] : [storagePath]
}
