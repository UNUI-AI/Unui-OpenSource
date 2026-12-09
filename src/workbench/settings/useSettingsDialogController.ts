import React from 'react'
import type { SettingsTab } from './SettingsDialog'
import { resolveSettingsSection, settingsSectionTab, type SettingsInitialSection } from './settingsSectionFocus'
import { openApimartConnect } from '../../ui/onboarding/apimartConnectRoute'
import { hasPendingCustomCallIntent } from '../../ui/onboarding/customCallIntent'
import { useOnboardingModelAvailability } from '../../ui/onboarding/onboardingModelAvailability'
import type { ModelPageRequest } from '../../ui/onboarding/useModelPageRequest'

type SettingsOpenDetail = {
  tab?: string
  section?: string
  /** 模型 tab 直接落到这一家的接入页（画布「高清 → 去接入」这类一步可走的路）。 */
  vendorKey?: string
}

export function normalizeSettingsInitialTab(tab: string | undefined): SettingsTab {
  if (tab === 'coding') return 'general'
  return tab === 'account' || tab === 'models'
    || tab === 'plugins'
    || tab === 'ai'
    || tab === 'general'
    || tab === 'about'
    ? tab
    : 'file'
}

export function useSettingsDialogController() {
  const [navigationRequest, navigate] = React.useReducer(n => n + 1, 0)
  const [opened, setOpened] = React.useState(false)
  const [initialTab, setInitialTab] = React.useState<SettingsTab>('file')
  const [initialSection, setInitialSection] = React.useState<SettingsInitialSection>(null)
  const [modelPageRequest, setModelPageRequest] = React.useState<ModelPageRequest>(null)
  const { hasUsableModelConnection } = useOnboardingModelAvailability()
  const hasUsableConnectionRef = React.useRef(hasUsableModelConnection)
  hasUsableConnectionRef.current = hasUsableModelConnection

  const openSettings = React.useCallback((detail?: SettingsOpenDetail) => {
    const section = resolveSettingsSection(detail?.section)
    navigate()
    setInitialTab(section ? settingsSectionTab[section] : normalizeSettingsInitialTab(detail?.tab))
    setInitialSection(section)
    const vendorKey = typeof detail?.vendorKey === 'string' ? detail.vendorKey.trim() : ''
    setModelPageRequest(current => vendorKey ? { vendorKey, token: (current?.token ?? 0) + 1 } : null)
    setOpened(true)
  }, [])

  const openDefaultSettings = React.useCallback(() => openSettings({ tab: 'general' }), [openSettings])
  const openModelSettings = React.useCallback(() => openSettings({ tab: 'models' }), [openSettings])

  const closeSettings = React.useCallback(() => setOpened(false), [])

  React.useEffect(() => {
    const handleOpenSettings = (event: Event) => {
      const detail = (event as CustomEvent<SettingsOpenDetail>).detail
      openSettings(detail)
    }
    // E0：无可用连接且非报错卡脚本跳转时，全仓连接入口统一进整窗「连接 APIMart」大页；
    // 已有可用连接（如管理模型 / 类型修正）或带报错卡跳转意图时打开设置里的「模型」。
    const handleOpenModelCatalog = () => {
      if (!hasPendingCustomCallIntent() && !hasUsableConnectionRef.current) {
        openApimartConnect()
        return
      }
      openModelSettings()
    }
    window.addEventListener('ovia-open-coding-settings', openDefaultSettings)
    window.addEventListener('ovia-open-settings', handleOpenSettings)
    window.addEventListener('ovia-open-model-catalog', handleOpenModelCatalog)
    return () => {
      window.removeEventListener('ovia-open-coding-settings', openDefaultSettings)
      window.removeEventListener('ovia-open-settings', handleOpenSettings)
      window.removeEventListener('ovia-open-model-catalog', handleOpenModelCatalog)
    }
  }, [openDefaultSettings, openModelSettings, openSettings])

  return {
    closeSettings,
    initialSection,
    navigationRequest,
    initialTab,
    modelPageRequest,
    openDefaultSettings,
    openModelSettings,
    opened,
  }
}
