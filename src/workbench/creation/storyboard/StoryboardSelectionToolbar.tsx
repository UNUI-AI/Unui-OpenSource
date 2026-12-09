import { WorkbenchIconButton, WorkbenchButton } from '../../../design/actions'
import type { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { IconRobot, IconTrash, IconX } from '@tabler/icons-react'
import { SelectionToolbarFrame } from '../../generationCanvas/components/SelectionToolbarFrame'

export default function StoryboardSelectionToolbar({ selectedCount, onDelete, onClear, onAgentHandoff }: {
  selectedCount: number
  onDelete: () => void
  onClear: () => void
  onAgentHandoff?: (() => void) | undefined
}): JSX.Element {
  const { t } = useTranslation()
  return (
    <SelectionToolbarFrame
      className="flex w-fit sticky bottom-2 z-10 mx-auto max-w-full flex-wrap justify-center gap-1.5 overflow-x-visible rounded-3xl"
      ariaLabel={t('storyboardEditor.selection.aria')}
      dataStoryboardSelectionToolbar
      onPointerDown={(event) => event.stopPropagation()}
    >
      <span className="whitespace-nowrap pl-1.5 pr-1 text-body-sm text-ovia-ink-60">
        {t('storyboardEditor.selection.count', { count: selectedCount })}
      </span>
      <WorkbenchIconButton size="sm" icon={<IconX />}
        type="button"
        onClick={onClear}
        label={t('storyboardEditor.selection.clear')}
        className="shrink-0 -ml-1"
      />
      {onAgentHandoff ? (
        <WorkbenchButton size="xs" variant="default"
          type="button"
          onClick={onAgentHandoff}
          data-storyboard-agent-handoff="selection"
          className="shrink-0 text-micro"
        >
          <IconRobot />
          {t('storyboardEditor.agentHandoff.selection')}
        </WorkbenchButton>
      ) : null}
      <WorkbenchButton size="xs" variant="default"
        type="button"
        onClick={onDelete}
        className="shrink-0 border-workbench-danger text-micro text-workbench-danger hover:bg-workbench-danger-soft"
      >
        <IconTrash />
        {t('storyboardEditor.selection.delete')}
      </WorkbenchButton>
    </SelectionToolbarFrame>
  )
}
