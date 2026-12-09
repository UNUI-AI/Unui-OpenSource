import { DesignBadge } from '../../design/status'
import { WorkbenchIconButton, WorkbenchButton } from '../../design/actions'
import { DesignSearchInput } from '../../design'
/**
 * 中转站/自定义模型的「就地内嵌编辑」：搜索 + 全选/全不选 + 按 kind 分组 + 逐模型勾选启停 + 计数 + 删除（单个/批量）。
 * 用户拍板（2026-07-04「就地内嵌」）。中转站一拉几十上百个模型，此前只能逐个 × 删（不可逆、要重拉）；
 * 这里让每个模型可勾选启用/停用（可逆，enabled:false 天然从生成下拉/runtime 消失），垃圾桶仍是彻底删除。
 * 批量删除（2026-07-15 用户群反馈：462 个自定义模型只能逐个删=鸡肋）：进「选择删除」模式勾多行一次删；
 * 配合搜索可精准删某一类（搜 flux → 全选 → 删除选中）。数据结构零改动——enabled 字段与生成侧过滤都现成。
 */
import React, { type JSX } from 'react'
import { isLegacyCatalogMeta } from '../../config/modelIdentity'
import { useTranslation } from 'react-i18next'
import { IconTrash, IconCheck, IconCode, IconEye, IconEyeOff } from '@tabler/icons-react'
import { cn } from '../../utils/cn'
import { OviaSelect } from '../../design'
import type { ChipModel } from './ModelChipGroups'
import { groupModelsByKind, isKnownModelChipKind, MODEL_CHIP_KINDS } from './modelChipGrouping'
import { bulkToggleTargets, enabledCount, filterModelsByQuery, modelRowKey, selectedModelRows } from './modelEnableEditing'
import { translateModelDisplayText } from '../../i18n/modelDisplayText'
import { isAdapterModelLocked } from './adapterVerificationViewModel'

type ModelEnableEditorProps = {
  models: ChipModel[]
  /** 批量翻转启用态（单个=1 行；批量=多行）。由父层逐行 upsert 后一次 refresh。 */
  onToggle: (rows: ChipModel[], enabled: boolean) => void
  /** 彻底删除（不可逆，需重拉）。单删=1 行；批删=多行。父层弹一次确认框后一次删 + 一次 refresh。 */
  onDelete: (rows: ChipModel[]) => void
  /** 传入则每行显示「自定义调用」动作（仅中转/自定义家用；已设脚本=图标点亮+角标）。 */
  onCustomCall?: (row: ChipModel) => void
  /**
   * 传入则可改类型的行上出现类型选择器（改 kind + 重建调用通道，父层包 IPC）。
   * 为什么这个控件必须**常驻可见**而不是收进 hover/二级：接入时的类型是猜的、必然有猜错的，
   * 而猜错之后模型不是报错、是**从对应下拉里消失**——用户永远不会想到「去某个二级菜单改类型」。
   * 把它摆在行上，「这条被登记成什么」和「原来能改」才同时可见（这正是此前唯一缺失的信息）。
   */
  onRetype?: (row: ChipModel, kind: string) => void
  /** 连接详情页使用：点击模型名进入同一右侧区域的模型详情。 */
  onOpenModel?: (row: ChipModel) => void
}



