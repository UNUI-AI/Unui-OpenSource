import { panelStyles } from '../../design/layoutStyles'
import { WorkbenchButton } from '../../design/actions'
import { OviaLoadingMark } from '../../design/identity'
import { useAbortableEffect } from '../../hooks/useAbortableEffect'
import React from 'react'
import { useTranslation } from 'react-i18next'
import { getDesktopBridge } from '../../desktop/bridge'
import { InlineAlert } from '../../design/feedback'
import { SettingsGroup } from '../../design/settings'

type Outlet = 'conversation' | 'shortcuts' | 'permissions' | 'presets' | 'builtins' | 'extensions'

function notifyLayout() {
  // Notify after React has attached or removed all of this page's outlets.
  queueMicrotask(() => document.dispatchEvent(new Event('ovia-settings-layout')))
}

export function SettingsOutlet({ name }: { name: Outlet }) {
  const { t } = useTranslation()
  const title = t(`settings.groups.${name}`)
  if (name === 'presets') return <details className="rounded-ovia border border-ovia-line bg-ovia-paper px-3 has-[[data-settings-outlet]:empty]:hidden">
    <summary className="cursor-pointer py-3 text-body-sm font-medium text-ovia-ink">{title}</summary>
    <div data-settings-outlet={name} ref={notifyLayout} />
  </details>
  return <SettingsGroup title={title}
    className="has-[[data-settings-outlet]:empty]:hidden" contentClassName="px-3">
    <div data-settings-outlet={name} ref={notifyLayout} />
  </SettingsGroup>
}

export function SettingsContributions() {
  const { t } = useTranslation()
  const api = React.useMemo(() => getDesktopBridge()?.harness, [])
  const [error, setError] = React.useState('')
  const [loading, setLoading] = React.useState(true)
  const [attempt, retry] = React.useReducer((n: number) => n + 1, 0)
  useAbortableEffect(effectSignal => {
    if (!api) {
      setLoading(false)
      return
    }
    setError('')
    setLoading(true)
    const off = api.onRestart(retry)
    void api.mountSettings().catch(e => {
      if (!effectSignal.aborted) setError(e instanceof Error ? e.message : String(e))
    }).finally(() => { if (!effectSignal.aborted) setLoading(false) })
    return () => {
      off()
      void api.unmountSettings().catch(() => {})
    }
  }, [attempt, api])
  return <>
    <div id="ovia-coding-settings" className="contents" />
    {error || !api ? <InlineAlert tone="error" className="mx-5 mb-2">
      <span>{error || t('settings.codingUnavailable')}</span>
      {api && <WorkbenchButton size="xs" variant="ghost" type="button" className="ml-2 underline" onClick={retry}>{t('common.retry')}</WorkbenchButton>}
    </InlineAlert> : loading && <div role="status" aria-label={t('common.loading')} className={panelStyles.overlay}>
      <OviaLoadingMark size={20} decorative />
    </div>}
  </>
}
