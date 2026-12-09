import React, { type JSX } from 'react'
import { useStore } from '@xyflow/react'
import { isZoomedOutForLightweight } from '../components/canvasNodeLevelOfDetail'
import { selectFlowZoom } from '../reactFlow/canvasViewportScale'
import { CanvasOverviewContext, useCanvasOverview } from './nodeOutsideRows'

/** 画布宿主只在缩放跨过 40% 时通知节点的标签行和样片行。 */
export function CanvasOverviewProvider({ children, settledZoom }: { children: React.ReactNode; settledZoom?: number }): JSX.Element {
  // 缩远立即减载。从远景放大时等手势结束，再为最终可见的卡挂载完整编辑控件。
  const hidden = useStore(state => isZoomedOutForLightweight(selectFlowZoom(state), settledZoom))
  return <CanvasOverviewContext.Provider value={hidden}>{children}</CanvasOverviewContext.Provider>
}

/** Persistent metadata has one bounded home outside the media, below the action toolbar. */
export function NodeLabelRow({ children }: { children: React.ReactNode }): JSX.Element {
  const hidden = useCanvasOverview()
  return <header
    data-node-label-row="true"
    className="generation-canvas-v2-node__header absolute bottom-[calc(100%+6px)] left-0 right-0 z-[4] flex h-7 min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap text-caption text-ovia-ink-60"
    style={{ visibility: hidden ? 'hidden' : undefined }}
  >{children}</header>
}
