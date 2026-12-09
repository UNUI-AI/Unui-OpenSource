import { cn } from '../../../utils/cn'

// 节点浮条按钮的外观（底 + 文字 + 悬停）：NodeFloatingToolbar 的按钮原子和 ToolbarActionMenu 的 ▾ 触发钮共用这一份，钮只长一个样。
// 单独一个文件：组件文件同时导出非组件会破坏 Fast Refresh。
const buttonBase = cn(
  'inline-flex items-center justify-center min-h-8 rounded-full border-0 cursor-pointer',
  'text-body-sm leading-none whitespace-nowrap',
  'transition-colors duration-ovia-fast ease-ovia-fast',
  'disabled:opacity-45 disabled:cursor-wait',
)

const variantClass = (accent?: boolean): string =>
  accent ? 'text-ovia-accent hover:bg-ovia-accent-soft' : 'bg-transparent text-ovia-ink-80 hover:bg-ovia-ink-05 hover:text-ovia-ink'

export const toolbarButtonClass = (accent?: boolean): string => cn(buttonBase, variantClass(accent))
