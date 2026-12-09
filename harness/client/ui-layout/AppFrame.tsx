import { CodingSurfaces } from '../surfaces'
import { createPortal } from 'react-dom'
import { IconPanelLeftOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
// Ovia owns the sidebar and window chrome. Plugins share its navigation and content slots.
import { useContext, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type {
  HostObservable,
  InjectFace,
  PropsLocale,
  PropsRenderSlots,
  PropsRuntime,
  PropsStore,
} from '@deepseek-ai/dsh-client-ui-slots'
import type { createLayoutStore } from './stores.ts'
import css from './AppFrame.module.css'

/** Browser posture supplied by the root registration. */
export interface AppFrameInjected {
  hooks: { foldedLandscape: HostObservable<boolean> }
  bindNavigation(host: HTMLElement): () => void
  collapseRightbar(): void
  collapseRightbarLabel(): string
}

/** Full composed props: runtime, child slots, store, locale, and injected posture. */
export type AppFrameProps = PropsRuntime<'root'> &
  PropsRenderSlots<'sidebar' | 'main' | 'rightbar' | 'shell.bottom' | 'shell.overlay' | 'shell.leading' | 'ovia.settings'> &
  PropsStore<ReturnType<typeof createLayoutStore>> &
  PropsLocale<'common'> &
  InjectFace<AppFrameInjected>

/** Center column grid item (session-body building block). */
function CenterColumn(props: { children?: ReactNode; inert: boolean }) {
  return (
    <div className={css.centerCol} {...{ inert: props.inert ? '' : undefined }}>
      {props.children}
    </div>
  )
}

/** Subscribe to the main key without subscribing the column frame to each panel id. */
function MainPanel({
  usePanelInfo,
  renderSlot,
}: Pick<PropsRuntime<'root'>, 'usePanelInfo'> & PropsRenderSlots<'main'>) {
  const panelId = usePanelInfo((info) => info.activePanelId)
  return (
    <div className={css.mainPanel} data-global-panel={panelId !== null || undefined}>
      {renderSlot('main', {}, { entryKey: panelId ?? 'conversation' })}
    </div>
  )
}

/** The dock and conversation occupy adjacent grid tracks. */
function RightbarColumn(props: { children?: ReactNode; inert: boolean }) {
  return (
    <div className={css.rightbarCol} data-rightbar-col {...{ inert: props.inert ? '' : undefined }}>
      {props.children}
    </div>
  )
}

export function AppFrame(props: AppFrameProps) {
  const { workspace, settings } = useContext(CodingSurfaces)
  return <>
    {workspace && createPortal(<WorkspaceFrame {...props} />, workspace)}
    {settings && createPortal(<>
      {props.renderSlot('ovia.settings', {})}
      {!workspace && props.renderSlot('shell.overlay', {})}
    </>, settings)}
  </>
}

function WorkspaceFrame({ useStore, usePanelInfo, actions, renderSlot, bindNavigation, collapseRightbar, collapseRightbarLabel }: AppFrameProps) {
  const { workspace } = useContext(CodingSurfaces)
  useLayoutEffect(() => workspace ? bindNavigation(workspace) : undefined, [workspace, bindNavigation])
  const info = useStore((s) => s.layoutInfo)
  const frame = useRef<HTMLDivElement>(null)
  const sidepanelHost = document.getElementById('ovia-coding-sidepanel')
  const nav = document.getElementById('ovia-coding-navigation')!
  const [navWidth, setNavWidth] = useState(nav.clientWidth)
  const [collapsed, setCollapsed] = useState(nav.dataset.collapsed === 'true' || nav.clientWidth < 64)
  useLayoutEffect(() => {
    const measure = () => {
      setNavWidth(nav.clientWidth)
      actions.setViewportWidth(frame.current!.clientWidth)
      setCollapsed(nav.dataset.collapsed === 'true' || nav.clientWidth < 64)
    }
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(nav)
    resize.observe(frame.current!)
    const attributes = new MutationObserver(measure)
    attributes.observe(nav, { attributes: true, attributeFilter: ['data-collapsed'] })
    return () => {
      resize.disconnect()
      attributes.disconnect()
    }
  }, [actions, nav])
  const viewport = info.viewportWidth
  const width = viewport * (info.rightbarWide ? 2 / 3 : 1 / 2)
  return (
    <div
      className={css.frame}
      ref={frame}
      style={{ gridTemplateColumns: '0 minmax(0,1fr) ' + (info.rightbarShown ? width : 0) + 'px' }}
    >
      {createPortal(renderSlot('shell.leading', {}), document.getElementById('ovia-coding-leading')!)}
      {info.rightbarShown && sidepanelHost && createPortal(
        <button type="button" data-ovia-collapse-rightbar aria-expanded="true" aria-label={collapseRightbarLabel()}
          title={collapseRightbarLabel()} onClick={collapseRightbar}>
          <IconPanelLeftOutlineRegular aria-hidden="true" />
        </button>, sidepanelHost,
      )}
      {createPortal(renderSlot('sidebar', { collapsed, width: navWidth, drawer: false }), nav)}
      <CenterColumn inert={false}>
        <MainPanel usePanelInfo={usePanelInfo} renderSlot={renderSlot} />
      </CenterColumn>
      <RightbarColumn inert={false}>
        {renderSlot('rightbar', { width, viewportWidth: viewport, canShow: width > 0 })}
      </RightbarColumn>
      <div className={css.bottomRow} data-shell-bottom>
        {renderSlot('shell.bottom', {})}
      </div>
      <div className={css.overlayLayer} data-shell-overlay>
        {renderSlot('shell.overlay', {})}
      </div>
    </div>
  )
}
