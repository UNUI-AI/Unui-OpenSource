import { InlineAlert } from '../../design/feedback'
import { WorkbenchButton } from '../../design/actions'
import { CopyButton } from '../../design/CopyButton'
/**
 * 即梦会员（dreamina 官方 CLI）接入卡。
 *
 * 让「有即梦高级会员、没别的 API key」的用户也能用自己的会员积分在 Ovia 跑 Seedance 2.0 视频
 * ——接得多是为了没渠道的用户也用得上（包容性），不与深度冲突。
 *
 * 设备码 OAuth 登录：扫码确认 → 用会员积分生成。诚实标门槛：生成需「高级会员 / maestro vip」这一特定档
 * （非任意即梦会员，光充积分不行）——非会员明示，不让用户点了干等（D4 effect-first / 诚实交付）。
 */
import React, { type JSX } from 'react'
import { MODEL_ACCESS_ENTRY } from '../../../electron/shared/contracts/modelAccessCapabilities'
import { useTranslation } from 'react-i18next'
import { IconMovie, IconExternalLink, IconQrcode, IconDownload, } from '@tabler/icons-react'
import { cn } from '../../utils/cn'
import { getDesktopBridge } from '../../desktop/bridge'
import { FoldableModelCard } from './FoldableModelCard'

export type DreaminaStatus = { installed: boolean; loggedIn: boolean; totalCredit: number | null; vipLevel: string; notMaestroVip: boolean }
type DeviceFlow = { verificationUri: string; userCode: string; deviceCode: string; expiresAt: string }

type DreaminaMemberCardProps = {
  /** 连接状态由父组件统一 fetch 后下传（单一来源，见 plan §4.1）；null = 不显（加载中/老 preload）。 */
  status: DreaminaStatus | null
  /** 安装/登录/退出后冒泡，父组件重查 + 重新分桶。 */
  onChanged: () => void
  onOpenDetails?: () => void
  detailMode?: boolean
}

