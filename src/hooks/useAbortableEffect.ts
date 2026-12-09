import { useEffect, type DependencyList } from 'react'

/** Abort before detaching listeners so a late IPC or asset response cannot update the next view. */
export function useAbortableEffect(
  effect: (signal: AbortSignal) => void | (() => void),
  dependencies: DependencyList,
): void {
  useEffect(() => {
    const controller = new AbortController()
    const dispose = effect(controller.signal)
    return () => {
      controller.abort()
      dispose?.()
    }
  }, dependencies)
}
