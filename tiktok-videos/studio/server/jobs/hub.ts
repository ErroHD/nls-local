import type { Response } from 'express'
import type { ServerEvent } from '../../shared/types'

export function createHub() {
  const clients = new Set<Response>()
  const ping = setInterval(() => {
    for (const c of clients) c.write(': ping\n\n')
  }, 20_000)
  ping.unref()

  return {
    add(res: Response): void {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' })
      res.write(': ok\n\n')
      clients.add(res)
      res.on('close', () => clients.delete(res))
    },
    send(ev: ServerEvent): void {
      const data = `data: ${JSON.stringify(ev)}\n\n`
      for (const c of clients) c.write(data)
    },
    size: () => clients.size,
  }
}

export type Hub = ReturnType<typeof createHub>
