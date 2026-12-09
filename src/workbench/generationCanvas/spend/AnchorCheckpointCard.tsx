import { DesignBadge } from '../../../design/status'
import { IconZoomIn } from '@tabler/icons-react'
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'

import { OviaLoadingMark, WorkbenchButton } from '../../../design'
import { cn } from '../../../utils/cn'
import type { AnchorCheckpointCardModel } from './anchorCheckpointView'

// P4 §3.2 形象确认卡 body + 固定 footer（anchor_checkpoint 门·免费质量门）——与花钱确认卡同一条对话框轨道
// （SpendConfirmDialog 家族，P1 一功能一个家）。视觉语言 + 「内容区滚动、footer 恒在」布局沿用 MultiShotCardBody：
// 交出两块（内容 = 定妆照 2 列网格 + 两句承诺；决定栏 = 先不拍 / 开拍或重拍），由 SpendConfirmDialog 放进弹窗外壳：
// 内容在中间那块滚，决定栏在外壳的决定栏插槽里不滚（设计系统 §3.5）。术语零内部词（「锚/检查点/冻结/封存/物化/合同」不上卡，措辞全走 i18n）。
//
// 语义映射到 #156 真实 API（在 useProductionStatus 接线）：
//   开拍 = decide approved → service 钩子自动续踢镜批；先不拍 = 不 decide、门保持 waiting、可从任务中心重开；
//   重拍选中 = decide rejected + 对选中 shotId 走 S6 返工链（reworkShot），新 attempt 完成后门重新武装、卡再弹。

type Props = {
  model: AnchorCheckpointCardModel
  /** 「开拍」= 批准。resolve(true)。 */
  onApprove: () => void
  /** 「先不拍」= 不表态。resolve(false)、门保持 waiting。 */
  onDefer: () => void
  /** 「重拍选中的」= 回传选中 shotId（view 层 decide rejected + reworkShot）。不确认。 */
  onRework: (shotIds: string[]) => void
  /** 宿主怎么摆这两块：内容进弹窗中间那块，决定栏进弹窗的决定栏插槽。两块共用卡里的选中状态，所以由卡交出、宿主摆。 */
  layout: (parts: { content: JSX.Element; footer: JSX.Element }) => JSX.Element
}

