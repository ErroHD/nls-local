// Store-only ZIP writer (no compression: videos do not shrink). Streams files, no dependencies, ZIP64 not needed
// below 4 GB in total, which deliver.mjs keeps to.
import { createReadStream, createWriteStream, statSync } from 'node:fs'

const TABLE = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf, crc = 0xffffffff) {
  for (let i = 0; i < buf.length; i++) crc = TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8)
  return crc
}

export async function writeZip(dest, files) {
  const total = files.reduce((s, f) => s + statSync(f.path).size, 0)
  if (total > 3.9e9) throw new Error('ZIP über 4 GB: bitte weniger Videos auf einmal')
  const out = createWriteStream(dest)
  const put = (b) => new Promise((r, j) => out.write(b, (e) => (e ? j(e) : r())))
  let offset = 0
  const central = []
  for (const f of files) {
    let crc = 0xffffffff
    for await (const c of createReadStream(f.path)) crc = crc32(c, crc)
    crc = (crc ^ 0xffffffff) >>> 0
    const size = statSync(f.path).size
    const name = Buffer.from(f.name, 'utf8')
    const h = Buffer.alloc(30)
    h.writeUInt32LE(0x04034b50, 0)
    h.writeUInt16LE(20, 4)
    h.writeUInt16LE(0x0800, 6) // UTF-8 names
    h.writeUInt16LE(0, 8) // stored
    h.writeUInt32LE(0, 10) // time/date
    h.writeUInt32LE(crc, 14)
    h.writeUInt32LE(size, 18)
    h.writeUInt32LE(size, 22)
    h.writeUInt16LE(name.length, 26)
    h.writeUInt16LE(0, 28)
    await put(h)
    await put(name)
    for await (const c of createReadStream(f.path)) await put(c)
    const cd = Buffer.alloc(46)
    cd.writeUInt32LE(0x02014b50, 0)
    cd.writeUInt16LE(20, 4)
    cd.writeUInt16LE(20, 6)
    cd.writeUInt16LE(0x0800, 8)
    cd.writeUInt16LE(0, 10)
    cd.writeUInt32LE(0, 12)
    cd.writeUInt32LE(crc, 16)
    cd.writeUInt32LE(size, 20)
    cd.writeUInt32LE(size, 24)
    cd.writeUInt16LE(name.length, 28)
    cd.writeUInt32LE(offset, 42)
    central.push(Buffer.concat([cd, name]))
    offset += 30 + name.length + size
  }
  const cdBuf = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(cdBuf.length, 12)
  end.writeUInt32LE(offset, 16)
  await put(cdBuf)
  await put(end)
  await new Promise((r) => out.end(r))
}
