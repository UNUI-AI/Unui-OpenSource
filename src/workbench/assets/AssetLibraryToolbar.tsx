import { WorkbenchButton, WorkbenchIconButton } from '../../design/actions'
import { OviaSegmented } from '../../design/OviaSegmented'
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { IconChevronLeft, IconFilter, IconFolderPlus, IconLink, IconPlus, IconTrash } from '@tabler/icons-react'
import { cn } from '../../utils/cn'
import { DesignSearchInput } from '../../design'
import { AssetFilterMenu, NewFolderInput } from './AssetLibraryPanelParts'
import type { FilterValue } from './assetLibraryPanelFilters'
import type { AssetKind } from './assetTypes'
import type { AssetLibrarySourceFilter } from './assetLibraryUsage'
import type { AssetProvenance } from './assetProvenance'

type SourceOption = {
  value: AssetLibrarySourceFilter
  labelKey: string
}

export type AssetLibraryToolbarProps = {
  compact: boolean
  uploadInputRef: React.RefObject<HTMLInputElement | null>
  /** 贴分享链接导入（TikHub 解析无水印直链 → 落项目视频素材）。 */
  /** 开合「找参考」面板。语义 = 拿外部素材进来（贴链接 = 已知道要哪条；搜关键词 = 还不知道）。 */
  onPasteLink: () => void
  /** 面板是否展开（按钮据此点亮）。 */
  findOpen?: boolean
  sourceOptions: readonly SourceOption[]
  sourceFilter: AssetLibrarySourceFilter
  onSourceFilterChange: (value: AssetLibrarySourceFilter) => void
  onResetSelection: () => void
  onResetKinds: () => void
  onCloseFilter: () => void
  onResetFolder: () => void
  onCloseNewFolder: () => void
  query: string
  onQueryChange: (value: string) => void
  projectSelectionEnabled: boolean
  selectedProjectAssetCount: number
  onDeleteSelected: () => void
  newFolderOpen: boolean
  onOpenNewFolder: () => void
  onCreateFolder: (label: string) => void
  filterButtonRef: React.MutableRefObject<HTMLButtonElement | null>
  filterMenuRef: React.MutableRefObject<HTMLDivElement | null>
  visibleKinds: ReadonlySet<AssetKind>
  filterCounts: ReadonlyMap<FilterValue, number>
  visibleProvenances: ReadonlySet<AssetProvenance>
  provenanceCounts: ReadonlyMap<AssetProvenance, number>
  filterOpen: boolean
  filterActive: boolean
  activeFilterLabel: string
  onToggleFilter: () => void
  onToggleKind: (kind: AssetKind) => void
  onShowAllKinds: () => void
  onToggleProvenance: (provenance: AssetProvenance) => void
  folderViewActive: boolean
  activeFolder: { label: string } | null
  folderManagementEnabled: boolean
  scopedAssetCount: number
  onBackToAllAssets: () => void
  onDropToFolder: (folderId: string | null, event: React.DragEvent<HTMLElement>) => void
}

/**
 * 素材库工具行。它只负责筛选/搜索/文件夹入口的布局，状态仍由面板持有。
 * 抽出后保持每个消费场景共用同一套控制，不引入第二套资源行为。
 */