export function AnchorCheckpointCard({ model, onApprove, onDefer, onRework, layout }: Props): JSX.Element {
  const { t } = useTranslation()
  const [selected, setSelected] = React.useState<Set<string>>(() => new Set())
  const [zoomUrl, setZoomUrl] = React.useState<string | null>(null)

  const toggle = React.useCallback((shotId: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(shotId)) next.delete(shotId)
      else next.add(shotId)
      return next
    })
  }, [])

  const reworkMode = selected.size > 0
  // 说明行只在真有已知金额时才提金额；价格未知（今天的常态）就只说「都是你已经确认过的」，不出现预算两个字。
  const note = t('generationCommon.production.checkpoint.note', { count: model.shotCount })

  const content = (
    <>
      {/* 内容区：副标题 + 定妆照 2 列网格 + 两句承诺。滚动归弹窗外壳中间那块。
          data-anchor-checkpoint-card 标在这里——它涵盖卡的可见主体，供走查/消费方定位。 */}
      <div data-anchor-checkpoint-card>
        <p className={cn('m-0 mb-3 text-body-sm leading-relaxed text-ovia-ink-80')} data-anchor-checkpoint-subtitle>
          {/* 复用形象不进门、不花钱；有复用时副标题把它们单列，避免和本批新拍混淆。 */}
          {t(
            model.reusedCount > 0
              ? 'generationCommon.production.checkpoint.subtitleWithReuse'
              : 'generationCommon.production.checkpoint.subtitle',
            { count: model.anchors.length, fresh: model.freshCount, reused: model.reusedCount },
          )}
        </p>

        <div className={cn('grid grid-cols-2 gap-2.5')} data-anchor-checkpoint-grid>
          {model.anchors.map((anchor) => {
            const isSelected = selected.has(anchor.shotId)
            const displayName = anchor.name || t('generationCommon.production.checkpoint.unnamed')
            return (
              <div
                key={anchor.shotId}
                data-anchor-entry={anchor.shotId}
                data-anchor-selected={isSelected ? 'true' : 'false'}
                className={cn(
                  'flex flex-col overflow-hidden rounded-ovia border bg-ovia-bg',
                  isSelected ? 'border-ovia-ink' : 'border-ovia-line',
                )}
              >
                <button
                  type="button"
                  data-anchor-thumb
                  disabled={!anchor.thumbnailUrl}
                  onClick={() => anchor.thumbnailUrl && setZoomUrl(anchor.thumbnailUrl)}
                  aria-label={t('generationCommon.production.checkpoint.viewLarge', { name: displayName })}
                  className={cn('group relative block aspect-[4/3] w-full', anchor.thumbnailUrl ? 'cursor-zoom-in' : 'cursor-default')}
                >
                  {anchor.thumbnailUrl ? (
                    <>
                      <img
                        src={anchor.thumbnailUrl}
                        alt={t('generationCommon.production.checkpoint.stillAlt', { name: displayName })}
                        className={cn('h-full w-full object-cover')}
                      />
                      <span
                        className={cn(
                          'absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full opacity-0 transition-opacity',
                          'bg-ovia-overlay-chip text-ovia-media-ink group-hover:opacity-100',
                        )}
                        aria-hidden
                      >
                        <IconZoomIn size={13} stroke={1.8} />
                      </span>
                    </>
                  ) : (
                    // 缩略图还没落地（罕见：确认卡弹出时锚 artifact 应已 ready）→ 占位斜条纹 + 转标，不伪造图。
                    <span
                      className={cn('grid h-full w-full place-items-center bg-[repeating-linear-gradient(45deg,var(--ovia-ink-05)_0_10px,var(--ovia-ink-10)_10px_20px)]')}
                      aria-hidden
                    >
                      <OviaLoadingMark size={16} />
                    </span>
                  )}
                </button>

                <div className={cn('flex flex-wrap items-center gap-1.5 px-2.5 py-2')}>
                  <span className={cn('min-w-0 truncate text-body-sm font-semibold text-ovia-ink')} data-anchor-name>
                    {anchor.roleLabel ? <span className={cn('font-medium text-ovia-ink-60')}>{anchor.roleLabel} · </span> : null}
                    {displayName}
                  </span>
                  <DesignBadge
                    data-anchor-badge={anchor.reused ? 'reuse' : 'new'}
                    tone={anchor.reused ? 'neutral' : 'info'}
                    className="shrink-0"
                  >
                    {t(anchor.reused ? 'generationCommon.production.checkpoint.badgeReuse' : 'generationCommon.production.checkpoint.badgeNew')}
                  </DesignBadge>
                  {anchor.canRework ? (
                    <WorkbenchButton size="xs" variant="default"
                      type="button"
                      data-anchor-rework={anchor.shotId}
                      onClick={() => toggle(anchor.shotId)}
                      className={cn("ml-auto shrink-0 py-1 text-micro", isSelected
                          ? 'border-ovia-ink-40 text-ovia-accent'
                          : 'border-dashed border-ovia-line text-ovia-ink-60 hover:border-ovia-ink-30 hover:text-ovia-accent')}
                    >
                      {t('generationCommon.production.checkpoint.reworkThis')}
                    </WorkbenchButton>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>

        {/* 说明行：确认已选镜头，重拍动作保持按镜头处理。零内部词。 */}
        <p className={cn('m-0 mt-4 text-caption leading-relaxed text-ovia-ink-60')} data-anchor-checkpoint-note>
          {note}
        </p>
      </div>

      {/* 看大图浮层（点缩略图放大；点任意处收起）。复用 scrim token。 */}
      {zoomUrl ? (
        <div
          data-anchor-checkpoint-zoom
          // 看大图浮层：从卡内点开，z 必须高过对话框本身（z-[4300]）才盖得住。
          className={cn('fixed inset-0 z-[4400] grid place-items-center bg-ovia-scrim p-8')}
          onPointerDown={() => setZoomUrl(null)}
        >
          <img
            src={zoomUrl}
            alt={t('generationCommon.production.checkpoint.stillLargeAlt')}
            className={cn('max-h-full max-w-full rounded-ovia-lg object-contain shadow-ovia-lg')}
          />
        </div>
      ) : null}
    </>
  )

  // 决定栏（不随网格滚）：右=先不拍 + 开拍/重拍。检查点永不自动放行，所以左边没有脚注要摆。
  const footer = (
    <div className={cn('flex items-center justify-end gap-2.5 border-t border-ovia-line pt-3')} data-anchor-checkpoint-footer>
      <WorkbenchButton className={cn('h-8 px-4 cursor-pointer')} onClick={onDefer} data-anchor-checkpoint-defer>
        {t('generationCommon.production.checkpoint.defer')}
      </WorkbenchButton>
      <WorkbenchButton
        data-anchor-checkpoint-primary
        data-anchor-checkpoint-mode={reworkMode ? 'rework' : 'approve'}
        className={cn('h-8 px-4 cursor-pointer bg-ovia-ink text-ovia-paper border-ovia-ink hover:bg-ovia-accent hover:text-ovia-paper')}
        onClick={() => (reworkMode ? onRework([...selected]) : onApprove())}
      >
        {reworkMode
          ? t('generationCommon.production.checkpoint.reworkSelected')
          : t('generationCommon.production.checkpoint.approve', { count: model.shotCount })}
      </WorkbenchButton>
    </div>
  )

  return layout({ content, footer })
}
