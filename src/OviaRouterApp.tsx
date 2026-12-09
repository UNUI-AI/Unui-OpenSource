import React, { type JSX } from 'react'
import { getDesktopBridge } from './desktop/bridge'
import { notifyModelOptionsRefresh } from './config/modelCatalogCache'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { OviaLoadingMark } from './design'
import { buildStudioUrl } from './utils/appRoutes'
import { getAppRoutePath } from './utils/routes'
import { lazyWithChunkBoundary } from './ui/chunkBoundary'
import { useTranslation } from 'react-i18next'
import { notifySkillLibraryChanged } from './workbench/skillLibrary/skillLibraryChanged'

import { ClientPolicyNotice } from './workbench/clientResources/ClientPolicyNotice'
import { invalidatePromptLibrary } from './workbench/promptLibrary/usePromptLibrary'

const OviaStudioApp = lazyWithChunkBoundary('i18n:router.mainInterface', () => import('./workbench/OviaStudioApp'))

function RedirectToStudio(): JSX.Element {
  const location = useLocation()
  return <Navigate to={`${buildStudioUrl()}${location.search || ''}`} replace />
}

function RouteLoading(): JSX.Element {
  const { t } = useTranslation()
  return (
    <div
      className="grid h-screen w-screen place-items-center bg-ovia-bg text-ovia-ink font-ovia-sans"
      aria-label={t('router.loading')}
    >
      {/* pending 规范 #1:统一品牌 spinner,杀自写 CSS 圆环 */}
      <OviaLoadingMark size={28} label={t('router.loading')} />
    </div>
  )
}

export default function OviaRouterApp(): JSX.Element {
  // 接入等人确认时给一条看得见的提示。挂在路由根上而不是设置对话框里，是因为它要解决的
  // 恰恰是「用户没打开设置页就看不见」这件事。
  React.useEffect(() => {
    const refresh = (): void => notifyModelOptionsRefresh('all')
    window.addEventListener('ovia-model-catalog-changed', refresh)
    const unsubscribe = getDesktopBridge()?.modelCatalog.onChanged?.(() => window.dispatchEvent(new Event('ovia-model-catalog-changed')))
    // 技能盘同理：**唯一的派发点在主进程**（写盘那一层），渲染层只负责把它接进本地总线。
    // 这样三个写入者（面板导入、拖拽、Agent 的 author_skill）不必各自记得喊一声。
    const unsubscribeSkills = getDesktopBridge()?.skill.onChanged?.(() => notifySkillLibraryChanged())
    const unsubscribeResources = getDesktopBridge()?.clientResources?.onChanged(invalidatePromptLibrary)
    return () => {
      unsubscribeResources?.()
      unsubscribe?.(); unsubscribeSkills?.()
      window.removeEventListener('ovia-model-catalog-changed', refresh)
    }
  }, [])
  return (
    <HashRouter>
      <ClientPolicyNotice />
      <Routes>
        <Route
          path={getAppRoutePath('OviaStudioApp')}
          element={(
            <React.Suspense fallback={<RouteLoading />}>
              <OviaStudioApp />
            </React.Suspense>
          )}
        />
        <Route path={getAppRoutePath('RedirectToStudio', '/')} element={<RedirectToStudio />} />
        <Route path={getAppRoutePath('RedirectToStudio', '/workspace/*')} element={<RedirectToStudio />} />
        <Route path={getAppRoutePath('RedirectToStudio', '*')} element={<RedirectToStudio />} />
      </Routes>
    </HashRouter>
  )
}
