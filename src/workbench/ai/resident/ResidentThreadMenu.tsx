import { textStyles } from '../../../design/layoutStyles'
import { WorkbenchIconButton, WorkbenchButton } from '../../../design/actions'
import { InlineAlert } from '../../../design/feedback'
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { useAgentTraceDirectory } from '../../../desktop/useAgentTraceDirectory'
import { cn } from '../../../utils/cn'

export type ResidentThreadEntry = Readonly<{
  laneName: string
}>

export function ResidentThreadMenu({
  lanes,
  activeLane,
  onNewThread,
  onActivateThread,
  onRemoveThread,
  onClose,
}: {
  lanes: readonly ResidentThreadEntry[]
  activeLane: string
  onNewThread: () => void
  onActivateThread: (laneName: string) => void
  onRemoveThread: (laneName: string) => void
  onClose: () => void
}): JSX.Element {
  const { t } = useTranslation()
  const trace = useAgentTraceDirectory()
  return (
    <div
      className="absolute right-2 top-10 z-50 w-[280px] rounded-ovia border border-ovia-line bg-ovia-paper p-1 shadow-ovia-lg"
      data-agent-thread-menu="true"
      role="menu"
    >
      <div className="flex items-center gap-1.5 px-2 py-1 text-micro text-ovia-ink-60">
        <span>{t('agentResident.threads')}</span>
        <WorkbenchButton size="xs" variant="ghost" type="button" onClick={() => { onNewThread(); onClose() }}>
          {t('agentResident.newThread')}
        </WorkbenchButton>
      </div>
      {lanes.map((thread) => (
        <div
          key={thread.laneName}
          className={cn('flex items-center gap-1 rounded-ovia-sm px-2 py-1', thread.laneName === activeLane && 'bg-ovia-accent-soft')}
        >
          <button
            type="button"
            className={textStyles.selectableTitle}
            onClick={() => { onActivateThread(thread.laneName); onClose() }}
          >
            {thread.laneName === 'main' ? t('agentResident.untitledThread') : thread.laneName}
          </button>
          <WorkbenchIconButton size="sm" label={t('agentResident.removeThread')} icon={<>×</>}
            type="button"

            onClick={() => onRemoveThread(thread.laneName)}
          />
        </div>
      ))}
      {trace.available ? (
        <div className="mt-1 border-t border-ovia-line pt-1">
          <button
            type="button"
            role="menuitem"
            data-agent-trace-open="session"
            disabled={trace.busy}
            className="w-full rounded-ovia-sm px-2 py-2 text-left text-caption text-ovia-ink-60 hover:bg-ovia-ink-05 disabled:opacity-50"
            onClick={() => { void trace.open(activeLane) }}
          >
            {t(trace.busy ? 'settings.general.trace.opening' : 'agentResident.viewTrace')}
          </button>
          {trace.message ? <InlineAlert tone="error">{trace.message}</InlineAlert> : null}
        </div>
      ) : null}
    </div>
  )
}
