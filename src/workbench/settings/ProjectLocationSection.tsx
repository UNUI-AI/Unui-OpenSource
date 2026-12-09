import { useAbortableEffect } from '../../hooks/useAbortableEffect'
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { IconFolderOpen, IconRefresh, IconSettings } from '@tabler/icons-react'
import { DesignButton, ICON_TIERS } from '../../design'
import { getDesktopBridge } from '../../desktop/bridge'
import type {
  DesktopProjectLocation,
  DesktopProjectLocationError,
  DesktopProjectLocationResult,
} from '../../desktop/settingsBridge'
import { InlineAlert } from '../../design/feedback'
import { SettingsGroup } from '../../design/settings'

const ERROR_KEY: Record<DesktopProjectLocationError, string> = {
  'not-directory': 'settings.file.projectLocationErrorNotDirectory',
  'not-writable': 'settings.file.projectLocationErrorNotWritable',
  'open-failed': 'settings.file.projectLocationErrorOpenFailed',
  'managed-by-environment': 'settings.file.projectLocationManaged',
  'inside-app': 'settings.file.projectLocationErrorInsideApp',
  missing: 'settings.file.projectLocationErrorMissing',
}

type CheckFeedback = {
  messageKey: string
}

export function ProjectLocationSection(): JSX.Element {
  const { t } = useTranslation()
  const [location, setLocation] = React.useState<DesktopProjectLocation | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [checkFeedback, setCheckFeedback] = React.useState<CheckFeedback | null>(null)

  useAbortableEffect(effectSignal => {
    const api = getDesktopBridge()?.settings?.projectLocation
    if (!api) {
      setLoading(false)
      return
    }
    void api.get()
      .then((result) => {
        if (effectSignal.aborted) return
        if (result.ok) setLocation(result.location)
        else setCheckFeedback({ messageKey: ERROR_KEY[result.error] })
      })
      .catch(() => {
        if (!effectSignal.aborted) setCheckFeedback({ messageKey: 'settings.file.projectLocationErrorUnknown' })
      })
      .finally(() => {
        if (!effectSignal.aborted) setLoading(false)
      })
  }, [t])

  const run = async (action: () => Promise<DesktopProjectLocationResult>): Promise<void> => {
    setBusy(true)
    setCheckFeedback(null)
    try {
      const result = await action()
      if (result.ok) {
        if (!result.canceled) setLocation(result.location)
      } else {
        setCheckFeedback({ messageKey: ERROR_KEY[result.error] })
      }
    } catch {
      setCheckFeedback({ messageKey: 'settings.file.projectLocationErrorUnknown' })
    } finally {
      setBusy(false)
    }
  }

  const api = getDesktopBridge()?.settings?.projectLocation
  const managed = location?.source === 'environment'
  const unavailable = loading || busy || !api

  return (
    <div className="space-y-5" data-settings-project-location aria-busy={loading || busy}>
      <SettingsGroup
        title={t('settings.file.projectLocation')}
        titleId="settings-project-location-title"
      >
        <div className="p-3.5">
          <div
            className="truncate rounded-ovia-sm border border-ovia-line-soft bg-ovia-ink-05 px-3 py-2 font-mono text-caption text-ovia-ink-80"
            data-project-location-path
            title={location?.path || undefined}
          >
            {location?.path || (loading ? t('settings.file.projectLocationLoading') : t('settings.file.projectLocationUnavailable'))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <DesignButton
              type="button"
              variant="primary"
              disabled={unavailable || managed}
              leftSection={<IconSettings size={ICON_TIERS.corner.size} stroke={ICON_TIERS.corner.stroke} aria-hidden="true" />}
              onClick={() => { if (api) void run(api.pick) }}
            >
              {t('settings.file.projectLocationChange')}
            </DesignButton>
            <DesignButton
              type="button"
              variant="default"
              disabled={unavailable || !location}
              leftSection={<IconFolderOpen size={ICON_TIERS.corner.size} stroke={ICON_TIERS.corner.stroke} aria-hidden="true" />}
              onClick={() => { if (api) void run(api.reveal) }}
            >
              {t('settings.file.projectLocationReveal')}
            </DesignButton>
            {location?.source === 'custom' ? (
              <DesignButton
                type="button"
                variant="ghost"
                disabled={unavailable}
                leftSection={<IconRefresh size={ICON_TIERS.corner.size} stroke={ICON_TIERS.corner.stroke} aria-hidden="true" />}
                onClick={() => { if (api) void run(api.reset) }}
              >
                {t('settings.file.projectLocationReset')}
              </DesignButton>
            ) : null}
          </div>
          <div className="mt-2.5 text-caption leading-relaxed text-ovia-ink-60">
            {managed ? t('settings.file.projectLocationManaged') : t('settings.file.projectLocationHint')}
          </div>
          <div
            className="mt-2"
            data-project-location-check-feedback
            data-feedback-state={checkFeedback ? 'error' : 'idle'}
            data-feedback-tone={checkFeedback ? 'error' : 'idle'}
          >
            {checkFeedback ? <InlineAlert tone="error">{t(checkFeedback.messageKey)}</InlineAlert> : null}
          </div>
        </div>
      </SettingsGroup>
    </div>
  )
}
