import React, { type JSX } from 'react'
import { DesignTextInput } from '../../design'
import { FormField } from '../../design/FormField'
import { useTranslation } from 'react-i18next'

export function ProviderProxyField({
  value,
  valid,
  onChange,
}: {
  value: string
  valid: boolean
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void
}): JSX.Element {
  const { t } = useTranslation()
  const trimmed = value.trim()
  return (
    <FormField label={t('modelSetup.proxyUrl')} hint={t('modelSetup.proxyUrlHint')}>
      <DesignTextInput
        value={value}
        onChange={onChange}
        placeholder={t('modelSetup.proxyUrlPlaceholder')}
        error={trimmed.length > 0 && !valid ? t('modelSetup.invalidProxyUrl') : undefined}
      />
    </FormField>
  )
}
