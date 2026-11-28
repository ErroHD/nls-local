/** Shares one in-flight run of `task` between all callers; a failed run may be retried. */
export function once<T>(task: () => Promise<T>): () => Promise<T> {
  let running: Promise<T> | null = null
  return () => {
    running ??= task().catch((err: unknown) => {
      running = null
      throw err
    })
    return running
  }
}
