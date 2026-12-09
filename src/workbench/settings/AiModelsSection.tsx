import { panelStyles } from '../../design/layoutStyles'
import { DesignBadge } from '../../design/status'
import { FormField } from '../../design/FormField'
import { DesignTextInput } from '../../design'
import { IconAlertTriangle } from '@tabler/icons-react'
import React, { type JSX } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'

import { DesignSwitch, ICON_TIERS, WorkbenchButton } from '../../design'
import { getDesktopBridge, type AssetTransportChannelView } from '../../desktop/bridge'
import type { AutomationPolicySettings } from '../../../electron/shared/contracts/automationPolicyContract'
import { buildProviderHealthView, type SettingsProviderInput } from './settingsAutomationView'
import { SettingsOutlet } from './SettingsContributions'
import { SettingsGroup, SettingsPageHeader, SettingsRow } from '../../design/settings'
import { InlineAlert } from '../../design/feedback'
type Props = {
  settings: AutomationPolicySettings
  onChange: (patch: Partial<AutomationPolicySettings>) => void
}

/** 链接有效期的人话。不足 1 小时按分钟报——「0 小时」会让人以为是 bug。 */
function leaseLabel(ttlSeconds: number | null, t: TFunction): string {
  if (ttlSeconds === null) return t('settings.ai.upload.channel.leaseUnknown')
  if (ttlSeconds < 3600) return t('settings.ai.upload.channel.leaseMinutes', { count: Math.max(1, Math.round(ttlSeconds / 60)) })
  return t('settings.ai.upload.channel.leaseHours', { count: Math.round(ttlSeconds / 3600) })
}

/** 托管方显示名：认得的供应商用它的正式名；匿名公共托管报真实主机名（用户要知道是谁收了文件）。 */
function channelHostLabel(
  channel: AssetTransportChannelView,
  vendorNameOf: (vendorKey: string) => string,
  t: TFunction,
): string {
  if (channel.vendorKey) return vendorNameOf(channel.vendorKey)
  if (!channel.host) return t('settings.ai.upload.channel.none')
  return t('settings.ai.upload.channel.publicHost', { host: channel.host })
}

