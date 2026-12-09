import { panelStyles } from './layoutStyles'
import { ActionIcon, Button, VisuallyHidden, type ActionIconProps, type ButtonProps } from '@mantine/core'
import { IconChevronDown } from '@tabler/icons-react'
import { type JSX, forwardRef, type ButtonHTMLAttributes, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '../utils/cn'
import { TEXT_BUTTON_PRESS } from './motion'
import { OviaLoadingMark } from './identity'
import { ICON_TIER_CHEVRON_CLASS, ICON_TIER_CLASSES, type IconTier } from './iconTiers'
import { oviaDesignTokens, WORKBENCH_BUTTON_LIGHT_CLASS, WORKBENCH_BUTTON_PRIMARY_CLASS } from './tokens'

const ICON_BUTTON_CLASS = 'inline-flex items-center justify-center rounded-full border-0 bg-transparent text-workbench-muted cursor-pointer transition-[background,color] duration-ovia-micro ease-ovia-out hover:bg-workbench-hover hover:text-workbench-ink disabled:opacity-40 disabled:cursor-not-allowed'

export type IconActionButtonProps = Omit<ActionIconProps, 'children'> & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'> & {
  icon: ReactNode
}

export const IconActionButton = forwardRef<HTMLButtonElement, IconActionButtonProps>(function IconActionButton({
  icon,
  className,
  disabled,
  loading = false,
  variant = 'subtle',
  ...props
}, ref): JSX.Element {
  const rootClassName = cn(
    ICON_BUTTON_CLASS, 'size-8',
    className,
  )
  const isLoading = Boolean(loading)

  return (
    <ActionIcon
      {...props}
      ref={ref}
      className={rootClassName}
      disabled={disabled || isLoading}
      loading={false}
      radius={oviaDesignTokens.radius.pill}
      variant={variant}
      aria-busy={isLoading || undefined}
    >
      {isLoading ? <OviaLoadingMark size={14} /> : icon}
    </ActionIcon>
  )
})

const BUTTON_SIZE = {
  xs: 'h-7 px-3.5 text-caption',
  sm: 'h-8 px-4 text-body-sm',
  md: 'h-9 px-4 text-body-sm',
} as const

const BUTTON_VARIANT = {
  primary: WORKBENCH_BUTTON_PRIMARY_CLASS,
  default: WORKBENCH_BUTTON_LIGHT_CLASS,
  ghost: 'border-0 bg-transparent text-ovia-ink-80 enabled:hover:bg-ovia-ink-05',
  danger: 'border-0 bg-ovia-ink text-ovia-paper enabled:hover:bg-ovia-ink-80 font-semibold',
} as const

type ActionVariant = keyof typeof BUTTON_VARIANT
type DesignButtonVariant = ActionVariant | 'filled' | 'light' | 'outline' | 'subtle' | 'gradient' | 'transparent' | 'white'
const CANONICAL_VARIANT: Record<DesignButtonVariant | 'accent', ActionVariant> = {
  primary: 'primary', default: 'default', ghost: 'ghost', danger: 'danger',
  filled: 'primary', light: 'default', outline: 'default', subtle: 'ghost',
  gradient: 'primary', transparent: 'ghost', white: 'default', accent: 'ghost',
}

function buttonClasses(size: keyof typeof BUTTON_SIZE, variant: DesignButtonVariant | 'accent') {
  return cn(
    'inline-flex items-center justify-center gap-1.5 rounded-full font-medium whitespace-nowrap cursor-pointer',
    'transition-[background,border-color,color,box-shadow,transform] duration-ovia-micro ease-ovia-out',
    'disabled:opacity-50 disabled:cursor-not-allowed',
    TEXT_BUTTON_PRESS, BUTTON_SIZE[size], BUTTON_VARIANT[CANONICAL_VARIANT[variant]],
  )
}

export type DesignButtonProps =
  Omit<ButtonProps, 'size' | 'variant'>
  & Omit<ComponentPropsWithoutRef<'button'>, 'size'>
  & {
    size?: keyof typeof BUTTON_SIZE
    variant?: DesignButtonVariant
  }

