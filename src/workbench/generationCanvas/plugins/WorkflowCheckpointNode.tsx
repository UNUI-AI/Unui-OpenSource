import { textStyles } from '../../../design/layoutStyles'
import { Surface } from '../../../design/surface'
import React, { type JSX } from 'react'
import { IconCheck, IconCircleCheck, IconLock } from '../../../vendor/tablerIcons'
import { useTranslation } from 'react-i18next'
import type { GenerationCanvasNode } from '../model/generationCanvasTypes'
import type { CanvasPluginNodeRenderProps } from './canvasPluginTypes'

/** The first trusted plugin: a visible, reviewable checkpoint in a reusable workflow. */
export function WorkflowCheckpointNode({ node: rawNode, selected, readOnly, host }: CanvasPluginNodeRenderProps): JSX.Element {
  const { t } = useTranslation()
  const node = rawNode as GenerationCanvasNode
  const state = (node.pluginState?.state || {}) as { checked?: boolean; note?: string }
  const checked = state.checked === true
  const setChecked = () => {
    if (readOnly || !host?.hasPermission('canvas.write')) return
    if (!node.pluginState) return
    host.requestNodePatch({ pluginState: { ...node.pluginState, state: { ...state, checked: !checked } } })
  }
  return (
    <Surface as="article" padding="none" className="flex h-full flex-col gap-3 p-4 shadow-ovia-md"
      data-plugin-type="ovia.workflow/checkpoint"
      data-selected={selected ? 'true' : undefined}
    >
      <header className={textStyles.nodeTitle}>
        <IconCheck size={18} stroke={1.8} />
        <span className="truncate">{node.title || t('generationCommon.workflowPlugin.checkpointTitle')}</span>
        {readOnly ? <IconLock size={14} className="ml-auto text-ovia-ink-40" aria-label={t('generationCommon.workflowPlugin.readOnly')} /> : null}
      </header>
      <button
        type="button"
        className="flex items-center gap-2 rounded-ovia-sm border border-ovia-line bg-transparent px-3 py-2 text-left text-body-sm text-ovia-ink-80 hover:bg-ovia-ink-05 disabled:cursor-not-allowed disabled:opacity-60"
        disabled={readOnly || !host?.hasPermission('canvas.write')}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => { event.stopPropagation(); setChecked() }}
        aria-pressed={checked}
      >
        <IconCircleCheck size={18} className={checked ? 'text-ovia-accent' : 'text-ovia-ink-40'} />
        {checked ? t('generationCommon.workflowPlugin.checked') : t('generationCommon.workflowPlugin.checkpointAction')}
      </button>
      <p className="m-0 text-caption text-ovia-ink-60">
        {state.note || t('generationCommon.workflowPlugin.checkpointHint')}
      </p>
    </Surface>
  )
}
