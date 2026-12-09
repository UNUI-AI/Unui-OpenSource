/**
 * 模型 / 连接状态在界面上的**唯一**画法（D-1117-delete-verification）。
 *
 * 词、点色都只从 `electron/shared/modelStatusPresentation.ts` 来；这里只管把它画成三种现有形状之一：
 *   · row   —— 设置首页连接行尾的「点 + 字」；
 *   · pill  —— 连接详情卡头的胶囊（FoldableModelCard 的同一副外形）；
 *   · text  —— 模型详情状态区的标题字。
 * 形状是原有的，没有新元素；变的只是取词取色的来源——以前每个出口各挑各的词、各配各的色，
 * 同一个模型在列表、内置详情、自接详情里能说三句话。
 *
 * 出口里不许自己 `t('onboardingProviders.modelStatus.*')`：ESLint 规则 `ovia/model-status-one-home` 拦，
 * 词条键由展示投影给出，标签翻译只复用 modelSettingsHomeState 的同一份 hook。
 */
import type { JSX } from 'react'
import type {
  ConnectionStatusPresentation,
  ModelStatusPresentation,
} from '../../../electron/shared/modelStatusPresentation'
import { StatusBadge } from '../../design/status'
import { cn } from '../../utils/cn'
import { useModelStatusLabel } from './modelSettingsHomeState'

type Status = ModelStatusPresentation | ConnectionStatusPresentation

export function ModelStatusMark({
  status,
  variant,
  className,
}: {
  status: Status
  variant: 'row' | 'pill' | 'text'
  className?: string
}): JSX.Element {
  const label = useModelStatusLabel(status)
  if (variant === 'text') {
    return <span data-model-status={status.state} className={className}>{label}</span>
  }
  return (
    <StatusBadge
      data-model-status={status.state}
      data-model-status-tone={status.tone}
      tone={status.tone === 'active' ? 'info' : status.tone}
      variant="dot"
      className={cn(variant === 'row' ? 'max-w-[48%] shrink-0 border-0 px-0 text-right' : 'shrink-0', className)}
    >
      {label}
    </StatusBadge>
  )
}
