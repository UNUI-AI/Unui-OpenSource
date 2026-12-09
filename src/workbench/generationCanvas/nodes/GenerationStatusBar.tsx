import { WorkbenchButton } from '../../../design/actions'
import { StatusDot } from '../../../design/status'
import React, { type JSX } from 'react'
import { useReducedProcessMotion } from './useReducedProcessMotion'
import { cn } from '../../../utils/cn'
import type { GenerationFeedback } from '../../observability/generationFeedback'

export function GenerationStatusBar({ feedback, overlay = false, action }: {
  feedback: GenerationFeedback
  overlay?: boolean
  action?: { label: string; onClick: () => void }
}): JSX.Element {
  const reduced = useReducedProcessMotion()
  const dot = React.useRef<HTMLSpanElement>(null)
  React.useEffect(() => {
    if (reduced || !feedback.active) return
    const animation = dot.current?.animate([{ opacity: 0.5 }, { opacity: 1 }, { opacity: 0.5 }], { duration: 1600, iterations: Infinity })
    return () => animation?.cancel()
  }, [reduced, feedback.active])
  const tone = feedback.phase === 'failed' ? 'danger'
    : feedback.late ? 'warning' : feedback.phase === 'queued' ? 'neutral' : 'info'
  return (
    <span data-generation-status data-phase={feedback.phase} data-reduced-motion={reduced}
      className={cn('inline-flex max-w-full items-center gap-2 rounded-full px-2 py-1 text-caption font-medium leading-snug',
        overlay ? 'bg-ovia-paper/90 text-ovia-ink-60' : 'bg-ovia-ink-05 text-ovia-ink-60', feedback.phase === 'failed' && 'text-ovia-danger')}>
      <StatusDot ref={dot} data-process-dot tone={tone} />
      <span data-generation-message className="tabular-nums">{feedback.message}</span>
      {feedback.percent !== undefined ? <span className="font-ovia-mono tabular-nums">{Math.round(feedback.percent)}%</span> : null}
      {action ? <WorkbenchButton size="xs" variant="ghost" type="button" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); action.onClick() }}>{action.label}</WorkbenchButton> : null}
    </span>
  )
}
