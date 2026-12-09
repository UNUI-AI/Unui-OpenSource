import { InlineAlert } from '../../design/feedback'
import React, { type JSX } from 'react'
import { IconAlertTriangle, IconCheck, IconChevronRight, IconPlayerStop } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import type { DesktopHttpCertificationRun } from '../../desktop/onboardingBridgeTypes'
import { IconActionButton, OviaLoadingMark } from '../../design'
import { cn } from '../../utils/cn'
import { AdapterVerificationScreen } from './AdapterVerificationScreen'
import { adapterRunProgress, isAdapterRunTerminal } from './adapterVerificationViewModel'
import { ModelSettingsPageHeader } from './ModelSettingsWorkspacePages'

function taskIcon(run: DesktopHttpCertificationRun): JSX.Element {
  if (!isAdapterRunTerminal(run.stage)) return <OviaLoadingMark size={16} />
  if (run.stage === 'completed') return <IconCheck size={16} stroke={1.8} aria-hidden="true" />
  return <IconAlertTriangle size={16} stroke={1.8} aria-hidden="true" />
}

export function AdapterTaskList({
  runs,
  onOpen,
  onCancel,
}: {
  runs: DesktopHttpCertificationRun[]
  onOpen: (run: DesktopHttpCertificationRun) => void
  onCancel: (run: DesktopHttpCertificationRun) => void
}): JSX.Element | null {
  const { t } = useTranslation()
  if (runs.length === 0) return null

  return (
    <section className="border-y border-ovia-line bg-ovia-ink-05 px-3 py-2" data-adapter-task-list>
      <div className="mb-1 px-1 text-micro font-semibold text-ovia-ink-40">
        {t('onboardingProviders.workspace.tasks')}
      </div>
      <div className="divide-y divide-ovia-line">
        {runs.map((run) => {
          const progress = adapterRunProgress(run)
          const terminal = isAdapterRunTerminal(run.stage)
          return (
            <div key={run.id} className="flex min-h-11 items-center gap-1">
              <button
                type="button"
                onClick={() => onOpen(run)}
                className="group flex min-w-0 flex-1 items-center gap-2 rounded-ovia-sm px-1 py-1.5 text-left hover:bg-ovia-paper"
                aria-label={t('onboardingProviders.workspace.openTask', { name: run.vendorName })}
              >
                <span
                  className={cn(
                    'grid size-7 shrink-0 place-items-center rounded-full',
                    terminal
                      ? run.stage === 'completed'
                        ? 'bg-workbench-success-soft text-workbench-success'
                        : run.stage === 'partial'
                          ? 'bg-[color-mix(in_oklch,var(--ovia-warning)_12%,var(--ovia-paper))] text-[color:var(--ovia-warning)]'
                          : 'bg-[var(--workbench-danger-soft)] text-workbench-danger'
                      : 'bg-ovia-accent-soft text-ovia-accent',
                  )}
                >
                  {taskIcon(run)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-caption font-semibold text-ovia-ink">{run.vendorName}</span>
                  <span className="block truncate text-micro text-ovia-ink-60">
                    {t(`onboardingProviders.adapterVerification.stage.${run.stage}`, { model: run.currentModelKey || '' })}
                    {' / '}
                    {t('onboardingProviders.adapterVerification.progress', { completed: progress.completed, total: progress.total })}
                  </span>
                </span>
                <IconChevronRight size={16} stroke={1.6} className="shrink-0 text-ovia-ink-30 group-hover:text-ovia-accent" aria-hidden="true" />
              </button>
              {!terminal ? (
                <IconActionButton
                  onClick={() => onCancel(run)}
                  className="size-11 shrink-0 text-ovia-ink-40 hover:bg-ovia-paper hover:text-workbench-danger sm:size-8"
                  aria-label={t('onboardingProviders.workspace.cancelTask', { name: run.vendorName })}
                  title={t('onboardingProviders.workspace.cancelTask', { name: run.vendorName })}
                  icon={<IconPlayerStop size={16} stroke={1.8} aria-hidden="true" />}
                />
              ) : null}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function AdapterTaskWorkspace({
  run,
  onBack,
  onDone,
  onCancel,
  onRetry,
  onSelfConnect,
  onRecoverConnection,
}: {
  run?: DesktopHttpCertificationRun
  onBack: () => void
  /** 底部「完成 / 后台运行」：任务成功后带人去模型落脚的那条连接（finishAdapterRunNavigation）；页头返回仍是退一层。 */
  onDone: () => void
  onCancel: () => void
  onRetry: (modelKey?: string) => void
  onSelfConnect: (modelKey: string) => void
  onRecoverConnection: (target: 'baseUrl' | 'apiKey') => void
}): JSX.Element {
  const { t } = useTranslation()
  return (
    <div className="flex h-full min-h-0 flex-col" data-model-settings-page="verification" data-adapter-run-id={run?.id}>
      <ModelSettingsPageHeader
        title={run?.vendorName || t('onboardingProviders.workspace.taskMissingTitle')}
        subtitle={run ? t('onboardingProviders.workspace.taskSubtitle') : undefined}
        backLabel={t('common.back')}
        onBack={onBack}
      />
      <div className="mx-auto w-full max-w-[760px] flex-1 overflow-y-auto p-5">
        {run ? (
          <AdapterVerificationScreen
            run={run}
            onClose={onDone}
            onCancel={onCancel}
            onRetry={onRetry}
            onSelfConnect={(modelKey) => onSelfConnect(modelKey)}
            onRecoverConnection={onRecoverConnection}
          />
        ) : (
          <InlineAlert tone="warning">
            {t('onboardingProviders.workspace.taskMissing')}
          </InlineAlert>
        )}
      </div>
    </div>
  )
}
