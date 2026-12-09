import { panelStyles, textStyles } from '../../../../design/layoutStyles'
import { OviaSegmented } from '../../../../design/OviaSegmented'
import { DesignEmptyState } from '../../../../design/emptyState'
import { DesignBadge } from '../../../../design/status'
import { WorkbenchIconButton } from '../../../../design/actions'
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { IconEye, IconEyeOff, IconPhoto, IconTrash } from '@tabler/icons-react'
import { cn } from '../../../../utils/cn'
import type { CanvasObjectTarget } from './WhiteboardLeaferCanvas'
import type { WhiteboardResultLibraryItem } from './whiteboardTypes'
import { mergeResultLibraryItems, type AssetPanelItem, type LibraryDragPayload } from './whiteboardStateOps'
import { NODE_SCROLL_REGION_CLASS_NAME } from '../nodeScrollRegionClassName'

export type WhiteboardLibraryTabKey = 'board' | 'results'

type WhiteboardLibraryPanelProps = {
  compact?: boolean
  activeObject: CanvasObjectTarget | null
  activeTab: WhiteboardLibraryTabKey
  assetPanelItems: AssetPanelItem[]
  canvasImageItems: WhiteboardResultLibraryItem[]
  resultItems: WhiteboardResultLibraryItem[]
  onActiveTabChange: (tab: WhiteboardLibraryTabKey) => void
  onAssetDragEnd: () => void
  onAssetDragStart: (event: React.DragEvent<HTMLElement>, payload: LibraryDragPayload) => void
  onDeleteTarget: (target: CanvasObjectTarget) => void
  onSelectAsset: (item: AssetPanelItem) => void
  onToggleLayerVisibility: (layerId: string) => void
}

function LibraryResultCard({
  item,
  onAssetDragEnd,
  onAssetDragStart,
}: {
  item: WhiteboardResultLibraryItem & { fromCanvas?: boolean }
  onAssetDragEnd: () => void
  onAssetDragStart: (event: React.DragEvent<HTMLElement>, payload: LibraryDragPayload) => void
}): JSX.Element {
  const { t } = useTranslation()
  return (
    <div
      draggable
      className="group relative overflow-hidden rounded-ovia-sm border border-ovia-line-soft bg-ovia-paper text-caption text-ovia-ink-80 shadow-ovia-sm cursor-grab hover:border-ovia-line hover:bg-ovia-ink-05 active:cursor-grabbing"
      title={t('generationCommon.whiteboard.library.dragResult')}
      onDragStart={(event) => onAssetDragStart(event, { source: 'result', itemId: item.id })}
      onDragEnd={onAssetDragEnd}
    >
      <span className="block aspect-[4/3] overflow-hidden bg-ovia-ink-05">
        <img className="h-full w-full object-cover" src={item.url} alt="" draggable={false} />
      </span>
      {item.fromCanvas ? (
        <DesignBadge size="xs" className="absolute left-1 top-1">
          {t('generationCommon.whiteboard.library.fromCanvas')}
        </DesignBadge>
      ) : null}
      <span className={textStyles.thumbnailTitle}>{item.name}</span>
      <span className="block border-t border-ovia-line-soft px-1.5 py-0.5 text-micro text-ovia-ink-40">
        {t('generationCommon.whiteboard.library.dragHint')}
      </span>
    </div>
  )
}