export function ModelEnableEditor({ models, onToggle, onDelete, onCustomCall, onRetype, onOpenModel }: ModelEnableEditorProps): JSX.Element {
  const { t } = useTranslation()
  const [more, setMore] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [selectMode, setSelectMode] = React.useState(false)
  const [selected, setSelected] = React.useState<Set<string>>(() => new Set())
  const visible = React.useMemo(() => filterModelsByQuery(models, query).filter((model) => more || query.trim() || model.unlisted || !isLegacyCatalogMeta(model.meta)), [models, query, more])
  const groups = React.useMemo(() => groupModelsByKind(visible), [visible])
  const enabledTotal = enabledCount(models)
  const selectedRows = React.useMemo(() => selectedModelRows(models, selected), [models, selected])

  const bulk = React.useCallback((enable: boolean) => {
    const targets = bulkToggleTargets(visible, enable).filter(model => !isAdapterModelLocked(model))
    if (targets.length > 0) onToggle(targets, enable)
  }, [visible, onToggle])

  const exitSelect = React.useCallback(() => {
    setSelectMode(false)
    setSelected(new Set())
  }, [])

  const toggleSelect = React.useCallback((key: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  // 选择模式的「全选」= 选中当前可见（搜索过滤后）全部；已全选时再点 = 全不选。配合搜索 = 精准删某一类。
  const allVisibleSelected = visible.length > 0 && visible.every((m) => selected.has(modelRowKey(m)))
  const toggleSelectAllVisible = React.useCallback(() => {
    setSelected((prev) => {
      const keys = visible.map(modelRowKey)
      const everyOn = keys.length > 0 && keys.every((k) => prev.has(k))
      const next = new Set(prev)
      keys.forEach((k) => (everyOn ? next.delete(k) : next.add(k)))
      return next
    })
  }, [visible])

  const handleDeleteSelected = React.useCallback(() => {
    if (selectedRows.length === 0) return
    // 父层弹确认；确认后一次删 + refresh，models 收缩，selected 里的陈旧键被 selectedModelRows 自动忽略。
    onDelete(selectedRows)
    exitSelect()
  }, [selectedRows, onDelete, exitSelect])

  return (
    <div className="flex flex-col gap-2.5">
      {/* 搜索 */}
      <DesignSearchInput size="xs" className="w-full" value={query} onChange={setQuery}
          placeholder={t('onboardingProviders.modelControls.searchPlaceholder')} ariaLabel={t('onboardingProviders.modelControls.searchAria')} />

      {/* 工具条：普通=全选/全不选/批量删除 + 计数；选择模式=全选可见/取消 + 已选N/删除选中 */}
      <div className="flex items-center justify-between gap-2">
        {selectMode ? (
          <>
            <div className="flex gap-1.5">
              <WorkbenchButton size="xs" variant="default" type="button" onClick={toggleSelectAllVisible}>
                {allVisibleSelected ? t('onboardingProviders.modelControls.selectNone') : t('onboardingProviders.modelControls.selectAll')}
              </WorkbenchButton>
              <WorkbenchButton size="xs" variant="default" type="button" onClick={exitSelect}>
                {t('common.cancel')}
              </WorkbenchButton>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-micro text-ovia-ink-40">{t('onboardingProviders.modelControls.selectedCount', { count: selectedRows.length })}</span>
              <WorkbenchButton size="xs" variant="danger"
                type="button"
                disabled={selectedRows.length === 0}
                onClick={handleDeleteSelected}

              >
                <IconTrash />{t('onboardingProviders.modelControls.deleteSelected')}
              </WorkbenchButton>
            </div>
          </>
        ) : (
          <>
            <div className="flex gap-1.5">
              {/* 这两个动作改的是可见性，不是「选中」——沿用「全选/全不选」正是三套词混用的来源。 */}
              <WorkbenchButton size="xs" variant="default" type="button" onClick={() => bulk(true)}>
                {t('onboardingProviders.modelControls.showAll')}
              </WorkbenchButton>
              <WorkbenchButton size="xs" variant="default" type="button" onClick={() => bulk(false)}>
                {t('onboardingProviders.modelControls.hideAll')}
              </WorkbenchButton>
              {models.length > 0 ? (
                <WorkbenchButton size="xs" variant="default"
                  type="button"
                  onClick={() => setSelectMode(true)}

                >
                  <IconTrash />{t('onboardingProviders.modelControls.bulkDelete')}
                </WorkbenchButton>
              ) : null}
            </div>
            <span className="text-micro text-ovia-ink-40">{t('onboardingProviders.modelControls.visibleCount', { enabled: enabledTotal, total: models.length })}</span>
          </>
        )}
      </div>

      {!more && !query.trim() && models.some((model) => !model.unlisted && isLegacyCatalogMeta(model.meta)) ? <WorkbenchButton size="xs" variant="ghost" type="button" onClick={() => setMore(true)} className="self-start">{t('onboardingProviders.modelControls.more')}</WorkbenchButton> : null}
      {/* 分组列表 */}
      {groups.length === 0 ? (
        <div className="text-caption text-ovia-ink-40 text-center py-5">{t('onboardingProviders.modelControls.noMatchQuery', { query })}</div>
      ) : (
        <div className="flex flex-col max-h-[300px] overflow-y-auto -mx-1 px-1">
          {groups.map((g) => (
            <div key={g.kind}>
              <div className="text-micro font-semibold text-ovia-ink-60 mt-2 mb-1 px-1">
                {isKnownModelChipKind(g.kind) ? t(`onboardingProviders.modelControls.kind.${g.kind}` as 'onboardingProviders.modelControls.kind.text') : g.kind}{' '}
                <span className="font-normal text-ovia-ink-40">{enabledCount(g.models)}/{g.models.length}</span>
              </div>
              {g.models.map((m) => {
                const key = modelRowKey(m)
                const adapterLocked = isAdapterModelLocked(m)
                if (selectMode) {
                  const isSelected = selected.has(key)
                  return (
                    <button
                      key={`${m.vendorKey}-${m.modelKey}`}
                      type="button"
                      role="checkbox"
                      aria-checked={isSelected}
                      aria-label={t(isSelected ? 'onboardingProviders.modelControls.deselectModelAria' : 'onboardingProviders.modelControls.selectModelAria', { name: m.labelZh })}
                      onClick={() => toggleSelect(key)}
                      className={cn(
                        'w-full flex items-center gap-2.5 px-2 py-1.5 rounded-ovia-sm text-left hover:bg-ovia-ink-05',
                        m.enabled ? '' : 'opacity-55',
                      )}
                    >
                      <span
                        className={cn(
                          'w-[18px] h-[18px] rounded-ovia-sm shrink-0 grid place-items-center border',
                          isSelected
                            ? 'bg-workbench-danger border-workbench-danger text-ovia-paper'
                            : 'bg-ovia-paper border-ovia-ink-20 text-transparent',
                        )}
                      >
                        <IconCheck size={12} stroke={2.4} />
                      </span>
                      <span className={cn('flex-1 min-w-0 text-body-sm truncate', m.enabled ? 'text-ovia-ink' : 'text-ovia-ink-60')}>
                        {translateModelDisplayText(m.labelZh)}
                      </span>
                    </button>
                  )
                }
                return (
                  <div
                    key={`${m.vendorKey}-${m.modelKey}`}
                    className={cn(
                      'group flex items-center gap-2.5 px-2 py-1.5 rounded-ovia-sm hover:bg-ovia-ink-05',
                      m.enabled ? '' : 'opacity-55',
                    )}
                  >
                    {/*
                      眼睛，不是打勾方块（2026-09-11）。旧控件是 18×18 的 role="checkbox"，
                      而**同一个组件在 selectMode 下用一模一样的方块表示「选中它，准备删除」**，
                      两者只差一个颜色；同屏还并排放着「全选 / 全不选 / 批量删除」。用户看到勾选框
                      只会读成「这是多选」，不会读成「这一格决定它在不在画布模型框里」——群反馈
                      「减少模型怎么操作」的根因不是功能缺失，是这个控件在说另一件事。
                      眼睛是本仓既有的可见性成语（TrackList / SceneObjectsTab / 白板图层都用它）。
                    */}
                    <WorkbenchIconButton size="xs" label={t(m.enabled ? 'onboardingProviders.modelControls.hideModelAria' : 'onboardingProviders.modelControls.showModelAria', { name: m.labelZh })} icon={m.enabled ? <IconEye /> : <IconEyeOff />}
                      type="button"
                      aria-pressed={!m.enabled}
                      disabled={adapterLocked}
                      title={t(m.enabled ? 'onboardingProviders.modelControls.hideModelTitle' : 'onboardingProviders.modelControls.showModelTitle')}

                      onClick={() => onToggle([m], !m.enabled)}
                      className={cn("shrink-0", !m.enabled && "text-workbench-muted")}
                    />
                    <button
                      type="button"
                      disabled={!onOpenModel && adapterLocked}
                      onClick={() => {
                        if (onOpenModel) onOpenModel(m)
                        else onToggle([m], !m.enabled)
                      }}
                      className={cn(
                        'flex-1 min-w-0 text-left text-body-sm truncate',
                        !onOpenModel && adapterLocked ? 'cursor-not-allowed text-ovia-ink-40' : m.enabled ? 'text-ovia-ink' : 'text-ovia-ink-60',
                      )}
                    >
                      {translateModelDisplayText(m.labelZh)}
                    </button>
                    {m.unlisted ? <span className="text-micro text-ovia-ink-60">{t('onboardingProviders.modelControls.unlisted')}</span> : null}
                    {m.customCallDraft ? (
                      <DesignBadge size="xs" className="shrink-0">
                        {t('onboardingProviders.customCall.directDraft.badge')}
                      </DesignBadge>
                    ) : null}
                    {onRetype && m.canRetype ? (
                      <OviaSelect
                        value={m.kind}
                        options={MODEL_CHIP_KINDS.map((k) => ({
                          value: k,
                          label: t(`onboardingProviders.modelControls.kind.${k}` as 'onboardingProviders.modelControls.kind.text'),
                        }))}
                        onChange={(next) => { if (next !== m.kind) onRetype(m, next) }}
                        ariaLabel={t('onboardingProviders.modelControls.retypeAria', { name: m.labelZh })}
                        title={t('onboardingProviders.modelControls.retypeTitle')}
                        size="xs"
                        className="shrink-0"
                      />
                    ) : null}
                    {onCustomCall ? (
                      <button
                        type="button"
                        aria-label={t(
                          m.customCallDraft
                            ? 'onboardingProviders.customCall.directDraft.rowAria'
                            : m.hasCustomCall
                            ? 'onboardingProviders.customCall.rowSetAria'
                            : 'onboardingProviders.customCall.rowAria',
                          { name: m.labelZh },
                        )}
                        title={t(m.customCallDraft
                          ? 'onboardingProviders.customCall.directDraft.rowTitle'
                          : m.hasCustomCall
                            ? 'onboardingProviders.customCall.rowSetTitle'
                            : 'onboardingProviders.customCall.rowTitle')}
                        onClick={() => onCustomCall(m)}
                        className={cn(
                          'rounded-full relative shrink-0 p-1',
                          m.hasCustomCall ? 'text-ovia-accent' : 'text-ovia-ink-30 hover:text-ovia-ink-60',
                        )}
                      >
                        <IconCode size={13} stroke={1.8} />
                        {m.hasCustomCall ? (
                          <span className="absolute right-[1px] top-[1px] size-[6px] rounded-full bg-ovia-accent" />
                        ) : null}
                      </button>
                    ) : null}
                    <WorkbenchButton size="xs" variant="ghost"
                      type="button"
                      aria-label={t('onboardingProviders.modelControls.deleteModelAria', { name: m.labelZh })}
                      title={t('onboardingProviders.modelControls.deleteModelTitle')}
                      onClick={() => onDelete([m])}
                      className="shrink-0 p-1 hover:text-workbench-danger"
                    >
                      {m.unlisted ? t('common.delete') : <IconTrash />}
                    </WorkbenchButton>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
