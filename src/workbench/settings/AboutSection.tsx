import { DividedList } from '../../design/surface'
import type { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { IconChevronDown, IconExternalLink } from '@tabler/icons-react'
import { version as buildVersion } from '../../../package.json'
import agplLicense from '../../../LICENSE?raw'
import mitLicense from '../../../harness/source/LICENSE?raw'
import { OviaBrand } from '../../design'
import { useUpdater } from '../../ui/app-shell/useUpdater'
import { SettingsGroup, SettingsPageHeader } from '../../design/settings'

const projects = [
  { name: 'Nomi', url: 'https://github.com/aqm857886159/Nomi', license: 'AGPL-3.0-only', text: agplLicense },
  { name: 'DeepSeek Harness', url: 'https://github.com/deepseek-ai/deepseek-harness', license: 'MIT', text: mitLicense, copyright: 'Copyright © 2026 DeepSeek' },
]

function OpenSourceNotice() {
  const { t } = useTranslation()
  return <details className="group/source">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-body-sm font-medium hover:bg-ovia-ink-05">
      {t('settings.about.attribution')}
      <IconChevronDown size={16} aria-hidden className="text-ovia-ink-60 group-open/source:rotate-180" />
    </summary>
    <div className="space-y-3 px-4 pb-4 text-body-sm leading-relaxed">
      <p>{t('settings.about.sourceIntro')}</p>
      <DividedList as="ul" framed={false} className="m-0 border-y border-ovia-line-soft p-0">
        {projects.map(project => <li key={project.name} className="space-y-1 py-3">
          <a href={project.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold underline decoration-ovia-line underline-offset-4 hover:decoration-current">
            {project.name}<IconExternalLink size={13} aria-hidden />
          </a>
          {project.copyright && <p className="text-caption text-ovia-ink-60">{project.copyright}</p>}
          <details>
            <summary className="w-fit cursor-pointer text-caption text-ovia-ink-80">{t('settings.about.license', { license: project.license })}</summary>
            <pre lang="en" className="my-2 whitespace-pre-wrap break-words rounded-ovia-sm bg-ovia-bg p-3 text-caption leading-relaxed">{project.text}</pre>
          </details>
        </li>)}
      </DividedList>
      <p>{t('settings.about.modifications')}</p>
      <p>{t('settings.about.originalNotices')}</p>
      <p>{t('settings.about.distribution')}</p>
      <p>{t('settings.about.independence')}</p>
      <p className="text-caption text-ovia-ink-60">{t('settings.about.sourcePending')}</p>
    </div>
  </details>
}

export function AboutSection({ requestClose }: { requestClose: () => Promise<boolean> }): JSX.Element {
  const { t } = useTranslation()
  const update = useUpdater()
  return (
    <div className="flex h-full min-h-0 flex-col">
      <SettingsPageHeader title={t('settings.tab.about')} />
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <div className="mx-auto w-full max-w-lg space-y-5">
          <div className="flex flex-col items-center py-4 text-center">
            <OviaBrand markSize={46} />
            <p className="mt-3 text-body-sm font-medium tabular-nums">{t('settings.about.version', { version: update.appInfo?.version ?? buildVersion })}</p>
            <p className="mt-1 text-caption text-ovia-ink-60">{t('settings.about.description')}</p>
          </div>

          <SettingsGroup><OpenSourceNotice /></SettingsGroup>
        </div>
      </div>
    </div>
  )
}
