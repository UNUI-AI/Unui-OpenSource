import { panelStyles } from '../../design/layoutStyles'
import { DividedList } from '../../design/surface'
import React from 'react'
import { useTranslation } from 'react-i18next'
import { translateModelDisplayText } from '../../i18n/modelDisplayText'
import { dedupeModelOptions } from '../../config/modelIdentity'
import { toCatalogModelOptions } from '../../config/modelOptionMappers'
import { buildProviderHealthView } from './settingsAutomationView'
import { listWorkbenchModelCatalogVendors, listWorkbenchModelCatalogModels, type ModelCatalogModelDto, type ModelCatalogVendorDto } from '../api/modelCatalogApi'
import { getKnownVendor } from '../../config/knownVendors'
import { KnownVendorKeyConnectPage } from '../../ui/onboarding/KnownVendorKeyConnectPage'
import { DefaultGenerationModelsSection } from './DefaultGenerationModelsSection'
import { VendorPreferenceOrderSection } from './VendorPreferenceOrderSection'
import { ModelBoxOrderSection, ModelBoxOrderSubpage } from './ModelBoxOrderSection'
import { useVendorPreferenceOrder } from '../common/useVendorPreference'
import {
  getGenerationModelDefaults,
  loadGenerationModelDefaults,
  saveGenerationModelDefaults,
  subscribeGenerationModelDefaults,
  type GenerationModelDefaultMap,
} from '../generationCanvas/model/generationModelDefaults'

import { useModelSettingsPageFocus } from '../../ui/onboarding/useModelSettingsPageFocus'
import type { ModelPageRequest } from '../../ui/onboarding/useModelPageRequest'
import { getDesktopBridge } from '../../desktop/bridge'
import { SettingsGroup, SettingsPageHeader, SettingsRow } from '../../design/settings'
import { InlineAlert, LoadingSpinner } from '../../design/feedback'
import { TikhubConnectorCard } from './TikhubConnectorCard'

