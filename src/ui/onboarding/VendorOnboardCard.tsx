import { InlineAlert } from '../../design/feedback'
import { DesignBadge } from '../../design/status'
import { WorkbenchButton } from '../../design/actions'
import { DesignTextInput } from '../../design'
/**
 * 供应商接入卡（apimart / kie 等已知供应商复用，P4 通用第一）。
 *
 * 方案 A：折成一行摘要（FoldableModelCard），点开 body 才露出 key 区 + 模型 chip + 推广。
 * - 待接入：默认展开，body 显 key 输入 + 解锁。
 * - 已连通：默认折叠；展开后 key 区显「已保存 · 更换/断开」，模型 chip 点亮。
 * 填 key → upsertVendorApiKey（后端零改动，模型已 seed）。模型清单从 catalog 派生。
 * 接入地址可就地编辑 → upsertVendor 只改 baseUrlHint（seed 存在即跳过，用户改动不被启动刷回）。
 * 样张：docs/design/mockups/onboarding-panel-A.html
 */
import React, { type JSX } from 'react'
import { MODEL_ACCESS_ENTRY } from '../../../electron/shared/contracts/modelAccessCapabilities'
import { useTranslation } from 'react-i18next'
import { IconExternalLink } from '@tabler/icons-react'
import { cn } from '../../utils/cn'
import { getDesktopBridge } from '../../desktop/bridge'
import { confirmDialog, DecisionBar, VendorLogoImage } from '../../design'
import type { KnownVendor } from '../../config/knownVendors'
import { FoldableModelCard } from './FoldableModelCard'
import { ModelChipGroups, type ChipModel } from './ModelChipGroups'
import { VendorBaseUrlField } from './VendorBaseUrlField'
import { connectionHomeStatus } from './modelSettingsHomeState'
import type { ModelSettingsConnectionFocus } from './modelSettingsNavigation'

type VendorOnboardCardProps = {
  directory: KnownVendor
  /** catalog 里的供应商显示名（vendor.name）。 */
  vendorName: string
  /** catalog 里的 baseUrlHint（信息展示用）。 */
  baseUrl: string
  /** 该供应商是否已绑定 key（catalog vendor.hasApiKey）。 */
  hasApiKey: boolean
  /** 该供应商的预置模型（从 catalog 派生）。 */
  models: ChipModel[]
  /** 模型启停（选中=进节点模型列表；取消=隐藏）。传入则 chip 可点选。 */
  onToggleModel?: (model: ChipModel, enabled: boolean) => void
  /** key 绑定/清除后刷新外层。 */
  onChanged: () => void
  onOpenDetails?: () => void
  detailMode?: boolean
  onOpenModel?: (model: ChipModel) => void
  onDeleteModel?: (model: ChipModel) => void
  focus?: ModelSettingsConnectionFocus
}

