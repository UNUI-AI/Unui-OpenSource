import type { JSX } from 'react'
import { SettingsLogoFrame } from '../../design/settings'
import { VendorLogoImage } from '../../design/vendorLogoImage'
import { cn } from '../../utils/cn'
import type { AssistantBrandIconSpec } from '../../config/assistantIcons'

/** 渲染 `@lobehub/icons-static-svg` 官方外部助手 / MCP / 本机引擎 SVG（暗色自动反相单色图标）。 */
export function AssistantBrandLogo({
  icon,
  alt = '',
  size = 18,
  framed = true,
  className,
}: {
  icon: AssistantBrandIconSpec
  alt?: string
  size?: number
  framed?: boolean
  className?: string
}): JSX.Element {
  const img = (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center', !framed && className)}
      style={{ width: size, height: size }}
      aria-label={alt || undefined}
    >
      <VendorLogoImage
        src={icon.src}
        monochrome={icon.monochrome}
        className="size-full"
      />
    </span>
  )
  if (!framed) return img
  return <SettingsLogoFrame className={className}>{img}</SettingsLogoFrame>
}
