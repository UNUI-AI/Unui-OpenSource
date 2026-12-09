import type { CSSProperties, ReactNode } from 'react'
import { cn } from '../utils/cn'
import { ICON_TIER_CLASSES } from './iconTiers'
import { EMPTY_STATE_BLOCK_HEIGHT, EMPTY_STATE_TOP_CLEARANCE, EMPTY_STATE_CENTER_RATIO, emptyStateBlockTop, emptyStateIconTop, emptyStateTier } from './nodeEmptyStateLayout'

export type NodeEmptyLayoutProps = {
  density: 'node'
  icon: ReactNode
  title?: string
  description?: string
  action?: ReactNode
  className?: string
  compact?: boolean
  strip?: boolean
  height?: number
  iconOnly?: boolean
}

function NodeDisc({ size, tier, children }: { size: string; tier: string; children: ReactNode }) {
  return <span className={cn('grid shrink-0 place-items-center rounded-full bg-ovia-ink-05 text-ovia-ink-80 ring-1 ring-inset ring-ovia-line', size, tier)} aria-hidden="true">{children}</span>
}

function NodeText({ title, description, className }: Pick<NodeEmptyLayoutProps, 'title' | 'description' | 'className'>) {
  if (!title && !description) return null
  return <span className={className}>
    {title && <span className="text-body-sm font-semibold leading-[18px] text-ovia-ink-80">{title}</span>}
    {description && <span className="mt-px max-w-[22rem] text-caption leading-4 text-ovia-ink-40">{description}</span>}
  </span>
}

export function NodeEmptyLayout({ icon, title, description, action, className, compact = false, strip = false, height, iconOnly }: NodeEmptyLayoutProps) {
  const inContainer = compact || strip
  const discIconTier = strip ? ICON_TIER_CLASSES.corner : ICON_TIER_CLASSES.empty
  if (iconOnly) {
    return (
      <div data-node-empty-state="true" data-empty-tier="icon" className={cn('relative h-full w-full text-center', className)}>
        <div className="absolute inset-x-0 flex justify-center" style={{ top: inContainer ? 'calc(50% - 24px)' : emptyStateIconTop(height) }}>
          <NodeDisc size="size-12" tier={discIconTier}>{icon}</NodeDisc>
        </div>
      </div>
    )
  }
  if (inContainer) {
    return (
      <div data-node-empty-state="true" className={cn('flex h-full w-full px-3 text-center items-center justify-center gap-2 py-2', className)}>
        <NodeDisc size="size-9" tier={discIconTier}>{icon}</NodeDisc>
        <NodeText title={title} description={description} className="flex min-w-0 flex-col flex-1 text-left" />
        {action ? <div className="mt-3 flex max-w-full justify-center">{action}</div> : null}
      </div>
    )
  }
  const tier = emptyStateTier(height)
  // 卡高未知：块顶用 CSS 兜底（中心 45%、离顶 44px），完整档的块高 114 的一半就是 57。
  const topStyle: CSSProperties =
    height === undefined || !Number.isFinite(height)
      ? { top: `max(${EMPTY_STATE_TOP_CLEARANCE}px, calc(${EMPTY_STATE_CENTER_RATIO * 100}% - ${EMPTY_STATE_BLOCK_HEIGHT.full / 2}px))` }
      : { top: emptyStateBlockTop(tier, height) }
  const label = [title, description].filter(Boolean).join(' · ')
  const iconBadge = <NodeDisc size={tier === 'full' ? 'size-9' : 'size-6'} tier={tier === 'full' ? ICON_TIER_CLASSES.empty : ICON_TIER_CLASSES.corner}>{icon}</NodeDisc>
  return (
    <div data-node-empty-state="true" data-empty-tier={tier} className={cn('relative h-full w-full px-3 text-center', className)}>
      <div className="absolute inset-x-0 flex flex-col items-center" style={topStyle}>
        {tier === 'full' ? (
          <>
            {iconBadge}
            <NodeText title={title} description={description} className="mt-2 flex min-w-0 flex-col items-center" />
            {action ? <div className="mt-3 flex max-w-full justify-center">{action}</div> : null}
          </>
        ) : (
          <>
            <div className="flex h-6 max-w-full items-center gap-1.5 text-caption text-ovia-ink-80">
              {iconBadge}
              {label ? <span className="min-w-0 truncate whitespace-nowrap">{label}</span> : null}
            </div>
            {action ? <div className="mt-2 flex max-w-full justify-center">{action}</div> : null}
          </>
        )}
      </div>
    </div>
  )
}
