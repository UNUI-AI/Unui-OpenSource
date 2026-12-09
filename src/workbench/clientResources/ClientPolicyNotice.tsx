import React from 'react'
import { compareCatalogVersions } from './catalogVersion'
import { useTranslation } from 'react-i18next'
import { DesignModal, WorkbenchButton } from '../../design'
import { InlineAlert } from '../../design/feedback'
import { resolveClientPolicy } from './clientPolicy'
import { useClientResources } from './useClientResources'

export function ClientPolicyNotice() {
  const { t } = useTranslation()
  const { api, state } = useClientResources()
  const [dismissed, setDismissed] = React.useState('')
  const [error, setError] = React.useState('')
  const [working, setWorking] = React.useState(false)
  if (!api || !state) return null
  const { policy } = state.catalog
  const { release, belowMinimum, required, recommended } = resolveClientPolicy(state)
  const notice = policy.announcement.trim()
  if (!required && !recommended && !notice) return null
  const key = JSON.stringify([policy.update_mode, release?.id, policy.minimum_version, notice, policy.changelog])
  if (!required && dismissed === key) return null
  const close = () => {
    if (!required) setDismissed(key)
  }
  const act = async (operation: () => Promise<unknown>) => {
    setError('')
    setWorking(true)
    try {
      await operation()
    } catch (cause) {
      setError(String(cause))
    } finally {
      setWorking(false)
    }
  }
  const validRelease =
    release && (!belowMinimum || compareCatalogVersions(release.version, policy.minimum_version) >= 0)
  return (
    <DesignModal
      opened
      title={t(
        required
          ? 'clientResources.required'
          : recommended
            ? 'clientResources.recommended'
            : 'clientResources.announcement',
      )}
      onClose={close}
      closeOnEscape={!required}
      closeOnClickOutside={!required}
      withCloseButton={!required}
      centered
      actions={
        <div className="flex flex-wrap justify-end gap-2">
          {required && (
            <WorkbenchButton disabled={working} onClick={() => void act(() => api.refresh())}>
              {t('clientResources.refresh')}
            </WorkbenchButton>
          )}
          {!required && <WorkbenchButton onClick={close}>{t('common.close')}</WorkbenchButton>}
          {(required || recommended) && validRelease && release && (
            <WorkbenchButton
              variant="primary"
              disabled={working}
              onClick={() => void act(() => api.openRelease(release.id))}
            >
              {t('clientResources.download')}
            </WorkbenchButton>
          )}
        </div>
      }
    >
      <div className="space-y-3 text-body-sm">
        {belowMinimum ? (
          <InlineAlert tone="warning">
            {t('clientResources.floor', { current: state.appVersion, minimum: policy.minimum_version })}
          </InlineAlert>
        ) : (
          (required || recommended) &&
          release && <p>{t('clientResources.newer', { current: state.appVersion, latest: release.version })}</p>
        )}
        {(required || recommended) && (release?.changelog || policy.changelog) && (
          <p className="whitespace-pre-wrap break-words">{release?.changelog || policy.changelog}</p>
        )}
        {notice && <p className="whitespace-pre-wrap break-words">{notice}</p>}
        {state.offline && <InlineAlert tone="info">{t('clientResources.offline')}</InlineAlert>}
        {required && !validRelease && <InlineAlert tone="warning">{t('clientResources.noRelease')}</InlineAlert>}
        {(error || (required && state.error)) && <InlineAlert tone="error">{error || state.error}</InlineAlert>}
      </div>
    </DesignModal>
  )
}