export function DreaminaMemberCard({ status, onChanged, onOpenDetails, detailMode = false }: DreaminaMemberCardProps): JSX.Element | null {
  const { t } = useTranslation()
  const dreamina = getDesktopBridge()?.dreamina
  const [busy, setBusy] = React.useState(false)
  const [flow, setFlow] = React.useState<DeviceFlow | null>(null)
  const [polling, setPolling] = React.useState(false)
  const [error, setError] = React.useState('')
  const cancelPoll = React.useRef(false)

  React.useEffect(() => () => { cancelPoll.current = true }, [])

  // 加载中 / 老 preload（无 dreamina 口）：整卡不显，避免坏入口。
  if (!dreamina || !status) return null

  const handleInstall = async () => {
    setBusy(true); setError('')
    try {
      const r = await dreamina.install()
      if (r.ok) { onChanged() }
      else setError(r.message)
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }

  const syncDreaminaVendorEnabled = async (enabled: boolean) => {
    try {
      await getDesktopBridge()?.modelCatalog?.upsertVendor?.({
        key: 'dreamina',
        name: t('onboardingProviders.dreamina.name'),
        enabled,
      })
    } catch {
      // 目录同步失败不阻塞登录态反馈
    }
  }

  const runPollLoop = async (deviceCode: string) => {
    cancelPoll.current = false
    setPolling(true)
    try {
      // checklogin 单次最多阻塞 ~60s；循环续查直到成功/出错/用户取消（设备码有效期内）。
      for (let i = 0; i < 8 && !cancelPoll.current; i += 1) {
        const r = await dreamina.loginPoll(deviceCode)
        if (r.status === 'success') { await syncDreaminaVendorEnabled(true); setFlow(null); onChanged(); return }
        if (r.status === 'error') { setError(r.message); return }
        // pending → 继续下一轮
      }
      if (!cancelPoll.current) setError(t('onboardingProviders.dreamina.loginTimeout'))
    } finally { setPolling(false) }
  }

  const handleLogin = async () => {
    setBusy(true); setError('')
    try {
      const f = await dreamina.loginStart()
      setFlow(f)
      void runPollLoop(f.deviceCode)
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      if (/复用.*登录态|已登录|already logged in|already authenticated/i.test(message)) {
        await syncDreaminaVendorEnabled(true)
        onChanged()
      } else {
        setError(message)
      }
    } finally { setBusy(false) }
  }

  const handleLogout = async () => {
    cancelPoll.current = true
    setBusy(true); setError('')
    try { await dreamina.logout(); await syncDreaminaVendorEnabled(false); setFlow(null); onChanged() }
    catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }


  const cardStatus: 'ok' | 'todo' = status.installed && status.loggedIn ? 'ok' : 'todo'
  const statusLabel = !status.installed
    ? t('onboardingProviders.dreamina.status.notInstalled')
    : !status.loggedIn
      ? t('onboardingProviders.dreamina.status.loginRequired')
      : status.notMaestroVip
        ? t('onboardingProviders.dreamina.status.notPremium')
        : t('onboardingProviders.dreamina.status.loggedIn')

  return (
    <FoldableModelCard
      dataAccessEntry={MODEL_ACCESS_ENTRY.dreaminaOauth}
      glyph={<IconMovie size={16} stroke={1.6} />}
      glyphTone="ink"
      name={t('onboardingProviders.dreamina.name')}
      subtitle={t('onboardingProviders.dreamina.subtitle')}
      status={cardStatus}
      statusLabel={statusLabel}
      defaultExpanded={false}
      onOpenDetails={onOpenDetails}
      detailMode={detailMode}
    >
      {/* 未安装 CLI */}
      {!status.installed ? (
        <>
          <div className="text-caption text-ovia-ink-60 leading-relaxed">
            {t('onboardingProviders.dreamina.installDescription')}
          </div>
          <WorkbenchButton size="md" variant="primary"
            type="button" onClick={handleInstall} disabled={busy}
            className="w-full"
          >
            <IconDownload />{busy ? t('onboardingProviders.dreamina.installing') : t('onboardingProviders.dreamina.install')}
          </WorkbenchButton>
          <div className="text-micro text-ovia-ink-30">{t('onboardingProviders.dreamina.officialSource')}</div>
        </>
      ) : flow ? (
        /* 设备码登录中：显链接 + 验证码 */
        <>
          <div className="flex items-start gap-2 rounded-ovia-sm border border-ovia-line bg-ovia-paper px-3 py-2.5">
            <IconQrcode size={17} className="shrink-0 mt-0.5 text-ovia-accent" />
            <div className="min-w-0">
              <div className="text-body-sm font-semibold text-ovia-ink">{t('onboardingProviders.dreamina.authorizeTitle')}</div>
              <div className="text-caption text-ovia-ink-60 mt-0.5">
                {t('onboardingProviders.dreamina.authorizeBeforePremium')}
                <strong>{t('onboardingProviders.dreamina.premiumMembership')}</strong>
                {t('onboardingProviders.dreamina.authorizeAfterPremium')}
              </div>
            </div>
          </div>
          <WorkbenchButton size="md" variant="default"
            type="button" onClick={() => window.open(flow.verificationUri, '_blank', 'noopener')}
            className="w-full"
          >
            {t('onboardingProviders.dreamina.openAuthorizePage')}<IconExternalLink />
          </WorkbenchButton>
          <div className="flex items-center gap-2">
            <div className="flex-1 text-caption text-ovia-ink-60">{t('onboardingProviders.dreamina.verificationCode')} <code className="text-ovia-ink font-mono">{flow.userCode.slice(0, 12)}…</code></div>
            <CopyButton text={flow.verificationUri} variant="ghost" label={t('onboardingProviders.dreamina.copyLink')}
              copiedLabel={t('onboardingProviders.dreamina.copied')} onCopyError={error => setError(String(error))} />
          </div>
          <div className="text-caption text-ovia-ink-40">{polling ? t('onboardingProviders.dreamina.waitingAuthorize') : t('onboardingProviders.dreamina.authorizePending')}</div>
          <WorkbenchButton size="xs" variant="ghost" type="button" onClick={() => { cancelPoll.current = true; setFlow(null) }} className="self-start hover:text-workbench-danger">{t('onboardingProviders.dreamina.cancel')}</WorkbenchButton>
        </>
      ) : status.loggedIn ? (
        /* 已登录。注意：user_credit 成功 ≠ 能生成（「not maestro vip」只在生成时才报），故这里**不承诺**
           能出片，始终诚实标门槛——避免给非会员账号误报「可以出片」（D4）。 */
        <>
          <InlineAlert tone="success">
            
            <div className="min-w-0">
              <div className="text-body-sm font-semibold text-ovia-ink">
                {t('onboardingProviders.dreamina.loggedInTitle')}
                {status.totalCredit != null ? <span className="text-ovia-ink-60 font-normal"> {t('onboardingProviders.dreamina.credits', { count: status.totalCredit })}</span> : null}
              </div>
              <div className="text-caption text-ovia-ink-60 mt-0.5">
                {t('onboardingProviders.dreamina.loggedInBeforePremium')}
                <strong>{t('onboardingProviders.dreamina.premiumMembership')}</strong>
                {t('onboardingProviders.dreamina.loggedInAfterPremium')}
              </div>
            </div>
          </InlineAlert>
          <WorkbenchButton size="xs" variant="ghost" type="button" onClick={handleLogout} disabled={busy} className="self-start hover:text-workbench-danger">{t('onboardingProviders.dreamina.logout')}</WorkbenchButton>
        </>
      ) : (
        /* 已装未登录 */
        <>
          <div className="text-caption text-ovia-ink-60 leading-relaxed">
            {t('onboardingProviders.dreamina.loginBeforeRequirement')}
            <strong>{t('onboardingProviders.dreamina.premiumRequirement')}</strong>
            {t('onboardingProviders.dreamina.loginAfterRequirement')}
          </div>
          <WorkbenchButton size="md" variant="primary"
            type="button" onClick={handleLogin} disabled={busy}
            className="w-full"
          >
            <IconQrcode />{busy ? t('onboardingProviders.dreamina.starting') : t('onboardingProviders.dreamina.login')}
          </WorkbenchButton>
        </>
      )}

      {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}
    </FoldableModelCard>
  )
}
