import { createWriteStream } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream as NodeWebStream } from 'node:stream/web'

export type Fetch = typeof fetch
export type ProgressFn = (received: number, total: number | null) => void

export class HtmlInsteadOfFileError extends Error {}

/** Streams `url` into `dest` through `dest.part`; the final name may depend on the response. */
export async function fetchToFile(
  url: string,
  dest: string | ((res: Response) => string),
  onProgress: ProgressFn,
  fetchImpl: Fetch = fetch,
  signal?: AbortSignal,
): Promise<string> {
  const res = await fetchImpl(url, { signal })
  if (!res.ok || !res.body) throw new Error(`Download fehlgeschlagen (HTTP ${res.status})`)
  if ((res.headers.get('content-type') ?? '').startsWith('text/html')) {
    await res.body.cancel()
    throw new HtmlInsteadOfFileError(
      'Drive hat eine Webseite statt der Datei geliefert (Download-Limit oder Freigabe weg). Später nochmal versuchen.',
    )
  }
  const file = typeof dest === 'function' ? dest(res) : dest
  await mkdir(path.dirname(file), { recursive: true })
  // own name per process: two Studios on one media folder may fetch the same file at once
  const part = `${file}.${process.pid}.part`
  const total = Number(res.headers.get('content-length')) || null
  let received = 0
  let last = 0
  const counter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, ctl) {
      received += chunk.byteLength
      const now = Date.now()
      if (now - last > 250) {
        last = now
        onProgress(received, total)
      }
      ctl.enqueue(chunk)
    },
  })
  try {
    const web = res.body.pipeThrough(counter) as unknown as NodeWebStream<Uint8Array>
    await pipeline(Readable.fromWeb(web), createWriteStream(part))
  } catch (err) {
    await rm(part, { force: true })
    throw err
  }
  onProgress(received, total)
  await rename(part, file)
  return file
}
