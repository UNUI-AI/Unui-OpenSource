import { revealNotificationTarget } from '../../ui/notificationPolicy'
import { toast } from '../../ui/toast'
import { panelStyles } from '../../design/layoutStyles'
import { DesignEmptyState } from '../../design/emptyState'
import { OviaLoadingMark } from '../../design/identity'
import { useAbortableEffect } from '../../hooks/useAbortableEffect'
import { InlineAlert } from '../../design/feedback'
import React from 'react'
import { useTranslation } from 'react-i18next'
import { getDesktopBridge } from '../../desktop/bridge'

export function CodingWorkspace({ panel, onNavigate }: {
  panel: string
  onNavigate: (destination: `panel:${string}`) => void
}) {
  const { t } = useTranslation()
  const host = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    const surface = host.current!
    const selected = () => {
      if (surface.dataset.activePanel) onNavigate(`panel:${surface.dataset.activePanel}`)
    }
    surface.addEventListener('ovia-panel-selected', selected)
    const openProjectLink = async (event: MouseEvent) => {
      const anchor = event.composedPath().find((node): node is HTMLAnchorElement => node instanceof HTMLAnchorElement)
      const url = anchor?.getAttribute('href')
      if (event.button !== 0 || !url || !/^ovia:\/\/project\//i.test(url)) return
      event.preventDefault()
      try {
        const target = await getDesktopBridge()?.productionRuns?.resolveLink(url)
        if (target && await revealNotificationTarget({
          projectId: target.projectId, runId: target.runId, artifactId: target.artifactId,
          nodeIds: target.nodeId ? [target.nodeId] : undefined,
        })) return
      } catch { /* A previously shared project or artifact may have been removed. */ }
      toast(t('library.projectLinkUnavailable'), 'error')
    }
    surface.addEventListener('click', openProjectLink, true)
    return () => {
      surface.removeEventListener('click', openProjectLink, true)
      surface.removeEventListener('ovia-panel-selected', selected)
    }
  }, [onNavigate, t])
  const api = React.useMemo(() => getDesktopBridge()?.harness, [])
  const [revision, refresh] = React.useReducer((n) => n + 1, 0)
  const [ready, setReady] = React.useState(false)
  const [error, setError] = React.useState('')
  React.useEffect(() => api?.onRestart(refresh), [api])
  useAbortableEffect(effectSignal => {
    if (!api) {
      setError('请在 Unui 桌面端打开日常工作台')
      return
    }
    setReady(false)
    setError('')
    void api
      .mount()
      .then(() => {
        if (!effectSignal.aborted) setReady(true)
      })
      .catch((e) => {
        if (!effectSignal.aborted) setError(String(e))
      })
    return () => {
      void api.unmount().catch(() => {})
    }
  }, [api, revision])
  return (
    <main className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-ovia-paper">
      <div className="relative min-h-0 flex-1">
        <div ref={host} data-requested-panel={panel} id="ovia-coding-panels" className="peer absolute inset-0 data-[panel-unavailable=true]:invisible" />
        <div role="status" className="absolute inset-0 hidden place-items-center peer-data-[panel-unavailable=true]:grid">
          <DesignEmptyState density="compact" title={t('appShell.library.unavailablePanel')} />
        </div>
        {!ready && !error && (
          <div className={panelStyles.overlay}>
            <OviaLoadingMark size={20} />
          </div>
        )}
        {error && (
          <InlineAlert tone="error" className="relative m-4">
            {error}
          </InlineAlert>
        )}
      </div>
    </main>
  )
}
