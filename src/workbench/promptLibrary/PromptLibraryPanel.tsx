import { listStyles, panelStyles } from '../../design/layoutStyles'
import { LoadingSpinner, InlineAlert } from '../../design/feedback'
import React, { type JSX } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { IconBulb, IconPlus } from '@tabler/icons-react'
import { cn } from '../../utils/cn'
import { DesignEmptyState, DesignSearchInput, WorkbenchButton, WorkbenchIconButton } from '../../design'
import { showUndoToast } from '../../utils/showUndoToast'
import { useGenerationCanvasStore } from '../generationCanvas/store/generationCanvasStore'
import { useWorkbenchStore } from '../workbenchStore'
import { applyPromptReferenceImages } from '../generationCanvas/nodes/promptReferenceImages'
import { matchesPromptQuery, type LibraryPrompt } from '../api/promptLibraryApi'
import { ResourceLibrary } from '../clientResources/ResourceLibrary'
import { useUserPrompts } from './useUserPrompts'
import { PromptCard } from './PromptCard'
import { UserPromptComposer } from './UserPromptComposer'
import { PromptPreviewOverlay } from './PromptPreviewOverlay'
import { promptDisplayTitle } from './promptDisplay'
import { markLibraryUsed, sortByLibraryUsage, useLibraryUsageVersion } from '../library/libraryDiscovery'
import { libraryColumns, type LibraryHost, type LibraryNavGroup } from '../library/libraryLayout'
import { LibraryCategoryMenu, LibraryCategoryNav } from '../library/LibraryCategoryNav'
import { LibrarySectionList, type LibraryGridSpec } from '../library/LibrarySectionList'
import { useElementWidth } from '../creation/storyboard/shotRow/useElementWidth'

/** 卡片排法（量自拍板图）：宽页 4:3 封面 + 18 标题 + 16 meta，列距 12、行距 16、组距 22，最多 6 列；抽屉 2 列、列 / 行距 10。 */
const PROMPT_GRID: Record<LibraryHost, LibraryGridSpec> = {
  page: { minCardWidth: 160, maxColumns: 6, columnGap: 12, rowGap: 16, sectionGap: 22, cardHeight: (width) => width * 0.75 + 41 },
  drawer: { minCardWidth: 112, maxColumns: 4, columnGap: 10, rowGap: 10, sectionGap: 16, cardHeight: (width) => width * 0.75 + 35 },
}

type PromptLibraryContentProps = {
  /** page = 项目库页签（没开项目）；drawer = 项目里左栏抽屉。 */
  host: LibraryHost
  /** 宿主给的工具位：宽页是项目库页签那一行，抽屉是抽屉标题行。 */
  toolbarHost: HTMLElement | null
  className?: string
}

type Selected = { prompt: LibraryPrompt; rect: DOMRect }

export function PromptLibraryContent(props: PromptLibraryContentProps): JSX.Element {
  return <ResourceLibrary kind="prompts"><SavedPromptLibrary {...props} /></ResourceLibrary>
}

