import { panelStyles } from '../../design/layoutStyles'
import { useAbortableEffect } from '../../hooks/useAbortableEffect'
import { ResourceLibrary } from '../clientResources/ResourceLibrary'
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { IconAdjustmentsHorizontal, IconBrain, IconCreditCard, IconPlug, IconFolder, IconInfoCircle, IconPlugConnected } from '@tabler/icons-react'
import styles from './SettingsDialog.module.css'
import { cn } from '../../utils/cn'
import { confirmDialog, DesignModal, OviaSegmented, OviaSelect, ICON_TIERS, OVIA_OVERLAY_Z_INDEX } from '../../design'
import {
  getSettingsEscapeOwnership,
  settingsEscapeTargetWasRemoved,
  shouldYieldSettingsEscape,
} from '../../design/overlayLayers'
import { getDesktopBridge } from '../../desktop/bridge'
import { useOviaColorScheme } from '../../theme/colorScheme'
import { getLocalePreference, isAppLocale, setAppLocale, SUPPORTED_LOCALES, type LocalePreference } from '../../i18n'
import { ScreenshotHotkeySection } from './ScreenshotHotkeySection'
import { CanvasGestureSection } from './CanvasGestureSection'
import { AboutSection } from './AboutSection'
import { ProjectLocationSection } from './ProjectLocationSection'
import { AiModelsSection } from './AiModelsSection'
import { ModelPreferencesPage } from './ModelPreferencesPage'
import { defaultAutomationPolicySettings } from './settingsAutomationView'
import type { AutomationPolicySettings } from '../../../electron/shared/contracts/automationPolicyContract'
import { hasSettingsUnsavedChanges } from './settingsUnsavedChanges'
import { focusSettingsSectionWhenReady, settingsSectionTab, type SettingsInitialSection } from './settingsSectionFocus'
import { AttentionSoundSection } from './AttentionSoundSection'
import { DiagnosticsBundleSection } from './DiagnosticsBundleSection'
import { AgentTraceSection } from './AgentTraceSection'
import { SettingsContributions, SettingsOutlet } from './SettingsContributions'
import { SettingsGroup, SettingsPageHeader, SettingsRow } from '../../design/settings'

import type { ModelPageRequest } from '../../ui/onboarding/useModelPageRequest'

// 语言用「母语名」直读，不随界面语言翻译——换语言时两个名字都稳定可认（沿用 PR#50 的判断）。
const LANGUAGE_NAMES = {
  'zh-CN': '简体中文', en: 'English', ja: '日本語', ko: '한국어', hi: 'हिन्दी', es: 'Español', ar: 'العربية',
} satisfies Record<Exclude<LocalePreference, 'system'>, string>

// 2026-11-29 设置栏重设计方案 S-A v2（SettingsRedesign.board.json）：
// 保留已有页签 ID 与设置深链兼容。
// 窗口尺寸永久锁定 800×600px（data-settings-frame="fixed"，Δheight === 0px），删除动态撑缩与 yOffset。
export type SettingsTab = 'account' | 'file' | 'models' | 'ai' | 'general' | 'plugins' | 'about'
export type { SettingsInitialSection } from './settingsSectionFocus'

const TABS: { id: SettingsTab; icon: typeof IconFolder; labelKey: string }[] = [
  { id: 'general', icon: IconAdjustmentsHorizontal, labelKey: 'settings.tab.general' },
  { id: 'models', icon: IconPlugConnected, labelKey: 'settings.tab.models' },
  { id: 'ai', icon: IconBrain, labelKey: 'settings.tab.ai' },
  { id: 'plugins', icon: IconPlug, labelKey: 'settings.tab.plugins' },
  { id: 'file', icon: IconFolder, labelKey: 'settings.tab.file' },
  { id: 'about', icon: IconInfoCircle, labelKey: 'settings.tab.about' },
]

