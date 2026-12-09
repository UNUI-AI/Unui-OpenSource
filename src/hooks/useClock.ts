import { useState, type DependencyList } from 'react'
import { usePolling } from './usePolling'

/** Recompute elapsed or relative time from a wall clock, including after sleep. */
export function useClock(interval: number | null, dependencies: DependencyList = []): number {
  const [now, setNow] = useState(Date.now)
  usePolling(() => setNow(Date.now()), interval, dependencies)
  return now
}
