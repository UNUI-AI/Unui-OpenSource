import { InlineAlert } from '../../design/feedback'
import React from 'react'
import { IconAlertTriangle, IconExternalLink } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { openModelSettingsHome } from './apimartConnectRoute'
import { WorkbenchButton } from '../../design'

export function ApimartStatusNotice({ kind, onAction, id }: {
  kind: 'format' | 'keychain' | 'invalid' | 'offline'
  onAction: () => void
  id: string
}) {
  const { t } = useTranslation()
  const official = kind === 'format' || kind === 'invalid'
  return (
    <InlineAlert tone="error" id={id} data-apimart-key-error={kind}>
      <div className="flex items-center gap-2 font-semibold"><IconAlertTriangle size={16} aria-hidden />
        {t(`modelSetup.apimartVerification.${kind}Title`)}
      </div>
      <p>{t(`modelSetup.apimartVerification.${kind}Body`)}</p>
      <WorkbenchButton size="sm" variant="primary" iconTier="corner" onClick={onAction}>
        {official ? <>{t('onboardingProviders.apimartConnect.openSite')}<IconExternalLink aria-hidden /></> : t(kind === 'offline' ? 'modelSetup.apimartVerification.recheck' : 'modelSetup.apimartVerification.retry')}
      </WorkbenchButton>
      {kind === 'offline' && <WorkbenchButton size="xs" variant="ghost" type="button" className="ml-2" onClick={() => openModelSettingsHome({ scrollToNetwork: true })}>
        {t('modelSetup.apimartVerification.network')}
      </WorkbenchButton>}
    </InlineAlert>
  )
}
