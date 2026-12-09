import React from 'react'
import { IconPhoto, IconClock, IconMessageCircle, IconMovie, IconPlug, IconMessage, IconStack2 } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { cn } from '../../utils/cn'

export type LibraryTab = 'projects' | 'skills' | 'prompts'
export type WorkspaceDestination = LibraryTab | 'images' | `panel:${string}`

const groups = [
  { title: 'workspace', items: [
    { id: 'panel:conversation', label: 'chat', icon: IconMessageCircle },
    { id: 'projects', label: 'tabProjects', icon: IconMovie },
    { id: 'panel:schedules', label: 'automations', icon: IconClock },
  ] },
  { title: 'resources', items: [
    { id: 'skills', label: 'tabSkills', icon: IconStack2 },
    { id: 'prompts', label: 'tabPrompts', icon: IconMessage },
    { id: 'panel:plugins', label: 'plugins', icon: IconPlug },
  ] },
] as const

export function WorkspaceNavigation({ active, collapsed, onSelect }: {
  active: WorkspaceDestination
  collapsed: boolean
  onSelect: (page: WorkspaceDestination) => void
}) {
  const { t } = useTranslation()
  return <div className="flex max-h-[55%] shrink-0 flex-col gap-2 overflow-y-auto pb-2">
    {groups.map(({ title, items }) => <div key={title} role="group" aria-label={t(`appShell.library.${title}`)}>
      {!collapsed && <div aria-hidden="true" className="hidden px-[var(--nav-inset)] pb-1 text-caption font-medium text-ovia-ink-60 md:block">{t(`appShell.library.${title}`)}</div>}
      {items.map(({ id, label, icon: Icon }) => {
        const name = t(`appShell.library.${label}`)
        return <button key={id} type="button" data-library-tab-button={id.startsWith('panel:') ? undefined : id} aria-label={name} title={name}
          aria-current={id === active ? 'page' : undefined} onClick={() => onSelect(id)}
          className={cn('flex h-9 w-full items-center justify-center gap-[var(--nav-gap)] rounded-lg text-body-sm transition-colors focus-visible:outline-ovia-accent',
            !collapsed && 'md:justify-start md:px-[var(--nav-inset)]',
            id === active ? 'bg-ovia-ink-10 font-medium text-ovia-ink' : 'text-ovia-ink-80 hover:bg-ovia-ink-05')}>
          <Icon className="size-[var(--nav-icon)] shrink-0" stroke={1.65} aria-hidden="true" />
          {!collapsed && <span className="hidden truncate md:block">{name}</span>}
        </button>
      })}
    </div>)}
  </div>
}
