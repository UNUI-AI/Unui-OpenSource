import { StatusBadge } from '../../../design/status'
import type { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import type { GenerationCanvasNode } from '../model/generationCanvasTypes'
import { isDerivedPromptReady, readQuickActionMeta } from './deriveFromNode'

/**
 * 派生出来、提示词已填好、还没生成的节点：标题行里紧跟标题的小标「已备好 · 未生成」。
 * 判据是节点数据上的派生标记（`isDerivedPromptReady`），不是「提示词非空」；点 ↑ 开跑后标记失效，小标消失。
 */
export function DerivedReadyBadge({ node }: { node: Pick<GenerationCanvasNode, 'meta' | 'status' | 'runs' | 'result'> }): JSX.Element | null {
  const { t } = useTranslation()
  if (!isDerivedPromptReady(node)) return null
  return (
    <StatusBadge tone="success" variant="dot"
      data-derived-ready-badge="true"
      data-board={readQuickActionMeta(node)?.id === 'layer-split' ? 'layers.derived-node' : undefined}
      className="shrink-0"
    >
      {t('generationCommon.quickActions.derivedReadyBadge')}
    </StatusBadge>
  )
}
