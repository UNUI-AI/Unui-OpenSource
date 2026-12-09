import { DesignBadge } from '../../design/status'
import { fieldStyles } from '../../design/layoutStyles'
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { WORKBENCH_MENU_TRIGGER_OPEN_CLASS } from '../../design'
import { cn } from '../../utils/cn'
import { categoryDisplayName, type ProjectCategory } from '../project/projectCategories'
import { getCategoryIcon } from './categoryIcons'

type Props = {
  category: ProjectCategory
  count: number
  active: boolean
  collapsed: boolean
  /** 展开态——决定行首 ▾/▸ 朝向。收起模式（collapsed）下不显示。 */
  expanded?: boolean
  /** 行内改名态（仅自定义分类、展开侧栏时启用）。 */
  editing?: boolean
  onCommitName?: (name: string) => void
  onCancelEdit?: () => void
  onActivate: () => void
  onDropNode?: (nodeId: string) => void
  /**
   * 右键菜单：把这一行（真实 <button>）包成触发器（`WorkbenchContextMenu`）。由分类树给，行自己不认识菜单内容；
   * 菜单开着时行带 `data-state="open"`，非激活态叠 `WORKBENCH_MENU_TRIGGER_OPEN_CLASS` 显出打开态。
   */
  contextMenu?: (trigger: React.ReactElement) => React.ReactElement
}

export default function CategoryItem({
  category,
  count,
  active,
  collapsed,
  expanded = false,
  editing = false,
  onCommitName,
  onCancelEdit,
  onActivate,
  onDropNode,
  contextMenu,
}: Props): JSX.Element {
  const { t } = useTranslation()
  const displayName = categoryDisplayName(category)
  const [dragOver, setDragOver] = React.useState(false)
  const settledRef = React.useRef(false)
  React.useEffect(() => {
    if (editing) settledRef.current = false
  }, [editing])

  const handleDragOver = React.useCallback(
    (event: React.DragEvent<HTMLButtonElement>) => {
      if (!onDropNode) return
      const types = event.dataTransfer?.types
      if (!types || !Array.from(types).includes('application/x-ovia-node-id')) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      if (!dragOver) setDragOver(true)
    },
    [dragOver, onDropNode],
  )

  const handleDragLeave = React.useCallback(() => {
    if (dragOver) setDragOver(false)
  }, [dragOver])

  const handleDrop = React.useCallback(
    (event: React.DragEvent<HTMLButtonElement>) => {
      if (!onDropNode) return
      const nodeId = event.dataTransfer?.getData('application/x-ovia-node-id')
      setDragOver(false)
      if (!nodeId) return
      event.preventDefault()
      onDropNode(nodeId)
    },
    [onDropNode],
  )

  if (editing && !collapsed) {
    const Icon = getCategoryIcon(category.iconName)
    return (
      <div className="w-full flex items-center gap-2 px-2 py-1.5 rounded-ovia-sm border border-transparent bg-ovia-accent/10 text-caption">
        <span className="w-3 shrink-0 text-micro text-ovia-ink-40" aria-hidden>
          {expanded ? '▾' : '▸'}
        </span>
        <Icon size={16} stroke={1.5} className="shrink-0" aria-hidden />
        <input
          autoFocus
          defaultValue={displayName}
          aria-label={t('sidebar.categoryName')}
          onFocus={(event) => event.currentTarget.select()}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              settledRef.current = true
              onCommitName?.(event.currentTarget.value)
            } else if (event.key === 'Escape') {
              settledRef.current = true
              onCancelEdit?.()
            }
          }}
          onBlur={(event) => {
            if (!settledRef.current) {
              settledRef.current = true
              onCommitName?.(event.currentTarget.value)
            }
          }}
          className={fieldStyles.renameInput}
        />
      </div>
    )
  }

  const row = (
    <button
      type="button"
      onClick={onActivate}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      data-category-id={category.id}
      data-active={active ? 'true' : 'false'}
      title={collapsed ? `${displayName} (${count})` : undefined}
      className={cn(
        'w-full flex items-center gap-2 px-2 py-1.5 text-left rounded-ovia-sm transition-colors',
        'text-caption leading-tight border border-transparent',
        active ? 'bg-ovia-ink-10 text-ovia-ink' : cn('text-ovia-ink-80 hover:bg-ovia-ink-05 hover:text-ovia-ink', WORKBENCH_MENU_TRIGGER_OPEN_CLASS),
        dragOver && 'border-ovia-ink-40',
        collapsed && 'justify-center px-0',
      )}
    >
      {!collapsed ? (
        <span className="w-3 shrink-0 text-micro text-ovia-ink-40" aria-hidden>
          {expanded ? '▾' : '▸'}
        </span>
      ) : null}
      {(() => {
        const Icon = getCategoryIcon(category.iconName)
        return <Icon size={16} stroke={1.5} className="shrink-0" aria-hidden />
      })()}
      {collapsed ? (
        count > 0 ? (
          <span className="sr-only">
            {displayName} ({count})
          </span>
        ) : (
          <span className="sr-only">{displayName}</span>
        )
      ) : (
        <>
          <span className="flex-1 truncate">{displayName}</span>
          {count > 0 ? <span className="text-micro text-ovia-ink-40 tabular-nums">{count}</span> : null}
        </>
      )}
      {collapsed && count > 0 ? (
        <DesignBadge size="xs" variant="filled" className="absolute -mt-5 ml-3 tabular-nums" aria-hidden>
          {count > 99 ? '99+' : count}
        </DesignBadge>
      ) : null}
    </button>
  )
  return contextMenu ? contextMenu(row) : row
}
