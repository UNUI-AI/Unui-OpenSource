import type { ComponentPropsWithoutRef, ComponentPropsWithRef, JSX } from 'react'
import { Progress, type ProgressProps } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { cn } from '../utils/cn'

export type StatusBadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger'
export type DesignBadgeProps = ComponentPropsWithoutRef<'span'> & {
  tone?: StatusBadgeTone
  size?: 'xs' | 'sm' | 'md'
  variant?: 'light' | 'filled' | 'outline' | 'dot' | 'overlay'
}
export type StatusBadgeProps = DesignBadgeProps

const badgeSizes = { xs: 'min-h-4 px-1.5 text-micro', sm: 'min-h-5 px-2 text-micro', md: 'min-h-6 px-2.5 text-caption' }
const badgeVariants = {
  light: 'bg-ovia-ink-05 text-ovia-ink-80',
  filled: 'bg-ovia-ink text-ovia-paper',
  outline: 'border border-ovia-line bg-ovia-paper text-ovia-ink',
  overlay: 'bg-ovia-overlay-chip text-ovia-media-ink',
  dot: 'border border-ovia-line text-ovia-ink',
}

const dotClasses: Record<StatusBadgeTone, string> = {
  neutral: 'bg-ovia-ink-30', info: 'bg-ovia-accent', success: 'bg-workbench-success',
  warning: 'bg-ovia-warning', danger: 'bg-workbench-danger',
}

export type StatusDotProps = ComponentPropsWithRef<'span'> & { tone?: StatusBadgeTone }

export function StatusDot({ tone = 'neutral', className, ...props }: StatusDotProps): JSX.Element {
  return <span aria-hidden="true" {...props} className={cn('inline-block size-1.5 shrink-0 rounded-full', dotClasses[tone], className)} />
}

/** Lightweight enough for canvas nodes and safe outside a Mantine provider. */
export function DesignBadge({ tone = 'neutral', size = 'sm', variant = 'light', children, className, ...props }: DesignBadgeProps): JSX.Element {
  return <span {...props} data-tone={tone} className={cn(
    'inline-flex max-w-full items-center gap-1 rounded-full align-middle font-medium leading-none',
    badgeSizes[size], badgeVariants[variant],
    (tone === 'danger' || tone === 'warning') && 'font-semibold', className,
  )}>{variant === 'dot' && <StatusDot tone={tone} />}{children}</span>
}

export { DesignBadge as StatusBadge }

export type DesignProgressProps = ProgressProps

export function DesignProgress({ className, radius = 'sm', ...props }: DesignProgressProps): JSX.Element {
  return <Progress {...props} className={className} radius={radius} />
}

export type OviaSkeletonProps = {
  /** 占位条数(列表/多行用);默认 1。 */
  lines?: number
  /** 每条高度 token class,默认 h-4。 */
  className?: string
}

/**
 * 内容骨架屏(pending 规范 #3):列表/面板数据 async 加载期的占位,替代「空白色块 /
 * return null / 空态文字」。token-only pulse 块;motion-reduce 不闪。
 */
export function OviaSkeleton({ lines = 1, className }: OviaSkeletonProps): JSX.Element {
  const { t } = useTranslation()
  return (
    <div className={cn('flex flex-col gap-2')} role="status" aria-label={t('common.loading')} aria-busy="true">
      {Array.from({ length: Math.max(1, lines) }).map((_, index) => (
        <div
          key={index}
          className={cn(
            'h-4 rounded-ovia-sm bg-ovia-ink-10 animate-pulse motion-reduce:animate-none',
            // 多行时末行短一截,更像真实文本块
            lines > 1 && index === lines - 1 ? 'w-3/5' : 'w-full',
            className,
          )}
        />
      ))}
    </div>
  )
}
