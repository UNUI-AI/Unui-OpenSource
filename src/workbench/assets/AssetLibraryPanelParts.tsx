import { WorkbenchIconButton } from '../../design/actions'
import { DesignBadge } from '../../design/status'
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon3dCubeSphere, IconCheck, IconEye, IconEyeOff, IconFolder, IconMusic, IconPhoto, IconPlayerPlayFilled, IconTrash } from '@tabler/icons-react'
import { cn } from '../../utils/cn'
import { OviaImage } from '../../design/media'
import { Tooltip, TooltipContent, TooltipTrigger } from '../../design'
import { AssetThumb } from './AssetTile'
import { assetAspectRatio, type AssetKind, type AssetRef } from './assetTypes'
import { isAssetGridActivationKey, type AssetGridActivationEvent } from './assetLibraryUsage'
import { ASSET_KIND_FILTER_VALUES, FILTER_OPTIONS, type FilterValue } from './assetLibraryPanelFilters'
import { ASSET_PROVENANCE_OPTIONS, type AssetProvenance } from './assetProvenance'

const KIND_LABEL_KEY: Record<AssetKind, string> = {
  image: 'assetLibrary.image',
  video: 'assetLibrary.video',
  audio: 'assetLibrary.audio',
  model3d: 'assetLibrary.model3d',
}

const KIND_ICON: Record<AssetKind, typeof IconPhoto> = {
  image: IconPhoto,
  video: IconPlayerPlayFilled,
  audio: IconMusic,
  model3d: Icon3dCubeSphere,
}

function AssetKindBadge({ kind, compact = false }: { kind: AssetKind; compact?: boolean }): JSX.Element {
  const { t } = useTranslation()
  const Icon = KIND_ICON[kind]
  return (
    <DesignBadge size={compact ? 'xs' : 'sm'} variant="filled"
      className="absolute left-1.5 top-1.5 shadow-ovia-sm"
    >
      <Icon size={compact ? 10 : 11} stroke={1.8} aria-hidden="true" />
      {t(KIND_LABEL_KEY[kind])}
    </DesignBadge>
  )
}

type FilterRow = {
  key: string
  labelKey: string
  count: number
  selected: boolean
  onClick: () => void
}

function FilterOptionRow({ row }: { row: FilterRow }): JSX.Element {
  const { t } = useTranslation()
  const EyeIcon = row.selected ? IconEye : IconEyeOff
  const muted = row.count === 0 && !row.selected
  return (
    <button
      type="button"
      role="option"
      aria-selected={row.selected}
      className={cn(
        'grid h-8 items-center gap-2 rounded-ovia-sm border-0 px-1.5',
        'bg-transparent text-left text-caption transition-colors duration-ovia-fast ease-ovia-fast',
        'cursor-pointer text-ovia-ink-60 hover:bg-ovia-ink-05 hover:text-ovia-ink',
        muted && 'text-ovia-ink-40',
        row.selected && 'bg-ovia-accent-soft font-semibold text-ovia-ink',
      )}
      style={{ gridTemplateColumns: '20px minmax(42px, 1fr) auto' }}
      onClick={row.onClick}
    >
      <EyeIcon size={15} stroke={1.8} aria-hidden="true" />
      <span className="min-w-0 whitespace-nowrap">{t(row.labelKey)}</span>
      <span
        className={cn(
          'min-w-7 justify-self-end rounded-ovia-sm px-1.5 py-0.5 text-center text-micro leading-none tabular-nums',
          row.selected
            ? 'bg-ovia-paper text-ovia-accent'
            : muted
              ? 'text-ovia-ink-30'
              : 'bg-ovia-ink-05 text-ovia-ink-40',
        )}
      >
        {row.count}
      </span>
    </button>
  )
}

/**
 * 素材漏斗：种类 + 来源两条轴同住一个菜单。
 * 「来源」不另起一个常驻控件（§1.5 硬规则 2：一功能一个家）——它和种类是同一件事的两个维度，
 * 用户的问句都是「只看 X」。
 */
