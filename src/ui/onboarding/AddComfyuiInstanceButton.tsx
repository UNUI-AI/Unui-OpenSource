import { WorkbenchButton } from '../../design/actions'
import { Surface } from '../../design/surface'
import { DesignTextInput } from '../../design'
import { InlineAlert } from '../../design/feedback'
/**
 * 「+ 再接一台 ComfyUI」（M 轨 · 2026-08-02 拍板四幕样张第④幕）。
 *
 * 用户摩擦：家里一台笔记本、工作室一台 4090，以前只能接一台——想换机器要改地址，
 * 改完之前那台的工作流全乱。现在每台一张卡，**选模型 = 选机器**，两台能同时跑。
 *
 * 身份：第 2+ 台的 vendorKey = `comfyui-local-{slug}`（前缀判据见 electron/catalog/types.isComfyuiVendor）。
 * 起的名字直接当 vendor.name，卡头显示它，画布上模型名也带它——用户靠名字认机器。
 */
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { IconPlus, IconServerBolt } from '@tabler/icons-react'
import { cn } from '../../utils/cn'
import { DecisionBar } from '../../design'
import { getDesktopBridge } from '../../desktop/bridge'
import { notify } from '../notificationPolicy'
import { COMFYUI_VENDOR_KEY } from './ComfyuiLocalCard'
import { normalizeComfyuiAddressInput } from './comfyuiAddress'

/** 名字 → key 片段：ASCII 保底（中文名回落时间戳，key 只是身份、用户看到的是 name）。 */
function slugFromName(name: string): string {
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 24)
  return slug || `n${Date.now().toString(36)}`
}

export function AddComfyuiInstanceButton({ onAdded }: { onAdded: () => void }): JSX.Element {
  const { t } = useTranslation()
  const [open, setOpen] = React.useState(false)
  const [name, setName] = React.useState('')
  const [addr, setAddr] = React.useState('http://192.168.1.10:8188')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState('')

  const submit = async () => {
    const bridge = getDesktopBridge()?.modelCatalog
    if (!bridge?.upsertVendor) return
    const trimmedName = name.trim()
    const trimmedAddr = addr.trim()
    if (!trimmedName || !trimmedAddr) return
    setError('')
    setBusy(true)
    try {
      const existing = ((await bridge.listVendors()) as Array<{ key?: unknown }>).map((v) => String(v.key))
      let key = `${COMFYUI_VENDOR_KEY}-${slugFromName(trimmedName)}`
      while (existing.includes(key)) key = `${key}-2` // 重名不覆盖既有那台（宁可多一台也不丢用户配置）
      // Adding an instance only creates a disabled candidate. Native route
      // detection, workflow binding and the canonical run must promote it.
      bridge.upsertVendor({ key, name: trimmedName, baseUrlHint: normalizeComfyuiAddressInput(trimmedAddr), authType: 'none', enabled: false })
      setOpen(false)
      setName('')
      onAdded()
    } catch (e) {
      notify({ identity: `comfy-instance:${trimmedName}`, reason: 'add', level: 'inline', message: e instanceof Error ? e.message : String(e), type: 'error', present: setError })
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <WorkbenchButton size="md" variant="default"
        type="button"
        onClick={() => setOpen(true)}
        className={cn("w-full", "border-dashed")}
      >
        <IconPlus />{t('onboardingProviders.comfyInstance.addButton')}
      </WorkbenchButton>
    )
  }

  return (
    <Surface padding="none" className="flex flex-col gap-2 p-3">
      <div className="flex items-center gap-2">
        <IconServerBolt size={15} stroke={1.7} className="text-ovia-ink-60" />
        <span className="text-body-sm font-semibold text-ovia-ink flex-1">{t('onboardingProviders.comfyInstance.title')}</span>
      </div>
      <label className="text-micro text-ovia-ink-40">{t('onboardingProviders.comfyInstance.nameLabel')}</label>
      <DesignTextInput size="xs"
        value={name} onChange={(e) => setName(e.target.value)} autoFocus
        placeholder={t('onboardingProviders.comfyInstance.namePlaceholder')}
        aria-label={t('onboardingProviders.comfyInstance.nameLabel')}

      />
      <label className="text-micro text-ovia-ink-40">{t('onboardingProviders.comfyInstance.addrLabel')}</label>
      <DesignTextInput size="xs"
        value={addr} onChange={(e) => setAddr(e.target.value)} spellCheck={false}
        aria-label={t('onboardingProviders.comfyInstance.addrLabel')}
        classNames={{ input: "font-mono" }}
      />
      {error ? <InlineAlert tone="error" className="m-0">{error}</InlineAlert> : null}
      <DecisionBar
        className="pt-0.5"
        cancelLabel={t('common.cancel')}
        onCancel={() => setOpen(false)}
        primaryLabel={t('onboardingProviders.comfyInstance.confirm')}
        onPrimary={submit}
        primaryDisabled={busy || !name.trim() || !addr.trim()}
      />
      <div className="text-micro text-ovia-ink-30 leading-relaxed">{t('onboardingProviders.comfyInstance.hint')}</div>
    </Surface>
  )
}
