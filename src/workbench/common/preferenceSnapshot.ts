import { createSubscriptions } from './subscriptions'

/** A synchronous preference snapshot that distinguishes "not loaded" from a loaded empty value. */
export function createPreferenceSnapshot<T>(initial: T) {
  const listeners = createSubscriptions()
  let value = initial
  let loaded = false
  return {
    get value() { return value },
    get loaded() { return loaded },
    subscribe: listeners.subscribe,
    publish(next: T) {
      value = next
      loaded = true
      listeners.notifySnapshot()
      return value
    },
    reset(next: T, ready = false) {
      value = next
      loaded = ready
      listeners.clear()
    },
  }
}
