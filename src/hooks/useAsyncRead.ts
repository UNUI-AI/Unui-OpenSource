import { useState } from 'react'
import { useAbortableEffect } from './useAbortableEffect'

type ReadState<T> = { value?: T; failed?: boolean }

/** Memoize read by its inputs. A refresh starts a fresh read even when those inputs are unchanged. */
export function useAsyncRead<T>(read: () => Promise<T>, revision = 0): ReadState<T> {
  const [result, setResult] = useState<{ read: typeof read; revision: number; state: ReadState<T> }>()
  useAbortableEffect(signal => {
    async function load() {
      let state: ReadState<T>
      try {
        state = { value: await read() }
      } catch {
        state = { failed: true }
      }
      if (!signal.aborted) setResult({ read, revision, state })
    }
    void load()
  }, [read, revision])
  return result?.read === read && result.revision === revision ? result.state : {}
}
