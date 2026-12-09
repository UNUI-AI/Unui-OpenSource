import { WorkbenchButton } from '../../design/actions'
import React from 'react'
import { IconInfoCircle } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

export function ApimartWaitingBanner({ at, reopen, toggle, expanded }: {
  at: number
  reopen: () => void
  toggle: () => void
  expanded: boolean
}) {
  const { t } = useTranslation()
  const time = new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return (
    <div data-apimart-waiting className="mt-4 flex items-start gap-2 rounded-field bg-ovia-accent-soft px-3 py-2 text-body-sm">
      <IconInfoCircle size={16} aria-hidden className="mt-0.5 shrink-0 text-ovia-accent" />
      <span>{t('modelSetup.apimartVerification.opened', { time })}{' '}
        <WorkbenchButton size="xs" variant="ghost" type="button" data-apimart-open-site onClick={reopen} className="hover:underline">{t('modelSetup.apimartVerification.reopen')}</WorkbenchButton>
        {' · '}
        <WorkbenchButton size="xs" variant="ghost" type="button" data-apimart-cant-open-toggle onClick={toggle} aria-expanded={expanded}>
          {t('onboardingProviders.apimartConnect.cantOpenTrigger')}
        </WorkbenchButton>
      </span>
    </div>
  )
}
