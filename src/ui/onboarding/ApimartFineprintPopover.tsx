import { WorkbenchButton } from '../../design/actions'
import { Surface } from '../../design/surface'
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { AnchoredPopover } from '../../design'
import type { ApimartCatalogCounts } from './onboardingModelAvailability'

export function ApimartFineprintPopover({
  counts,
  open,
  onOpenChange,
}: {
  counts: ApimartCatalogCounts
  open: boolean
  onOpenChange: (next: boolean) => void
}): JSX.Element {
  const { t } = useTranslation()
  const triggerRef = React.useRef<HTMLButtonElement | null>(null)
  const closeTimerRef = React.useRef<number | null>(null)

  const clearCloseTimer = React.useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }, [])

  const scheduleClose = React.useCallback(() => {
    clearCloseTimer()
    closeTimerRef.current = window.setTimeout(() => {
      onOpenChange(false)
    }, 140)
  }, [clearCloseTimer, onOpenChange])

  React.useEffect(() => () => clearCloseTimer(), [clearCloseTimer])

  const items: ReadonlyArray<{ id: string; heading: string; body: string }> = [
    {
      id: 'models',
      heading: t('onboardingProviders.apimartConnect.fineprint.modelsHeading', { total: counts.total }),
      body: t('onboardingProviders.apimartConnect.fineprint.modelsBody', {
        image: counts.image,
        video: counts.video,
        audio: counts.audio,
        text: counts.text,
      }),
    },
    {
      id: 'latest',
      heading: t('onboardingProviders.apimartConnect.fineprint.latestHeading'),
      body: t('onboardingProviders.apimartConnect.fineprint.latestBody'),
    },
    {
      id: 'savings',
      heading: t('onboardingProviders.apimartConnect.fineprint.savingsHeading'),
      body: t('onboardingProviders.apimartConnect.fineprint.savingsBody'),
    },
    {
      id: 'cost',
      heading: t('onboardingProviders.apimartConnect.fineprint.costHeading'),
      body: t('onboardingProviders.apimartConnect.fineprint.costBody'),
    },
    {
      id: 'refund',
      heading: t('onboardingProviders.apimartConnect.fineprint.refundHeading'),
      body: t('onboardingProviders.apimartConnect.fineprint.refundBody'),
    },
  ]

  return (
    <div
      className="inline-flex"
      onMouseEnter={() => {
        clearCloseTimer()
        onOpenChange(true)
      }}
      onMouseLeave={scheduleClose}
    >
      <WorkbenchButton size="xs" variant="ghost"
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        data-apimart-fineprint-trigger

      >
        {t('onboardingProviders.apimartConnect.fineprintNote')}
      </WorkbenchButton>
      {open ? (
        <AnchoredPopover
          anchorRef={triggerRef}
          align="end"
          side="bottom"
          gap={8}
          onClose={() => onOpenChange(false)}
        >
          <Surface padding="none"
            role="region"
            aria-label={t('onboardingProviders.apimartConnect.fineprintAria')}
            data-apimart-fineprint-popover
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleClose} className="flex w-[440px] max-w-[calc(100vw-32px)] flex-col gap-2 p-3 text-left font-normal shadow-ovia-lg"
          >
            {items.map((item) => (
              <div key={item.id} className="text-caption leading-relaxed text-ovia-ink-60" data-apimart-fineprint-item={item.id}>
                <span className="font-semibold text-ovia-ink">{item.heading}</span>
                <span className="ml-1.5">{item.body}</span>
              </div>
            ))}
            <div className="border-t border-ovia-line-soft pt-2 text-caption font-normal text-ovia-ink-40">
              {t('onboardingProviders.apimartConnect.fineprint.footer')}
            </div>
          </Surface>
        </AnchoredPopover>
      ) : null}
    </div>
  )
}
