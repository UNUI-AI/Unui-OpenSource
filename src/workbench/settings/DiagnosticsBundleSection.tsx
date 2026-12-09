import { InlineAlert } from '../../design/feedback'
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { IconFileZip } from '@tabler/icons-react'
import { DesignButton } from '../../design'
import { getDesktopBridge } from '../../desktop/bridge'
import type { DiagnosticsExportResult } from '../../../electron/shared/contracts/diagnostics'

export function DiagnosticsBundleSection(): JSX.Element {
  const { t } = useTranslation()
  const api = getDesktopBridge()?.settings?.diagnostics
  const [pending, setPending] = React.useState<'export' | null>(null)
  const inFlight = React.useRef(false)
  const [result, setResult] = React.useState<DiagnosticsExportResult | null>(null)

  if (!api) return <></>

  const exportBundle = async (): Promise<void> => {
    if (inFlight.current) return
    inFlight.current = true
    setPending('export')
    setResult(null)
    try {
      setResult(await api.exportBundle())
    } catch {
      setResult({ ok: false, reason: 'failed' })
    } finally {
      inFlight.current = false
      setPending(null)
    }
  }

  return (
    <section className="px-3.5 py-3" data-settings-section="diagnostics" data-diagnostics-state={pending === 'export' ? 'exporting' : result?.ok ? 'saved' : result ? result.reason : 'idle'}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-[1_1_14rem]">
          <div className="text-body-sm font-medium text-ovia-ink">{t('settings.general.diagnostics.title')}</div>
          <p className="mt-0.5 text-caption leading-snug text-ovia-ink-60">{t('settings.general.diagnostics.description')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <DesignButton
            type="button"
            variant="default"
            size="xs"
            disabled={pending !== null}
            leftSection={<IconFileZip size={13} stroke={1.8} aria-hidden="true" />}
            onClick={() => { void exportBundle() }}
            className="shrink-0"
          >
            {pending === 'export' ? t('settings.general.diagnostics.exporting') : t('settings.general.diagnostics.export')}
          </DesignButton>
        </div>
      </div>
      {result ? (
        <InlineAlert className="mt-2" tone={result.ok ? 'success' : result.reason === 'canceled' ? 'info' : 'error'} data-diagnostics-result>
          {result.ok
            ? t('settings.general.diagnostics.saved', {
                count: result.entryCount,
                size: (result.totalBytes / (1024 * 1024)).toFixed(1),
              })
            : t(result.reason === 'canceled' ? 'settings.general.diagnostics.canceled' : 'settings.general.diagnostics.failed')}
        </InlineAlert>
      ) : null}
    </section>
  )
}
