import { useEffect, useRef } from 'react'
import type { ServerEvent } from '../../shared/types'

/**
 * One EventSource for the app's lifetime; the browser reconnects on its own. Events sent while
 * the stream was down are lost, so every reconnect after the first open calls `onReconnect`.
 */
export function useServerEvents(onEvent: (ev: ServerEvent) => void, onReconnect: () => void): void {
  const handlers = useRef({ onEvent, onReconnect })
  useEffect(() => {
    handlers.current = { onEvent, onReconnect }
  })
  useEffect(() => {
    const es = new EventSource('/api/events')
    let opened = false
    es.onopen = () => {
      if (opened) handlers.current.onReconnect()
      opened = true
    }
    es.onmessage = (m: MessageEvent<string>) => handlers.current.onEvent(JSON.parse(m.data) as ServerEvent)
    return () => es.close()
  }, [])
}
