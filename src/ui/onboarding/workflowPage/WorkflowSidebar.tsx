import { panelStyles } from '../../../design/layoutStyles'
import { StatusDot, DesignBadge } from '../../../design/status'
import { DesignTextInput } from '../../../design/forms'
import { Surface } from '../../../design/surface'
import { WorkbenchButton, WorkbenchIconButton } from '../../../design/actions'
/**
 * 工作流设置整页的左栏：后端（多台 · 加/删/改地址）+ 这台的工作流列表。
 * plan: docs/plan/2026-08-12-model-settings-home-and-comfyui-workflow-page.md
 *
 * 「加一台」复用既有的 AddComfyuiInstanceButton（P1：一个功能一个家，不为这页再写一份加机器的表单）。
 *
 * 每行的缺件状态不是装饰：ComfyUI 工作流最常见的死法就是「这台机器上没装那个节点 / 没下那个模型」，
 * 用户点生成才 400。列表里当场标出来，是 D4「缺口明着标」的具体落法。
 */
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconMovie,
  IconPhoto,
  IconServerBolt,
  IconTrash,
} from '@tabler/icons-react'
import { cn } from '../../../utils/cn'
import { DecisionBar } from '../../../design'
import { translateModelDisplayText } from '../../../i18n/modelDisplayText'
import { AddComfyuiInstanceButton } from '../AddComfyuiInstanceButton'

export type BackendRow = {
  vendorKey: string
  name: string
  baseUrl: string
  workflowCount: number
  /** null = 还没探完。 */
  reachable: boolean | null
  /** 第一台是种子，只能停用不能删（删了会被重新种回来）。 */
  removable: boolean
}

export type WorkflowRow = {
  modelKey: string
  labelZh: string
  kind?: string
  fieldCount: number
  /** 缺件对账结果；null = 还没对完 / 这台没开。 */
  missing: { nodes: number; files: number } | null
  missingFileNames: string[]
  offline: boolean
  /** 内置文生图没有原始 JSON，改不了绑定——列出来但标明白。 */
  builtin: boolean
}

type WorkflowSidebarProps = {
  backends: BackendRow[]
  selectedVendorKey: string
  onSelectBackend: (vendorKey: string) => void
  onSaveAddress: (vendorKey: string, address: string) => void
  onRemoveBackend: (row: BackendRow) => void
  onBackendsChanged: () => void
  workflows: WorkflowRow[]
  selectedModelKey: string | null
  onSelectWorkflow: (modelKey: string) => void
}

export function WorkflowSidebar({
  backends,
  selectedVendorKey,
  onSelectBackend,
  onSaveAddress,
  onRemoveBackend,
  onBackendsChanged,
  workflows,
  selectedModelKey,
  onSelectWorkflow,
}: WorkflowSidebarProps): JSX.Element {
  const { t } = useTranslation()

  return (
    <>
      {/* 三段一律 shrink-0，滚动交给外层 aside。
          ⚠️ 不加 shrink-0 的话，flex 会为了塞下兄弟节点把它们压扁——真机走查实锤：
          一条工作流暴露 8 个画布字段后，预览段把上面的工作流列表**挤成 0 高**，
          只剩一行「工作流 · 2」标题，用户从此换不了工作流（左栏本来就是拿来导航的）。 */}
      <Surface as="section" padding="none" className={panelStyles.sidebarCard} data-workflow-backends>
        <div className="text-micro font-semibold text-ovia-ink-40">{t('comfyuiWorkflowPage.backends.title')}</div>
        {backends.map((backend) => (
          <BackendItem
            key={backend.vendorKey}
            backend={backend}
            selected={backend.vendorKey === selectedVendorKey}
            onSelect={() => onSelectBackend(backend.vendorKey)}
            onSaveAddress={(address) => onSaveAddress(backend.vendorKey, address)}
            onRemove={() => onRemoveBackend(backend)}
          />
        ))}
        <AddComfyuiInstanceButton onAdded={onBackendsChanged} />
      </Surface>

      <Surface as="section" padding="none" className={panelStyles.sidebarCard} data-workflow-list>
        <div className="text-micro font-semibold text-ovia-ink-40">
          {t('comfyuiWorkflowPage.workflows.title')} · {workflows.length}
        </div>
        {/* 列表自己封顶再内滚（max-h + overflow）：工作流多的时候不许它把下面的画布预览顶出视野。
            封顶而不是任其变长，是因为左栏三段都要「一眼看得到」——这是导航栏，不是列表页。 */}
        {workflows.length === 0 ? (
          <div className="flex flex-col gap-1 pb-1">
            <p className="text-micro text-ovia-ink-40">{t('comfyuiWorkflowPage.workflows.empty')}</p>
            <p className="text-micro leading-relaxed text-ovia-ink-30">{t('comfyuiWorkflowPage.workflows.emptyHint')}</p>
          </div>
        ) : (
          <div className="flex max-h-[240px] flex-col gap-1 overflow-y-auto">
            {workflows.map((workflow) => (
              <WorkflowItem
                key={workflow.modelKey}
                workflow={workflow}
                selected={workflow.modelKey === selectedModelKey}
                onSelect={() => onSelectWorkflow(workflow.modelKey)}
              />
            ))}
          </div>
        )}
      </Surface>
    </>
  )
}

