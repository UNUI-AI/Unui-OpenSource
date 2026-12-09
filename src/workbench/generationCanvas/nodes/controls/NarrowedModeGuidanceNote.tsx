import { WorkbenchButton, WorkbenchIconButton } from '../../../../design/actions'
// 被收窄的模式那一行「指路」提示。
//
// B3：它住在参考行的行尾，是一句 12px 的 --ovia-ink60 小字（统一规则 5），不是彩色提示条。
// 换家动作是行内文字按钮（墨色 + 下划线），另有低调的 IconX 允许整行关闭；都不弹确认。
import React from 'react'
import { useTranslation } from 'react-i18next'
import { IconX } from '../../../../vendor/tablerIcons'
import { cn } from '../../../../utils/cn'
import { translateModelDisplayText } from '../../../../i18n/modelDisplayText'
import type { NarrowedModeGuidance } from './narrowedModeGuidance'

export default function NarrowedModeGuidanceNote({
  guidance,
  currentVendorName,
  onSwitch,
  onDismiss,
}: {
  guidance: NarrowedModeGuidance
  /** 当前供应商显示名（提示里的「Runway 上没有…」那个 Runway）。 */
  currentVendorName: string
  onSwitch: (value: string, vendor: string) => void
  onDismiss: () => void
}) {
  const { t } = useTranslation()
  // 模式名用模型自己的真名（vendorTerm），翻译交给 translateModelDisplayText——与模式栏同一个口径。
  // 引号与分隔符都住在译文里（narrowedModeName / narrowedModeSeparator），代码不拼标点。
  const modes = guidance.hiddenModeTerms
    .map((term) => t('generationCommon.parameters.narrowedModeName', { mode: translateModelDisplayText(term) }))
    .join(t('generationCommon.parameters.narrowedModeSeparator'))

  return (
    <div className={cn('flex items-baseline gap-1 text-ovia-ink-60 text-caption leading-tight')} data-testid="narrowed-mode-guidance">
      <span className={cn('min-w-0')}>
        {guidance.kind === 'switch' ? (
          <>
            {t('generationCommon.parameters.narrowedModeSwitch', {
              vendor: currentVendorName,
              modes,
              targetVendor: guidance.target.vendorName,
            })}{' '}
            <WorkbenchButton size="xs" variant="ghost"
              type="button"
              className="p-0 underline underline-offset-2"
              onClick={() => onSwitch(guidance.target.value, guidance.target.vendor)}
            >
              {t('generationCommon.parameters.narrowedModeSwitchAction', {
                targetVendor: guidance.target.vendorName,
              })}
            </WorkbenchButton>
          </>
        ) : (
          t('generationCommon.parameters.narrowedModeNone', { modes })
        )}
      </span>
      <WorkbenchIconButton size="sm" icon={<IconX aria-hidden="true" />}
        type="button"
        className="size-4 shrink-0"
        label={t('generationCommon.parameters.narrowedModeGuidanceDismiss')}
        onClick={onDismiss}
      />
    </div>
  )
}
