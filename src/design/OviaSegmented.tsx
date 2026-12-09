import React, { type JSX } from 'react'
import { cn } from '../utils/cn'

/**
 * OviaSegmented —— 分段选择器（segmented control，设计系统通用件）。
 *
 * 视觉语言复用面板 tablist（OnboardingDrawer 素材来源切换）：容器 ink-05 圆角槽 + 选中项 paper
 * 浮起带轻影。用于「参数面板」这类少量离散档位的即点即改场景（2026-07-17 用户拍板的
 * 节点参数交互，样张 docs/design/mockups/node-param-panel.html）。
 * 选项超宽自动换行（flex-wrap，用户已接受）；禁用档置灰不可点。
 */

export type OviaSegmentedOption<V extends string = string> = {
  value: V
  /** 文本或自定义内容（如比例小图形 + 文字的竖排组合）。 */
  label: React.ReactNode
  ariaLabel?: string
  attributes?: Record<`data-${string}`, string | undefined>
  /** 悬停提示（如价签全文）。 */
  title?: string
  disabled?: boolean
  /** Keep an unavailable option focusable when its tooltip explains why. */
  disabledHint?: (button: React.ReactElement) => React.ReactElement
}

export type OviaSegmentedProps<V extends string = string> = {
  value: V
  options: readonly OviaSegmentedOption<V>[]
  onChange: (value: V) => void
  onReselect?: (value: V) => void
  semantics?: 'radio' | 'tabs' | 'buttons'
  ariaLabel: string
  className?: string
  groupProps?: Pick<React.HTMLAttributes<HTMLDivElement>, 'onPointerDown' | 'onClick'> & Record<`data-${string}`, string | boolean | undefined>
  /** 每个分段项的附加类（如比例组统一双行高，保证图形/文字跨项对齐）。 */
  itemClassName?: string
  /** compact = 28px item height for dense canvas controls; default = 32px. */
  density?: 'micro' | 'compact' | 'default'
  /**
   * fill（默认）= 撑满父容器宽、超宽换行——参数面板用；
   * content = 按内容收缩成一行、各项仍等宽——放在 flex 工具条 / 绝对定位的浮层里用。
   * column = **一项一行**、文字左对齐——标签本身就长（文件名、长枚举）时用：
   *   挤在等宽格子里只会各自 truncate 成一排读不出的省略号，那时「摊开」等于没摊开
   *   （2026-09-11 参数面板去下拉：≤8 项一律摊平，短标签一排、长标签一列）。
   * 为什么要分：auto-fit 列数靠「父容器的确定宽度」算，父级是 flex 项或 shrink-to-fit 容器时宽度不定，
   * 浏览器按 min-content 只排出一列 → 四个工具竖着叠成一根柱子（2026-09-02 导演台顶栏栽过）。
   */
  fit?: 'fill' | 'content' | 'column'
}

const FILL_STYLE: React.CSSProperties = { gridTemplateColumns: 'repeat(auto-fit, minmax(56px, 1fr))' }
function contentStyle(count: number): React.CSSProperties {
  return { display: 'inline-grid', gridTemplateColumns: `repeat(${Math.max(1, count)}, minmax(0, 1fr))`, width: 'fit-content', maxWidth: '100%' }
}
const COLUMN_STYLE: React.CSSProperties = { gridTemplateColumns: 'minmax(0, 1fr)' }

