import { StatusDot } from '../../../design/status'
// 外壳角上那颗小点：顶栏设置钮（上手没做完）、窄窗「新版本」图标、顶栏 Ovia 入口（有新消息 / 有一步没成）共用这一个。
// 只画点、不承载文字——意思由宿主按钮的悬停名字 / 无障碍名说（同一个点全外壳一个长相）。
// tone：accent = 有新东西（默认）；danger = 有一步没成（只有 Ovia 入口用，OviaEntryTopbar 板 ovia-entry.dot）。
import React, { type JSX } from 'react'
import { cn } from '../../../utils/cn'

export function DotMark({ className, tone = 'accent', ...data }: {
  className?: string
  tone?: 'accent' | 'danger'
} & { [key: `data-${string}`]: string | undefined }): JSX.Element {
  return (
    <StatusDot
      tone={tone === 'danger' ? 'danger' : 'info'}
      className={cn('pointer-events-none absolute right-[5px] top-[5px] ring-2 ring-ovia-chrome', className)}
      data-dot-mark
      {...data}
    />
  )
}
