import { OviaSegmented } from '../../design/OviaSegmented'
/**
 * 设置 · 通用 · 画布滚轮语义（需求 #832，2026-07-31 用户拍板 / 2026-08-03 补齐）。
 *
 * 为什么是「二选一」而不是定死一个：两拨人的肌肉记忆相反——鼠标党要滚轮=缩放（ComfyUI），
 * 触控板党要双指滑=平移（Figma）。定死任何一个都会让另一拨每天别扭，且没有退路。
 *
 * 芯片行的样式与选中态照抄同页 [[ScreenshotHotkeySection]]，不另发明一套控件（P4/设计一致性）。
 */
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import {
  setCanvasGestureScheme,
  useCanvasGestureScheme,
  type CanvasGestureScheme,
} from '../../utils/canvasGesturePreference'

const OPTIONS: { id: CanvasGestureScheme; labelKey: string; hintKey: string }[] = [
  { id: 'wheel-zoom', labelKey: 'settings.general.canvasGestureZoom', hintKey: 'settings.general.canvasGestureZoomHint' },
  { id: 'modifier-zoom', labelKey: 'settings.general.canvasGesturePan', hintKey: 'settings.general.canvasGesturePanHint' },
]

export function CanvasGestureSection(): JSX.Element {
  const { t } = useTranslation()
  const scheme = useCanvasGestureScheme()
  const active = OPTIONS.find((option) => option.id === scheme) ?? OPTIONS[0]

  return (
    <div className="flex flex-wrap items-center gap-3 px-3.5 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="text-body-sm font-medium text-ovia-ink">{t('settings.general.canvasGesture')}</div>
        {/* 选中档的解释常驻：芯片本身只有「缩放/平移」两个字，说不清⌘+滚轮这类差异 */}
        <div className="mt-0.5 text-caption leading-snug text-ovia-ink-60">{t(active.hintKey)}</div>
      </div>

      <OviaSegmented density="compact" fit="content" ariaLabel={t('settings.general.canvasGesture')}
        value={scheme} onChange={setCanvasGestureScheme} options={OPTIONS.map(option => ({
          value: option.id, label: t(option.labelKey), attributes: { 'data-canvas-gesture-scheme': option.id },
        }))}
      />
    </div>
  )
}