export function OviaSegmented<V extends string>({ value, options, onChange, onReselect, ariaLabel, className, itemClassName, density = 'default', fit = 'fill', semantics = 'radio', groupProps }: OviaSegmentedProps<V>): JSX.Element {
  const entry = options.find(option => !option.disabled && option.value === value) ?? options.find(option => !option.disabled)
  function navigate(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.metaKey || event.ctrlKey || semantics === 'buttons') return
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
    const index = buttons.indexOf(event.target as HTMLButtonElement)
    if (index < 0) return
    let next: number
    switch (event.key) {
      case 'ArrowRight': case 'ArrowDown': next = (index + 1) % buttons.length; break
      case 'ArrowLeft': case 'ArrowUp': next = (index + buttons.length - 1) % buttons.length; break
      case 'Home': next = 0; break
      case 'End': next = buttons.length - 1; break
      default: return
    }
    event.preventDefault()
    event.stopPropagation()
    buttons[next].focus()
    if (buttons[next].getAttribute('aria-disabled') !== 'true') buttons[next].click()
  }
  return (
    // grid 等宽列（2026-07-17 用户反馈：flex-1 下换行的孤项被拉伸，「多出来的选项要和其他一样大」）：
    // fill: auto-fit+minmax——所有项严格等宽；选项少于一行时空轨道塌陷、项拉伸**填满父容器**（1K/2K 两项
    // 各占一半，不缩在左边）；选项多于一行时与 auto-fill 无差（换行项与上行同宽）。
    // content: 单行显式等宽列——宽度由最宽一项决定、各列等宽，不依赖父容器宽度。
    // 尺寸走 inline style 不用任意值类：dev 的 tailwind 生成缓存可能缺新类 → 布局静默塌（栽过两次）。
    <div
      className={cn('grid rounded-full bg-ovia-ink-05 p-1 gap-1', className)}
      style={fit === 'content' ? contentStyle(options.length) : fit === 'column' ? COLUMN_STYLE : FILL_STYLE}
      role={semantics === 'tabs' ? 'tablist' : semantics === 'buttons' ? 'group' : 'radiogroup'}
      {...groupProps}
      onKeyDown={navigate}
      aria-label={ariaLabel}
    >
      {options.map((option) => {
        const on = option.value === value
        const button = (
          <button
            key={option.value}
            type="button"
            role={semantics === 'tabs' ? 'tab' : semantics === 'buttons' ? undefined : 'radio'}
            aria-checked={semantics === 'radio' ? on : undefined}
            aria-selected={semantics === 'tabs' ? on : undefined}
            aria-pressed={semantics === 'buttons' ? on : undefined}
            aria-label={option.ariaLabel}
            tabIndex={semantics === 'buttons' ? undefined : option === entry ? 0 : -1}
            {...option.attributes}
            title={option.title}
            disabled={option.disabled && !option.disabledHint}
            aria-disabled={option.disabledHint && option.disabled ? true : undefined}
            onClick={() => { if (!option.disabled) (on ? onReselect : onChange)?.(option.value) }}
            // 换行点走 inline style 不用任意值类（与上面尺寸同理：dev 的 tailwind 缓存可能缺新类）。
            // 长模型文件名没有空格可断，不给 anywhere 就会横着溢出格子。
            style={{ justifySelf: 'stretch', minHeight: density === 'micro' ? 24 : density === 'compact' ? 28 : 32, ...(fit === 'column' ? { overflowWrap: 'anywhere' } : {}) }}
            className={cn(
              'px-2 py-1 rounded-full border-0 text-caption cursor-pointer min-w-0',
              'inline-flex flex-col items-center justify-center gap-1 font-[inherit]',
              // 一列时每项是一整行：文字左对齐、读不完就换行（居中的长文件名是另一种乱）。
              fit === 'column' && 'flex-row items-center justify-start gap-2 text-left',
              'transition-colors duration-ovia-fast ease-ovia-fast',
              on
                ? 'bg-ovia-paper text-ovia-ink font-semibold shadow-ovia-sm'
                : 'bg-transparent text-ovia-ink-60 hover:text-ovia-ink-80',
              option.disabled && 'text-ovia-ink-30 hover:text-ovia-ink-30 cursor-not-allowed',
              itemClassName,
            )}
          >
            {option.label}
          </button>
        )
        return option.disabled && option.disabledHint ? option.disabledHint(button) : button
      })}
    </div>
  )
}
