import { useState } from 'react'
import { useDebouncedValue } from '@mantine/hooks'

/** Keep typing immediate while coalescing expensive catalog filters. Clearing always resets immediately. */
export function useSearchQuery() {
  const [query, setQuery] = useState('')
  const [debounced] = useDebouncedValue(query, 150)
  return { query, setQuery, search: query === '' ? '' : debounced }
}
