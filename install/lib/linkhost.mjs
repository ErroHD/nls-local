// Temporary, anonymous file hosts for "liefern --link": finished videos go to a host without an account, the customer
// opens the printed link on the phone. Tested 2026-11-28 with 50 MB and 210 MB uploads, download checked by SHA-256.
//
//   filebin.net (primary):  bin name chosen here, 24 random hex digits (96 bit) -> the link cannot be guessed;
//                           deleted automatically after 6 days; the server reports SHA-256 per file, checked here;
//                           first download in a phone browser shows a one-time warning page ("Proceed to download").
//   gofile.io (fallback):   folder code of 8 characters from the server; no published expiry date, so "--loeschen"
//                           removes it (the guest token needed for that stays in <NLS>/.links.json); MD5 checked.
// Network domains the cloud environment must allow: filebin.net, *.filebin.net, *.gofile.io (or "Full").
// Nothing is uploaded anywhere else.
import { createHash, randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { curl, curlJson, curlUploadRaw } from './net.mjs'

export const FILEBIN = 'https://filebin.net'
export const GOFILE_UPLOAD = 'https://upload.gofile.io/uploadfile'
export const GOFILE_API = 'https://api.gofile.io'
export const DOMAINS = ['filebin.net', '*.filebin.net', '*.gofile.io']

/** A filebin bin name nobody can guess: "nls" + 24 hex digits from the OS random generator. */
export function newBinName(bytes = randomBytes(12)) {
  return `nls${Buffer.from(bytes).toString('hex')}`
}

export async function hashFile(file, algo) {
  const h = createHash(algo)
  for await (const c of createReadStream(file, { highWaterMark: 1 << 20 })) h.update(c)
  return h.digest('hex')
}

/** filebin answers 201 with {bin, file:{sha256, bytes}}; anything else is a failed upload. */
export function checkFilebinUpload(json, { sha256, size }) {
  const f = json?.file
  if (!f) throw new Error('filebin: Antwort ohne Datei-Angaben')
  if (Number(f.bytes) !== size) throw new Error(`filebin: ${f.bytes} statt ${size} Bytes angekommen`)
  if (String(f.sha256).toLowerCase() !== sha256) throw new Error('filebin: Prüfsumme stimmt nicht (Upload beschädigt)')
  return { expires: json.bin?.expired_at ?? null }
}

export const filebinFileUrl = (bin, name) => `${FILEBIN}/${bin}/${encodeURIComponent(name)}`
export const filebinBinUrl = (bin) => `${FILEBIN}/${bin}`

export async function filebinUpload(bin, file, name, size) {
  const sha256 = await hashFile(file, 'sha256')
  const json = await curlUploadRaw(filebinFileUrl(bin, name), file, { headers: { 'Content-Type': 'application/octet-stream' } })
  const { expires } = checkFilebinUpload(json, { sha256, size })
  return { url: filebinFileUrl(bin, name), expires }
}

/** Lock the bin (read-only) so nobody who learns the link can add files to it. Best effort. */
export async function filebinLock(bin) {
  const r = await curl(['-sS', '-m', '60', '-X', 'PUT', '-o', '-', '-w', '%{http_code}', filebinBinUrl(bin)])
  return /20\d$/.test(String(r.stdout).trim())
}

export async function filebinDelete(bin) {
  const r = await curl(['-sS', '-m', '60', '-X', 'DELETE', '-o', '-', '-w', '%{http_code}', filebinBinUrl(bin)])
  const code = Number(String(r.stdout).trim().slice(-3))
  return code === 200 || code === 404
}

/** gofile answers {status:"ok", data:{downloadPage, guestToken, parentFolder, md5, size}}. */
export function checkGofileUpload(json, { md5, size }) {
  if (json?.status !== 'ok' || !json.data) throw new Error(`gofile: ${JSON.stringify(json).slice(0, 200)}`)
  const d = json.data
  if (Number(d.size) !== size) throw new Error(`gofile: ${d.size} statt ${size} Bytes angekommen`)
  if (d.md5 && String(d.md5).toLowerCase() !== md5) throw new Error('gofile: Prüfsumme stimmt nicht (Upload beschädigt)')
  return { page: d.downloadPage, token: d.guestToken, folderId: d.parentFolder }
}

/** First file creates a guest folder; later files go into it with the guest token. */
export async function gofileUpload(file, size, folder = null) {
  const md5 = await hashFile(file, 'md5')
  const form = [{ name: 'file', file }]
  if (folder) form.push({ name: 'token', value: folder.token }, { name: 'folderId', value: folder.folderId })
  const json = await curlJson(GOFILE_UPLOAD, { method: 'POST', form, timeoutSec: 3600 })
  const res = checkGofileUpload(json, { md5, size })
  return folder ? { ...folder, page: folder.page } : res
}

export async function gofileDelete({ token, folderId }) {
  const json = await curlJson(`${GOFILE_API}/contents`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` }, data: { contentsId: folderId } })
  return json?.status === 'ok'
}
