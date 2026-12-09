import { listStyles } from './layoutStyles'
import type React from 'react'
import type { JSX } from 'react'
import { UnstyledButton } from '@mantine/core'
import { IconArrowLeft, IconChevronRight } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { IconActionButton } from './actions'
import { ICON_TIERS } from './iconTiers'
import { DividedList } from './surface'
import { cn } from '../utils/cn'

export type SettingsPageHeaderProps = {
  title: React.ReactNode
  subtitle?: React.ReactNode
  onBack?: () => void
  backLabel?: string
  backAutoFocus?: boolean
  backButtonRef?: React.Ref<HTMLButtonElement>
  actions?: React.ReactNode
  boardAnchor?: string
  className?: string
}

export function SettingsPageHeader({
  title,
  subtitle,
  onBack,
  backLabel,
  backAutoFocus = false,
  backButtonRef,
  actions,
  boardAnchor,
  className,
}: SettingsPageHeaderProps): JSX.Element {
  const { t } = useTranslation()
  const resolvedBackLabel = backLabel ?? t('common.back')
  return (
    <header
      data-board={boardAnchor}
      className={cn(
        'flex min-h-16 flex-none items-center gap-3 py-3 border-b border-ovia-line bg-ovia-paper px-5 pr-14',
        className,
      )}
    >
      {onBack ? (
        <IconActionButton
          ref={backButtonRef}
          data-model-settings-back
          autoFocus={backAutoFocus}
          onClick={onBack}
          aria-label={resolvedBackLabel}
          title={resolvedBackLabel}
          className="size-8 shrink-0 text-ovia-ink-60 hover:bg-ovia-ink-05 hover:text-ovia-ink"
          icon={<IconArrowLeft size={ICON_TIERS.tool.size} stroke={ICON_TIERS.tool.stroke} aria-hidden="true" />}
        />
      ) : null}
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-title font-semibold tracking-tight leading-5 text-ovia-ink">{title}</h2>
        {subtitle ? (
          <p className="mt-1 text-caption leading-4 text-ovia-ink-60">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  )
}

export type SettingsGroupProps = {
  title?: React.ReactNode
  titleId?: string
  headerRight?: React.ReactNode
  children: React.ReactNode
  className?: string
  contentClassName?: string
  boardAnchor?: string
  sectionId?: string
}

export function SettingsGroup({
  title,
  titleId,
  headerRight,
  children,
  className,
  contentClassName,
  boardAnchor,
  sectionId,
}: SettingsGroupProps): JSX.Element {
  return (
    <section
      data-board={boardAnchor}
      data-settings-section={sectionId}
      aria-labelledby={titleId}
      className={cn('space-y-2', className)}
    >
      {title || headerRight ? (
        <div className="flex items-baseline gap-3 px-0.5">
          {title ? (
            <h3 id={titleId} className="min-w-0 flex-1 text-caption font-semibold text-ovia-ink-60">
              {title}
            </h3>
          ) : <span className="flex-1" />}
          {headerRight ? (
            <div className="shrink-0 text-micro text-ovia-ink-40">{headerRight}</div>
          ) : null}
        </div>
      ) : null}
      <DividedList className={cn('overflow-hidden', contentClassName)}>{children}</DividedList>
    </section>
  )
}

export type SettingsRowProps = {
  title: React.ReactNode
  subtitle?: React.ReactNode
  /** 仅限 Tier A 真实外部实体（供应商 / 模型家族 / 外部 AI 助手 / MCP / 本机引擎 / Ovia 自身）。 */
  leadingLogo?: React.ReactNode
  trailing?: React.ReactNode
  chevron?: boolean
  onClick?: () => void
  disabled?: boolean
  className?: string
  boardAnchor?: string
  sectionId?: string
  ariaLabel?: string
  dataAttrs?: Record<string, string | undefined>
} & Record<`data-${string}`, string | undefined>

export function SettingsRow({
  title,
  subtitle,
  leadingLogo,
  trailing,
  chevron = false,
  onClick,
  disabled = false,
  className,
  boardAnchor,
  sectionId,
  ariaLabel,
  dataAttrs,
  ...rest
}: SettingsRowProps): JSX.Element {
  const inner = (
    <>
      <div className={listStyles.rowBody}>
        {leadingLogo ? <div className="shrink-0">{leadingLogo}</div> : null}
        <div className="min-w-0 flex-1">
          <div className="truncate text-body-sm font-medium leading-5 text-ovia-ink">{title}</div>
          {subtitle ? (
            <div className="mt-0.5 text-caption leading-snug text-ovia-ink-60">{subtitle}</div>
          ) : null}
        </div>
      </div>
      {trailing || chevron ? (
        <div className="flex shrink-0 items-center gap-2">
          {trailing}
          {chevron ? (
            <IconChevronRight
              size={ICON_TIERS.corner.size}
              stroke={ICON_TIERS.corner.stroke}
              className="shrink-0 text-ovia-ink-40"
              aria-hidden="true"
            />
          ) : null}
        </div>
      ) : null}
    </>
  )

  const sharedClass = cn(
    'flex min-h-12 w-full items-center gap-4 px-4 py-3 text-left',
    onClick && !disabled && 'cursor-pointer transition-colors duration-ovia-fast ease-ovia-fast hover:bg-ovia-ink-05',
    disabled && 'cursor-not-allowed opacity-50',
    className,
  )

  if (onClick) {
    return (
      <UnstyledButton
        type="button"
        disabled={disabled}
        onClick={onClick}
        aria-label={ariaLabel}
        data-board={boardAnchor}
        data-settings-section={sectionId}
        className={cn(sharedClass, 'border-0 bg-transparent')}
        {...dataAttrs}
        {...rest}
      >
        {inner}
      </UnstyledButton>
    )
  }

  return (
    <div
      data-board={boardAnchor}
      data-settings-section={sectionId}
      className={sharedClass}
      {...dataAttrs}
      {...rest}
    >
      {inner}
    </div>
  )
}

/** 统一 Tier A 品牌徽标白底描边框（浅/暗双模式自适应，与 VendorLogoImage 对齐）。 */
export function SettingsLogoFrame({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}): JSX.Element {
  return (
    <span
      className={cn(
        'grid size-7 shrink-0 place-items-center overflow-hidden rounded-ovia-sm border border-ovia-line bg-ovia-paper',
        className,
      )}
    >
      {children}
    </span>
  )
}
