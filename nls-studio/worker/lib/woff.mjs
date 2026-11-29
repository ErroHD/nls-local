// WOFF (1.0) -> TTF/OTF, so libass (which only opens plain sfnt files) can use the @fontsource fonts we bundle.
// WOFF 1.0 is the sfnt with every table zlib-compressed on its own: inflate each table and write the sfnt
// header and table directory back (https://www.w3.org/TR/WOFF/).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { inflateSync } from 'node:zlib'

export function woffToSfnt(buf) {
  if (buf.toString('latin1', 0, 4) !== 'wOFF') throw new Error('kein WOFF 1.0')
  const flavor = buf.readUInt32BE(4)
  const n = buf.readUInt16BE(12)
  const tables = []
  for (let i = 0; i < n; i++) {
    const o = 44 + i * 20
    const off = buf.readUInt32BE(o + 4)
    const comp = buf.readUInt32BE(o + 8)
    const orig = buf.readUInt32BE(o + 12)
    const raw = buf.subarray(off, off + comp)
    tables.push({ tag: buf.subarray(o, o + 4), sum: buf.readUInt32BE(o + 16), data: comp < orig ? inflateSync(raw) : Buffer.from(raw) })
  }
  const pow = 2 ** Math.floor(Math.log2(n))
  const head = Buffer.alloc(12 + 16 * n)
  head.writeUInt32BE(flavor, 0)
  head.writeUInt16BE(n, 4)
  head.writeUInt16BE(pow * 16, 6)
  head.writeUInt16BE(Math.log2(pow), 8)
  head.writeUInt16BE(n * 16 - pow * 16, 10)
  let at = head.length
  const parts = [head]
  tables.forEach((t, i) => {
    const r = 12 + i * 16
    t.tag.copy(head, r)
    head.writeUInt32BE(t.sum, r + 4)
    head.writeUInt32BE(at, r + 8)
    head.writeUInt32BE(t.data.length, r + 12)
    const pad = (4 - (t.data.length % 4)) % 4
    parts.push(t.data, Buffer.alloc(pad))
    at += t.data.length + pad
  })
  return Buffer.concat(parts)
}

/** Writes `out` from a .woff once (kept when it is already there). */
export function ensureTtf(woffFile, out) {
  if (existsSync(out)) return out
  mkdirSync(path.dirname(out), { recursive: true })
  writeFileSync(out, woffToSfnt(readFileSync(woffFile)))
  return out
}
