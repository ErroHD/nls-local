// HTTP through curl instead of Node's fetch: curl honours HTTPS_PROXY/HTTP_PROXY and the system CA store, which the
// Claude cloud (and many company networks) need. Node's built-in fetch ignores proxy variables. curl ships with
// Linux, macOS and Windows 10+.
import { spawn } from 'node:child_process'

/** Runs curl, resolves {code, stdout, stderr}; stdout as a Buffer when `binary`. */
export function curl(args, { input, binary = false } = {}) {
  return new Promise((resolve) => {
    const p = spawn(process.platform === 'win32' ? 'curl.exe' : 'curl', args, { windowsHide: true })
    const out = []
    let stderr = ''
    p.stdout.on('data', (d) => out.push(d))
    p.stderr.on('data', (d) => (stderr += d))
    if (input) p.stdin.end(input)
    else p.stdin.end()
    p.on('error', (e) => resolve({ code: 127, stdout: binary ? Buffer.alloc(0) : '', stderr: `curl nicht startbar: ${e.message}` }))
    p.on('close', (code) => {
      const buf = Buffer.concat(out)
      resolve({ code, stdout: binary ? buf : buf.toString('utf8'), stderr })
    })
  })
}

const BASE = ['-sS', '--retry', '3', '--retry-delay', '2', '--connect-timeout', '30']

/** GET/POST returning parsed JSON. Throws with the HTTP status and body start on failure. */
export async function curlJson(url, { method = 'GET', headers = {}, form = [], data = null, timeoutSec = 120 } = {}) {
  const args = [...BASE, '-L', '-m', String(timeoutSec), '-X', method, '-H', 'Accept: application/json', '-w', '\n%{http_code}']
  for (const [k, v] of Object.entries(headers)) args.push('-H', `${k}: ${v}`)
  for (const f of form) args.push(f.file ? '-F' : '--form-string', f.file ? `${f.name}=@${f.file}` : `${f.name}=${f.value}`)
  if (data !== null) args.push('-H', 'Content-Type: application/json', '--data-raw', JSON.stringify(data))
  args.push(url)
  const r = await curl(args)
  const text = String(r.stdout)
  const cut = text.lastIndexOf('\n')
  const status = Number(text.slice(cut + 1)) || 0
  const body = text.slice(0, cut)
  if (r.code !== 0 || status < 200 || status >= 300) {
    const e = new Error(`HTTP ${status || '-'} ${url}: ${(body || r.stderr).trim().slice(0, 300)}`)
    e.status = status
    throw e
  }
  try {
    return JSON.parse(body)
  } catch {
    throw new Error(`keine JSON-Antwort von ${url}: ${body.slice(0, 200)}`)
  }
}

/** Uploads one file as the raw request body (POST/PUT), returns parsed JSON. */
export async function curlUploadRaw(url, file, { method = 'POST', headers = {}, timeoutSec = 3600 } = {}) {
  const args = [...BASE, '-m', String(timeoutSec), '-X', method, '-H', 'Accept: application/json', '-w', '\n%{http_code}', '--data-binary', `@${file}`]
  for (const [k, v] of Object.entries(headers)) args.push('-H', `${k}: ${v}`)
  args.push(url)
  const r = await curl(args)
  const text = String(r.stdout)
  const cut = text.lastIndexOf('\n')
  const status = Number(text.slice(cut + 1)) || 0
  const body = text.slice(0, cut)
  if (r.code !== 0 || status < 200 || status >= 300) {
    const e = new Error(`HTTP ${status || '-'} ${url}: ${(body || r.stderr).trim().slice(0, 300)}`)
    e.status = status
    throw e
  }
  return JSON.parse(body)
}

/**
 * Downloads `url` to `dest` (following redirects). `resume` continues a partial file with a Range request.
 * Calls onBytes(currentSize) about every second while it runs. Throws with the HTTP status on failure.
 */
export async function curlDownload(url, dest, { resume = false, headers = {}, onBytes = null, timeoutSec = 0 } = {}) {
  const { statSync } = await import('node:fs')
  const args = [...BASE, '-fL', '-o', dest, '-w', '%{http_code}']
  if (timeoutSec) args.push('-m', String(timeoutSec))
  if (resume) args.push('-C', '-')
  for (const [k, v] of Object.entries(headers)) args.push('-H', `${k}: ${v}`)
  args.push(url)
  const timer = onBytes
    ? setInterval(() => {
        try {
          onBytes(statSync(dest).size)
        } catch {
          /* not created yet */
        }
      }, 1000)
    : null
  const r = await curl(args)
  if (timer) clearInterval(timer)
  const status = Number(String(r.stdout).trim().slice(-3)) || 0
  // 416: the partial file is already complete
  if (resume && status === 416) return
  if (r.code !== 0) {
    const e = new Error(`HTTP ${status || '-'} für ${url}${r.stderr ? `: ${r.stderr.trim().split('\n').pop()}` : ''}`)
    e.status = status
    throw e
  }
}

/** Headers of the final response after redirects (lower-case keys) plus `status`. */
export async function curlHead(url, { timeoutSec = 60 } = {}) {
  const r = await curl([...BASE, '-L', '-I', '-m', String(timeoutSec), url])
  const blocks = String(r.stdout).split(/\r?\n\r?\n/).filter((b) => /^HTTP\//.test(b.trim()))
  const last = blocks.pop() ?? ''
  const lines = last.trim().split(/\r?\n/)
  const out = { status: Number(lines[0]?.split(' ')[1]) || 0 }
  for (const l of lines.slice(1)) {
    const i = l.indexOf(':')
    if (i > 0) out[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim()
  }
  return out
}
