import { Surface } from '../../design/surface'
import { InlineAlert } from '../../design/feedback'
import React from 'react'
import { useTranslation } from 'react-i18next'
import { WorkbenchButton } from '../../design'
import { isDialogPhase } from '../../ui/app-shell/updateDialogView'
import type { Updater } from '../../ui/app-shell/useUpdater'

export function SoftwareUpdateRow({ update, requestClose }: { update: Updater; requestClose: () => Promise<boolean> }) {
  const { t } = useTranslation()
  if (!update.supported || !update.canCheckUpdates) return null

  const showDetails = Boolean(update.latestVersion && isDialogPhase(update.phase, update.errorStage))
  const checkFailed = update.phase === 'error' && !showDetails
  function statusText() {
    switch (update.phase) {
      case 'checking': return t('about.checkingEllipsis')
      case 'up-to-date': return t('about.upToDate')
      case 'available': return t('updateReminder.badge.available', { version: update.latestVersion })
      case 'downloading': return t('updateReminder.badge.downloading', { percent: update.percent })
      case 'downloaded': return t('updateReminder.dialog.readyTitle', { version: update.latestVersion })
      case 'error':
        if (checkFailed) return t('settings.about.checkFailed')
        return t(update.errorStage === 'install' ? 'updateReminder.dialog.installFailedTitle' : 'updateReminder.dialog.failedTitle')
      default: return t('settings.about.autoCheck')
    }
  }

  async function handleAction() {
    if (!showDetails) update.check()
    else if (await requestClose()) update.openDialog()
  }

  return (
    <Surface as="section" padding="none" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3" aria-labelledby="about-updates-title">
      <div className="min-w-0">
        <h3 id="about-updates-title" className="m-0 text-body-sm font-semibold text-ovia-ink">{t('settings.about.groupUpdate')}</h3>
        {update.phase === 'error' || update.phase === 'up-to-date' ? (
          <InlineAlert className="mt-1" tone={update.phase === 'error' ? 'error' : 'success'}>{statusText()}</InlineAlert>
        ) : <InlineAlert tone="info" className="mb-0 mt-1">{statusText()}</InlineAlert>}
      </div>
      <WorkbenchButton size="sm" variant="default" loading={update.phase === 'checking'} onClick={() => { void handleAction() }}>
        {showDetails ? t('settings.about.viewUpdate') : checkFailed ? t('common.retry') : t('about.checkUpdate')}
      </WorkbenchButton>
    </Surface>
  )
}
