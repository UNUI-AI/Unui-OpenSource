// Ovia owns the dialog. Harness keeps the settings registry, persistence,
// permission checks and all pages contributed by installed plugins.
import { useContext, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { CodingSurfaces } from '../surfaces'
import type { Context } from '@deepseek-ai/cordis'
import { resolveSlotLabel } from '@deepseek-ai/dsh-client-ui-slots'
import type { PropsRenderSlots } from '@deepseek-ai/dsh-client-ui-slots'
import { DeveloperToolsRow } from './DeveloperToolsRow'
import { zh, en, ja, es, fr, de, ru, pt } from './locales'

type Section = { id: string; label: string }
type SettingsProps = PropsRenderSlots<'settings.section' | 'settings.section.icon' | 'settings.general.item' | 'settings.action'> & {
  subscribe(listener: () => void): () => void
  revision(): string
  sections(): Section[]
  actions(): string[]
  items(): string[]
}

function itemOutlet(id: string) {
  switch (id) {
    case 'language':
    case 'appearance':
      return null // Ovia already owns these two controls.
    case 'permission': return 'permissions'
    case 'shortcuts': return 'shortcuts'
    case 'font-size':
    case 'transcript-view':
    case 'developer-tools':
    case 'composer-enter':
    case 'link-opening':
    case 'performance-usage':
      return 'conversation'
    default: return 'extensions'
  }
}

function SettingsPreferences({ renderSlot, sections, items, actions, subscribe, revision }: SettingsProps) {
  useSyncExternalStore(subscribe, revision)
  const { settings } = useContext(CodingSurfaces)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [targets, setTargets] = useState<HTMLElement[]>([])
  useLayoutEffect(() => {
    const dialog = settings?.closest('[data-settings-dialog]')
    const sync = () => {
      const next = Array.from(dialog?.querySelectorAll<HTMLElement>('[data-settings-outlet]') ?? [])
      if (!next.some(target => target.dataset.settingsOutlet === 'extensions')) setExpanded(null)
      setTargets(next)
    }
    sync()
    document.addEventListener('ovia-settings-layout', sync)
    return () => document.removeEventListener('ovia-settings-layout', sync)
  }, [settings])
  const sectionProps = { close: () => settings?.closest('[data-settings-dialog]')?.querySelector<HTMLButtonElement>('[data-settings-close]')?.click() }
  return <>{targets.map(target => {
    const group = target.dataset.settingsOutlet
    const rows = items().filter(id => itemOutlet(id) === group)
    const pages = sections().filter(({ id }) => (
      id === 'plugins' ? group === 'builtins' : id === 'agent-presets' ? group === 'presets' : group === 'extensions'
    ))
    return createPortal(<>
      {rows.map(id => <div data-preference-row={id} key={id}>{renderSlot('settings.general.item', {}, { only: id })}</div>)}
      {pages.map(({ id, label }) => group === 'extensions'
        ? <details key={id} open={expanded === id} className="ovia-extension-settings">
            <summary onClick={event => { event.preventDefault(); setExpanded(expanded === id ? null : id) }}>
              {renderSlot('settings.section.icon', { size: 15, active: expanded === id }, { only: id })}{label}
            </summary>
            {expanded === id && renderSlot('settings.section', sectionProps, { only: id })}
          </details>
        : <div key={id}>{renderSlot('settings.section', sectionProps, { only: id })}</div>)}
      {actions().filter(() => group === 'extensions')
        .map(id => <div key={id}>{renderSlot('settings.action', {}, { only: id })}</div>)}
    </>, target, group)
  })}</>
}

export const inject = ['slots', 'locale', 'remote', 'remote.settings', 'configForms', 'shortcuts', 'remoteAccess']

export function apply(ctx: Context) {
  ctx.effect(() => ctx.locale.register('settings', { zh, en, ja, es, fr, de, ru, pt }), 'settings dictionaries')
  const t = ctx.locale.bind('settings')
  ctx.remoteAccess.whenAccess('settings/describe', () => ctx.slots.inject('ovia.settings', () =>
    ctx.slots.register({
      name: 'ovia.settings',
      children: {
        'settings.general.item': { kind: 'list', scope: 'root' },
        'settings.section': { kind: 'list', scope: 'root' },
        'settings.section.icon': { kind: 'list', scope: 'root', inline: true },
        'settings.action': { kind: 'list', scope: 'root' },
      },
      inject: () => ({
        subscribe(listener: () => void) {
          const off = ctx.slots.subscribe('settings.section', listener)
          const offItems = ctx.slots.subscribe('settings.general.item', listener)
          const offActions = ctx.slots.subscribe('settings.action', listener)
          const offLocale = ctx.locale.subscribe(listener)
          return () => { off(); offItems(); offActions(); offLocale() }
        },
        revision: () => ctx.slots.getVersion('settings.section') + '/' + ctx.slots.getVersion('settings.general.item') + '/' + ctx.slots.getVersion('settings.action') + '/' + ctx.locale.getSnapshot().revision,
        actions: () => ctx.slots.entries('settings.action')
          .map(({ options }) => options)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
          .map(({ id }) => id),
        items: () => ctx.slots.entries('settings.general.item')
          .map(({ options }) => options)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
          .map(({ id }) => id),
        sections: () => ctx.slots.entries('settings.section')
          .map(({ options }) => ({ id: options.id, order: options.order ?? 0, label: resolveSlotLabel(options.label) ?? options.id }))
          .sort((a, b) => a.order - b.order),
      }),
    }, SettingsPreferences)))
  ctx.slots.inject('settings.general.item', () => ctx.slots.register({
    name: 'settings.general.item', id: 'developer-tools', order: 15, locale: 'settings',
    inject: () => ({
      hooks: { developerTools: ctx.configForms.developerTools.enabled },
      setEnabled: (enabled: boolean) => ctx.configForms.developerTools.setEnabled(enabled),
    }),
  }, DeveloperToolsRow))
  ctx.effect(() => ctx.shortcuts.register({
    id: 'settings.open', label: () => t('shortcut.open'), aliases: ['settings', 'preferences'],
    defaults: {
      'desktop:macos': { code: 'Comma', modifiers: ['primary'] },
      'desktop:windows': { code: 'Comma', modifiers: ['primary'] },
      'desktop:linux': { code: 'Comma', modifiers: ['primary'] },
      'web:macos': { code: 'Comma', modifiers: ['primary', 'alt'] },
      'web:windows': { code: 'Comma', modifiers: ['primary', 'alt'] },
    },
    regions: ['page', 'editable', 'terminal'], modals: ['settings'],
    resolve: () => ({ status: 'handled', run: () => {
      const close = document.querySelector<HTMLButtonElement>('[data-settings-close]')
      if (close) close.click()
      else window.dispatchEvent(new Event('ovia-open-coding-settings'))
    } }),
  }), 'open Unui settings')
}
