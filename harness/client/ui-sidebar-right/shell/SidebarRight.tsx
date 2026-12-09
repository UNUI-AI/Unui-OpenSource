import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode, RefObject } from 'react'
import type { ContextMenuTarget } from '@deepseek-ai/dsh-client-ui-context-menu/client'
import type { ShortcutCatalogEntry } from '@deepseek-ai/dsh-client-shortcuts/client'
import { IconPanelLeftOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type {
  HostObservable, InjectFace, PropsLocale, PropsRenderSlots, PropsRuntime, PropsStore,
} from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '../contract/slots.ts'
import type { DockIntents, DockMode, DockSurfaceProps, FloatRect, TabId, TabRecord, TabRenderer } from '@deepseek-ai/dsh-client-ui-dockkit'
import { canSplit, dockPaneIds, DockLayout, findPaneContentTab } from '@deepseek-ai/dsh-client-ui-dockkit'
import type { HalvesFit, LayoutState, PaneId } from '@deepseek-ai/dsh-client-ui-dockkit'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { GUIDE_KIND, pageAddress } from '../contract/seed.ts'
import { dockLabels } from '../labels.ts'
import type { SidebarRightFlash, SidebarRightOpenTabOptions } from '../service.ts'
import type { SidebarRightTabDefinition } from '../tab-registry.ts'
import type { createSidebarRightStore, SurfaceState } from '../stores.ts'
import { canCloseTab } from '../stores.ts'
import type { TabOccurrence } from '../tab-domain.ts'
import type { SidebarRightTabNavigation } from '../contract/slots.ts'
import type { TabHookContext } from '../tab-info.ts'
import { flashPane } from './flash.ts'
import css from './SidebarRight.module.css'

/** The store share the seat receives. */
type Store = PropsStore<ReturnType<typeof createSidebarRightStore>>

/** The child seats this component renders. */
type Children = PropsRenderSlots<'sidebar.right.pane.tab' | 'sidebar.right.pane.tab.title'>

/** What the panel reports to the frame: drawn or not, and whether it wants a track. */
export interface SidebarRightPresentation {
  /** Whether the panel is drawn at all. */
  readonly shown: boolean
  /** Whether the drawn panel wants the conversation to make room for it. */
  readonly track: boolean
  /** The persisted wide mode, called fullscreen by the Harness plugin API. */
  readonly fullscreen: boolean
}

/** What this package needs from its host beyond the framework shares. */
export interface SidebarRightInjected {
  /**
   * Report the panel's presentation to the frame.
   *
   * The frame sizes the track and places the resize handle; this only tells it
   * the composition of the facts this package owns, and is called whenever that
   * composition changes.
   */
  readonly syncPresentation: (presentation: SidebarRightPresentation) => void
  /**
   * Record this seat's room rule for `ctx.sidebarRight`'s splits, replacing its previous one.
   *
   * The docking kit measures its panes after it renders; the seat forwards each
   * reading, and the service applies it when it splits this seat's Session.
   * @param canSplitPane - whether two working halves of a docked pane would fit; unmeasured panes fit.
   */
  readonly measureRoom: (canSplitPane: (paneId: PaneId) => boolean) => void
  /**
   * The navigation face's `openTab`, for the strip's add control: a new tab is
   * the guide opened by kind, through the same path as every other open.
   */
  readonly openTab: (kind: string, options?: SidebarRightOpenTabOptions) => void
  /** Close through the resource owner's cleanup handler. */
  readonly closeTab: (tabId: TabId) => void
  /** Split through the same controller as keyboard commands. */
  readonly splitPane: (paneId: PaneId) => void
  /** Toggle the dock panel using its current display mode. */
  readonly toggleFullscreen: () => void
  readonly hooks: {
    readonly contextMenuTarget: HostObservable<ContextMenuTarget | null>
    readonly shortcuts: HostObservable<readonly ShortcutCatalogEntry[]>
    readonly tabTypes: HostObservable<readonly SidebarRightTabDefinition[]>
    /** This Session's latest request to make the pane holding a revealed tab glow. */
    readonly flash: HostObservable<SidebarRightFlash | undefined>
  }
  readonly keyedHooks: {
    readonly tabNavigation: (key: string) => HostObservable<SidebarRightTabNavigation>
  }
  /** Read a committed record's lifetime; never creates an occurrence. */
  readonly occurrence: (tab: Pick<TabRecord, 'id'>) => TabOccurrence
}

/** The column seat's props: session scope, so the session arrives as a standard prop. */
export type RightbarSeatProps =
  & PropsRuntime<'rightbar.session'>
  & Children
  & Store
  & PropsLocale<'sidebarRight'>
  & InjectFace<SidebarRightInjected>

/** Everything the panel needs, already bound to one session. */
interface PanelProps {
  readonly sessionId: SessionId
  readonly surface: SurfaceState
  readonly actions: Store['actions']
  readonly t: RightbarSeatProps['t']
  readonly renderSlot: Children['renderSlot']
  readonly openTab: SidebarRightInjected['openTab']
  readonly closeTab: SidebarRightInjected['closeTab']
  readonly getTabTriggerProps: NonNullable<DockSurfaceProps['getTabTriggerProps']>
  readonly tabMenuOpen: boolean
  readonly splitPane: SidebarRightInjected['splitPane']
  readonly toggleFullscreen: SidebarRightInjected['toggleFullscreen']
  readonly shortcuts: readonly ShortcutCatalogEntry[]
  readonly useTabTypes: RightbarSeatProps['useTabTypes']
  readonly useTabNavigation: RightbarSeatProps['useTabNavigation']
  readonly useStore: Store['useStore']
  readonly useFlash: RightbarSeatProps['useFlash']
  readonly occurrence: SidebarRightInjected['occurrence']
  readonly fullscreen: boolean
  readonly active: boolean
  readonly retainTab: RightbarSeatProps['retainTab']
  /** Receives the kit's room-rule readings for the service's `split`. */
  readonly reportRoom: (fits: ReadonlyMap<PaneId, HalvesFit>) => void
}

/** The guide tab one pane holds, if any: a pane holds at most one. */
function guideIn(layout: LayoutState, paneId: PaneId): TabId | undefined {
  return findPaneContentTab(layout, paneId, pageAddress(GUIDE_KIND), GUIDE_KIND)
}

/**
 * Build the kit's intent face for one session out of the store's actions.
 * @param sessionId - the session the seat draws; every action is bound to it.
 * @param actions - the seat's bound store actions.
 * @param openTab - the navigation face's `openTab`, which the strip's add control asks for a guide through.
 * @returns the intents the kit reports gestures to.
 */
export function intentsFor(sessionId: SessionId, actions: Store['actions'], openTab: PanelProps['openTab'], closeTab?: PanelProps['closeTab'], splitPane?: PanelProps['splitPane']): DockIntents {
  return {
    focusTab: (tabId) => { actions.focusTab(sessionId, tabId) },
    focusPane: (paneId) => { actions.focusPane(sessionId, paneId) },
    splitPane: splitPane ?? ((paneId) => { actions.splitPane(sessionId, paneId) }),
    // The guide is unique per pane: the control is drawn only while its pane
    // holds none (`canAddTab` below) and asks for one there without regard to
    // guides in other panes; the store settles the open on a guide the pane
    // already holds, so the ask is idempotent all the same.
    addTab: (paneId) => { openTab(GUIDE_KIND, { paneId, revealIfOpened: false }) },
    closeTab: closeTab ?? ((tabId) => { actions.closeTab(sessionId, tabId) }),
    duplicateTab: (tabId) => { actions.duplicateTab(sessionId, tabId) },
    floatTab: (tabId, rect?: FloatRect) => { actions.floatTab(sessionId, tabId, rect) },
    unfloatPane: (paneId) => { actions.unfloatPane(sessionId, paneId) },
    placeTab: (tabId, toPaneId, index) => { actions.placeTab(sessionId, tabId, toPaneId, index) },
    dropTab: (tabId, paneId, zone) => { actions.dropTab(sessionId, tabId, paneId, zone) },
    moveFloat: (paneId, x, y) => { actions.moveFloat(sessionId, paneId, x, y) },
    resizeFloat: (paneId, rect) => { actions.resizeFloat(sessionId, paneId, rect) },
    resizeSplit: (splitId, sizes) => { actions.resizeSplit(sessionId, splitId, sizes) },
  }
}

/** One tab's slot dispatch: which seat, and what to render when no type registered. */
interface TabSlotProps extends Pick<PanelProps, 'renderSlot' | 'occurrence' | 'useTabTypes' | 'useTabNavigation' | 'useStore' | 'fullscreen' | 'active' | 'retainTab' | 'shortcuts'> {
  readonly tab: TabRecord
  readonly seat: 'sidebar.right.pane.tab' | 'sidebar.right.pane.tab.title'
  readonly fallback: ReactNode
}

/**
 * Dispatch one tab's body or title with stable framework hooks and record lifetime.
 */
function TabSlot({
  renderSlot, occurrence, useTabTypes, useTabNavigation, useStore, fullscreen, shortcuts, active, retainTab, tab, seat, fallback,
}: TabSlotProps): ReactNode {
  const { id, signal, tabActions } = occurrence(tab)
  const definition = useTabTypes(types => types.find(definition => definition.kind === tab.kind))
  const retained = seat === 'sidebar.right.pane.tab' && definition?.keepMounted === true
  useLayoutEffect(() => retained ? retainTab(tab.id, signal) : undefined, [retained, retainTab, tab.id, signal])
  const hookContext = useMemo((): TabHookContext => ({
    tabId: tab.id,
    shortcuts,
    title: seat === 'sidebar.right.pane.tab.title',
    fullscreen,
    active,
    signal,
    actions: tabActions,
    useStore,
    useTabNavigation,
  }), [tab.id, seat, fullscreen, active, signal, tabActions, useStore, useTabNavigation, shortcuts])
  const content = renderSlot(seat, {}, { entryKey: definition?.id ?? tab.kind, fallback, hookContext })
  return seat === 'sidebar.right.pane.tab.title'
    ? <span key={id} className={css.tabTitle} data-sidebar-right-tab={tab.id} data-sidebar-right-occurrence={id}>{content}</span>
    : <div key={id} className={css.tabBody} data-sidebar-right-tab={tab.id} data-sidebar-right-occurrence={id}>{content}</div>
}

/**
 * Dispatch a tab's body to its registered type.
 *
 * A kind with no registrant is a real state, not a defect: a session log can
 * carry a tab whose type shipped in a plugin that is no longer mounted. Saying so
 * is better than an empty pane.
 */
function bodiesFor(panel: PanelProps): TabRenderer {
  const { t, ...rest } = panel
  // Slot dispatch selects a type; the record key separates bodies of that type.
  return tab => (
    <TabSlot
      key={tab.id}
      {...rest}
      tab={tab}
      seat="sidebar.right.pane.tab"
      fallback={<p className={css.unavailable} data-sidebar-right-unavailable>{t('tab.unavailable')}</p>}
    />
  )
}

/** Dispatch a tab's title to its registered type; without one the chip shows the title captured at open time. */
function titlesFor(panel: PanelProps): TabRenderer {
  return tab => <TabSlot key={tab.id} {...panel} tab={tab} seat="sidebar.right.pane.tab.title" fallback={tab.title} />
}

/** The panel's two controls, placed by the kit at the top-right pane's strip end. */
function PanelChrome({ sessionId, fullscreen, actions, t, shortcuts, toggleFullscreen }: Pick<PanelProps, 'sessionId' | 'actions' | 't' | 'fullscreen' | 'shortcuts' | 'toggleFullscreen'>): ReactNode {
  const next: DockMode = fullscreen ? 'push' : 'fullscreen'
  const modeLabel = fullscreen ? t('chrome.exitFullscreen') : t('chrome.toFullscreen')
  const mode = shortcuts.find(entry => entry.id === 'pane.fullscreen.toggle')
  const toggle = shortcuts.find(entry => entry.id === 'sidebar.right.toggle')
  return (
    <>
      <Tooltip label={modeLabel} shortcutKeys={mode?.keys} side="bottom" delayMs={500}>
        <button
          type="button"
          className={css.iconButton}
          aria-label={modeLabel}
          aria-keyshortcuts={mode?.aria}
          data-sidebar-right-mode={next}
          onClick={toggleFullscreen}
        >
          {fullscreen ? '½' : '⅔'}
        </button>
      </Tooltip>
      <Tooltip label={t('chrome.collapse')} shortcutKeys={toggle?.keys} side="bottom" delayMs={500}>
        <button
          type="button"
          className={css.iconButton}
          aria-label={t('chrome.collapseAria')}
          aria-keyshortcuts={toggle?.aria}
          data-sidebar-right-toggle
          onClick={() => { actions.toggleExpanded(sessionId) }}
        >
          <IconPanelLeftOutlineRegular className={css.collapseGlyph} />
        </button>
      </Tooltip>
    </>
  )
}

/**
 * The panel: the docked surface with the two controls in its top-right strip,
 * anchored to the frame's right edge and slid off it while collapsed.
 */
function SidebarPanel(panel: PanelProps & { width: number; panelRef: RefObject<HTMLDivElement> }): ReactNode {
  const { sessionId, surface, actions, t, openTab, width, reportRoom, fullscreen, panelRef } = panel
  const { expanded } = surface.layout
  const types = panel.useTabTypes(value => value)
  const flash = panel.useFlash(value => value)
  // Each request plays at most once, and only on screen: the request current
  // when the panel mounts, or one arriving while its Session is hidden, is
  // already past. Hiding the Session ends a glow in progress.
  const played = useRef(flash?.serial)
  // The glow is DOM-only: the docking kit owns the pane elements it marks.
  useLayoutEffect(() => {
    if (flash === undefined || flash.serial === played.current) return undefined
    played.current = flash.serial
    return panel.active ? flashPane(panelRef.current, flash) : undefined
  }, [flash, panel.active, panelRef])
  // True from the render that opens the on-screen panel until a transition in
  // it ends, the panel closes, or it leaves the screen, which cancels the
  // slide; the stylesheet starts items mounted meanwhile at the closed position.
  const [opened, setOpened] = useState(expanded)
  const [opening, setOpening] = useState(false)
  if (opened !== expanded) {
    setOpened(expanded)
    setOpening(expanded && panel.active)
  } else if (opening && !panel.active) {
    setOpening(false)
  }
  return (
    <div
      ref={panelRef}
      className={css.panel}
      style={{ width, '--dsh-sidebar-width': `${width}px` } as CSSProperties}
      data-sidebar-right-session={sessionId}
      data-sidebar-right-panel={fullscreen ? 'fullscreen' : 'push'}
      data-sidebar-right-open={expanded || undefined}
      data-sidebar-right-opening={opening || undefined}
      onTransitionEnd={opening ? () => { setOpening(false) } : undefined}
      // Dockkit hides individual docked hosts; floating descendants remain accessible.
      aria-hidden={(!expanded && surface.layout.floats.length === 0) || undefined}
    >
      <div className={css.panelBody}>
        <DockLayout
          state={surface.layout}
          canSplit={canSplit(surface.layout) && dockPaneIds(surface.layout).length < 2}
          dropZones="horizontal"
          minPaneFraction={0.2}
          canAddTab={paneId => guideIn(surface.layout, paneId) === undefined}
          canCloseTab={tabId => canCloseTab(surface, tabId)}
          intents={intentsFor(sessionId, actions, openTab, panel.closeTab, panel.splitPane)}
          labels={dockLabels(t, panel.shortcuts.find(entry => entry.id === 'pane.split'), panel.shortcuts.find(entry => entry.id === 'page.close'))}
          renderTab={bodiesFor(panel)}
          renderTabTitle={titlesFor(panel)}
          active={panel.active}
          keepMounted={tab => types.find(type => type.kind === tab.kind)?.keepMounted === true}
          getTabTriggerProps={panel.getTabTriggerProps} tabMenuOpen={panel.tabMenuOpen}
          chrome={<PanelChrome
            sessionId={sessionId} fullscreen={fullscreen} actions={actions} t={t}
            shortcuts={panel.shortcuts} toggleFullscreen={panel.toggleFullscreen}
          />}
          onRoom={reportRoom}
        />
      </div>
    </div>
  )
}

/** Publish the active session’s dock width preset to the workspace frame. */
export function RightbarSeat({
  sessionId, width, useStore, actions, t, renderSlot, syncPresentation, measureRoom,
  openTab, closeTab, useContextMenu, useContextMenuTarget, useTabTypes, useTabNavigation, occurrence, retainTab,
  active, useShortcuts, splitPane, toggleFullscreen, useFlash,
}: RightbarSeatProps): ReactNode {
  const { getTriggerProps } = useContextMenu()
  const getTabTriggerProps: PanelProps['getTabTriggerProps'] = (tab, paneId, handlers) =>
    getTriggerProps({ kind: 'tab', value: { sessionId, tab, paneId } }, handlers)
  // One store instance per session, so this map holds this session's surface.
  const tabMenuOpen = useContextMenuTarget(target => target?.kind === 'tab' && target.value.sessionId === sessionId)
  const shortcuts = useShortcuts(entries => entries)
  const surface = useStore(state => state.bySession[sessionId])
  const shown = active && surface !== undefined && surface.layout.expanded
  // Stored sessions use “fullscreen” for the wider of the two dock presets.
  const fullscreen = surface?.layout.mode === 'fullscreen'
  const panelRef = useRef<HTMLDivElement | null>(null)
  // A reading never re-renders anything: the service applies it when it splits.
  const reportRoom = useCallback((fits: ReadonlyMap<PaneId, HalvesFit>): void => {
    measureRoom(paneId => fits.get(paneId)?.row !== false)
  }, [measureRoom])

  useEffect(() => {
    if (active && surface === undefined) actions.open(sessionId)
  }, [actions, sessionId, surface, active])

  useLayoutEffect(() => {
    if (active) syncPresentation({ shown, track: shown, fullscreen })
  }, [active, shown, fullscreen, syncPresentation])
  // Leaving is part of that report: a seat that unmounts with its session must
  // hand the track back rather than leave one sized for a surface nobody draws.
  useLayoutEffect(() => active
    ? () => { syncPresentation({ shown: false, track: false, fullscreen: false }) }
    : undefined, [syncPresentation, active])

  // The Tab domain is not synced here: the controller adopted this session's
  // store as the runtime minted it and reconciles on the store's own commits,
  // on screen or not.

  if (surface === undefined) return null
  const panel: PanelProps = {
    sessionId, actions, t, renderSlot, surface, openTab, closeTab, getTabTriggerProps, tabMenuOpen, useTabTypes, useTabNavigation,
    useStore, useFlash, occurrence,
    fullscreen, reportRoom, active, retainTab, shortcuts, splitPane, toggleFullscreen,
  }
  return <SidebarPanel {...panel} width={width} panelRef={panelRef} />
}