export function SettingsDialog({
  initialTab = 'file',
  initialSection = null,
  navigationRequest = 0,
  initialModelPageRequest,
  onClose,
}: {
  initialTab?: SettingsTab
  navigationRequest?: number
  initialSection?: SettingsInitialSection
  /** 打开设置时就要落到模型 tab 里某一家的接入页（外部入口，如画布「高清 → 去接入」）。 */
  initialModelPageRequest?: ModelPageRequest
  onClose: () => void
}): JSX.Element {
  const { t } = useTranslation()
  const { colorScheme, preference, setColorSchemePreference } = useOviaColorScheme()
  const [tab, setTab] = React.useState<SettingsTab>(initialTab)
  const [modelsMounted, setModelsMounted] = React.useState(initialTab === 'models')
  // 「去配置 KIE」这类请求：切到模型 tab 还不够，得让模型工作区直接落到那家的 Key 输入页。
  // t 随语言变化重渲，渲染时读 getLocalePreference() 即拿最新值（沿用 LanguageMenuButton 的做法）。
  const locale = getLocalePreference()
  const [automationPolicy, setAutomationPolicy] = React.useState<AutomationPolicySettings>(defaultAutomationPolicySettings)
  const [automationPolicyLoaded, setAutomationPolicyLoaded] = React.useState(false)
  const dialogRef = React.useRef<HTMLDivElement | null>(null)
  const contentRef = React.useRef<HTMLElement>(null)
  const navRef = React.useRef<HTMLElement>(null)
  const closePromptOpenRef = React.useRef(false)

  const requestClose = React.useCallback(async (): Promise<boolean> => {
    if (!hasSettingsUnsavedChanges(dialogRef.current)) {
      onClose()
      return true
    }
    if (closePromptOpenRef.current) return false
    closePromptOpenRef.current = true
    try {
      const discard = await confirmDialog({
        title: t('settings.unsaved.title'),
        message: t('settings.unsaved.message'),
        confirmLabel: t('settings.unsaved.discard'),
        danger: true,
      })
      if (discard) onClose()
      return discard
    } finally {
      closePromptOpenRef.current = false
    }
  }, [onClose, t])

  const selectTab = React.useCallback((nextTab: SettingsTab): void => {
    if (nextTab === 'models') setModelsMounted(true)
    setTab(nextTab)
  }, [])

  React.useEffect(() => selectTab(initialTab), [initialTab, navigationRequest, selectTab])

  React.useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const nav = navRef.current
      const active = nav?.querySelector<HTMLElement>(`[data-settings-tab-id="${tab}"]`)
      if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return
      nav.scrollTo({
        left: active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2,
        behavior: 'auto',
      })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [tab])

  // 深链：那一节可能还没挂出来（「模型」页懒加载），每帧试到焦点真的进了那一节为止（settingsSectionFocus）。
  // 等自动化策略读完再开始：那之前「自动化」那一节的控件全是禁用的，落不上。
  React.useEffect(() => {
    if (!initialSection || tab !== settingsSectionTab[initialSection]) return undefined
    return focusSettingsSectionWhenReady({
      dialog: () => dialogRef.current,
      explicit: true,
      section: () => contentRef.current?.querySelector<HTMLElement>(`[data-settings-section="${initialSection}"]`) ?? null,
    })
  }, [initialSection, navigationRequest, tab])

  useAbortableEffect(effectSignal => {
    const policy = getDesktopBridge()?.settings?.automationPolicy
    if (!policy?.get) {
      setAutomationPolicyLoaded(true)
      return
    }
    void policy.get()
      .then((value) => {
        if (!effectSignal.aborted && value) setAutomationPolicy(value)
      })
      .catch(() => undefined)
      .finally(() => {
        if (!effectSignal.aborted) setAutomationPolicyLoaded(true)
      })
  }, [])

  // 目标控件先处理 Esc；document 冒泡仍早于画布的 window 快捷键，所以不会误触画布。
  React.useEffect(() => {
    const delegatedEscapes = new WeakSet<KeyboardEvent>()
    const externalEscapes = new WeakSet<KeyboardEvent>()

    const markDelegatedEscape = (event: KeyboardEvent): void => {
      const dialog = dialogRef.current
      if (event.key !== 'Escape' || !dialog) return
      if (event.isComposing) {
        delegatedEscapes.add(event)
        return
      }
      const ownership = getSettingsEscapeOwnership(dialog, event.target)
      // A later dialog owns the complete event path, including its own document/window handler.
      if (ownership.dialogAbove) {
        externalEscapes.add(event)
        return
      }
      if (shouldYieldSettingsEscape(ownership)) delegatedEscapes.add(event)
    }

    const onKeyBubble = (event: KeyboardEvent): void => {
      const dialog = dialogRef.current
      if (event.key !== 'Escape' || !dialog) return
      if (externalEscapes.has(event)) return
      if (getSettingsEscapeOwnership(dialog, event.target).dialogAbove) return

      const ownership = {
        dialogAbove: false,
        openPopup: delegatedEscapes.has(event),
        targetOwnsEscape: event.defaultPrevented,
        targetWasRemoved: settingsEscapeTargetWasRemoved(event.target),
      }
      if (shouldYieldSettingsEscape(ownership)) {
        event.stopPropagation()
        return
      }

      event.stopPropagation()
      // 模型抽屉是下钻式的：站在子页上时 Esc 先退一层。排掉首页，保证首页按 Esc 可正常关闭设置。
      if (tab === 'models' && dialog.querySelector('[data-model-settings-page]:not([data-model-settings-page="home"])')) {
        event.preventDefault()
        window.dispatchEvent(new CustomEvent('ovia-model-settings-back'))
        return
      }
      void requestClose()
    }

    window.addEventListener('keydown', markDelegatedEscape, true)
    document.addEventListener('keydown', onKeyBubble)
    return () => {
      window.removeEventListener('keydown', markDelegatedEscape, true)
      document.removeEventListener('keydown', onKeyBubble)
    }
  }, [requestClose, tab])

  const updateAutomationPolicy = React.useCallback((patch: Partial<AutomationPolicySettings>): void => {
    if (!automationPolicyLoaded) return
    setAutomationPolicy((current) => {
      const next = { ...current, ...patch }
      void getDesktopBridge()
        ?.settings?.automationPolicy?.set(next)
        .then((stored) => {
          if (stored) {
            setAutomationPolicy(stored)
            window.dispatchEvent(new CustomEvent('ovia-automation-policy-changed'))
          }
        })
        .catch(() => undefined)
      return next
    })
  }, [automationPolicyLoaded])

  return (
    <DesignModal
      opened
      centered
      onClose={() => { void requestClose() }}
      title={t('settings.title')}
      size={800}
      padding={0}
      innerScroll
      closeOnEscape={false}
      trapFocus={false}
      returnFocus={false}
      zIndex={OVIA_OVERLAY_Z_INDEX.applicationModal}
      // 存量锚点（冻结名单 dialogAnchorFreeze.test.ts）：几十个走查按它认设置框。当前页签看页签按钮上的 aria-current。
      frozenAnchors={{ 'data-settings-overlay': 'true', 'data-settings-dialog': 'true' }}
      closeButtonProps={{ 'aria-label': t('settings.close'), ...{ 'data-settings-close': 'true' } }}
      classNames={{
        content: cn(styles.dialog, 'rounded-ovia-lg border border-ovia-line bg-ovia-paper shadow-ovia-sm'),
        header: 'relative z-20 !min-h-0 border-b border-ovia-line bg-ovia-paper px-4 py-1 sm:absolute sm:inset-x-0 sm:top-0 sm:border-0 sm:!bg-transparent sm:py-3 sm:pointer-events-none [&_button]:pointer-events-auto',
        body: 'p-0',
      }}
    >
      <div
        ref={(node) => {
          dialogRef.current = node?.closest<HTMLDivElement>('[role="dialog"]') ?? null
          if (dialogRef.current) dialogRef.current.dataset.shortcutModal = 'settings'
        }}
        data-settings-frame="fixed"
        data-board="settings.fixed-frame"
        className="relative flex h-[600px] max-h-full w-full flex-col overflow-hidden sm:flex-row"
      >
        <aside
          ref={navRef}
          data-settings-nav
          className="flex w-full flex-none flex-row gap-1 overflow-x-auto border-b border-ovia-line bg-ovia-bg p-2 sm:w-[188px] sm:flex-col sm:overflow-x-visible sm:border-b-0 sm:border-r sm:p-3 sm:pt-14"
        >
          {TABS.map(({ id, icon: Icon, labelKey }) => (
            <button
              key={id}
              type="button"
              data-settings-tab-id={id}
              aria-current={tab === id ? 'page' : undefined}
              className={cn(
                'flex w-auto shrink-0 items-center gap-2.5 rounded-ovia-sm border-0 px-3 py-2 text-left text-body-sm cursor-pointer transition-colors duration-ovia-fast ease-ovia-fast sm:w-full',
                tab === id ? 'bg-ovia-ink-10 font-semibold text-ovia-ink' : 'bg-transparent text-ovia-ink-60 hover:bg-ovia-ink-05 hover:text-ovia-ink',
              )}
              onClick={() => selectTab(id)}
            >
              <Icon size={ICON_TIERS.tool.size} stroke={ICON_TIERS.tool.stroke} aria-hidden="true" /> {t(labelKey)}
            </button>
          ))}
        </aside>

        <section
          ref={contentRef}
          data-settings-content
          className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-ovia-bg"
        >
          {modelsMounted ? (
            // 模型管理是独立工作区，首次访问后保持挂载。切走再回来时，向导步骤和脚本草稿不会重置。
            <div
              hidden={tab !== 'models'}
              style={{ display: tab !== 'models' ? 'none' : undefined }}
              data-settings-page="models"
              data-settings-model-workspace
              data-settings-section="models"
              className={panelStyles.frame}
            >
              <ModelPreferencesPage vendorRequest={initialModelPageRequest} navigationRequest={navigationRequest} initialSection={initialSection} />
            </div>
          ) : null}


          {tab === 'general' ? (
            <div className={panelStyles.frame} data-board="settings.general.top-appearance-locale">
              <SettingsPageHeader
                title={t('settings.general.title')}
                subtitle={t('settings.general.subtitle')}
              />
              <div className={panelStyles.body}>
                <SettingsGroup title={t('settings.general.groupAppearance')}>
                  <SettingsRow
                    title={t('theme.appearance')}
                    subtitle={t('settings.general.appearanceHint')}
                    trailing={(
                      <OviaSegmented semantics="buttons" density="compact" fit="content"
                        ariaLabel={t('theme.appearance')} value={preference} onChange={setColorSchemePreference}
                        options={([
                          { value: 'light', label: t('theme.light') },
                          { value: 'dark', label: t('theme.dark') },
                          { value: 'system', label: t('settings.general.appearanceSystem') },
                        ] as const).map(option => ({
                          ...option,
                          attributes: { 'data-settings-theme': option.value },
                          ariaLabel: option.value === 'dark' && colorScheme === 'light' ? t('theme.switchToDark')
                            : option.value === 'light' && colorScheme === 'dark' ? t('theme.switchToLight') : undefined,
                        }))}
                      />
                    )}
                  />
                  <SettingsRow
                    title={t('common.language')}
                    subtitle={t('settings.general.languageHint')}
                    trailing={(
                      <OviaSelect
                        boardAnchor="settings-language"
                        ariaLabel={t('common.language')}
                        value={locale}
                        onChange={value => {
                          if (value === 'system' || isAppLocale(value)) setAppLocale(value)
                        }}
                        dropdownAlign="end"
                        triggerMinWidth={128}
                        className="justify-between"
                        options={(['system', ...SUPPORTED_LOCALES] as const).map(value => ({
                          value, label: value === 'system' ? t('common.systemLanguage') : LANGUAGE_NAMES[value], boardAnchor: `settings-language-${value}`,
                        }))}
                      />
                    )}
                  />
                </SettingsGroup>

                <SettingsGroup title={t('settings.general.groupInteraction')}>
                  <CanvasGestureSection />
                  <ScreenshotHotkeySection />
                  <AttentionSoundSection />
                </SettingsGroup>

                <SettingsOutlet name="conversation" />
                <SettingsOutlet name="shortcuts" />

                <SettingsGroup title={t('settings.general.groupPrivacy')}>
                  <DiagnosticsBundleSection />
                  <AgentTraceSection />
                </SettingsGroup>
              </div>
            </div>
          ) : tab === 'plugins' ? (
            <div className="flex h-full min-h-0 flex-col">
              <SettingsPageHeader title={t('settings.tab.plugins')} subtitle={t('settings.layout.pluginsHint')} />
              <div className={panelStyles.body}>
                <ResourceLibrary kind="plugins">
                  <SettingsOutlet name="extensions" />
                </ResourceLibrary>
              </div>
            </div>
          ) : tab === 'file' ? (
            <div className={panelStyles.frame} data-board="settings.file.unified">
              <SettingsPageHeader
                title={t('settings.file.title')}
                subtitle={t('settings.file.subtitle')}
              />
              <div className={panelStyles.body}>
                <ProjectLocationSection />
              </div>
            </div>
          ) : tab === 'ai' ? (
            <fieldset
              disabled={!automationPolicyLoaded}
              aria-busy={!automationPolicyLoaded}
              title={!automationPolicyLoaded ? t('settings.automation.loading') : undefined}
              className="m-0 flex h-full min-h-0 min-w-0 flex-col overflow-hidden border-0 p-0"
            >
              <AiModelsSection
                settings={automationPolicy}
                onChange={updateAutomationPolicy}
              />
            </fieldset>
          ) : tab === 'about' ? (
            <div className={panelStyles.frame} data-board="settings.about.unified">
              <AboutSection requestClose={requestClose} />
            </div>
          ) : null}
          {(tab === 'general' || tab === 'ai' || tab === 'plugins') && <SettingsContributions />}
        </section>
      </div>
    </DesignModal>
  )
}
