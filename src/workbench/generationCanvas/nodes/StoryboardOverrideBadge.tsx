import { toolbarStyles } from '../../../design/layoutStyles'
import { WorkbenchButton } from '../../../design/actions'
import type { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { IconX } from '../../../vendor/tablerIcons'
import type { GenerationCanvasNode } from '../model/generationCanvasTypes'
import { nodeShotField, overriddenShotFields } from '../model/storyboardOverrides'

/** Resolution controls for canvas edits in the storyboard row. */
export function StoryboardOverrideBadge({ node, onResolve }: {
  node: GenerationCanvasNode
  onResolve: (field: string, action: 'adopt' | 'discard') => void
}): JSX.Element | null {
  const { t } = useTranslation()
  const fields = overriddenShotFields(node)
  if (!fields.length) return null
  return (
    <div className="flex min-w-0 flex-col gap-1" data-storyboard-overrides={node.id}>
      {fields.map(field => {
        const value = String(nodeShotField(node, field) ?? '')
        return (
          <div key={field} className={toolbarStyles.wrappingRow} data-storyboard-override-field={field}>
            <WorkbenchButton size="xs" variant="ghost" type="button" onClick={() => onResolve(field, 'adopt')} className="min-h-6 text-micro">
              {t('storyboardEditor.overrides.adopt')}
            </WorkbenchButton>
            <WorkbenchButton size="xs" variant="ghost" type="button" onClick={() => onResolve(field, 'discard')} className="min-h-6 text-micro">
              <IconX aria-hidden />{t('storyboardEditor.overrides.discard')}
            </WorkbenchButton>
            <span className="w-full truncate text-micro text-ovia-ink-40" title={value}>{t('storyboardEditor.overrides.effective', { value })}</span>
          </div>
        )
      })}
    </div>
  )
}