export function VendorOnboardCard({
  directory,
  vendorName,
  baseUrl,
  hasApiKey,
  models,
  onToggleModel,
  onChanged,
  onOpenDetails,
  detailMode = false,
  onOpenModel,
  onDeleteModel,
  focus,
}: VendorOnboardCardProps): JSX.Element {
  const { t } = useTranslation()
  // 已连通默认折叠 key 输入（显「已保存」）；点「更换」展开输入。
  const [editing, setEditing] = React.useState(!hasApiKey)
  // 多段凭证（如火山语音 App ID + Access Token）的草稿，按字段 key 存；单段家只有一个字段。
  const [drafts, setDrafts] = React.useState<Record<string, string>>({})
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState('')
  const credentialInputRef = React.useRef<HTMLInputElement>(null)
  const handledFocusRequestRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    setEditing(!hasApiKey)
  }, [hasApiKey])

  // 只管 apiKey 那一路；baseUrl 的聚焦请求由 VendorBaseUrlField 自己认（它持有那个 input）。
  React.useEffect(() => {
    if (!focus || focus.target !== 'apiKey' || handledFocusRequestRef.current === focus.requestId) return
    handledFocusRequestRef.current = focus.requestId
    setEditing(true)
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        credentialInputRef.current?.focus({ preventScroll: false })
        credentialInputRef.current?.scrollIntoView({ block: 'center' })
      })
    })
  }, [focus])

  const enabledN = models.filter((model) => model.enabled).length

  // 凭证字段：档案声明了 credentialFields 就按声明渲染多框；否则退化成单框（沿用 credentialPlaceholder）。
  const fields = React.useMemo(
    () =>
      directory.credentialFields ?? [
        {
          key: 'apiKey',
          label: '',
          placeholder: directory.credentialPlaceholder ?? t('onboardingProviders.vendorCard.defaultKeyPlaceholder'),
          secret: true,
        },
      ],
    [directory.credentialFields, directory.credentialPlaceholder, t],
  )
  const isMulti = fields.length > 1

  const setDraft = React.useCallback((key: string, value: string) => {
    setDrafts((prev) => ({ ...prev, [key]: value }))
  }, [])

  const handleUnlock = React.useCallback(async () => {
    const parts = fields.map((field) => (drafts[field.key] ?? '').trim())
    if (parts.some((part) => !part)) {
      setError(
        isMulti
          ? t('onboardingProviders.vendorCard.fillAllCredentials')
          : t('onboardingProviders.vendorCard.pasteApiKeyFirst'),
      )
      return
    }
    // 多段拼成单串存进唯一 key 槽（火山语音 → APP_ID:ACCESS_KEY）；后端按同一分隔符拆。
    const apiKey = parts.join(directory.credentialJoin ?? ':')
    const bridge = getDesktopBridge()
    if (!bridge) return
    setBusy(true)
    setError('')
    try {
      await bridge.modelCatalog.upsertVendorApiKey(directory.vendorKey, { apiKey, enabled: false })
      setDrafts({})
      setEditing(false)
      onChanged()
    } catch (e) {
      setError(
        t('onboardingProviders.vendorCard.unlockFailed', { message: e instanceof Error ? e.message : String(e) }),
      )
    } finally {
      setBusy(false)
    }
  }, [fields, drafts, isMulti, directory.vendorKey, directory.credentialJoin, onChanged, t])

  const handleDisconnect = React.useCallback(async () => {
    const bridge = getDesktopBridge()
    if (!bridge) return
    const ok = await confirmDialog({
      title: t('onboardingProviders.vendorCard.disconnectTitle'),
      message: t('onboardingProviders.vendorCard.disconnectMessage', { name: vendorName }),
      confirmLabel: t('onboardingProviders.vendorCard.disconnect'),
      danger: true,
    })
    if (!ok) return
    setBusy(true)
    setError('')
    try {
      bridge.modelCatalog.clearVendorApiKey(directory.vendorKey)
      onChanged()
    } catch (e) {
      setError(
        t('onboardingProviders.vendorCard.disconnectFailed', { message: e instanceof Error ? e.message : String(e) }),
      )
    } finally {
      setBusy(false)
    }
  }, [directory.vendorKey, vendorName, onChanged, t])

  const openPromo = React.useCallback(() => {
    if (directory.promo) window.open(directory.promo.url, '_blank', 'noopener')
  }, [directory.promo])

  // 胶囊和设置列表那一行同取一个投影：只说本机事实（有 key、有请求格式、没手动关）。
  const status = connectionHomeStatus({ keyMissing: !hasApiKey, models })

  return (
    <FoldableModelCard
      dataAccessEntry={isMulti ? MODEL_ACCESS_ENTRY.knownMultiCredential : MODEL_ACCESS_ENTRY.knownSingleKey}
      glyph={
        directory.logo ? <VendorLogoImage src={directory.logo} className="w-full h-full" /> : directory.glyph
      }
      glyphTone={directory.logo ? 'logo' : 'ink'}
      name={vendorName}
      subtitle={hasApiKey ? t('onboardingProviders.drawer.modelsEnabled', { enabled: enabledN, total: models.length }) : directory.tagline}
      modelStatus={status}
      badge={
        !hasApiKey && directory.recommended ? (
          <DesignBadge size="xs" className="whitespace-nowrap">
            {t('onboardingProviders.vendorCard.recommended')}
          </DesignBadge>
        ) : undefined
      }
      defaultExpanded={false}
      onOpenDetails={onOpenDetails}
      detailMode={detailMode}
    >
      {/* key 区 */}
      {editing ? (
        <div className="flex flex-col gap-2">
          {isMulti ? (
            // 多段凭证：每段一个标注好的独立框，别让用户自己拼（D1）。
            <div className="flex flex-col gap-2.5">
              {fields.map((field) => (
                <div key={field.key} className="flex flex-col gap-1">
                  <label
                    htmlFor={`${directory.vendorKey}-${field.key}`}
                    className="text-caption font-medium text-ovia-ink-80"
                  >
                    {field.label}
                  </label>
                  <DesignTextInput size="xs"
                    ref={field === fields[0] ? credentialInputRef : undefined}
                    data-model-connection-field="apiKey"
                    id={`${directory.vendorKey}-${field.key}`}
                    type={field.secret ? 'password' : 'text'}
                    aria-label={`${vendorName} ${field.label}`}
                    placeholder={field.placeholder}
                    value={drafts[field.key] ?? ''}
                    onChange={(e) => setDraft(field.key, e.currentTarget.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleUnlock()
                    }}
                    disabled={busy}

                  />
                  {field.hint ? <div className="text-micro text-ovia-ink-40">{field.hint}</div> : null}
                </div>
              ))}
              <DecisionBar
                cancelLabel={hasApiKey ? t('common.cancel') : undefined}
                onCancel={() => setEditing(false)}
                cancelDisabled={busy}
                primaryLabel={t('onboardingProviders.vendorCard.unlock')}
                onPrimary={handleUnlock}
                primaryDisabled={busy}
              />
            </div>
          ) : (
            // 单段凭证：输入框 + 解锁按钮同排（绝大多数家）。
            <>
              <div className="flex flex-wrap gap-2">
                <DesignTextInput size="xs"
                  ref={credentialInputRef}
                  data-model-connection-field="apiKey"
                  type={fields[0].secret ? 'password' : 'text'}
                  aria-label={t('onboardingProviders.vendorCard.apiKeyAria', { name: vendorName })}
                  placeholder={fields[0].placeholder}
                  value={drafts[fields[0].key] ?? ''}
                  onChange={(e) => setDraft(fields[0].key, e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleUnlock()
                  }}
                  disabled={busy}
                  className="min-w-[10rem] flex-[1_1_10rem]"
                />
                <DecisionBar
                  inline
                  cancelLabel={hasApiKey ? t('common.cancel') : undefined}
                  onCancel={() => setEditing(false)}
                  cancelDisabled={busy}
                  primaryLabel={t('onboardingProviders.vendorCard.unlock')}
                  onPrimary={handleUnlock}
                  primaryDisabled={busy}
                />
              </div>
            </>
          )}
          <div className="text-caption text-ovia-ink-40">
            {directory.credentialHint ?? t('onboardingProviders.vendorCard.credentialHint')}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <span className="text-caption text-ovia-ink-60">{t('onboardingProviders.vendorCard.credentialSaved')}</span>
          <div className="flex items-center gap-2 shrink-0">
            <WorkbenchButton size="xs" variant="default"
              type="button"
              onClick={() => setEditing(true)}
              data-model-connection-edit="apiKey"
              disabled={busy}
              className="py-[3px]"
            >
              {t('onboardingProviders.vendorCard.replace')}
            </WorkbenchButton>
            <WorkbenchButton size="xs" variant="ghost"
              type="button"
              onClick={handleDisconnect}
              disabled={busy}
              className="hover:text-workbench-danger"
            >
              {t('onboardingProviders.vendorCard.disconnect')}
            </WorkbenchButton>
          </div>
        </div>
      )}

      {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}

      {/* 地址行与自定义中转家卡共用同一份实现（P1：此前两边各写了一份一模一样的）。 */}
      <VendorBaseUrlField
        vendorKey={directory.vendorKey}
        vendorName={vendorName}
        baseUrl={baseUrl}
        disabled={busy}
        onSaved={onChanged}
        hideWhenEmpty
        focus={focus}
      />

      <ModelChipGroups
        models={models}
        connected={hasApiKey}
        onToggle={hasApiKey ? onToggleModel : undefined}
        onOpenModel={onOpenModel}
        onDelete={onDeleteModel}
      />

      {/* 推广位：移到 body 末尾，折叠态不显（减噪）；软话术、不营销 */}
      {directory.promo ? (
        <div className="flex items-center gap-2 border-t border-ovia-line-soft pt-3">
          <span className="flex-1 min-w-0 text-caption text-ovia-ink-40 leading-snug">{directory.promo.text}</span>
          <WorkbenchButton size="xs" variant="ghost"
            type="button"
            onClick={openPromo}

          >
            {directory.promo.ctaLabel}
            <IconExternalLink />
          </WorkbenchButton>
        </div>
      ) : null}
    </FoldableModelCard>
  )
}
