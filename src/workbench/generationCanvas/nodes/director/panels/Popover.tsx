import { canvasDocumentInput, canvasWindowInput, historyShortcut } from '../../../../shortcutSurface'
/**
 * [INPUT]: 依赖 react、../../../../../design 的 BodyPortal / OVIA_OVERLAY_Z_INDEX、../../../../../utils/cn
 * [OUTPUT]: 对外提供 Popover（锚定在触发器上方/下方/右侧的浮层：body 传送门 + fixed 定位、外点关闭、捕获期 Esc 关闭、标记 data-ovia-escape-layer 让编辑器的 Esc 让路；
 *           浮层里的浮层向父浮层登记，点子菜单不算父的外点、Esc 先收最里层）、PopoverItem
 * [POS]: director/panels 的浮层原语（设计系统无 popover 原语）；创建栏下拉、群众矩阵、画幅设置、产出物面板都用它。
 *        面板不挂在触发器所在的分栏里：分栏之间各自是层叠上下文（isolate / overflow-hidden），时间轴头部的浮层往上弹会被视口底栏盖住
 *        （2026-09-03 Electron 真机走查：矮窗口里「发送到画布」点不到）→ 与时间轴右键菜单同一手法，portal 到 body、按触发器矩形 fixed 定位、
 *        z 用设计系统全局浮层层级 OVIA_OVERLAY_Z_INDEX.popover；外点判定同时看触发器与面板。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React, { type JSX } from 'react'
import { AnchoredPopover } from '../../../../../design'
import { cn } from '../../../../../utils/cn'

export type PopoverProps = {
  open: boolean
  onClose: () => void
  trigger: React.ReactNode
  children: React.ReactNode
  side?: 'top' | 'bottom' | 'right'
  align?: 'start' | 'center' | 'end'
  className?: string
  panelClassName?: string
  /** 开着时导演台快捷键照常（撤销 / 删除 / 工具键）：给会开很久的工作面用（「▤ ▾」大纲），一次性小菜单不传 */
  passEditorHotkeys?: boolean
}

const GAP = 8

/**
 * 嵌套浮层的登记口：浮层里还有浮层（精修「▤ 图层名 ▾」浮层里，大纲行的 ⋮ / 右键菜单 / 图层菜单）。
 * 子面板也 portal 到 body，DOM 上不在父面板里——不登记的话，点子菜单项会被父浮层当成「外点」先把自己连同子菜单一起关掉，
 * 那一下点击就丢了。子浮层打开时把自己的面板登记给父浮层：父浮层的外点判定把它算「里面」，Esc 也先让最里层的收。
 */
type PopoverParent = { register: (panel: HTMLElement) => () => void }
const PopoverParentContext = React.createContext<PopoverParent | null>(null)

export function Popover({ open, onClose, trigger, children, side = 'top', align = 'center', className, panelClassName, passEditorHotkeys = false }: PopoverProps): JSX.Element {
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const panelRef = React.useRef<HTMLDivElement | null>(null)
  const parent = React.useContext(PopoverParentContext)
  const childPanelsRef = React.useRef(new Set<HTMLElement>())
  const childContext = React.useMemo<PopoverParent>(() => ({
    register: (panel) => {
      childPanelsRef.current.add(panel)
      return () => { childPanelsRef.current.delete(panel) }
    },
  }), [])

  // 自己开着时登记给父浮层（如果有）
  React.useEffect(() => {
    const panel = panelRef.current
    if (!open || !parent || !panel) return undefined
    return parent.register(panel)
  }, [open, parent])

  React.useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return
      for (const child of childPanelsRef.current) if (child.contains(target)) return
      onClose()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // 一次 Esc 只收最里层：有子浮层开着就让它先收
      if (childPanelsRef.current.size > 0) return
      // 浮层里的输入框自己处理 Esc（大纲搜索框：Esc = 清空搜索），不把整个浮层一起收掉
      const target = event.target
      if (target instanceof HTMLElement && panelRef.current?.contains(target) && (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target.isContentEditable)) return
      event.preventDefault()
      event.stopPropagation()
      onClose()
    }
    canvasDocumentInput.addEventListener('pointerdown', onPointerDown, true)
    canvasWindowInput.addEventListener('keydown', onKeyDown, { capture: true })
    return () => {
      canvasDocumentInput.removeEventListener('pointerdown', onPointerDown, true)
      canvasWindowInput.removeEventListener('keydown', onKeyDown, { capture: true })
    }
  }, [onClose, open])

  return (
    <div ref={rootRef} className={cn('relative inline-flex', className)}>
      {trigger}
      {open
        ? (
          <AnchoredPopover anchorRef={rootRef} side={side} align={align} gap={GAP}>
            <div
              ref={panelRef}
              role="dialog"
              data-ovia-escape-layer="director-popover"
              data-ovia-hotkeys={passEditorHotkeys ? 'pass' : undefined}
              className={cn(
                'min-w-[180px] rounded-ovia-lg border border-ovia-line bg-ovia-paper p-2 text-body-sm text-ovia-ink shadow-ovia-lg',
                panelClassName,
              )}
              // 高度封顶 + 内滚：14 项机位预设在矮视口里会顶出视口被顶栏盖住（走查时点到了顶栏的「选择」）
              style={{ maxHeight: 'min(60vh, 420px)', overflowY: 'auto' }}
              onPointerDown={(event) => event.stopPropagation()}
              onKeyDown={(event) => { if (!passEditorHotkeys || !historyShortcut(event.nativeEvent)) event.stopPropagation() }}
              onWheel={(event) => event.stopPropagation()}
            >
              <PopoverParentContext.Provider value={childContext}>{children}</PopoverParentContext.Provider>
            </div>
          </AnchoredPopover>
        )
        : null}
    </div>
  )
}

export function PopoverItem({ children, onClick, disabled, active, title }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; active?: boolean; title?: string }): JSX.Element {
  return (
    <button
      type="button"
      className={cn(
        'flex w-full items-center gap-2 rounded-ovia-sm px-2 py-1.5 text-left text-body-sm text-ovia-ink hover:bg-workbench-hover disabled:cursor-not-allowed disabled:opacity-50',
        active ? 'bg-ovia-accent-soft text-ovia-ink' : '',
      )}
      onClick={onClick}
      disabled={disabled}
      title={title}
    >
      {children}
    </button>
  )
}
