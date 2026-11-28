import { useEffect, useState } from "react"
import type { Timings } from "./eta"
import { LOCAL, localCall } from "./store"

/**
 * NLS Local: the minutes this computer measured per format (median of its last runs), fetched again whenever another
 * video is finished (`doneCount`). null in the team app (its ETA averages the finished jobs) and until loaded.
 */
export function useLocalTimings(doneCount: number): Timings | null {
  // NLS Local starts from its defaults (LOCAL_BASE) until the measured ones are loaded
  const [t, setT] = useState<Timings | null>(LOCAL ? { kinds: {}, planMode: "claude" } : null)
  useEffect(() => {
    if (!LOCAL) return
    let live = true
    localCall<Timings>("/api/local/timings").then(
      (x) => live && setT(x),
      () => undefined,
    )
    return () => {
      live = false
    }
  }, [doneCount])
  return t
}
