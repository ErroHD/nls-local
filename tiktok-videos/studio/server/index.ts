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
  app.listen(PORT, '127.0.0.1', () => {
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
