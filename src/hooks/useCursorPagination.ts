import { useState } from 'react'

export function useCursorPagination<T>() {
  const [history, setHistory] = useState<T[]>([])
  return {
    cursor: history.at(-1),
    next: (cursor: T) => setHistory(previous => [...previous, cursor]),
    previous: () => setHistory(previous => previous.slice(0, -1)),
    reset: () => setHistory([]),
  }
}
