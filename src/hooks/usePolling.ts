import type { DependencyList } from 'react'
import { useAbortableEffect } from './useAbortableEffect'

/** Schedule the next read after the current one settles. Returning false stops this run. */
export function usePolling(
  task: (signal: AbortSignal) => Promise<boolean | void> | boolean | void,
  interval: number | null,
  dependencies: DependencyList,
  immediate = true,
): void {
  useAbortableEffect(signal => {
    if (interval === null) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const tick = async () => {
      let repeat = true
      try {
        repeat = await task(signal) !== false
      } finally {
        if (repeat && !signal.aborted) timer = setTimeout(tick, interval)
      }
    }
    if (immediate) void tick()
    else timer = setTimeout(tick, interval)
    return () => clearTimeout(timer)
  }, [interval, immediate, ...dependencies])
}
