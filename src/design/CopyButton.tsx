import { IconCheck, IconCopy } from '@tabler/icons-react'
import { useClipboardFeedback } from '../hooks/useClipboardFeedback'
import { WorkbenchButton, type WorkbenchButtonProps } from './actions'

export type CopyButtonProps = Omit<WorkbenchButtonProps, 'children' | 'onClick' | 'onError'> & {
  text: string
  label: string
  copiedLabel: string
  onCopied?: () => void
  onCopyError?: (error: unknown) => void
  iconOnly?: boolean
  withIcon?: boolean
  stopPropagation?: boolean
}

export function CopyButton({ text, label, copiedLabel, onCopied, onCopyError, iconOnly = false, withIcon = true, stopPropagation, ...props }: CopyButtonProps) {
  const { copy, copied } = useClipboardFeedback()
  const done = copied === text
  return <WorkbenchButton size="sm" {...props} aria-label={iconOnly ? (done ? copiedLabel : label) : props['aria-label']} onClick={event => {
    if (stopPropagation) event.stopPropagation()
    void copy(text, text).then(success => { if (success) onCopied?.() }, error => onCopyError?.(error))
  }}>
    {withIcon && (done ? <IconCheck aria-hidden /> : <IconCopy aria-hidden />)}
    <span aria-live="polite" className={iconOnly ? 'sr-only' : undefined}>{done ? copiedLabel : label}</span>
  </WorkbenchButton>
}