export const DesignButton = forwardRef<HTMLButtonElement, DesignButtonProps>(function DesignButton({
  children,
  className,
  disabled,
  leftSection,
  loading = false,
  radius = oviaDesignTokens.radius.pill,
  size = 'sm',
  variant = 'default',
  ...props
}, ref): JSX.Element {
  const { t } = useTranslation()
  const rootClassName = cn(buttonClasses(size, variant), className)
  const isLoading = Boolean(loading)

  return (
    <>
      <Button
        {...props}
        data-action-variant={CANONICAL_VARIANT[variant]}
        ref={ref}
        className={rootClassName}
        disabled={disabled || isLoading}
        leftSection={leftSection}
        loading={isLoading}
        loaderProps={{ children: <OviaLoadingMark size={14} />, ...props.loaderProps }}
        radius={radius}
        variant={CANONICAL_VARIANT[variant] === 'ghost' ? 'subtle' : CANONICAL_VARIANT[variant] === 'default' ? 'light' : 'filled'}
        aria-busy={isLoading || undefined}
      >
        {children}
      </Button>
      {/* Keep the live region mounted outside the busy button and Mantine's hidden loader. */}
      <VisuallyHidden role="status">{isLoading ? t('common.loading') : ''}</VisuallyHidden>
    </>
  )
})

export type WorkbenchIconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: ReactNode
  label: string
  /** md = 32px (default), sm = 28px for compact canvas/tool surfaces. */
  size?: 'inline' | 'xs' | 'sm' | 'md'
  /**
   * 图标档位（设计系统 §6 四档）。按钮说了算：`icon` 不传 size / stroke，渲染尺寸只由这里定
   * （`check:icon-semantics` 规则四）。默认 `tool` = 16 / 2，与历史渲染逐字相同。
   */
  iconTier?: IconTier
}

const WORKBENCH_ICON_BUTTON_SIZE = {
  inline: "relative size-4 after:absolute after:-inset-1.5 after:content-['']",
  xs: 'size-6',
  md: 'size-8',
  sm: 'size-7',
} as const

export const WorkbenchIconButton = forwardRef<HTMLButtonElement, WorkbenchIconButtonProps>(function WorkbenchIconButton({
  icon,
  label,
  size = 'md',
  iconTier = 'tool',
  className,
  type = 'button',
  ...props
}, ref): JSX.Element {
  const rootClassName = cn(
    ICON_BUTTON_CLASS, WORKBENCH_ICON_BUTTON_SIZE[size],
    ICON_TIER_CLASSES[iconTier],
    className,
  )

  return (
    <button
      {...props}
      ref={ref}
      className={rootClassName}
      type={type}
      aria-label={props['aria-label'] ?? label}
      title={props.title ?? label}
    >
      {icon}
    </button>
  )
})

/** High-contrast action above image or video content. Placement belongs to the preview. */
export const MediaOverlayIconButton = forwardRef<HTMLButtonElement, WorkbenchIconButtonProps>(function MediaOverlayIconButton({ className, ...props }, ref) {
  return (
    <WorkbenchIconButton
      {...props}
      ref={ref}
      iconTier="bar"
      className={cn('absolute top-4 z-[3] size-9 border border-ovia-media-ink/25 bg-ovia-overlay-chip-strong text-ovia-media-ink shadow-ovia-md backdrop-blur-sm hover:bg-ovia-paper hover:text-ovia-ink focus-visible:outline-ovia-paper', className)}
    />
  )
})

export type ActionCardProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: ReactNode
  title: string
  description: string
  variant?: 'primary' | 'default'
}

/**
 * 起始页主入口动作卡片（设计系统 §3.2）。
 * 比按钮大一个量级（280×88），用尺寸/形态/位置三重区隔承载页面级主操作；
 * 一页至多一张 primary。低频操作不要用它（用 WorkbenchButton）。
 */
