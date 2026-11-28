// Minimal ZIP reader (stored and deflate entries), enough for the slideshow ZIPs NLS Local writes (fflate, level 0).
// Plain Node, no npm packages: the install scripts run before npm ci.
import { inflateRawSync } from 'node:zlib'

/** Returns [{ name, data: Buffer }] for every file entry (directories skipped). Throws on anything it cannot read. */
export function readZip(buf) {
  // end of central directory: signature 0x06054b50, searched from the end (comment up to 64 KB)
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error('keine ZIP-Datei (Ende nicht gefunden)')
  const count = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  const out = []
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('ZIP-Verzeichnis beschädigt')
    const method = buf.readUInt16LE(p + 10)
    const csize = buf.readUInt32LE(p + 20)
    const usize = buf.readUInt32LE(p + 24)
    const nlen = buf.readUInt16LE(p + 28)
    const xlen = buf.readUInt16LE(p + 30)
    const clen = buf.readUInt16LE(p + 32)
    const local = buf.readUInt32LE(p + 42)
    const name = buf.subarray(p + 46, p + 46 + nlen).toString('utf8')
    p += 46 + nlen + xlen + clen
    if (name.endsWith('/')) continue
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error(`ZIP-Eintrag beschädigt: ${name}`)
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28)
    const raw = buf.subarray(start, start + csize)
    const data = method === 0 ? Buffer.from(raw) : method === 8 ? inflateRawSync(raw) : null
    if (!data) throw new Error(`ZIP-Methode ${method} nicht unterstützt: ${name}`)
    if (data.length !== usize) throw new Error(`ZIP-Eintrag unvollständig: ${name}`)
    out.push({ name, data })
  }
  return out
}