export function AiModelsSection({
  settings,
  onChange,
}: Props): JSX.Element {
  const { t } = useTranslation()
  const [providers, setProviders] = React.useState<SettingsProviderInput[]>([])
  // 「现在走哪条通道」问 main 的真解析器，渲染层不重算优先级（重算 = 第二个真相源，会和真实行为漂移）。
  const [channels, setChannels] = React.useState<AssetTransportChannelView[]>([])
  const [relayEndpoint, setRelayEndpoint] = React.useState('')
  const [relayToken, setRelayToken] = React.useState('')
  const [relayHasToken, setRelayHasToken] = React.useState(false)
  const [relayEnabled, setRelayEnabled] = React.useState(false)
  const [relaySaving, setRelaySaving] = React.useState(false)
  const [relayMessage, setRelayMessage] = React.useState<'saved' | 'cleared' | 'failed'>()

  React.useEffect(() => {
    try {
      const bridge = getDesktopBridge()
      const described = bridge?.assetTransport?.describeChannels()
      setChannels(Array.isArray(described) ? described : [])
      // 目录读是异步 IPC；读失败保留上一份（不清 providers）。
      void Promise.resolve(bridge?.modelCatalog.listVendors())
        .then((values) => { if (Array.isArray(values)) setProviders(values as SettingsProviderInput[]) })
        .catch(() => undefined)
      const relayApi = bridge?.settings?.assetRelay
      if (relayApi) {
        void relayApi.get()
          .then((value) => {
            if (!value) return
            setRelayEndpoint(value.endpoint || '')
            setRelayEnabled(Boolean(value.enabled))
            setRelayHasToken(Boolean(value.hasToken))
          })
          .catch(() => undefined)
      }
    } catch {
      // 同上——不清 providers。
    }
  }, [])

  const saveRelay = React.useCallback(async (): Promise<void> => {
    const api = getDesktopBridge()?.settings?.assetRelay
    if (!api) return
    setRelaySaving(true)
    setRelayMessage(undefined)
    try {
      const value = await api.set({
        enabled: Boolean(relayEndpoint.trim()),
        endpoint: relayEndpoint.trim(),
        ...(relayToken.trim() ? { token: relayToken.trim() } : {}),
      })
      setRelayEndpoint(value.endpoint || '')
      setRelayEnabled(Boolean(value.enabled))
      setRelayHasToken(Boolean(value.hasToken))
      setRelayToken('')
      setRelayMessage('saved')
    } catch {
      setRelayMessage('failed')
    } finally {
      setRelaySaving(false)
    }
  }, [relayEndpoint, relayToken, t])

  const clearRelay = React.useCallback(async (): Promise<void> => {
    const api = getDesktopBridge()?.settings?.assetRelay
    if (!api) return
    setRelaySaving(true)
    setRelayMessage(undefined)
    try {
      await api.set({ enabled: false, endpoint: '', clearToken: true })
      setRelayEndpoint('')
      setRelayToken('')
      setRelayEnabled(false)
      setRelayHasToken(false)
      setRelayMessage('cleared')
    } catch {
      setRelayMessage('failed')
    } finally {
      setRelaySaving(false)
    }
  }, [t])

  // Only combine media whose destination, visibility and lease all agree.
  const channelGroups = new Map<string, AssetTransportChannelView[]>()
  for (const channel of channels) {
    const key = JSON.stringify([channel.vendorKey, channel.host, channel.visibility, channel.ttlSeconds])
    const group = channelGroups.get(key)
    if (group) group.push(channel)
    else channelGroups.set(key, [channel])
  }

  const health = buildProviderHealthView(providers)
  const vendorNameOf = React.useCallback(
    (vendorKey: string) => health.find((provider) => provider.key === vendorKey)?.name || vendorKey,
    [health],
  )
  return (
    <div className={panelStyles.frame} data-settings-section="ai-policy" data-board="settings.ai.default-models-and-policy">
      <SettingsPageHeader
        title={t('settings.ai.title')}
        subtitle={t('settings.layout.policyHint')}
      />
      <div className={panelStyles.body}>
        <SettingsOutlet name="permissions" />
        <SettingsOutlet name="presets" />
        <div data-settings-upload-guidance>
          <SettingsGroup
            title={t('settings.ai.upload.title')}
            titleId="settings-upload-title"
          >
            <div className="px-3.5 py-2.5" data-settings-upload-channels>
              <strong className="text-body-sm font-medium text-ovia-ink">{t('settings.ai.upload.channel.title')}</strong>
              {Array.from(channelGroups, ([key, group]) => {
                const [channel] = group
                const isPublic = channel.visibility === 'public-anonymous' || channel.visibility === 'public-provider'
                return <div key={key} className="mt-1 flex flex-wrap items-center gap-x-2 text-caption text-ovia-ink-60">
                  <span className={channelGroups.size === 1 ? 'sr-only' : undefined}>
                    {group.map((item, index) => <span key={item.kind} data-upload-channel={item.kind}>
                      {index > 0 && t('settings.ai.upload.channel.separator')}{t(`settings.ai.upload.channel.kind.${item.kind}`)}
                    </span>)}
                  </span>
                  <DesignBadge size="xs">{channelHostLabel(channel, vendorNameOf, t)}</DesignBadge>
                  {(channel.host || channel.vendorKey) && <span className="inline-flex items-center gap-1 text-micro">
                    {isPublic && <IconAlertTriangle size={ICON_TIERS.corner.size} stroke={ICON_TIERS.corner.stroke} className="text-ovia-warning-ink" aria-hidden="true" />}
                    {t(isPublic ? 'settings.ai.upload.channel.publicLease' : 'settings.ai.upload.channel.privateLease', {
                      lease: leaseLabel(channel.ttlSeconds, t),
                    })}
                  </span>}
                </div>
              })}
              {!channels.length && <p className="mt-1 text-caption text-ovia-ink-60">{t('settings.modelsHome.unavailable')}</p>}
            </div>

            <SettingsRow
              title={t('settings.ai.upload.minimize')}
              trailing={(
                <DesignSwitch
                  checked={settings.minimizeUploads}
                  onChange={(event) => onChange({ minimizeUploads: event.currentTarget.checked })}
                  aria-label={t('settings.ai.upload.minimize')}
                />
              )}
            />

            <SettingsRow
              title={t('settings.ai.upload.anonymousPrompt')}
              trailing={(
                <DesignSwitch
                  checked={settings.anonymousAssetHosting !== 'allow'}
                  onChange={(event) => onChange({ anonymousAssetHosting: event.currentTarget.checked ? 'ask' : 'allow' })}
                  aria-label={t('settings.ai.upload.anonymousPrompt')}
                />
              )}
            />
          </SettingsGroup>

          <details className="mt-2.5 rounded-ovia border border-ovia-line bg-ovia-paper px-3.5 py-2" data-settings-custom-relay>
            <summary className="cursor-pointer text-caption font-medium text-ovia-ink-80">
              {t('settings.modelsHome.advanced')}
            </summary>
            <div className="mt-2.5 grid gap-2 pb-1">
              <div className="text-micro leading-relaxed text-ovia-ink-40">
                {t('settings.ai.upload.customRelay.hint')}
              </div>
              <FormField htmlFor="asset-relay-endpoint" label={t('settings.ai.upload.customRelay.endpoint')}>
                <DesignTextInput id="asset-relay-endpoint" size="xs"
                  data-settings-field="asset-relay-endpoint"
                  type="url"
                  value={relayEndpoint}
                  onChange={(event) => setRelayEndpoint(event.target.value)}
                  placeholder={t('settings.ai.upload.customRelay.endpointPlaceholder')}
                  aria-label={t('settings.ai.upload.customRelay.endpoint')}
                />
              </FormField>
              <FormField htmlFor="asset-relay-token" label={t('settings.ai.upload.customRelay.token')}>
                <DesignTextInput id="asset-relay-token" size="xs"
                  data-settings-field="asset-relay-token"
                  type="password"
                  value={relayToken}
                  onChange={(event) => setRelayToken(event.target.value)}
                  placeholder={relayHasToken ? t('settings.ai.upload.customRelay.tokenSaved') : t('settings.ai.upload.customRelay.tokenPlaceholder')}
                  aria-label={t('settings.ai.upload.customRelay.token')}
                />
              </FormField>
              <div className="flex flex-wrap items-center gap-2">
                <WorkbenchButton variant="primary" size="sm" disabled={relaySaving || !relayEndpoint.trim()} onClick={() => { void saveRelay() }}>
                  {t('settings.ai.upload.customRelay.save')}
                </WorkbenchButton>
                <WorkbenchButton size="sm" disabled={relaySaving || (!relayEnabled && !relayHasToken)} onClick={() => { void clearRelay() }}>
                  {t('settings.ai.upload.customRelay.clear')}
                </WorkbenchButton>
              </div>
              {relayMessage && <InlineAlert tone={relayMessage === 'failed' ? 'error' : 'success'}>
                {t(`settings.ai.upload.customRelay.${relayMessage}`)}
              </InlineAlert>}
            </div>
          </details>
        </div>
      </div>
    </div>
  )
}
