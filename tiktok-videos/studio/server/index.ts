import { spawn } from 'node:child_process'
import path from 'node:path'
import express from 'express'
import { createApp } from './app'
import { createContext } from './context'
import { SOURCES } from './drive/sources'
import { STUDIO_DIR } from './paths'

// One Studio per render-worker instance on a server: STUDIO_PORT 5181, 5182 … (default 5180 as on the PC).
const PORT = Number(process.env.STUDIO_PORT) || 5180
const prod = process.argv.includes('--prod')

async function main(): Promise<void> {
  const ctx = await createContext()
  const app = createApp(ctx)
  if (prod) {
    const dist = path.join(STUDIO_DIR, 'dist')
    app.use(express.static(dist))
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(dist, 'index.html'))
    })
  } else {
    const { createServer } = await import('vite')
    const vite = await createServer({ root: STUDIO_DIR, server: { middlewareMode: true }, appType: 'spa' })
    app.use(vite.middlewares)
  }
  // Express 5 hands a listen error to this callback: a taken port must end the process with its own code (2), not
  // print "läuft" and exit 0 once the warm-up is done (NLS Local restarted it every 5 s on a foreign Studio's port)
  app.listen(PORT, '127.0.0.1', (err?: Error & { code?: string }) => {
    if (err) {
      process.stderr.write(err.code === 'EADDRINUSE' ? `Port ${PORT} ist belegt (ein anderes Programm oder Studio läuft dort), TikTok Studio startet nicht.\n` : `TikTok Studio startet nicht: ${err.message}\n`)
      process.exit(err.code === 'EADDRINUSE' ? 2 : 1)
    }
    const url = `http://localhost:${PORT}`
    process.stdout.write(`TikTok Studio läuft: ${url} (Encoder: ${ctx.encoder})\n`)
    // Only now is the port open; opening the browser earlier showed "connection refused".
    if (process.argv.includes('--open') && process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref()
    }
  })
  // Warm the listing so ids resolve before the dashboard asks for them.
  for (const s of SOURCES) void ctx.library.list(s.key).catch(() => undefined)
}

void main()