export function WhiteboardLibraryPanel({
  compact = false,
  activeObject,
  activeTab,
  assetPanelItems,
  canvasImageItems,
  resultItems,
  onActiveTabChange,
  onAssetDragEnd,
  onAssetDragStart,
  onDeleteTarget,
  onSelectAsset,
  onToggleLayerVisibility,
}: WhiteboardLibraryPanelProps): JSX.Element {
  const { t } = useTranslation()
  // IA 归位（2026-07-29 拍板 A）：「画板」页签只列真在板上的资产（每张都有眼睛/删除操作排）；
  // 画布成图并进「结果」页签当拖拽素材源——此前混排进画板页签、长得一样却删不掉，即群反馈
  // 「多出的图无法删除」的根因。
  const boardLibraryItemCount = assetPanelItems.length
  const mergedResultItems = mergeResultLibraryItems(resultItems, canvasImageItems)
  return (
    <aside
      className={cn("flex min-h-0 min-w-[320px] shrink-0 flex-col overflow-hidden bg-ovia-paper", compact ? "h-[280px] w-[360px]" : "h-full")}
      style={compact ? undefined : { flexBasis: 'clamp(340px, 28vw, 500px)' }}
    >
      <section className={panelStyles.clippedColumn}>
        <div className="flex min-h-11 shrink-0 items-center gap-2 border-b border-ovia-line-soft px-3 text-body-sm font-medium text-ovia-ink">
          {!compact && <IconPhoto size={16} stroke={1.7} className="shrink-0 text-ovia-ink-40" />}
          {!compact && <span className="min-w-0 flex-1 truncate">{t('generationCommon.whiteboard.library.title')}</span>}
          <OviaSegmented semantics="buttons" fit="content" density="compact" className="mx-auto shrink-0"
            value={activeTab} onChange={onActiveTabChange} ariaLabel={t('generationCommon.whiteboard.library.title')}
            options={(['board', 'results'] as const).map(value => ({
              value, label: <span className="inline-flex items-center gap-1">{t(`generationCommon.whiteboard.library.${value}`)}
                <span className="text-micro text-ovia-ink-60">{value === 'board' ? boardLibraryItemCount : mergedResultItems.length}</span>
              </span>,
            }))}
          />
        </div>

        <div className={cn(NODE_SCROLL_REGION_CLASS_NAME, 'grid min-h-0 content-start gap-2 overflow-y-auto p-2.5')}>
          {((activeTab === 'board' && boardLibraryItemCount === 0) || (activeTab === 'results' && mergedResultItems.length === 0)) && (
            <DesignEmptyState density="compact" className="min-h-[120px] rounded-ovia border border-dashed border-ovia-line"
              title={t(activeTab === 'board' ? 'generationCommon.whiteboard.library.emptyBoard' : 'generationCommon.whiteboard.library.emptyResults')} />
          )}
          {activeTab === 'board' && boardLibraryItemCount > 0 ? (
            <div className="grid grid-cols-3 gap-2">
              {assetPanelItems.map((item) => {
                const active = activeObject?.kind === 'asset' && activeObject.id === item.target.id
                return (
                  <div
                    key={item.id}
                    draggable
                    className={cn(
                      'group overflow-hidden rounded-ovia-sm border bg-ovia-paper text-caption shadow-ovia-sm',
                      'cursor-grab active:cursor-grabbing',
                      active
                        ? 'border-transparent bg-ovia-accent-soft text-ovia-accent'
                        : 'border-ovia-line-soft text-ovia-ink-80 hover:border-ovia-line hover:bg-ovia-ink-05',
                    )}
                    title={t('generationCommon.whiteboard.library.dragBoard')}
                    onDragStart={(event) => onAssetDragStart(event, { source: 'board', assetId: item.target.id })}
                    onDragEnd={onAssetDragEnd}
                  >
                    <button
                      type="button"
                      className="block w-full bg-transparent text-left text-inherit"
                      onClick={() => onSelectAsset(item)}
                    >
                      <span className="block aspect-[4/3] overflow-hidden bg-ovia-ink-05">
                        <img
                          className={cn('h-full w-full object-cover', !item.visible && 'opacity-35 grayscale')}
                          src={item.url}
                          alt=""
                          draggable={false}
                        />
                      </span>
                      <span className={textStyles.thumbnailTitle}>{item.name}</span>
                    </button>
                    <div className="flex items-center justify-between border-t border-ovia-line-soft px-1 py-0.5">
                      <WorkbenchIconButton size="xs" label={t(
                          item.visible
                            ? 'generationCommon.whiteboard.library.hide'
                            : 'generationCommon.whiteboard.library.show',
                          { name: item.name },
                        )} icon={item.visible ? <IconEye /> : <IconEyeOff />}
                        type="button"

                        onClick={() => onToggleLayerVisibility(item.layerId)}
                      />
                      <span className="min-w-0 truncate px-1 text-micro text-ovia-ink-40">
                        {item.width} × {item.height}
                      </span>
                      <WorkbenchIconButton size="sm" icon={<IconTrash />}
                        type="button"
                        className="size-6 hover:bg-workbench-danger-soft hover:text-workbench-danger"
                        disabled={item.locked}
                        label={t('generationCommon.whiteboard.library.delete', { name: item.name })}
                        onClick={() => onDeleteTarget(item.target)}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : null}
          {activeTab === 'results' && mergedResultItems.length > 0 ? (
            <div className="grid grid-cols-3 gap-2">
              {mergedResultItems.map((item) => (
                <LibraryResultCard
                  key={item.id}
                  item={item}
                  onAssetDragEnd={onAssetDragEnd}
                  onAssetDragStart={onAssetDragStart}
                />
              ))}
            </div>
          ) : null}
        </div>
      </section>
    </aside>
  )
}