export function ModelPreferencesPage({ navigationRequest, initialSection, vendorRequest }: { navigationRequest: number; initialSection: string | null; vendorRequest?: ModelPageRequest }) {
  const { t } = useTranslation()
  const [view, setView] = React.useState<'main' | 'model-box'>('main')
  const [editingVendorKey, setEditingVendorKey] = React.useState<string | null>(null)
  React.useEffect(() => {
    if (initialSection || vendorRequest) {
      setView('main')
      setEditingVendorKey(!initialSection && vendorRequest ? vendorRequest.vendorKey : null)
    }
  }, [navigationRequest, initialSection, vendorRequest])
  const [providers, setProviders] = React.useState<ModelCatalogVendorDto[]>([])
  const [models, setModels] = React.useState<ModelCatalogModelDto[]>([])
  const [catalogState, setCatalogState] = React.useState<'loading' | 'ready' | 'error'>('loading')
  React.useEffect(() => {
    const catalog = getDesktopBridge()?.modelCatalog
    let revision = 0
    async function read() {
      const request = ++revision
      try {
        const [vendors, entries] = await Promise.all([listWorkbenchModelCatalogVendors(), listWorkbenchModelCatalogModels({ enabled: true })])
        if (request !== revision) return
        setProviders(vendors)
        setModels(entries)
        setCatalogState('ready')
      } catch {
        if (request === revision) setCatalogState('error')
      }
    }
    void read()
    const off = catalog?.onChanged?.(read)
    return () => { revision++; off?.() }
  }, [])
  const orderedVendorKeys = useVendorPreferenceOrder()
  const generationDefaults = React.useSyncExternalStore(
    subscribeGenerationModelDefaults,
    getGenerationModelDefaults,
    getGenerationModelDefaults,
  )
  React.useEffect(() => {
    void loadGenerationModelDefaults()
  }, [])
  const handleDefaultsChange = React.useCallback((next: GenerationModelDefaultMap) => {
    void saveGenerationModelDefaults(next)
  }, [])

  const health = buildProviderHealthView(providers)
  const overlappingVendors = React.useMemo(() => {
    const groups = dedupeModelOptions(toCatalogModelOptions(models.filter(m => m.availability.usable)))
    return new Set(groups.filter(g => new Set(g.providers.map(p => p.vendor)).size > 1).flatMap(g => g.providers.map(p => p.vendor)))
  }, [models])
  const vendorNameOf = React.useCallback(
    (vendorKey: string) => health.find((provider) => provider.key === vendorKey)?.name || vendorKey,
    [health],
  )
  // 「已配置」= 现在真的能调（`needs-key` / `disabled` 都不算）。
  const configuredVendorEntries = React.useMemo(
    () => health
      .filter((provider) => provider.state !== 'needs-key' && provider.state !== 'disabled' && overlappingVendors.has(provider.key))
      .map((provider) => ({ vendorKey: provider.key, name: translateModelDisplayText(provider.name) })),
    [health, overlappingVendors],
  )

  const catalogRef = React.useRef<HTMLDivElement>(null)
  const focusedRequest = React.useRef<ModelPageRequest>(null)
  React.useEffect(() => {
    if (!vendorRequest || focusedRequest.current === vendorRequest || !catalogRef.current || catalogState === 'loading' || initialSection) return
    const group = catalogRef.current
    if (!group.getClientRects().length) return
    const row = group.querySelector<HTMLElement>('[data-catalog-vendor="' + CSS.escape(vendorRequest.vendorKey) + '"]')
    const target = row ?? group
    target.scrollIntoView({ block: 'center' })
    target.focus({ preventScroll: true })
    focusedRequest.current = vendorRequest
  }, [vendorRequest, catalogState, initialSection, view])

  const keyProviders = providers.filter(provider => provider.authType !== 'none' && getKnownVendor(provider.key))
  const editingVendor = keyProviders.find(provider => provider.key === editingVendorKey)
  const directory = editingVendor && getKnownVendor(editingVendor.key)
  const leaveKeyEditor = React.useCallback(() => setEditingVendorKey(null), [])
  useModelSettingsPageFocus(editingVendor && directory
    ? { type: 'platformConnect', vendorKey: editingVendor.key }
    : { type: 'home' }, leaveKeyEditor)
  if (editingVendor && directory) {
    const vendorModels = models.filter(model => model.vendorKey === editingVendor.key)
    return <KnownVendorKeyConnectPage
      key={editingVendor.key}
      directory={directory}
      vendorName={translateModelDisplayText(editingVendor.name)}
      baseUrl={editingVendor.baseUrlHint ?? ''}
      models={vendorModels}
      hasApiKey={editingVendor.hasApiKey}
      credentialMaterialSaved={editingVendor.credentialMaterialSaved}
      curatedModelsPublished={vendorModels.some(model => model.availability.usable)}
      onBack={leaveKeyEditor}
      onSaved={leaveKeyEditor}
    />
  }
  if (view === 'model-box') {
    return <ModelBoxOrderSubpage onBack={() => setView('main')} />
  }

  return <>
    <SettingsPageHeader title={t('settings.tab.models')} subtitle={t('settings.layout.modelsHint')} />
    <div className={panelStyles.body}>
      <section data-settings-section="ai-models" className="space-y-5">
        <DefaultGenerationModelsSection
          models={models}
          vendorNameOf={vendorNameOf}
          orderedVendorKeys={orderedVendorKeys}
          defaults={generationDefaults}
          onChange={handleDefaultsChange}
        />

        <VendorPreferenceOrderSection entries={configuredVendorEntries} />

        <ModelBoxOrderSection onOpenSubpage={() => setView('model-box')} />
      </section>
      {keyProviders.length > 0 && <SettingsGroup title={t('settings.layout.providerKeys')}>
        {keyProviders.map(provider => <SettingsRow key={provider.key}
          title={translateModelDisplayText(provider.name)}
          subtitle={t(provider.credentialMaterialSaved || provider.hasApiKey ? 'settings.layout.keySaved' : 'settings.layout.keyNeeded')}
          onClick={() => setEditingVendorKey(provider.key)} chevron />)}
      </SettingsGroup>}
      <TikhubConnectorCard />
      <div ref={catalogRef} tabIndex={-1}><SettingsGroup title={t('settings.layout.catalog')} headerRight={catalogState === 'ready' && models.length}>
        {catalogState === 'error' && <InlineAlert tone="error">{t('settings.layout.catalogError')}</InlineAlert>}
        {models.length > 0 ? <DividedList as="ul" framed={false} className="m-0 max-h-64 overflow-y-auto p-0">
          {models.map(model => <li key={model.vendorKey + '/' + model.modelKey} tabIndex={-1} data-catalog-vendor={model.vendorKey} className="flex items-center justify-between gap-3 px-4 py-2">
            <span className="min-w-0 break-words text-body-sm">{model.modelKey}</span>
            <span className={model.availability.usable ? 'shrink-0 text-caption text-ovia-success-ink' : 'shrink-0 text-caption text-ovia-ink-60'}>
              {t(model.availability.usable ? 'settings.layout.usable' : 'settings.layout.unavailable')}
            </span>
          </li>)}
        </DividedList> : catalogState === 'loading' ? <LoadingSpinner label={t('settings.layout.catalog')} /> :
          catalogState === 'ready' && <p className="p-4 text-caption text-ovia-ink-60">{t('settings.layout.catalogEmpty')}</p>}
      </SettingsGroup></div>
    </div>
  </>
}
