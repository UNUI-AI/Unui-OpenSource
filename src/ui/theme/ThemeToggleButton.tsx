import { WorkbenchIconButton } from '../../design/actions'
import React, { type JSX } from 'react'
import { IconMoonStars, IconSun } from '../../vendor/tablerIcons'
import { cn } from '../../utils/cn'
import { useOviaColorScheme } from '../../theme/colorScheme'
import { useTranslation } from 'react-i18next'

type ThemeToggleButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement>

export function ThemeToggleButton({ className, ...props }: ThemeToggleButtonProps): JSX.Element {
  const { t } = useTranslation()
  const { isDark, toggleColorScheme } = useOviaColorScheme()
  const label = isDark ? t('theme.switchToLight') : t('theme.switchToDark')
  const Icon = isDark ? IconSun : IconMoonStars

  return (
    <WorkbenchIconButton size="md" label={props['aria-label'] ?? label} icon={<Icon   aria-hidden="true" />}
      {...props}
      type={props.type ?? 'button'}
      
      aria-pressed={isDark}
      title={props.title ?? label}
      onClick={(event) => {
        props.onClick?.(event)
        if (!event.defaultPrevented) toggleColorScheme()
      }}
      className={className}
    />
  )
}
