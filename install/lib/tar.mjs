// Minimal POSIX tar: ustar headers plus pax 'x' records for long or non-ASCII paths.
// The writer is used to build the asset pack; the reader extracts it in the customer's installer.
// No dependencies, streams everything (parts are up to 1.9 GB).
import { createReadStream } from 'node:fs'

const BLOCK = 512
const ZERO = Buffer.alloc(BLOCK * 2)

const octal = (n, len) => n.toString(8).padStart(len - 1, '0') + '\0'

function ustarHeader({ name, size, mode = 0o644, mtime = 0, type = '0' }) {
  const b = Buffer.alloc(BLOCK)
  b.write(name, 0, 100, 'utf8')
  b.write(octal(mode, 8), 100)
  b.write(octal(0, 8), 108)
  b.write(octal(0, 8), 116)
  b.write(octal(size, 12), 124)
  b.write(octal(Math.floor(mtime), 12), 136)
  b.fill(0x20, 148, 156) // checksum is computed with spaces in its own field
  b.write(type, 156)
  b.write('ustar\0', 257)
  b.write('00', 263)
  let sum = 0
  for (const x of b) sum += x
  b.write(octal(sum, 7) + ' ', 148)
  return b
}

function paxRecord(key, value) {
  const body = ` ${key}=${value}\n`
  let len = Buffer.byteLength(body) + 1
  while (String(len).length + Buffer.byteLength(body) !== len) len = String(len).length + Buffer.byteLength(body)
  return `${len}${body}`
}

const padTo = (n) => (BLOCK - (n % BLOCK)) % BLOCK
const needsPax = (name) => Buffer.byteLength(name) > 99 || /[^\x20-\x7e]/.test(name)

/** Bytes a file adds to the archive (headers + data + padding). Used to plan parts. */
export function entrySize(name, size) {
  let n = BLOCK + size + padTo(size)
  if (needsPax(name)) {
    const rec = Buffer.byteLength(paxRecord('path', name))
    n += BLOCK + rec + padTo(rec)
  }
  return n
}
export const TAR_END = BLOCK * 2

/**
 * Writes entries to `sink` (anything with async write(buf)). Each data chunk also goes to `onData(buf)`
 * so callers can hash the file while it streams.
 */
export class TarWriter {
  constructor(sink) {
    this.sink = sink
    this.bytes = 0
  }
  async #put(buf) {
    this.bytes += buf.length
    await this.sink.write(buf)
  }
  async addFile(name, srcPath, { size, mtime = 0, onData = () => {} }) {
    if (name.includes('\\')) throw new Error(`tar: backslash in path ${name}`)
    if (needsPax(name)) {
      const rec = Buffer.from(paxRecord('path', name))
      await this.#put(ustarHeader({ name: 'PaxHeader/entry', size: rec.length, type: 'x' }))
      await this.#put(rec)
      if (padTo(rec.length)) await this.#put(Buffer.alloc(padTo(rec.length)))
    }
    const ascii = name.replace(/[^\x20-\x7e]/g, '_').slice(-99)
    await this.#put(ustarHeader({ name: ascii, size, mtime }))
    let seen = 0
    for await (const chunk of createReadStream(srcPath, { highWaterMark: 1 << 20 })) {
      seen += chunk.length
      onData(chunk)
      await this.#put(chunk)
    }
    if (seen !== size) throw new Error(`tar: ${srcPath} changed while packing (${seen} != ${size} bytes)`)
    if (padTo(size)) await this.#put(Buffer.alloc(padTo(size)))
  }
  async finish() {
    await this.#put(ZERO)
  }
}

function parseHeader(h) {
  const str = (a, b) => {
    const s = h.subarray(a, b)
    const z = s.indexOf(0)
    return (z < 0 ? s : s.subarray(0, z)).toString('utf8')
  }
  const num = (a, b) => parseInt(str(a, b).trim() || '0', 8)
  let sum = 0
  for (let i = 0; i < BLOCK; i++) sum += i >= 148 && i < 156 ? 0x20 : h[i]
  if (sum !== num(148, 156)) throw new Error('tar: header checksum mismatch (corrupt part?)')
  const prefix = str(345, 500)
  const name = str(0, 100)
  return { name: prefix ? `${prefix}/${name}` : name, size: num(124, 136), type: str(156, 157) || '0' }
}

function parsePax(buf) {
  // lengths are in bytes, so walk the buffer, not a decoded string
  const out = {}
  let i = 0
  while (i < buf.length) {
    const sp = buf.indexOf(0x20, i)
    if (sp < 0) break
    const len = parseInt(buf.subarray(i, sp).toString('ascii'), 10)
    if (!len) break
    const kv = buf.subarray(sp + 1, i + len - 1).toString('utf8')
    const eq = kv.indexOf('=')
    out[kv.slice(0, eq)] = kv.slice(eq + 1)
    i += len
  }
  return out
}

/**
 * Streams a tar archive. For each regular file, `onFile({name, size})` returns a sink
 * {write(buf): Promise, end(): Promise} or null to skip. Returns the list of entries seen.
 */
export async function extractTar(source, onFile) {
  const seen = []
  let buf = Buffer.alloc(0)
  let state = 'header'
  let remaining = 0
  let pad = 0
  let cur = null
  let meta = null // pax/longname body being collected
  let metaChunks = []
  let pending = {}
  let entry = null
  for await (const chunk of source) {
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk
    for (;;) {
      if (state === 'end') break
      if (state === 'header') {
        if (buf.length < BLOCK) break
        const h = buf.subarray(0, BLOCK)
        buf = buf.subarray(BLOCK)
        if (h.every((x) => x === 0)) {
          state = 'end'
          break
        }
        const hd = parseHeader(h)
        remaining = hd.size
        pad = padTo(hd.size)
        if (hd.type === 'x' || hd.type === 'L' || hd.type === 'g') {
          meta = hd.type
          metaChunks = []
          cur = null
        } else {
          meta = null
          const name = pending.path ?? hd.name
          pending = {}
          entry = { name, size: hd.size, type: hd.type }
          if (hd.type === '0' || hd.type === '\0') {
            seen.push(entry)
            cur = await onFile(entry)
          } else cur = null
        }
        state = 'body'
      }
      if (state === 'body') {
        if (remaining > 0) {
          if (!buf.length) break
          const take = Math.min(remaining, buf.length)
          const piece = buf.subarray(0, take)
          buf = buf.subarray(take)
          remaining -= take
          if (meta) metaChunks.push(Buffer.from(piece))
          else if (cur) await cur.write(piece)
        }
        if (remaining === 0) {
          if (meta === 'x') pending = parsePax(Buffer.concat(metaChunks))
          else if (meta === 'L') pending = { path: Buffer.concat(metaChunks).toString('utf8').replace(/\0+$/, '') }
          else if (cur) await cur.end()
          meta = null
          cur = null
          state = 'pad'
        }
      }
      if (state === 'pad') {
        if (pad > 0) {
          if (!buf.length) break
          const take = Math.min(pad, buf.length)
          buf = buf.subarray(take)
          pad -= take
        }
        if (pad === 0) state = 'header'
      }
    }
  }
  if (state !== 'end') throw new Error('tar: archive ended early (incomplete download?)')
  return seen
}