export const ActionCard = forwardRef<HTMLButtonElement, ActionCardProps>(function ActionCard({
  icon,
  title,
  description,
  variant = 'default',
  className,
  type = 'button',
  ...props
}, ref): JSX.Element {
  const isPrimary = variant === 'primary'
  return (
    <button
      {...props}
      ref={ref}
      type={type}
      data-variant={variant}
      className={cn(
        // 唯一还活着的 `tc-` 钩子：它不是样式钩子，是走查锚点——
        // tests/ux/design-fidelity.e2e.mjs:57 与 tests/ux/cold-start.e2e.mjs:63 靠它定位动作卡。
        // 同族另外 20 个 `tc-*` 已于 2026-09-07 删除（全仓零 CSS 定义、零选择器）。
        'tc-action-card',
        'flex items-center gap-3 w-[280px] h-[88px] px-5 text-left cursor-pointer font-inherit',
        'rounded-ovia border shadow-ovia-sm',
        'transition-[background,border-color,box-shadow,transform] duration-ovia-micro ease-ovia-out',
        'hover:-translate-y-0.5 hover:shadow-ovia-md active:translate-y-0 active:shadow-ovia-sm',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        isPrimary
          ? 'border-ovia-ink bg-ovia-ink text-ovia-paper hover:bg-ovia-accent hover:border-ovia-ink-30'
          : 'border-ovia-line bg-ovia-paper text-ovia-ink hover:border-ovia-ink-20',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'shrink-0 inline-grid place-items-center size-10 rounded-full',
          isPrimary
            ? 'bg-[color-mix(in_oklch,var(--ovia-paper)_14%,transparent)] text-ovia-paper'
            : 'bg-ovia-ink-05 text-ovia-ink-80',
        )}
      >
        {icon}
      </span>
      <span className="flex-1 min-w-0">
        {/* 标题允许 2 行（line-clamp-2），不按最长中文标题定死单行截断——EN 标题（如
            "See how Ovia creates a video"）比中文长得多，单行 truncate 会截成「…a v…」。
            2 行 clamp 各 locale 通吃：短标题仍单行，长标题换行不外溢，卡片高度 88px 兜得住。 */}
        <span className="block text-body font-semibold line-clamp-2 leading-snug">{title}</span>
        <span
          className={cn(
            // 说明同样给 2 行：EN 说明（「Start from a line of text or an idea」）在 280 宽里单行必截（10-08 外壳验收截图实测）。
            'block mt-0.5 text-caption leading-snug line-clamp-2',
            isPrimary
              ? 'text-[color-mix(in_oklch,var(--ovia-paper)_72%,transparent)]'
              : 'text-ovia-ink-60',
          )}
        >
          {description}
        </span>
      </span>
    </button>
  )
})

export type WorkbenchButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children?: ReactNode
  /** pending 规范 #2:点击触发 async 时置 true → 品牌 N 转圈占位 + 自动禁用 + aria-busy。 */
  loading?: boolean
  variant?: ActionVariant | 'accent'
  size?: keyof typeof BUTTON_SIZE
  /**
   * 子图标的档位（设计系统 §6 四档）。按钮说了算：子图标不传 size / stroke，渲染尺寸只由这里定
   * （`check:icon-semantics` 规则四）。默认 `tool` = 16 / 2，与历史渲染逐字相同。
   */
  iconTier?: IconTier
  /**
   * 下拉触发器：按钮自己在末尾画 ▾，恒为角标档 13 / 1.8（§6 D3），与主图标的档位互不相干。
   * 调用处不再自己放箭头图标——一个按钮里两档图标只能这么来，不许包 span 绕开 `[&>svg]`。
   */
  chevron?: boolean
}

export const WorkbenchButton = forwardRef<HTMLButtonElement, WorkbenchButtonProps>(function WorkbenchButton({
  children,
  className,
  type = 'button',
  loading = false,
  disabled,
  variant = 'default',
  size = 'sm',
  iconTier = 'tool',
  chevron = false,
  ...props
}, ref): JSX.Element {
  const rootClassName = cn(
    // whitespace-nowrap:按钮文字永不逐字折行(根因治本)——窄容器里被挤压时宁可溢出/由
    // 调用处给 shrink-0,也绝不把「整笔撤销」这种 4 字标签折成竖排(2026-06-23 用户截图根因)。
    buttonClasses(size, variant),
    'relative',
    loading && '[&[aria-busy]]:text-transparent [&>*:not([data-loading-overlay])]:opacity-0',
    ICON_TIER_CLASSES[iconTier],
    chevron && ICON_TIER_CHEVRON_CLASS,
    className,
  )

  return (
    <button
      {...props}
      data-action-variant={CANONICAL_VARIANT[variant]}
      ref={ref}
      className={rootClassName}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? <span data-loading-overlay="" className={panelStyles.overlay}><OviaLoadingMark size={14} /></span> : null}
      {children}
      {chevron ? <IconChevronDown data-button-chevron="" aria-hidden="true" /> : null}
    </button>
  )
})