export function AssetFilterMenu({
  selectedKinds,
  counts,
  selectedProvenances,
  provenanceCounts,
  setNodeRef,
  onToggleKind,
  onShowAll,
  onToggleProvenance,
}: {
  selectedKinds: ReadonlySet<AssetKind>
  counts: ReadonlyMap<FilterValue, number>
  selectedProvenances: ReadonlySet<AssetProvenance>
  provenanceCounts: ReadonlyMap<AssetProvenance, number>
  setNodeRef: (node: HTMLDivElement | null) => void
  onToggleKind: (kind: AssetKind) => void
  onShowAll: () => void
  onToggleProvenance: (provenance: AssetProvenance) => void
}): JSX.Element {
  const { t } = useTranslation()
  const allSelected = ASSET_KIND_FILTER_VALUES.every((kind) => selectedKinds.has(kind))

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'absolute right-0 top-[calc(100%+6px)] z-[5] rounded-ovia border border-ovia-line bg-ovia-paper',
        'p-2 shadow-ovia-lg',
      )}
      style={{ width: 176 }}
      role="dialog"
      aria-label={t('assetLibrary.kindFilter')}
    >
      <div className="grid gap-0.5" role="listbox" aria-label={t('assetLibrary.kinds')} aria-multiselectable="true">
        {FILTER_OPTIONS.map((option) => {
          const kind = option.value === 'all' ? null : option.value
          return (
            <FilterOptionRow
              key={option.value}
              row={{
                key: option.value,
                labelKey: option.labelKey,
                count: counts.get(option.value) ?? 0,
                selected: kind === null ? allSelected : selectedKinds.has(kind),
                onClick: kind === null ? onShowAll : () => onToggleKind(kind),
              }}
            />
          )
        })}
      </div>
      <div className="my-1.5 h-px bg-ovia-line" role="presentation" />
      <div className="px-1.5 pb-1 text-micro leading-none text-ovia-ink-40">{t('assetLibrary.provenance')}</div>
      <div className="grid gap-0.5" role="listbox" aria-label={t('assetLibrary.provenance')} aria-multiselectable="true">
        {ASSET_PROVENANCE_OPTIONS.map((option) => (
          <FilterOptionRow
            key={option.value}
            row={{
              key: option.value,
              labelKey: option.labelKey,
              count: provenanceCounts.get(option.value) ?? 0,
              selected: selectedProvenances.has(option.value),
              onClick: () => onToggleProvenance(option.value),
            }}
          />
        ))}
      </div>
    </div>
  )
}

// 文件夹瓦片（素材面收敛 2026-07-22 转正）：排网格最前,点击进入;素材拖到瓦片上=归属进夹。
export function FolderGridCell({
  id,
  label,
  count,
  compact = false,
  manageable = true,
  onOpen,
  onDelete,
  onDropAssets,
}: {
  id: string
  label: string
  count: number
  compact?: boolean
  manageable?: boolean
  onOpen: (folderId: string) => void
  onDelete: (folderId: string) => void
  onDropAssets: (folderId: string, event: React.DragEvent<HTMLDivElement>) => void
}): JSX.Element {
  const { t } = useTranslation()
  const [dragOver, setDragOver] = React.useState(false)
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={t('assetLibrary.openFolder', { label })}
      className={cn(
        'group relative flex flex-col items-center justify-center gap-1 overflow-hidden rounded-ovia-sm border bg-ovia-paper',
        'cursor-pointer transition-[border-color,background,box-shadow] duration-ovia-fast ease-ovia-fast',
        compact ? 'mb-2.5 h-[92px] w-full' : 'aspect-square',
        dragOver ? 'border-ovia-ink-40 bg-ovia-accent-soft shadow-ovia-md' : 'border-ovia-line hover:border-ovia-ink-20 hover:bg-ovia-ink-05',
      )}
      style={compact ? { breakInside: 'avoid' } : undefined}
      onClick={() => onOpen(id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onOpen(id)
      }}
      onDragOver={(event) => {
        if (!manageable) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(event) => {
        if (!manageable) return
        setDragOver(false)
        onDropAssets(id, event)
      }}
    >
      <IconFolder size={compact ? 22 : 26} stroke={1.6} className={cn(dragOver ? 'text-ovia-accent' : 'text-ovia-ink-40')} aria-hidden="true" />
      <span className="max-w-[90%] truncate text-caption text-ovia-ink">{label}</span>
      <span className="text-micro tabular-nums text-ovia-ink-40">{count}</span>
      {manageable ? <WorkbenchIconButton size="xs" label={t('assetLibrary.deleteFolder', { label })} icon={<IconTrash aria-hidden="true" />}
        type="button"
        className="absolute right-1.5 top-1.5 text-transparent group-hover:text-workbench-muted hover:text-workbench-danger focus-visible:text-workbench-danger"

        title={t('assetLibrary.deleteFolderHint')}
        onClick={(event) => {
          event.stopPropagation()
          onDelete(id)
        }}
      /> : null}
    </div>
  )
}

