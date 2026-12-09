import { IconPlug, IconServerBolt } from '@tabler/icons-react'
import { toolbarStyles } from '../../design/layoutStyles'
import { LoadingSpinner, InlineAlert } from '../../design/feedback'
import { DividedList } from '../../design/surface'
import React from 'react'
import { createPortal } from 'react-dom'
import { LibraryCategoryNav, LibraryCategoryMenu } from '../library/LibraryCategoryNav'
import { useTranslation } from 'react-i18next'
import { hasResourceUpdate } from './catalogVersion'
import { libraryCardCover } from '../library/libraryCardStyles'
import { DesignModal, OviaSegmented, WorkbenchButton } from '../../design'
import { addUserPrompt } from '../api/promptLibraryApi'
import { SkillMedia } from '../skillLibrary/SkillMedia'
import { useUserPrompts } from '../promptLibrary/useUserPrompts'
import { catalogDisplay } from './catalogDisplay'
import { useClientResources } from './useClientResources'

type Props = { kind: 'skills' | 'prompts' | 'plugins'; children?: React.ReactNode; query?: string }

export function ResourceLibrary({ kind, children, query = '' }: Props) {
  const { api, state, error: readError } = useClientResources()
  const { t, i18n } = useTranslation()
  const { display, categoryLabel } = catalogDisplay(i18n.language)
  const [view, setView] = React.useState('online')
  const [openedSlug, setOpenedSlug] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState('')
  const [error, setError] = React.useState('')
  const [progress, setProgress] = React.useState<{ slug: string; received: number; total: number }>()
  const favorites = useUserPrompts(!!api && kind === 'prompts')
  React.useEffect(
    () =>
      api?.onProgress((type, slug, received, total) => {
        if (type === kind) setProgress({ slug, received, total })
      }),
    [api, kind],
  )
  const [category, setCategory] = React.useState('all')
  const [slot, setSlot] = React.useState<HTMLElement | null>(null)
  const integrated = kind === 'plugins' && view === 'installed' && !!children
  React.useLayoutEffect(() => {
    if (!integrated) return
    const update = () => setSlot(document.getElementById('ovia-installed-catalog'))
    update()
    document.addEventListener('ovia-installed-catalog', update)
    return () => { document.removeEventListener('ovia-installed-catalog', update); setSlot(null) }
  }, [integrated])
  if (!api) return <>{children}</>
  const run = async (key: string, operation: () => Promise<unknown>) => {
    setBusy(key)
    setError('')
    setProgress(undefined)
    try {
      await operation()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy('')
      setProgress(undefined)
    }
  }
  const installed = state && kind !== 'prompts' ? state.installed[kind] : {}
  const entries = (state?.catalog[kind] ?? []).map(display)
  const remoteBySlug = new Map(entries.map(entry => [entry.slug, entry]))
  const needle = query.trim().toLocaleLowerCase()
  const resources = (view === 'online' ? entries : Object.values(installed).map(display)).filter(item =>
    !needle || [item.name, item.slug, item.description, item.category, categoryLabel(item)].some(field => field?.toLocaleLowerCase().includes(needle)))
  const categoryId = (value?: string) => 'category:' + (value?.trim() || '')
  const labels = new Map<string, string>()
  const counts = new Map<string, number>()
  for (const item of resources) {
    const id = categoryId(item.category)
    labels.set(id, categoryLabel(item) || t('libraries.layout.other'))
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  const groups = [{segment: 'top' as const, entries: [
    {id: 'all', label: t('libraries.layout.all'), count: resources.length},
    ...Array.from(counts, ([id, count]) => ({id, count, label: labels.get(id)!})),
  ]}]
  const active = counts.has(category) ? category : 'all'
  const rows = resources.filter(item => view !== 'online' || active === 'all' || active === categoryId(item.category)).map(item => item.slug)
  const gallery = view === 'online' || kind === 'plugins'
  const GridOrList = gallery ? 'ul' : DividedList
  const cards = rows.length > 0 && (
        <GridOrList {...(gallery ? {} : { as: 'ul' as const })} className={kind === 'plugins'
          ? 'm-0 grid shrink-0 list-none grid-cols-[repeat(auto-fill,minmax(min(100%,245px),1fr))] gap-2.5 p-0'
          : gallery
          ? 'm-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,168px),1fr))] items-start gap-x-4 gap-y-5 p-0'
          : 'p-0'}>
          {rows.map((slug) => {
            const remote = remoteBySlug.get(slug)
            const local = Object.prototype.hasOwnProperty.call(installed, slug) ? installed[slug] : undefined
            const canUpdate = local && remote && hasResourceUpdate(remote, local)
            const isFavorite = favorites.items.some((prompt) => prompt.tags.includes('remote:' + slug))
            const resource = remote ?? (local && display(local))
            const preview = resource?.media_url?.startsWith('https://')
              ? { url: resource.media_url, type: resource.media_type ?? 'image' as const } : undefined
            const description = resource?.description?.trim()
            const showDescription = description && !(kind !== 'plugins' && /^https?:\/\/\S+$/i.test(description))
            const details = (!gallery || openedSlug === slug) && (
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    {!gallery && <strong className="break-words text-body-sm text-ovia-ink">
                      {remote?.name || local?.name || slug}
                    </strong>}
                    <span className="text-caption tabular-nums text-ovia-ink-60">
                      {remote?.version || local?.version}
                    </span>
                    {remote?.category && <span className="text-caption text-ovia-ink-60">{categoryLabel(remote)}</span>}
                  </div>
                  {showDescription && <p className="text-caption text-ovia-ink-80">{description}</p>}
                  {kind === 'prompts' && remote && (
                    <details open={gallery || undefined} className="text-caption">
                      <summary className="cursor-pointer">{t('clientResources.prompt')}</summary>
                      <p className="whitespace-pre-wrap break-words py-2">{remote.body}</p>
                    </details>
                  )}
                  {kind === 'plugins' && (local?.manifest || remote?.manifest) && (
                    <details className="text-caption">
                      <summary className="cursor-pointer">{t('clientResources.manifest')}</summary>
                      <pre className="overflow-auto whitespace-pre-wrap break-all">
                        {JSON.stringify(local?.manifest ?? remote?.manifest, null, 2)}
                      </pre>
                    </details>
                  )}
                  <div className="flex flex-wrap items-center gap-2 text-caption text-ovia-ink-60">
                    {local && (
                      <span>
                        {t('clientResources.installedVersion', { version: local.version })}
                        {kind === 'plugins' &&
                          ' · ' + t(local.enabled ? 'clientResources.enabled' : 'clientResources.disabled')}
                      </span>
                    )}
                    {kind === 'prompts' && remote && (
                      <WorkbenchButton
                        size="sm"
                        disabled={!!busy || isFavorite || favorites.loading}
                        onClick={() =>
                          void run(slug, () =>
                            addUserPrompt({
                              title: remote.name,
                              prompt: remote.body ?? '',
                              promptType: remote.modes?.includes('video') ? 'video' : 'image',
                              tags: ['remote:' + slug, ...(remote.tags ?? [])],
                            }),
                          )
                        }
                      >
                        {t(isFavorite ? 'clientResources.favorited' : 'clientResources.favorite')}
                      </WorkbenchButton>
                    )}
                    {kind !== 'prompts' && remote && (!local || canUpdate) && (
                      <WorkbenchButton
                        size="sm"
                        variant="primary"
                        disabled={!!busy || state?.offline}
                        onClick={() => void run(slug, () => api.install(kind, slug))}
                      >
                        {t(canUpdate ? 'clientResources.update' : 'clientResources.install', { version: remote.version })}
                      </WorkbenchButton>
                    )}
                    {kind === 'plugins' && local && (
                      <WorkbenchButton
                        size="sm"
                        disabled={!!busy}
                        onClick={() => void run(slug, () => api.setPluginEnabled(slug, !local.enabled))}
                      >
                        {t(local.enabled ? 'clientResources.disable' : 'clientResources.enable')}
                      </WorkbenchButton>
                    )}
                    {kind !== 'prompts' && local && (
                      <WorkbenchButton
                        size="sm"
                        disabled={!!busy}
                        onClick={() => void run(slug, async () => {
                          await api.uninstall(kind, slug)
                          setOpenedSlug(null)
                        })}
                      >
                        {t('clientResources.uninstall')}
                      </WorkbenchButton>
                    )}
                    {busy === slug && progress?.slug === slug && (
                      <progress
                        aria-label={t('clientResources.installing')}
                        max={progress.total || undefined}
                        value={progress.total ? progress.received : undefined}
                      />
                    )}
                    {busy === slug && !progress && <span role="status">{t('common.loading')}</span>}
                  </div>
                </div>
            )
            if (gallery && resource && kind === 'plugins') {
              const Icon = resource.plugin_type === 'mcp' ? IconServerBolt : IconPlug
              const meta = [resource.plugin_type === 'mcp' ? 'MCP' : categoryLabel(resource), resource.version,
                local && t(local.enabled ? 'clientResources.enabled' : 'clientResources.disabled')].filter(Boolean).join(' · ')
              return (
                <li key={slug} className="min-w-0">
                  <button type="button" onClick={() => setOpenedSlug(slug)}
                    className="flex h-full w-full items-start gap-3 rounded-ovia border border-ovia-line-soft bg-ovia-paper p-3 text-left hover:bg-ovia-ink-05 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ovia-ink">
                    <span className="grid size-10 shrink-0 place-items-center rounded-ovia bg-ovia-ink-05 text-ovia-ink-80"><Icon size={20} stroke={1.5} aria-hidden="true" /></span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <strong className="break-words text-body-sm font-semibold text-ovia-ink">{resource.name}</strong>
                      {showDescription && <span className="line-clamp-2 text-caption text-ovia-ink-60">{description}</span>}
                      <span className="text-caption text-ovia-ink-60">{meta}</span>
                    </span>
                  </button>
                  {openedSlug === slug && <DesignModal opened centered size="md" title={resource.name} onClose={() => setOpenedSlug(null)}>{details}</DesignModal>}
                </li>
              )
            }
            if (gallery && remote) {
              const type = kind === 'prompts'
                ? t(remote.modes?.includes('video') ? 'libraries.prompt.card.video' : 'libraries.prompt.card.image')
                : remote.version
              const meta = [categoryLabel(remote), type].filter(Boolean).join(' · ')
              return (
                <li key={slug} className="min-w-0">
                  <button type="button" title={remote.name} onClick={() => setOpenedSlug(slug)}
                    className="group flex w-full min-w-0 flex-col gap-1.5 rounded-ovia text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-ovia-ink">
                    <span className={libraryCardCover}>
                      {preview
                        ? <SkillMedia preview={preview} className="absolute inset-0 size-full object-cover" />
                        : <span className="line-clamp-6 break-words px-3 py-2.5 text-caption text-ovia-ink-60">{remote.body || (showDescription && description) || remote.name}</span>}
                    </span>
                    <span className="flex w-full min-w-0 flex-col gap-px">
                      <strong className="truncate text-body-sm font-semibold leading-[18px] text-ovia-ink">{remote.name}</strong>
                      <span className="truncate text-caption leading-4 text-ovia-ink-60">{meta}</span>
                    </span>
                  </button>
                  {openedSlug === slug && (
                    <DesignModal opened centered size="md" title={remote.name} onClose={() => setOpenedSlug(null)}>
                      {details}
                    </DesignModal>
                  )}
                </li>
              )
            }
            return (
              <li key={slug} className="flex items-start gap-3 p-3">
                {preview && (
                  <SkillMedia preview={preview} className="size-20 shrink-0 overflow-hidden rounded-ovia bg-ovia-ink-05 object-cover" />
                )}
                {details}
              </li>
            )
          })}
        </GridOrList>
      )
  const navProps = {groups, value: active, onChange: setCategory, ariaLabel: t('libraries.layout.categoryMenuAria')}
  return (
    <section id={integrated ? 'ovia-installed-count' : undefined} data-count={integrated ? resources.length : undefined} aria-label={t('clientResources.library')} className="group/catalog flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <div className={toolbarStyles.splitRow}>
        <OviaSegmented
          fit="content"
          ariaLabel={t('clientResources.library')}
          value={view}
          onChange={next => { setOpenedSlug(null); setCategory('all'); setView(next) }}
          options={[
            { value: 'online', label: t('clientResources.online') },
            {
              value: 'installed',
              label: t(kind === 'prompts' ? 'clientResources.favorites' : 'clientResources.installed'),
            },
          ]}
        />
        <WorkbenchButton
          size="sm"
          disabled={!!busy}
          loading={busy === 'refresh'}
          onClick={() => void run('refresh', () => api.refresh())}
        >
          {t('clientResources.refresh')}
        </WorkbenchButton>
      </div>
      {state?.offline && (
        <InlineAlert tone="warning">
          {t('clientResources.offline')} {state.error}
        </InlineAlert>
      )}
      {(error || readError || favorites.error) && (
        <InlineAlert tone="error">{error || readError || favorites.error}</InlineAlert>
      )}
      {!state && !readError && <LoadingSpinner label={t('common.loading')} />}
      {view === 'installed' && state && !rows.length && !children && <p className="text-body-sm text-ovia-ink-60">{t('clientResources.noInstalled')}</p>}
      {view === 'online' && state ? <div className="[container-type:inline-size] min-h-0 flex-1">
        <div className="flex h-full min-h-0 flex-col gap-3 [@container_(min-width:620px)]:flex-row [@container_(min-width:620px)]:gap-7">
          <div className="hidden [@container_(min-width:620px)]:flex"><LibraryCategoryNav {...navProps} /></div>
          <div className="[@container_(min-width:620px)]:hidden"><LibraryCategoryMenu {...navProps} /></div>
          <div className="min-w-0 flex-1 overflow-y-auto">{cards || <p className="py-12 text-center text-body-sm">{t(needle ? 'clientResources.noMatch' : 'clientResources.empty')}</p>}</div>
        </div>
      </div> : integrated ? (slot ? createPortal(cards, slot) : <div className="empty:hidden group-has-[[data-plugin-panel]]/catalog:hidden">{cards}</div>) : cards}
      {view === 'installed' && children}
    </section>
  )
}
