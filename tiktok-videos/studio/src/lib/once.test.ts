import { describe, expect, it } from 'vitest'
import { once } from './once'

describe('once', () => {
  it('runs the task a single time even when called concurrently', async () => {
    let calls = 0
    const boot = once(async () => {
      calls++
      await new Promise((r) => setTimeout(r, 5))
      return calls
    })
    const [a, b] = await Promise.all([boot(), boot()])
    expect(calls).toBe(1)
    expect([a, b]).toEqual([1, 1])
    expect(await boot()).toBe(1)
  })

  it('allows a retry after a failure', async () => {
    let calls = 0
    const boot = once(async () => {
      calls++
      if (calls === 1) throw new Error('offline')
      return 'ok'
    })
    await expect(boot()).rejects.toThrow('offline')
    expect(await boot()).toBe('ok')
  })
})