export function AssetLibraryToolbar({
  compact,
  uploadInputRef,
  onPasteLink,
  findOpen = false,
  sourceOptions,
  sourceFilter,
  onSourceFilterChange,
  onResetSelection,
  onResetKinds,
  onCloseFilter,
  onResetFolder,
  onCloseNewFolder,
  query,
  onQueryChange,
  projectSelectionEnabled,
  selectedProjectAssetCount,
  onDeleteSelected,
  newFolderOpen,
  onOpenNewFolder,
  onCreateFolder,
  filterButtonRef,
  filterMenuRef,
  visibleKinds,
  filterCounts,
  visibleProvenances,
  provenanceCounts,
  filterOpen,
  filterActive,
  activeFilterLabel,
  onToggleFilter,
  onToggleKind,
  onShowAllKinds,
  onToggleProvenance,
  folderViewActive,
  activeFolder,
  folderManagementEnabled,
  scopedAssetCount,
  onBackToAllAssets,
  onDropToFolder,
}: AssetLibraryToolbarProps): JSX.Element {
  const { t } = useTranslation()
  const uploadButton = (
    <WorkbenchButton size="xs" variant="primary"
      type="button"
      className={cn("transition-[background] duration-ovia-fast ease-ovia-fast", compact ? 'h-[30px] px-2.5 shrink-0' : 'h-7 px-3')}
      aria-label={t('assetLibrary.uploadAssets')}
      onClick={() => uploadInputRef.current?.click()}
    >
      <IconPlus />
      {t('assetLibrary.upload')}
    </WorkbenchButton>
  )

  const pasteLinkButton = (
    <WorkbenchIconButton size="sm" label={t('assetLibrary.findReference.entry')} icon={<IconLink aria-hidden="true" />}
      type="button"
      className={cn("shrink-0", findOpen && "bg-workbench-pressed text-workbench-ink")}

      title={t('assetLibrary.findReference.entry')}
      aria-expanded={findOpen}
      data-find-open={findOpen}
      onClick={onPasteLink}
    />
  )

  const deleteSelectedButton = projectSelectionEnabled ? (
    <WorkbenchButton size="xs" variant="danger"
      type="button"
      className="shrink-0 tabular-nums"
      disabled={selectedProjectAssetCount === 0}
      aria-disabled={selectedProjectAssetCount === 0}
      aria-label={selectedProjectAssetCount > 0 ? t('assetLibrary.deleteSelection', { count: selectedProjectAssetCount }) : t('assetLibrary.deleteProjectAsset')}
      title={selectedProjectAssetCount > 0 ? t('assetLibrary.deleteSelection', { count: selectedProjectAssetCount }) : t('assetLibrary.selectProjectAssetFirst')}
      onMouseDown={(event) => event.stopPropagation()}
      onClick={onDeleteSelected}
    >
      <IconTrash aria-hidden="true" />
      <span>{selectedProjectAssetCount}</span>
    </WorkbenchButton>
  ) : null

  const selectSource = (value: AssetLibrarySourceFilter) => {
    onSourceFilterChange(value)
    onResetSelection()
    onResetKinds()
    onCloseFilter()
    onResetFolder()
    onCloseNewFolder()
  }
  const sourceTabs = (
    <OviaSegmented semantics="tabs" density="compact" fit={compact ? 'fill' : 'content'}
      className={compact ? 'min-w-0 flex-1' : 'shrink-0'} ariaLabel={t('assetLibrary.sourceFilter')}
      value={sourceFilter} onChange={selectSource} onReselect={selectSource}
      options={sourceOptions.map(option => ({
        value: option.value, title: t(option.labelKey), label: <span className="max-w-full truncate">{t(option.labelKey)}</span>,
      }))}
    />
  )

  const categoryFilterButton = (
    <div className="relative shrink-0">
      <WorkbenchButton size="xs" variant="default"
        ref={filterButtonRef}
        type="button"
        className={cn((filterOpen || filterActive) && "bg-workbench-pressed")}
        aria-label={t('assetLibrary.categoryFilter')}
        aria-haspopup="dialog"
        aria-expanded={filterOpen}
        aria-pressed={filterActive}
        title={t('assetLibrary.categoryTitle', { label: activeFilterLabel })}
        onClick={onToggleFilter}
      >
        <IconFilter aria-hidden="true" />
        {/*
          窄栏平时只放图标（密度优先），但**一旦真的在筛**就必须把筛的是什么写出来：
          2026-09-08 真机走查——从「找参考」回来落在「只看参考」上，左侧栏是 compact，
          屏幕上只剩 1 条素材而没有任何一个字说明原因，看起来就像素材丢了（卡点④）。
        */}
        {!compact || filterActive ? <span className="truncate">{activeFilterLabel}</span> : null}
      </WorkbenchButton>
      {filterOpen ? (
        <AssetFilterMenu
          selectedKinds={visibleKinds}
          counts={filterCounts}
          selectedProvenances={visibleProvenances}
          provenanceCounts={provenanceCounts}
          setNodeRef={(node) => {
            filterMenuRef.current = node
          }}
          onToggleKind={onToggleKind}
          onShowAll={onShowAllKinds}
          onToggleProvenance={onToggleProvenance}
        />
      ) : null}
    </div>
  )

  return (
    <div className={cn('grid gap-2', compact ? 'px-3 py-3' : 'px-3 py-2.5')}>
      <div className={cn('flex min-w-0 items-center gap-2')}>
        {sourceTabs}
        {pasteLinkButton}
        {uploadButton}
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <DesignSearchInput className="min-w-0 flex-1" placeholder={t('assetLibrary.search')} ariaLabel={t('assetLibrary.searchAria')} value={query} onChange={onQueryChange} />
        {deleteSelectedButton}
        {projectSelectionEnabled ? (
          newFolderOpen ? (
            <NewFolderInput onCreate={onCreateFolder} onCancel={onCloseNewFolder} />
          ) : (
            <WorkbenchIconButton size="md" icon={<IconFolderPlus aria-hidden="true" />}
              type="button"
              className={cn("shrink-0 px-2.5", "transition-[background,color,border-color] duration-ovia-fast ease-ovia-fast")}
              label={t('assetLibrary.newFolder')}
              title={t('assetLibrary.newFolder')}
              onClick={onOpenNewFolder}
            />
          )
        ) : null}
        {categoryFilterButton}
      </div>
      {folderViewActive && activeFolder ? (
        <div className="flex min-w-0 items-center gap-1.5">
          <WorkbenchButton size="xs" variant="default"
            type="button"
            className={cn("shrink-0 py-1", "duration-ovia-fast ease-ovia-fast")}
            aria-label={t('assetLibrary.backToAllAssets')}
            title={t(folderManagementEnabled ? 'assetLibrary.backDropToRemove' : 'assetLibrary.backToAllAssets')}
            onClick={onBackToAllAssets}
            onDragOver={folderManagementEnabled ? (event) => {
              event.preventDefault()
              event.dataTransfer.dropEffect = 'copy'
            } : undefined}
            onDrop={folderManagementEnabled ? (event) => onDropToFolder(null, event) : undefined}
          >
            <IconChevronLeft aria-hidden="true" />
            {t('common.back')}
          </WorkbenchButton>
          <span className="min-w-0 truncate text-caption text-ovia-ink-40">／ {activeFolder.label} · {scopedAssetCount}</span>
        </div>
      ) : null}
    </div>
  )
}
