import { useSearchQuery } from '../../hooks/useSearchQuery'
import { WorkbenchIconButton, WorkbenchButton } from '../../design/actions'
import { DesignTextInput, DesignTextarea } from '../../design'
import { OviaSegmented } from '../../design/OviaSegmented'
import { InlineAlert } from '../../design/feedback'
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { IconPencil, IconRoute, IconStar, IconStarFilled, IconX } from '@tabler/icons-react'
import { cn } from '../../utils/cn'
import { DecisionBar, DesignEmptyState, DesignModal, DesignSearchInput, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../design'
import { notify } from '../../ui/notificationPolicy'
import { useGenerationCanvasStore } from '../generationCanvas/store/generationCanvasStore'
import { rewriteCanvasWorkflowTemplateAssetUrls, type CanvasWorkflowTemplate } from '../generationCanvas/plugins/canvasWorkflowTemplates'
import { isProjectExecutionContextCurrent, withProjectAction } from '../project/projectCanvasReadSurface'
import { materializeProjectFile } from '../assets/assetLibraryMaterialize'
import {
  deleteWorkflowLibraryEntry,
  markWorkflowLibraryEntryUsed,
  readWorkflowLibrary,
  searchWorkflowLibrary,
  updateWorkflowLibraryEntry,
  WORKFLOW_LIBRARY_UPDATED_EVENT,
  type WorkflowLibraryEntry,
} from './workflowLibrary'

type WorkflowLibraryContentProps = {
  projectId: string | null
  compact?: boolean
  showHeader?: boolean
}

type WorkflowFilter = 'all' | 'recent' | 'favorites'

const FILTERS: WorkflowFilter[] = ['all', 'recent', 'favorites']

function insertionPosition(): { x: number; y: number } {
  const nodes = useGenerationCanvasStore.getState().nodes
  if (!nodes.length) return { x: 120, y: 120 }
  const right = Math.max(...nodes.map((node) => node.position.x + (node.size?.width || 280)))
  const top = Math.min(...nodes.map((node) => node.position.y))
  return { x: Math.round(right + 80), y: Math.max(80, Math.round(top)) }
}

/**
 * 工作流模板里的素材落进目标项目：逐文件走素材库材料化的同一个判定（本项目原样、别的项目复制、
 * 缺复制通道或复制品不对算失败），这里只把复制品地址换进模板。
 */
async function materializeWorkflowAssets(
  template: CanvasWorkflowTemplate,
  targetProjectId: string,
): Promise<{ template: CanvasWorkflowTemplate; failed: number }> {
  const assets = template.assets || []
  if (!assets.length) return { template, failed: 0 }
  const urlBySource = new Map<string, string>()
  let failed = 0
  // 串行：同名文件并发复制会在目标桶里抢同一个去重文件名。
  for (const asset of assets) {
    const placed = await materializeProjectFile({ projectId: asset.sourceProjectId, relativePath: asset.relativePath }, targetProjectId)
    if (placed.kind === 'copied') urlBySource.set(asset.sourceUrl, placed.url)
    else if (placed.kind === 'failed') failed += 1
  }
  return { template: rewriteCanvasWorkflowTemplateAssetUrls(template, urlBySource), failed }
}

function WorkflowThumbnail({ entry }: { entry: WorkflowLibraryEntry }): JSX.Element {
  const [imageFailed, setImageFailed] = React.useState(false)
  const imageAsset = entry.template.assets?.find((asset) => /\.(?:avif|gif|jpe?g|png|webp)$/i.test(asset.name))
  if (imageAsset && !imageFailed) {
    return <img src={imageAsset.sourceUrl} alt="" loading="lazy" className="h-12 w-16 shrink-0 rounded-ovia-sm border border-ovia-line-soft bg-ovia-ink-05 object-cover" onError={() => setImageFailed(true)} />
  }
  const nodes = entry.template.nodes.slice(0, 4)
  const points = nodes.map((_, index) => ({ x: 12 + (index % 2) * 26, y: 12 + Math.floor(index / 2) * 20 }))
  return (
    <div className="grid h-12 w-16 shrink-0 place-items-center rounded-ovia-sm border border-ovia-line-soft bg-ovia-accent-soft text-ovia-accent" aria-hidden="true">
      <svg viewBox="0 0 64 44" className="h-9 w-14" fill="none">
        {points.slice(1).map((point, index) => <path key={`edge-${index}`} d={`M${points[index]?.x || 0} ${points[index]?.y || 0} L${point.x} ${point.y}`} stroke="currentColor" strokeWidth="1.5" opacity=".55" />)}
        {points.map((point, index) => <rect key={`node-${index}`} x={point.x - 5} y={point.y - 4} width="10" height="8" rx="2" fill="currentColor" opacity={index === 0 ? 0.9 : 0.65} />)}
      </svg>
    </div>
  )
}

function WorkflowCard({
  entry,
  onCopy,
  copying,
  onToggleFavorite,
  onEdit,
  onDelete,
}: {
  entry: WorkflowLibraryEntry
  onCopy: () => void
  copying: boolean
  onToggleFavorite: () => void
  onEdit: () => void
  onDelete: () => void
}): JSX.Element {
  const { t } = useTranslation()
  const groupCount = entry.template.groups?.length || 0
  return (
    <article className="rounded-ovia border border-ovia-line-soft bg-ovia-paper p-3 shadow-ovia-sm">
      <div className="flex items-start gap-2.5">
        <WorkflowThumbnail entry={entry} />
        <div className="min-w-0 flex-1">
          <h3 className="m-0 truncate text-body-sm font-medium text-ovia-ink" title={entry.name}>{entry.name}</h3>
          <p className="m-0 mt-1 truncate text-caption text-ovia-ink-40">
            {t('libraries.workflow.nodes', { count: entry.template.nodes.length })}
            {groupCount > 0 ? ` · ${t('libraries.workflow.groups', { count: groupCount })}` : ''}
          </p>
        </div>
        <TooltipProvider delayDuration={180} skipDelayDuration={80}>
          <Tooltip>
            <TooltipTrigger asChild>
              <WorkbenchIconButton size="sm" label={entry.favorite ? t('libraries.workflow.unfavorite') : t('libraries.workflow.favorite')} icon={entry.favorite ? <IconStarFilled /> : <IconStar />}
                type="button"

                onClick={onToggleFavorite}
              />
            </TooltipTrigger>
            <TooltipContent side="left">{entry.favorite ? t('libraries.workflow.unfavorite') : t('libraries.workflow.favorite')}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      {entry.description ? <p className="m-0 mt-2 line-clamp-2 text-caption leading-relaxed text-ovia-ink-60">{entry.description}</p> : null}
      <div className="mt-2 flex items-center gap-1.5 text-micro text-ovia-ink-40">
        <span className="min-w-0 flex-1 truncate">{t('libraries.workflow.source', { name: entry.sourceProjectName || t('libraries.workflow.unknownSource') })}</span>
        <WorkbenchIconButton size="sm" icon={<IconPencil aria-hidden="true" />}
          type="button"
          className="size-6 shrink-0"
          label={t('libraries.workflow.edit')}
          onClick={onEdit}
        />
        <WorkbenchIconButton size="sm" icon={<IconX aria-hidden="true" />}
          type="button"
          className="shrink-0"
          label={t('libraries.workflow.deleteAria', { name: entry.name })}
          onClick={onDelete}
        />
      </div>
      <WorkbenchButton size="sm" variant="default"
        type="button"
        disabled={copying}
        className="mt-2.5 w-full"
        onClick={onCopy}
      >
        {t('libraries.workflow.copyToCanvas')}
      </WorkbenchButton>
  </article>
  )
}

function WorkflowEditDialog({
  entry,
  onClose,
}: {
  entry: WorkflowLibraryEntry
  onClose: () => void
}): JSX.Element {
  const { t } = useTranslation()
  const [name, setName] = React.useState(entry.name)
  const [description, setDescription] = React.useState(entry.description)
  const [tags, setTags] = React.useState(entry.tags.join(', '))
  const [error, setError] = React.useState<string | null>(null)

  const save = () => {
    const nextName = name.trim()
    if (!nextName) {
      setError(t('libraries.workflow.invalidName'))
      return
    }
    updateWorkflowLibraryEntry(entry.id, {
      name: nextName,
      description,
      tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    })
    onClose()
  }


  return (
    <DesignModal opened onClose={onClose} title={t('libraries.workflow.editTitle')} centered size="md">
      <div className="grid gap-3">
        <DesignTextInput
          value={name}
          maxLength={80}
          placeholder={t('libraries.workflow.namePlaceholder')}
          aria-label={t('libraries.workflow.namePlaceholder')}
          onChange={(event) => { setName(event.target.value); setError(null) }}
        />
        <DesignTextarea autosize={false} rows={3} classNames={{ input: 'resize-y leading-relaxed' }}
          value={description}
          maxLength={240}
          placeholder={t('libraries.workflow.descriptionPlaceholder')}
          aria-label={t('libraries.workflow.descriptionPlaceholder')}
          onChange={(event) => setDescription(event.target.value)}
        />
        <DesignTextInput
          value={tags}
          maxLength={160}
          placeholder={t('libraries.workflow.tagsPlaceholder')}
          aria-label={t('libraries.workflow.tagsPlaceholder')}
          onChange={(event) => setTags(event.target.value)}
        />
        {error ? <InlineAlert tone="error" className="m-0">{error}</InlineAlert> : null}
        <DecisionBar
          className="pt-1"
          cancelLabel={t('libraries.workflow.cancel')}
          onCancel={onClose}
          primaryLabel={t('libraries.workflow.save')}
          onPrimary={save}
        />
      </div>
    </DesignModal>
  )
}

export function WorkflowLibraryContent({ projectId, compact = false, showHeader = true }: WorkflowLibraryContentProps): JSX.Element {
  const { t } = useTranslation()
  const [entries, setEntries] = React.useState<WorkflowLibraryEntry[]>(() => readWorkflowLibrary())
  const { query, setQuery, search } = useSearchQuery()
  const [filter, setFilter] = React.useState<WorkflowFilter>('all')
  const [editingEntry, setEditingEntry] = React.useState<WorkflowLibraryEntry | null>(null)
  const [copyingId, setCopyingId] = React.useState<string | null>(null)
  const [feedback, setFeedback] = React.useState<{ projectId: string | null | undefined; message: string } | null>(null)
  const report = React.useCallback((entryId: string, message: string) => notify({ identity: `workflow:${projectId}:${entryId}`, reason: 'copy', level: 'inline', message, present: (value) => setFeedback({ projectId, message: value }) }), [projectId])

  const refresh = React.useCallback(() => setEntries(readWorkflowLibrary()), [])
  React.useEffect(() => {
    window.addEventListener(WORKFLOW_LIBRARY_UPDATED_EVENT, refresh)
    return () => window.removeEventListener(WORKFLOW_LIBRARY_UPDATED_EVENT, refresh)
  }, [refresh])

  const visibleEntries = React.useMemo(
    () => searchWorkflowLibrary(entries, { query: search, filter }),
    [entries, filter, search],
  )

  const copyToCanvas = React.useCallback(async (entry: WorkflowLibraryEntry) => {
    // 复制动作起点签发原项目：素材物化进它，画布实例化前复验（换项目 = 取消，不落进新项目）。
    const project = withProjectAction((issued) => issued)
    if (!projectId || !project || project.binding.projectId !== projectId) {
      report(entry.id, t('libraries.workflow.unavailable'))
      return
    }
    if (copyingId) return
    setFeedback(null)
    setCopyingId(entry.id)
    try {
      const materialized = await materializeWorkflowAssets(entry.template, projectId)
      if (!isProjectExecutionContextCurrent(project)) return
      const created = useGenerationCanvasStore.getState().instantiateWorkflowTemplateSnapshot(materialized.template, insertionPosition())
      if (!created.length) return
      markWorkflowLibraryEntryUsed(entry.id)
      if (materialized.failed) report(entry.id, t('libraries.workflow.assetCopyFailed'))
    } catch (error) {
      if (!isProjectExecutionContextCurrent(project)) return
      report(entry.id, error instanceof Error ? error.message : String(error))
    } finally {
      setCopyingId(null)
    }
  }, [copyingId, projectId, report, t])

  const toggleFavorite = React.useCallback((entry: WorkflowLibraryEntry) => {
    updateWorkflowLibraryEntry(entry.id, { favorite: !entry.favorite })
  }, [])

  const remove = React.useCallback((entry: WorkflowLibraryEntry) => {
    deleteWorkflowLibraryEntry(entry.id)
  }, [])

  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', compact ? 'text-body-sm' : 'text-body')}>
      {showHeader ? <header className="flex h-12 shrink-0 items-center border-b border-ovia-line-soft px-3"><h2 className="m-0 text-body-sm font-bold">{t('libraries.workflow.title')}</h2></header> : null}
      <div className={cn('grid gap-2', compact ? 'px-3 py-3' : 'px-5 py-4')}>
        <DesignSearchInput value={query} onChange={setQuery} placeholder={t('libraries.workflow.searchPlaceholder')} ariaLabel={t('libraries.workflow.searchAria')} />
        <OviaSegmented semantics="tabs" density="compact" fit="content" ariaLabel={t('libraries.workflow.title')}
          value={filter} onChange={setFilter}
          options={FILTERS.map(value => ({ value, label: t(`libraries.workflow.${value}`) }))}
        />
      </div>
      {feedback?.projectId === projectId && feedback.message ? <InlineAlert tone="error" className="m-0">{feedback.message}</InlineAlert> : null}
      <div className={cn('min-h-0 flex-1 overflow-y-auto', compact ? 'px-3 pb-3' : 'px-5 pb-5')}>
        {!projectId ? (
          <DesignEmptyState density="inline" icon={<IconRoute size={28} className="text-ovia-ink-30" />} title={t('libraries.workflow.unavailable')} />
        ) : entries.length === 0 ? (
          <DesignEmptyState density="inline" icon={<IconRoute size={28} className="text-ovia-ink-30" />} title={t('libraries.workflow.empty')} description={t('libraries.workflow.emptyHint')} />
        ) : visibleEntries.length === 0 ? (
          <DesignEmptyState density="inline" icon={<IconRoute size={28} className="text-ovia-ink-30" />} title={t('libraries.workflow.noMatch')} />
        ) : (
          <div className="grid gap-2.5">
            {visibleEntries.map((entry) => <WorkflowCard key={entry.id} entry={entry} onCopy={() => { void copyToCanvas(entry) }} copying={copyingId === entry.id} onToggleFavorite={() => toggleFavorite(entry)} onEdit={() => setEditingEntry(entry)} onDelete={() => remove(entry)} />)}
          </div>
        )}
      </div>
      {editingEntry ? <WorkflowEditDialog entry={editingEntry} onClose={() => setEditingEntry(null)} /> : null}
    </div>
  )
}
