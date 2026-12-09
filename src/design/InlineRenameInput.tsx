import { useRef, useState } from 'react'
import { DesignTextInput } from './forms'

type InlineRenameInputProps = {
  value: string
  label: string
  selectOnFocus?: boolean
  onCommit: (value: string) => void
  onCancel: () => void
}

/** A compact row editor. Enter and blur commit once, Escape discards the draft. */
export function InlineRenameInput({ value, label, selectOnFocus, onCommit, onCancel }: InlineRenameInputProps) {
  const [draft, setDraft] = useState(value)
  const finished = useRef(false)
  const finish = (cancel = false) => {
    if (finished.current) return
    finished.current = true
    if (cancel) onCancel()
    else onCommit(draft)
  }
  return <DesignTextInput autoFocus size="xs" aria-label={label} value={draft}
    className="min-w-0 flex-1" classNames={{ input: 'h-6 min-h-0 px-1 text-caption' }}
    onFocus={event => { if (selectOnFocus) event.currentTarget.select() }}
    onChange={event => setDraft(event.currentTarget.value)}
    onClick={event => event.stopPropagation()}
    onBlur={() => finish()}
    onKeyDown={event => {
      if (event.nativeEvent.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return
      event.preventDefault()
      event.stopPropagation()
      finish(event.key === 'Escape')
    }}
  />
}
