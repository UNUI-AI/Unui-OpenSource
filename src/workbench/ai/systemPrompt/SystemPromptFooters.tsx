import { WorkbenchButton } from '../../../design/actions'
import { DesignBadge } from '../../../design/status'
// 系统提示词编辑器的两套底部动作。分两个组件而不是一个带 if 的大组件：
// 它们的语义完全不同（内置有默认值可回退，自定义没有默认值只能删），共用一个壳只会
// 让「哪些 props 在哪种情况下有效」变成一笔糊涂账。
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { IconRotate, IconTrash } from '@tabler/icons-react'

import { cn } from '../../../utils/cn'

// 行尾附属信息紧跟内容流，不贴右缘（2026-09-09 拍板；check:tokens 对 src/workbench/ai 零容忍）。
const FOOTER_ROW = 'mt-2 flex min-h-8 items-center gap-3'



/** 内置模式：「已自定义」徽标 +「恢复默认」。 */
export function SystemPromptResetFooter(props: { customized: boolean; onReset: () => void }): JSX.Element {
  const { t } = useTranslation()
  return (
    <div className={FOOTER_ROW}>
      {/* C1（§1.6）：没有覆盖时「恢复默认」无事可做 → 必须 disabled + title 说清为什么。
          禁用的 <button> 自己不触发 title，靠外层 span 兜（既有范式）。 */}
      <span
        title={props.customized ? undefined : t('settings.ai.systemPrompt.resetDisabledReason')}
        style={{ display: 'contents' }}
      >
        <WorkbenchButton size="xs" variant="default"
          type="button"
          data-settings-prompt-reset
          disabled={!props.customized}
          onClick={props.onReset}

        >
          <IconRotate aria-hidden="true" />
          {t('settings.ai.systemPrompt.reset')}
        </WorkbenchButton>
      </span>
      {props.customized ? (
        <DesignBadge size="xs"
          data-settings-prompt-customized
        >
          {t('settings.ai.systemPrompt.customized')}
        </DesignBadge>
      ) : null}
    </div>
  )
}

/**
 * 自定义提示词：只有「删除」。
 * 这里**没有**「恢复默认」——用户自建的那条没有默认值可回退，摆一个永远禁用的钮
 * 只会让人以为自己漏配了什么（§1.6：控件出现即应有意义）。
 */
export function SystemPromptCustomFooter(props: { onDelete: () => void }): JSX.Element {
  const { t } = useTranslation()
  return (
    <div className={FOOTER_ROW}>
      <WorkbenchButton size="xs" variant="danger"
        type="button"
        data-settings-prompt-delete
        onClick={props.onDelete}

      >
        <IconTrash aria-hidden="true" />
        {t('settings.ai.systemPrompt.delete')}
      </WorkbenchButton>
    </div>
  )
}
