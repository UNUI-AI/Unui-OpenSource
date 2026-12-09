import { InlineAlert } from '../../design/feedback'
import { DesignBadge } from '../../design/status'
import React, { type JSX } from 'react'
import { IconTrash } from '@tabler/icons-react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { IconActionButton } from '../../design'
import type { CapabilityDraftErrorCode } from './capabilityContractDraft'

export function capabilityFieldError(t: TFunction, code?: CapabilityDraftErrorCode): string | undefined {
  return code ? t(`onboardingProviders.workspace.capability.editor.errors.${code}`) : undefined
}

export function ErrorText({ code }: { code?: CapabilityDraftErrorCode }): JSX.Element | null {
  const { t } = useTranslation()
  const error = capabilityFieldError(t, code)
  return error ? <InlineAlert tone="error" as="span" className="mt-1">{error}</InlineAlert> : null
}

export function CapabilityModeEditorHeader({
  modeName,
  isDefault,
  canRemove,
  onSetDefault,
  onRemove,
}: {
  modeName: string
  isDefault: boolean
  canRemove: boolean
  onSetDefault: () => void
  onRemove: () => void
}): JSX.Element {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-12 items-center gap-3 border-b border-ovia-line px-4 py-2.5">
      <label className="inline-flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-body-sm font-semibold text-ovia-ink">
        <input
          type="radio"
          name="default-capability-mode"
          checked={isDefault}
          onChange={onSetDefault}
          className="size-4 accent-ovia-accent"
        />
        <span className="min-w-0 break-words">
          {modeName || t('onboardingProviders.workspace.capability.editor.unnamedMode')}
        </span>
        {isDefault ? (
          <DesignBadge size="xs" className="shrink-0">
            {t('onboardingProviders.workspace.capability.editor.defaultMode')}
          </DesignBadge>
        ) : null}
      </label>
      <span title={!canRemove ? t('onboardingProviders.workspace.capability.editor.keepOneMode') : undefined}>
        <IconActionButton
          disabled={!canRemove}
          onClick={onRemove}
          aria-label={t('onboardingProviders.workspace.capability.editor.removeMode')}
          title={
            canRemove
              ? t('onboardingProviders.workspace.capability.editor.removeMode')
              : t('onboardingProviders.workspace.capability.editor.keepOneMode')
          }
          className="size-11 text-ovia-ink-40 hover:text-workbench-danger sm:size-8"
          icon={<IconTrash size={16} stroke={1.8} aria-hidden="true" />}
        />
      </span>
    </div>
  )
}
