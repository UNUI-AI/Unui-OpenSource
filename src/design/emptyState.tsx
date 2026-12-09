import React, { type JSX } from 'react'
import { cn } from '../utils/cn'

import { NodeEmptyLayout, type NodeEmptyLayoutProps } from './nodeEmptyState'

type PanelEmptyStateProps = {
  icon?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  /** 可选行动（按钮等），置于说明下方。 */
  action?: React.ReactNode
  /** 垂直密度：'panel'（py-20，独立面板空态）｜'inline'（py-12，过滤/内嵌空态）。默认 panel。 */
  density?: 'panel' | 'inline' | 'compact'
  className?: string
}

export type DesignEmptyStateProps = PanelEmptyStateProps | NodeEmptyLayoutProps

export function DesignEmptyState(props: DesignEmptyStateProps): JSX.Element {
  if (props.density === 'node') return <NodeEmptyLayout {...props} />
  const { icon, title, description, action, density = 'panel', className } = props
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2.5 px-6 text-center',
        density === 'compact' ? 'px-3 py-3' : density === 'inline' ? 'py-12' : 'py-20',
        className,
      )}
    >
      {icon}
      <div className={density === 'compact' ? 'text-caption text-ovia-ink-60' : 'text-body font-medium text-ovia-ink'}>{title}</div>
      {description ? <div className="text-caption text-ovia-ink-40 leading-relaxed max-w-[320px]">{description}</div> : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  )
}
