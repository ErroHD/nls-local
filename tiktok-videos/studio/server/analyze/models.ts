import { existsSync } from 'node:fs'
import path from 'node:path'
import { fetchToFile, type Fetch } from '../net/fetchToFile'

export interface ModelFile {
  file: string
  url: string
  approxBytes: number
}

export const WHISPER_MODEL: ModelFile = {
  file: 'ggml-large-v3-turbo-q5_0.bin',
  url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin',
  approxBytes: 574_000_000,
}

export const VAD_MODEL: ModelFile = {
  file: 'ggml-silero-v5.1.2.bin',
  url: 'https://huggingface.co/ggml-org/whisper-vad/resolve/main/ggml-silero-v5.1.2.bin',
  approxBytes: 900_000,
}

/** Downloads whatever is missing. Progress is weighted by approximate size. Returns true if anything was fetched. */
export async function ensureModels(modelsDir: string, onProgress: (f: number) => void, fetchImpl: Fetch = fetch): Promise<boolean> {
  const missing = [WHISPER_MODEL, VAD_MODEL].filter((m) => !existsSync(path.join(modelsDir, m.file)))
  if (!missing.length) return false
  const total = missing.reduce((s, m) => s + m.approxBytes, 0)
  let doneBytes = 0
  for (const m of missing) {
    await fetchToFile(
      m.url,
      path.join(modelsDir, m.file),
      (received) => onProgress(Math.min(1, (doneBytes + received) / total)),
      fetchImpl,
    )
    doneBytes += m.approxBytes
  }
  onProgress(1)
  return true
}
