/** Synchronous invalidation for renderer stores consumed by useSyncExternalStore. */
export function createSubscriptions() {
  const listeners = new Set<() => void>()
  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    notify() {
      for (const listener of listeners) listener()
    },
    notifySnapshot() {
      for (const listener of [...listeners]) listener()
    },
    clear: () => listeners.clear(),
    get size() { return listeners.size },
  }
}
