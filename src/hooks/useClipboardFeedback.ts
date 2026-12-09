import { writeClipboardText } from '../workbench/common/clipboard'
import { useCallback, useEffect, useRef, useState } from 'react'

/** Tracks the most recent copy and expires feedback. Null keeps feedback until reset. */
export function useClipboardFeedback<Key extends string = string>(durationMs: number | null = 1600, write: (text: string) => void | Promise<void> = writeClipboardText) {
  const [copied, setCopied] = useState<Key | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const version = useRef(0)
  const cancel = useCallback(() => {
    version.current++
    clearTimeout(timer.current)
  }, [])
  useEffect(() => cancel, [cancel])
  const reset = useCallback(() => {
    cancel()
    setCopied(null)
  }, [cancel])
  const copy = useCallback(async (text: string, key: Key) => {
    reset()
    const current = version.current
    try {
      await write(text)
    } catch (error) {
      if (current === version.current) throw error
      return false
    }
    if (current !== version.current) return false
    setCopied(key)
    if (durationMs !== null) timer.current = setTimeout(() => setCopied(null), durationMs)
    return true
  }, [durationMs, reset, write])
  return { copy, copied, reset }
}