function BackendItem({
  backend,
  selected,
  onSelect,
  onSaveAddress,
  onRemove,
}: {
  backend: BackendRow
  selected: boolean
  onSelect: () => void
  onSaveAddress: (address: string) => void
  onRemove: () => void
}): JSX.Element {
  const { t } = useTranslation()
  const [editing, setEditing] = React.useState(false)
  const [draft, setDraft] = React.useState(backend.baseUrl)

  // 父组件重查后地址会变（改完地址 → onChanged → 重新下传）；非编辑态跟着走，别把旧草稿留在框里。
  React.useEffect(() => {
    if (!editing) setDraft(backend.baseUrl)
  }, [backend.baseUrl, editing])

  if (editing) {
    return (
      <div className="flex flex-wrap items-center gap-1.5 rounded-ovia-sm border border-ovia-ink-40 bg-ovia-paper p-1.5">
        <DesignTextInput size="xs"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          spellCheck={false}
          autoFocus
          aria-label={t('comfyuiWorkflowPage.backends.addressAria', { name: backend.name })}
          className="min-w-0 basis-full" classNames={{ input: 'font-ovia-mono' }}
        />
        <DecisionBar
          inline
          cancelLabel={t('common.cancel')}
          onCancel={() => { setDraft(backend.baseUrl); setEditing(false) }}
          primaryLabel={t('comfyuiWorkflowPage.backends.save')}
          onPrimary={() => { const next = draft.trim(); if (next) onSaveAddress(next); setEditing(false) }}
        />
      </div>
    )
  }

  return (
    <div
      className={cn(
        'group flex items-center gap-1.5 rounded-ovia-sm border p-1.5',
        selected ? 'border-transparent bg-ovia-accent-soft' : 'border-ovia-line-soft bg-ovia-paper',
      )}
      data-backend-key={backend.vendorKey}
    >
      <button type="button" onClick={onSelect} className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
        <IconServerBolt size={14} stroke={1.7} className="shrink-0 text-ovia-ink-40" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1">
            <span className="min-w-0 truncate text-caption text-ovia-ink">{translateModelDisplayText(backend.name)}</span>
            <StatusDot
              tone={backend.reachable === null ? 'neutral' : backend.reachable ? 'success' : 'danger'}
              title={backend.reachable === null
                ? t('comfyuiWorkflowPage.backends.checking')
                : backend.reachable ? t('comfyuiWorkflowPage.backends.online') : t('comfyuiWorkflowPage.backends.offline')}
            />
          </span>
          <span className="block truncate font-ovia-mono text-micro text-ovia-ink-40">{backend.baseUrl}</span>
        </span>
      </button>
      <WorkbenchButton size="xs" variant="ghost"
        type="button"
        onClick={() => setEditing(true)}
        className="shrink-0 text-micro"
      >
        {t('comfyuiWorkflowPage.backends.edit')}
      </WorkbenchButton>
      {backend.removable ? (
        <WorkbenchIconButton size="sm" icon={<IconTrash aria-hidden="true" />}
          type="button"
          onClick={onRemove}
          label={t('comfyuiWorkflowPage.backends.remove')}
          className="size-6 shrink-0 hover:text-ovia-danger"
        />
      ) : null}
    </div>
  )
}

function WorkflowItem({
  workflow,
  selected,
  onSelect,
}: {
  workflow: WorkflowRow
  selected: boolean
  onSelect: () => void
}): JSX.Element {
  const { t } = useTranslation()
  const Icon = workflow.kind === 'video' ? IconMovie : IconPhoto
  const missing = workflow.missing
  const hasMissing = Boolean(missing && (missing.nodes > 0 || missing.files > 0))

  return (
    <button
      type="button"
      onClick={onSelect}
      data-workflow-key={workflow.modelKey}
      aria-label={t('comfyuiWorkflowPage.workflows.selectAria', { name: workflow.labelZh })}
      aria-current={selected}
      className={cn(
        'flex w-full items-start gap-1.5 rounded-ovia-sm border p-1.5 text-left',
        selected ? 'border-transparent bg-ovia-accent-soft' : 'border-ovia-line-soft bg-ovia-paper hover:border-ovia-ink-30',
      )}
    >
      <Icon size={14} stroke={1.7} className="mt-0.5 shrink-0 text-ovia-ink-40" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1">
          <span className="min-w-0 truncate text-caption text-ovia-ink">{translateModelDisplayText(workflow.labelZh)}</span>
          {workflow.builtin ? (
            <DesignBadge size="xs" className="shrink-0">
              {t('comfyuiWorkflowPage.workflows.builtin')}
            </DesignBadge>
          ) : null}
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-micro text-ovia-ink-40">
          <span className="shrink-0">{t('comfyuiWorkflowPage.workflows.fieldCount', { count: workflow.fieldCount })}</span>
          <span aria-hidden="true">·</span>
          {workflow.offline ? (
            <span className="min-w-0 truncate text-ovia-ink-30">{t('comfyuiWorkflowPage.workflows.offline')}</span>
          ) : missing === null ? (
            <span className="min-w-0 truncate text-ovia-ink-30">{t('comfyuiWorkflowPage.backends.checking')}</span>
          ) : hasMissing ? (
            <span
              className="inline-flex min-w-0 items-start gap-0.5 whitespace-normal break-all text-ovia-danger"
              title={workflow.missingFileNames.join(', ')}
            >
              <IconAlertTriangle size={11} stroke={1.9} aria-hidden="true" />
              {missing.nodes > 0
                ? t('comfyuiWorkflowPage.workflows.missingNodes', { count: missing.nodes })
                : t('comfyuiWorkflowPage.workflows.missingFiles', {
                    count: missing.files,
                    names: workflow.missingFileNames.join(', '),
                  })}
            </span>
          ) : (
            <span className="inline-flex min-w-0 items-center gap-0.5 truncate text-ovia-track-video">
              <IconCircleCheck size={11} stroke={1.9} aria-hidden="true" />
              {t('comfyuiWorkflowPage.workflows.complete')}
            </span>
          )}
        </span>
      </span>
    </button>
  )
}