// 新建文件夹内联输入（Enter 建 / Esc 收）——Electron 无 window.prompt,就地小表单。
export function NewFolderInput({
  onCreate,
  onCancel,
}: {
  onCreate: (label: string) => void
  onCancel: () => void
}): JSX.Element {
  const { t } = useTranslation()
  const inputRef = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => {
    inputRef.current?.focus()
  }, [])
  return (
    <input
      ref={inputRef}
      type="text"
      placeholder={t('assetLibrary.newFolderPlaceholder')}
      aria-label={t('assetLibrary.newFolderNameAria')}
      className={cn(
        'h-8 w-36 rounded-ovia-sm border border-ovia-ink-40 bg-ovia-paper px-2 text-caption text-ovia-ink outline-none',
      )}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          const value = event.currentTarget.value.trim()
          if (value) onCreate(value)
          onCancel()
        }
        if (event.key === 'Escape') onCancel()
      }}
      onBlur={onCancel}
    />
  )
}

export const AssetGridCell = React.memo(function AssetGridCell({
  asset,
  compact = false,
  selected = false,
  selectable = false,
  draggable = true,
  dragHint: dragHintProp,
  onSelect,
  onToggleSelect,
  onDragStartAsset,
  onPreview,
  onDelete,
}: {
  asset: AssetRef
  compact?: boolean
  selected?: boolean
  selectable?: boolean
  draggable?: boolean
  dragHint?: string
  onSelect?: (asset: AssetRef, event: AssetGridActivationEvent) => void
  /** 右上角对勾＝多选开关（加进 / 移出，不动其它已选）；不传则对勾只是状态标记。 */
  onToggleSelect?: (asset: AssetRef) => void
  onDragStartAsset?: (asset: AssetRef, event: React.DragEvent<HTMLDivElement>) => void
  /** 双击放大预览（#52）；缺省则不响应双击。 */
  onPreview?: (asset: AssetRef) => void
  /** 结果级删除；只删这一张/这一段，不删除承载它的画布节点。 */
  onDelete?: (asset: AssetRef) => void
}): JSX.Element {
  const { t } = useTranslation()
  const canDrag = draggable && asset.kind !== 'model3d'
  const handleDragStart = React.useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (!canDrag || !onDragStartAsset) {
      event.preventDefault()
      return
    }
    onDragStartAsset(asset, event)
  }, [asset, canDrag, onDragStartAsset])
  const handleClick = React.useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    onSelect?.(asset, event)
  }, [asset, onSelect])
  const handleKeyDown = React.useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onSelect || !isAssetGridActivationKey(event.key)) return
    event.preventDefault()
    onSelect(asset, {
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
      detail: 1,
    })
  }, [asset, onSelect])
  const handleDoubleClick = React.useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    event.stopPropagation()
    onPreview?.(asset)
  }, [asset, onPreview])
  const dragHint = dragHintProp ?? (canDrag
    ? asset.kind === 'audio' ? t('assetLibrary.dragAudio') : t('assetLibrary.dragCanvas')
    : asset.kind === 'model3d' ? t('assetLibrary.previewModel3d') : t('assetLibrary.selectableProjectAsset'))
  const mediaAspectRatio = assetAspectRatio(asset)
  const checkClassName = cn(
    'absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-pill border shadow-ovia-sm',
    selected
      ? 'border-ovia-ink bg-ovia-ink text-ovia-paper'
      : 'border-ovia-line bg-ovia-paper/85 text-transparent group-hover:text-ovia-ink-40',
  )
  const check = !selectable ? null : onToggleSelect ? (
    <button
      type="button"
      className={cn(checkClassName, 'z-[2] cursor-pointer hover:border-ovia-ink-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ovia-ink')}
      data-asset-select-toggle={asset.name}
      aria-pressed={selected}
      aria-label={t('assetLibrary.toggleSelectNamed', { name: asset.name })}
      draggable={false}
      onClick={(event) => {
        event.stopPropagation()
        onToggleSelect(asset)
      }}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <IconCheck size={12} stroke={2.4} aria-hidden="true" />
    </button>
  ) : (
    <span className={checkClassName} aria-hidden="true">
      <IconCheck size={12} stroke={2.4} />
    </span>
  )
  const deleteButton = onDelete ? (
    <WorkbenchIconButton size="xs" label={t('assetLibrary.deleteNamed', { name: asset.name })} icon={<IconTrash aria-hidden="true" />}
      type="button"
      className="absolute right-1.5 top-1.5 z-[2] bg-ovia-paper text-workbench-danger opacity-0 group-hover:opacity-100 focus-visible:opacity-100"

      title={t('assetLibrary.deleteProjectAsset')}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation()
        onDelete(asset)
      }}
    />
  ) : null

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {compact ? (
          <div
            draggable={canDrag}
            onClick={onSelect ? handleClick : undefined}
            onKeyDown={onSelect ? handleKeyDown : undefined}
            onDoubleClick={onPreview ? handleDoubleClick : undefined}
            onDragStart={handleDragStart}
            className={cn(
              'group relative mb-2.5 inline-block w-full overflow-hidden rounded-ovia border border-ovia-line bg-ovia-paper align-top',
              'shadow-ovia-sm transition-[border-color,box-shadow,transform] duration-ovia-fast ease-ovia-fast',
              'hover:border-ovia-ink-20 hover:shadow-ovia-md',
              canDrag ? 'cursor-grab active:cursor-grabbing' : onPreview || selectable ? 'cursor-pointer' : 'cursor-default',
              selected && 'shadow-ovia-md',
            )}
            style={{ breakInside: 'avoid' }}
            role={onSelect ? 'button' : undefined}
            tabIndex={onSelect ? 0 : undefined}
            aria-label={onSelect ? asset.name : undefined}
            aria-selected={selectable ? selected : undefined}
          >
            <div
              className={cn(
                'relative overflow-hidden bg-ovia-ink-05',
                asset.kind === 'video' && !mediaAspectRatio && 'h-[96px] min-h-[86px]',
              )}
              style={mediaAspectRatio ? { aspectRatio: mediaAspectRatio } : undefined}
            >
              {asset.kind === 'image' ? (
                <OviaImage
                  className={cn('block w-full object-contain', mediaAspectRatio ? 'h-full' : 'h-auto')}
                  thumbnailSrc={asset.thumbUrl}
                  src={asset.renderUrl}
                  alt={asset.name}
                />
              ) : asset.kind === 'video' ? (
                <div className="relative h-full w-full">
                  <AssetThumb asset={asset} playSize={22} />
                </div>
              ) : (
                <div className="flex h-[92px] items-center justify-center bg-ovia-ink-05">
                  <AssetThumb asset={asset} />
                </div>
              )}
              <AssetKindBadge kind={asset.kind} compact />
              {check}
              {deleteButton}
            </div>
            <div className="min-w-0 truncate px-1.5 py-1 text-micro text-ovia-ink-60" title={asset.name}>
              {asset.name}
            </div>
          </div>
        ) : (
          <div
            draggable={canDrag}
            onClick={onSelect ? handleClick : undefined}
            onKeyDown={onSelect ? handleKeyDown : undefined}
            onDoubleClick={onPreview ? handleDoubleClick : undefined}
            onDragStart={handleDragStart}
            className={cn(
              'group relative flex aspect-square items-center justify-center overflow-hidden rounded-ovia-sm border border-ovia-line bg-ovia-ink-05',
              canDrag ? 'cursor-grab active:cursor-grabbing' : onPreview || selectable ? 'cursor-pointer' : 'cursor-default',
            )}
            role={onSelect ? 'button' : undefined}
            tabIndex={onSelect ? 0 : undefined}
            aria-label={onSelect ? asset.name : undefined}
            aria-selected={selectable ? selected : undefined}
          >
            <AssetThumb asset={asset} />
            <AssetKindBadge kind={asset.kind} />
            {check}
            {deleteButton}
            <span className="absolute bottom-0 left-0 right-0 truncate bg-gradient-to-t from-[oklch(0_0_0/0.6)] to-transparent px-1.5 pb-1 pt-2.5 text-micro text-ovia-paper">
              {asset.name}
            </span>
          </div>
        )}
      </TooltipTrigger>
      <TooltipContent side="top">{`${asset.name} · ${dragHint}`}</TooltipContent>
    </Tooltip>
  )
})