function SavedPromptLibrary({ host, toolbarHost, className }: PromptLibraryContentProps): JSX.Element {
  const { t } = useTranslation()
  const page = host === 'page'
  const [type, setType] = React.useState('all')
  const [query, setQuery] = React.useState('')
  const [selected, setSelected] = React.useState<Selected | null>(null)
  const [composing, setComposing] = React.useState(false)
  const [editing, setEditing] = React.useState<LibraryPrompt | null>(null)
  const scrollElementRef = React.useRef<HTMLDivElement | null>(null)
  const setScrollElement = React.useCallback((element: HTMLDivElement | null) => { scrollElementRef.current = element }, [])
  const usageVersion = useLibraryUsageVersion()

  // 每次打开（挂载）重读一次「我的库」：渲染层写口写完会当场发布，这一读兜住不经它的写入（比如主进程那边写的）。
  const user = useUserPrompts(true, { refreshOnOpen: true })
  // 项目库页上没有打开的项目：「放上画布」会把节点建到一张看不见的画布上（真机 J-02），在页上禁用并说原因（C1）。
  const needsProjectReason = page ? t('libraries.layout.needsProject') : undefined

  const trimmedQuery = query.trim()
  const matches = React.useMemo(() => user.items.filter(prompt => !trimmedQuery || matchesPromptQuery(prompt, trimmedQuery)), [user.items, trimmedQuery])
  const navGroups: LibraryNavGroup[] = [{
    segment: 'top',
    entries: [
      { id: 'all', label: t('libraries.prompt.category.all'), count: matches.length },
      { id: 'image', label: t('libraries.prompt.category.image'), count: matches.filter(prompt => prompt.promptType === 'image').length },
      { id: 'video', label: t('libraries.prompt.category.video'), count: matches.filter(prompt => prompt.promptType === 'video').length },
    ],
  }]
  const visible = React.useMemo(() => {
    void usageVersion
    const items = matches.filter(prompt => type === 'all' || prompt.promptType === type)
    return sortByLibraryUsage(items, 'prompt', prompt => prompt.id, prompt => prompt.updatedAt ? Date.parse(prompt.updatedAt) : undefined)
  }, [matches, type, usageVersion])

  const spec = PROMPT_GRID[host]
  const width = useElementWidth(scrollElementRef, 'content') ?? 0
  const columns = libraryColumns(width, { minCardWidth: spec.minCardWidth, gap: spec.columnGap, max: spec.maxColumns })
  const handleOpen = React.useCallback((prompt: LibraryPrompt, rect: DOMRect) => setSelected({ prompt, rect }), [])

  // 放上画布（Q9）：总是新建对应类型（图片 / 视频）的节点、带上参考图、选中它；撤销删掉这个节点。不追加到当前选中的节点。
  // 抽屉在创作 / 分镜 / 剪辑里也开得出来：那时画布不在眼前，新节点就建在看不见的地方（与没开项目的 J-02 同一类），
  // 所以放上之后切到生成画布，让用户看见被选中的那个节点（同「放进对话」切到创作）。
  const handleAddToCanvas = React.useCallback((prompt: LibraryPrompt) => {
    const store = useGenerationCanvasStore.getState()
    const kind = prompt.promptType === 'video' ? 'video' : 'image'
    const node = store.addNode({ kind, prompt: prompt.prompt, select: true })
    const workbench = useWorkbenchStore.getState()
    if (workbench.workspaceMode !== 'generation') workbench.setWorkspaceMode('generation')
    // 参考图和建卡是同一个撤销点：建卡那一笔已推过撤销快照，这里不再推（否则 Ctrl+Z 先撤掉参考图、卡还在）。
    const references = applyPromptReferenceImages(node.id, (prompt.referenceImages ?? []).map((reference) => reference.url), {
      updateNode: (nodeId, patch) => useGenerationCanvasStore.getState().updateNode(nodeId, patch, { history: false }),
      latestNode: (nodeId) => useGenerationCanvasStore.getState().nodes.find((candidate) => candidate.id === nodeId),
    })
    const added = t('libraries.prompt.sentToCanvas', { kind: kind === 'video' ? t('libraries.prompt.card.video') : t('libraries.prompt.card.image') })
    showUndoToast({
      message: references === 'unsupported' ? `${added} · ${t('generationCommon.composer.promptReferenceUnsupported')}` : added,
      onUndo: () => useGenerationCanvasStore.getState().deleteNode(node.id),
    })
    markLibraryUsed('prompt', prompt.id)
  }, [t])

  const handleNew = React.useCallback(() => {
    setEditing(null)
    setComposing(true)
    setQuery('')
  }, [])
  const handleEdit = React.useCallback((prompt: LibraryPrompt) => {
    setSelected(null)
    setComposing(false)
    setEditing(prompt)
  }, [])
  const handleDelete = React.useCallback(async (prompt: LibraryPrompt) => {
    setSelected(null)
    const deleted = await user.remove(prompt.id)
    if (!deleted) return
    showUndoToast({
      message: t('libraries.prompt.removedFromMine', { title: promptDisplayTitle(prompt) }),
      onUndo: () => void user.restore(deleted),
    })
  }, [user, t])

  const search = (
    <DesignSearchInput
      value={query}
      onChange={setQuery}
      placeholder={t('libraries.prompt.searchPlaceholder')}
      ariaLabel={t('libraries.prompt.searchAria')}
      className={page ? 'ml-1 w-[260px] max-w-full flex-none' : 'min-w-0 flex-1'}
    />
  )
  const tools = page ? (
    <>
      {search}
      <span className="flex-1" />
      <WorkbenchButton size="xs" variant="default"
        type="button"
        onClick={handleNew}
        title={t('libraries.prompt.createAria')}
        data-prompt-new
        className="shrink-0 pl-2.5 pr-3 ring-1 ring-ovia-line focus-visible:outline focus-visible:outline-2 focus-visible:outline-ovia-ink"
      >
        <IconPlus className="text-ovia-ink-60" aria-hidden="true" />
        {t('libraries.prompt.create')}
      </WorkbenchButton>
    </>
  ) : (
    <WorkbenchIconButton size="sm" icon={<IconPlus />} label={t('libraries.prompt.createAria')} onClick={handleNew} data-prompt-new />
  )

  const composer = composing || editing ? (
    <UserPromptComposer
      key={editing?.id ?? 'new'}
      initial={editing}
      onSubmit={async (draft) => {
        if (editing) await user.update(editing.id, draft)
        else await user.add(draft)
        if (type !== 'all') setType(draft.promptType)
        setComposing(false)
        setEditing(null)
      }}
      onCancel={() => { setComposing(false); setEditing(null) }}
    />
  ) : null

  const status = user.loading ? <LoadingSpinner label={t('common.loading')} /> :
    user.error ? <InlineAlert tone="error">{user.error} <WorkbenchButton size="sm" onClick={user.reload}>{t('common.retry')}</WorkbenchButton></InlineAlert> : null
  const hasRows = visible.length > 0
  const mineEmpty = !user.items.length && !trimmedQuery && !composer && !status
  const emptyState = mineEmpty ? (
    <div className="flex min-h-full items-center justify-center" data-library-mine-empty>
      <DesignEmptyState
        icon={<span className={listStyles.libraryIcon}><IconBulb size={20} stroke={1.5} /></span>}
        title={t('libraries.prompt.noMine')}
        description={t('libraries.prompt.mineEmptyHint')}
      />
    </div>
  ) : !hasRows && !composer && !status ? (
    <div data-library-no-match>
      <DesignEmptyState title={t('libraries.prompt.noMatch')} description={t('libraries.prompt.tryAnotherFilter')} density="inline" />
    </div>
  ) : null

  const renderCard = React.useCallback((prompt: LibraryPrompt) => (
    <PromptCard
      prompt={prompt}
      size={host}
      onOpen={handleOpen}
      onEdit={prompt.origin === 'user' ? handleEdit : undefined}
      onDelete={prompt.origin === 'user' ? (target) => { void handleDelete(target) } : undefined}
    />
  ), [host, handleOpen, handleEdit, handleDelete])
  const keyOf = React.useCallback((prompt: LibraryPrompt) => prompt.id, [])

  const list = (
    <LibrarySectionList
      views={hasRows ? [{ id: type, label: t('libraries.layout.mine'), segment: 'mine', items: visible, total: visible.length, truncated: false }] : []}
      width={width}
      columns={columns}
      spec={spec}
      size={host}
      keyOf={keyOf}
      renderItem={renderCard}
      showCounts={Boolean(trimmedQuery)}
      scrollRef={setScrollElement}
      footer={status}
      className={page ? 'pb-8 pr-1' : 'px-3 pb-3 pt-1'}
    >
      {emptyState}
    </LibrarySectionList>
  )

  return (
    <div className={cn('relative flex min-h-0 flex-1 flex-col', className)} data-library-host={host} data-prompt-library>
      {toolbarHost ? createPortal(tools, toolbarHost) : null}
      {page ? null : (
        <div className={listStyles.librarySearch}>
          {search}
          <LibraryCategoryMenu
            groups={navGroups}
            value={type}
            onChange={setType}
            ariaLabel={t('libraries.prompt.categoryNavAria')}
          />
        </div>
      )}
      {page ? (
        <div className="flex min-h-0 flex-1 gap-7">
          <LibraryCategoryNav groups={navGroups} value={type} onChange={setType} ariaLabel={t('libraries.prompt.categoryNavAria')} />
          <div className={panelStyles.flexColumn}>
            {composer ? <div className="shrink-0 pb-3 pr-1">{composer}</div> : null}
            {list}
          </div>
        </div>
      ) : (
        <>
          {composer ? <div className="shrink-0 px-3 pb-2">{composer}</div> : null}
          {list}
        </>
      )}

      {selected ? (
        <PromptPreviewOverlay
          prompt={selected.prompt}
          originRect={selected.rect}
          onClose={() => setSelected(null)}
          onAddToCanvas={handleAddToCanvas}
          addToCanvasBlockedReason={needsProjectReason}
          onEdit={selected.prompt.origin === 'user' ? handleEdit : undefined}
          onDelete={selected.prompt.origin === 'user' ? (target) => { void handleDelete(target) } : undefined}
        />
      ) : null}
    </div>
  )
}
