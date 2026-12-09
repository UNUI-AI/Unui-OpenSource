import { InlineAlert } from '../../design/feedback'
import React from 'react'
import { IconExternalLink } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { WorkbenchButton } from '../../design'
import { APIMART_REGISTER_URL } from './apimartConnectRoute'

export function ApimartTopUpNotice({ recheck }: { recheck: () => void }) {
  const { t } = useTranslation()
  const openBilling = () => {
    const url = new URL(APIMART_REGISTER_URL)
    url.pathname = '/billing'
    window.open(url.href, '_blank', 'noopener')
  }
  return <InlineAlert tone="warning" data-apimart-topup>
    <p className="m-0 text-ovia-warning-ink">{t('modelSetup.apimartVerification.topupBody')}</p>
    <div className="flex flex-wrap items-center gap-2">
      <WorkbenchButton size="sm" variant="primary" iconTier="corner" onClick={openBilling}>
        {t('modelSetup.apimartVerification.topup')}<IconExternalLink aria-hidden />
      </WorkbenchButton>
      <WorkbenchButton size="sm" onClick={recheck}>{t('modelSetup.apimartVerification.recheck')}</WorkbenchButton>
    </div>
    <p className="text-caption text-ovia-ink-60">{t('modelSetup.apimartVerification.delayed')}</p>
  </InlineAlert>
}
