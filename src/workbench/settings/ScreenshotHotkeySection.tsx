import { OviaSegmented } from '../../design/OviaSegmented'
import { WorkbenchButton } from '../../design/actions'
import { InlineAlert } from '../../design/feedback'
/**
 * 设置 · 通用 · 全局截图热键。
 *
 * 默认关（用户 2026-08-02 拍板）：全局热键会抢占用户在别的软件里的按键、macOS 还要「屏幕录制」系统权限，
 * 装完就默认占一组键 + 弹权限框太打扰。
 *
 * 这一块的诚实交付有两处，缺一不可：
 * ① **键没抢到要说**——Electron 的 globalShortcut.register 在键被别的应用占用时**只静默返回 false**，
 *    不说的话用户会一直按一直没反应；
 * ② **权限没给要指路**——macOS 的屏幕录制权限**没法程序化申请**（askForMediaAccess 只支持
 *    microphone/camera），只能带用户去系统设置，并说清「改完要重开 Ovia」。
 */
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { IconExternalLink } from '@tabler/icons-react'
import { cn } from '../../utils/cn'
import { DesignSwitch } from '../../design'
import { getDesktopBridge } from '../../desktop/bridge'
import type { ScreenshotHotkeyStatus } from '../../desktop/bridge'

/** 可选的几组键：都刻意避开系统占死的（⌘⇧3/4/5 截图、⌘⇧Q 注销）。 */
const ACCELERATORS = ['Alt+Shift+Q', 'Alt+Shift+S', 'Alt+Shift+A', 'CommandOrControl+Alt+Q']

export function ScreenshotHotkeySection(): JSX.Element {
  const { t } = useTranslation()
  const [status, setStatus] = React.useState<ScreenshotHotkeyStatus | null>(null)
  const [busy, setBusy] = React.useState(false)

  React.useEffect(() => {
    void getDesktopBridge()?.screenshot?.get?.().then((next) => setStatus(next ?? null)).catch(() => undefined)
  }, [])

  const apply = React.useCallback((enabled: boolean, accelerator: string) => {
    setBusy(true)
    void getDesktopBridge()
      ?.screenshot?.set?.({ enabled, accelerator })
      .then((next) => { if (next) setStatus(next) })
      .catch(() => undefined)
      .finally(() => setBusy(false))
  }, [])

  const enabled = status?.enabled ?? false
  const accelerator = status?.accelerator ?? ACCELERATORS[0] ?? 'Alt+Shift+Q'
  const needsPermission = enabled && status !== null && status.screenAccess !== 'granted'
  const keyTaken = enabled && status !== null && status.screenAccess === 'granted' && !status.registered

  return (
    <div className="px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="text-body-sm font-medium text-ovia-ink">{t('settings.general.screenshot')}</div>
          <div className="mt-0.5 text-caption leading-snug text-ovia-ink-60">{t('settings.general.screenshotHint')}</div>
        </div>
        <DesignSwitch
          checked={enabled}
          disabled={busy}
          onChange={(event) => apply(event.currentTarget.checked, accelerator)}
          aria-label={t('settings.general.screenshot')}
        />
      </div>

      <div className={cn('mt-2.5', !enabled && 'pointer-events-none opacity-45')}>
        <div className="mb-1.5 text-caption text-ovia-ink-60">{t('settings.general.screenshotKey')}</div>
        <OviaSegmented ariaLabel={t('settings.general.screenshotKey')} value={accelerator} density="compact"
          onChange={next => apply(enabled, next)} itemClassName="font-mono"
          options={ACCELERATORS.map(value => ({
            value, label: value.replace('CommandOrControl', '⌘').replace('Alt', '⌥').replace('Shift', '⇧').replace(/\+/g, ''),
            disabled: busy || !enabled, attributes: { 'data-screenshot-accelerator': value },
          }))}
        />
      </div>

      {keyTaken ? (
        <InlineAlert tone="warning" className="mt-2" data-screenshot-warning="taken">
          {t('settings.general.screenshotKeyTaken')}
        </InlineAlert>
      ) : null}

      {needsPermission ? (
        <InlineAlert tone="warning" className="mt-2" data-screenshot-warning="permission">
          <p>{t('settings.general.screenshotNeedsPermission')}</p>
          <WorkbenchButton size="xs" variant="default"
            type="button"
            className="w-fit py-1.5"
            onClick={() => void getDesktopBridge()?.screenshot?.openPermissionSettings?.().catch(() => undefined)}
          >
            <IconExternalLink aria-hidden /> {t('settings.general.screenshotOpenSettings')}
          </WorkbenchButton>
        </InlineAlert>
      ) : null}
    </div>
  )
}
