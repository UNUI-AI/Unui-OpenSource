import { panelStyles } from '../../../../../../design/layoutStyles'
import { DesignBadge } from '../../../../../../design/status'
import { OviaLoadingMark } from '../../../../../../design/identity'
import { DesignSearchInput, WorkbenchIconButton } from '../../../../../../design'
/**
 * [INPUT]: 依赖 react、react-i18next、../../../../../../design（DesignModal / WorkbenchButton）、../../../../../../vendor/tablerIcons、../../../../../../utils/cn、
 * [INPUT]: ?? react?react-i18next?../../../../../../design?DesignModal / WorkbenchButton??../../../../../../vendor/tablerIcons?../../../../../../utils/cn?
 *          ../../model/actionLibrary?ACTION_LIBRARY / ActionLibraryEntry / ActionKind / resolveActionAlias??./../scene/character/poseClipLibrary ? poseClipInfo?./ActionPreview
 * [OUTPUT]: ???? ActionSelectModal??? title / confirmLabel / initialId?????????????????X?????????????? ?????????...?+ ??????? / ?? / ????? (??)????????/ ?????????????????????????
 *           右 「动作实时预览」+ 动画 / 静态 徽标 + 重置视角 + 3D 预览 + 「当前动作 X」；底部 提示 + 「添加「X」片段」
 * [POS]: director/panels/dialogs 的动作库弹窗：初选 = walking 别名（走路）；循环 / 单次 / 单帧按动作库条目的 kind（UAL 元数据推出，不等加载完）。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { DesignModal, WorkbenchButton } from '../../../../../../design'
import { IconMoodConfuzed, IconRefresh, IconRun, IconUser, IconX } from '../../../../../../vendor/tablerIcons'
import { cn } from '../../../../../../utils/cn'
import { ACTION_LIBRARY, resolveActionAlias, type ActionKind, type ActionLibraryEntry } from '../../model/actionLibrary'
import { ActionPreview } from './ActionPreview'

const INITIAL_ACTION = resolveActionAlias('walking')?.id ?? ACTION_LIBRARY[1]?.id ?? ACTION_LIBRARY[0].id
const KIND_LABEL_KEY: Record<ActionKind, string> = { loop: 'director.action.kindLoop', once: 'director.action.kindOnce', pose: 'director.action.kindStatic' }
const KIND_BADGE_KEY: Record<ActionKind, string> = { loop: 'director.action.previewAnimated', once: 'director.action.previewOnce', pose: 'director.action.previewStatic' }

export function ActionSelectModal({ open, onClose, onPick, title, confirmLabel, initialId }: { open: boolean; onClose: () => void; onPick: (entry: ActionLibraryEntry) => void; title?: string; confirmLabel?: (name: string) => string; initialId?: string }): JSX.Element {
  const { t } = useTranslation()
  const [query, setQuery] = React.useState('')
  const [selectedId, setSelectedId] = React.useState<string>(initialId ?? INITIAL_ACTION)
  const [ready, setReady] = React.useState(false)
  const [resetSignal, setResetSignal] = React.useState(0)
  const onReady = React.useCallback(() => setReady(true), [])

  const entries = React.useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return ACTION_LIBRARY
    return ACTION_LIBRARY.filter((entry) => entry.id.toLowerCase().includes(needle) || String(t(`director.action.library.${entry.id}`)).toLowerCase().includes(needle))
  }, [query, t])
  const selected = ACTION_LIBRARY.find((entry) => entry.id === selectedId) ?? null
  const pick = (entry: ActionLibraryEntry) => {
    onPick(entry)
    onClose()
  }

  return (
    <DesignModal opened={open} onClose={onClose} title={title ?? t('director.action.modalTitle')} size="xl" centered>
      <div className="flex h-[440px] gap-3">
        {/* 左：搜索 + 列表 */}
        <div className="flex w-[300px] shrink-0 flex-col gap-2">
          <DesignSearchInput size="xs" className="w-full" value={query} onChange={setQuery}
          placeholder={t('director.action.search')}
            trailing={query ? <WorkbenchIconButton size="sm" label={t('director.fields.reset')} icon={<IconX />} onClick={() => setQuery('')} /> : null} />
          <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-auto p-0.5" role="listbox" aria-label={t('director.action.modalTitle')}>
            {entries.map((entry) => {
              const active = selectedId === entry.id
              const loop = entry.kind === 'loop'
              const label = t(`director.action.library.${entry.id}`)
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  title={t('director.action.hintDoubleClick')}
                  className={cn(
                    'group flex items-center justify-between rounded-ovia border px-3 py-2 text-left transition-colors',
                    active ? 'border-ovia-ink-40 bg-ovia-ink-10 text-ovia-ink' : 'border-ovia-line-soft bg-ovia-ink-05 text-ovia-ink-80 hover:bg-ovia-ink-10 hover:text-ovia-ink',
                  )}
                  onClick={() => setSelectedId(entry.id)}
                  onDoubleClick={() => pick(entry)}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-ovia-sm', active ? 'bg-ovia-ink/10 text-ovia-ink' : 'bg-ovia-ink-05 text-ovia-ink-40 group-hover:text-ovia-ink')}>
                      {loop ? <IconRun size={14} stroke={2} /> : <IconUser size={14} stroke={2} />}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-body-sm font-medium">{label}</span>
                      <span className="text-micro text-ovia-ink-40">{t(KIND_LABEL_KEY[entry.kind])}</span>
                    </span>
                  </span>
                  {active ? <span className="size-2 shrink-0 rounded-full bg-ovia-ink" aria-hidden /> : null}
                </button>
              )
            })}
            {entries.length === 0 ? (
              <div className="flex flex-col items-center gap-1 py-8 text-caption text-ovia-ink-40">
                <IconMoodConfuzed size={24} stroke={1} />
                <span>{t('director.action.notFound')}</span>
              </div>
            ) : null}
          </div>
        </div>
        {/* 右：实时预览 */}
        <div className={panelStyles.descriptionColumn}>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-caption font-medium text-ovia-ink-80">
              {t('director.action.previewTitle')}
              {selected ? (
                <DesignBadge size="xs" className="font-ovia-mono">{t(KIND_BADGE_KEY[selected.kind])}</DesignBadge>
              ) : null}
            </span>
            <WorkbenchButton size="xs" variant="ghost" type="button" className="text-micro" title={t('director.action.previewResetHint')} onClick={() => setResetSignal((value) => value + 1)}>
              <IconRefresh />
              {t('director.action.previewReset')}
            </WorkbenchButton>
          </div>
          <div className="relative min-h-0 flex-1 overflow-hidden rounded-ovia bg-ovia-ink">
            {open && selected ? <ActionPreview actionId={selected.id} resetSignal={resetSignal} onReady={onReady} /> : null}
            {!ready ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-caption text-ovia-paper/70">
                <OviaLoadingMark size={16} decorative />
                {t('director.action.previewLoading')}
              </div>
            ) : null}
          </div>
          {selected ? (
            <div className="flex items-center justify-between rounded-ovia-sm bg-ovia-ink-05 px-2 py-1 text-caption">
              <span className="text-ovia-ink-40">{t('director.action.previewCurrent')}</span>
              <span className="font-medium text-ovia-ink">{t(`director.action.library.${selected.id}`)}</span>
            </div>
          ) : null}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-ovia-line-soft pt-2">
        <span className="text-micro text-ovia-ink-40">{t('director.action.hintDoubleClick')}</span>
        <WorkbenchButton size="sm" variant="primary" disabled={!selected} onClick={() => selected && pick(selected)}>
          {confirmLabel
            ? confirmLabel(selected ? t(`director.action.library.${selected.id}`) : '')
            : t('director.action.addNamed', { name: selected ? t(`director.action.library.${selected.id}`) : t('director.timeline.family.action') })}
        </WorkbenchButton>
      </div>
    </DesignModal>
  )
}
