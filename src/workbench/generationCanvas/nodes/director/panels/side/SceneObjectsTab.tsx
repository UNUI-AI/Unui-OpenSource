import { InlineRenameInput } from '../../../../../../design/InlineRenameInput'
import { listStyles } from '../../../../../../design/layoutStyles'
import { DesignBadge } from '../../../../../../design/status'
import { WorkbenchIconButton, WorkbenchButton } from '../../../../../../design/actions'
import { DesignSearchInput } from '../../../../../../design'
/**
 * [INPUT]: 依赖 react、react-i18next、../../../../../utils/cn、../../../../../vendor/tablerIcons、../../../../../design 的 promptDialog / confirmDialog、
 *          ../../DirectorEditorContext、../../model/directorTypes、../Popover
 * [OUTPUT]: 对外提供 SceneObjectsTab：图层列表（新建/复制/重命名/删除/显隐/激活）+ 实体树（角色/物体/组/机位/灯：显隐、锁定、删除、
 *           重命名、跨图层复制移动）+ 多选（Ctrl/Shift 点选）+ 多选浮条 + 搜索
 * [POS]: director/panels/side 的大纲（清单 §3.1 S1）：只发 store 意图；选择态与 3D 拾取共用 store.selection。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { confirmDialog } from '../../../../../../design'
import { cn } from '../../../../../../utils/cn'
import {
  IconBulb, IconChevronDown, IconChevronRight, IconCube, IconDotsVertical, IconEye, IconEyeOff, IconLock, IconLockOpen,
  IconPlus, IconTrash, IconUser, IconVideo, IconLayersSubtract,
} from '../../../../../../vendor/tablerIcons'
import { useDirectorStore, useDirectorStoreApi } from '../../DirectorEditorContext'
import type { DirectorObject, DirectorScene } from '../../model/directorTypes'
import { Popover, PopoverItem } from '../Popover'

type RowKind = 'object' | 'camera' | 'light'
type FlatRow = { id: string; kind: RowKind; name: string; depth: number; type?: DirectorObject['type']; visible: boolean; locked: boolean; hasChildren: boolean; isAuxiliary?: boolean }

function flattenScene(scene: DirectorScene, folded: Set<string>, query: string): FlatRow[] {
  const rows: FlatRow[] = []
  const byParent = new Map<string | undefined, DirectorObject[]>()
  for (const object of scene.objects) {
    const key = object.parentId && scene.objects.some((item) => item.id === object.parentId) ? object.parentId : undefined
    const list = byParent.get(key) ?? []
    list.push(object)
    byParent.set(key, list)
  }
  const q = query.trim().toLowerCase()
  const matches = (name: string) => !q || name.toLowerCase().includes(q)
  const hasMatch = (object: DirectorObject): boolean => matches(object.name) || (byParent.get(object.id) ?? []).some(hasMatch)
  const walk = (parentId: string | undefined, depth: number) => {
    for (const object of byParent.get(parentId) ?? []) {
      const children = byParent.get(object.id) ?? []
      if (hasMatch(object)) {
        rows.push({ id: object.id, kind: 'object', name: object.name, depth, type: object.type, visible: object.visible, locked: object.locked, hasChildren: children.length > 0, isAuxiliary: object.isAuxiliary })
      }
      if (q || !folded.has(object.id)) walk(object.id, depth + 1)
    }
  }
  walk(undefined, 0)
  for (const camera of scene.cameras) if (matches(camera.name)) rows.push({ id: camera.id, kind: 'camera', name: camera.name, depth: 0, visible: true, locked: false, hasChildren: false })
  for (const light of scene.lights) if (matches(light.name)) rows.push({ id: light.id, kind: 'light', name: light.name, depth: 0, visible: light.visible, locked: light.locked, hasChildren: false })
  return rows
}

function RowIcon({ row }: { row: FlatRow }): JSX.Element {
  if (row.kind === 'camera') return <IconVideo size={14} stroke={1.9} className="text-ovia-ink-40" />
  if (row.kind === 'light') return <IconBulb size={14} stroke={1.9} className="text-ovia-ink-40" />
  if (row.type === 'character') return <IconUser size={14} stroke={1.9} className="text-ovia-ink-40" />
  if (row.type === 'group') return <IconLayersSubtract size={14} stroke={1.9} className="text-ovia-ink-40" />
  return <IconCube size={14} stroke={1.9} className="text-ovia-ink-40" />
}

export function SceneObjectsTab(): JSX.Element {
  const { t } = useTranslation()
  const store = useDirectorStoreApi()
  const project = useDirectorStore((state) => state.project)
  const scene = useDirectorStore((state) => state.activeScene())
  const selection = useDirectorStore((state) => state.selection)
  const [query, setQuery] = React.useState('')
  // 组（含群众组）默认折叠成一行，点箭头才展开成员；记的是「用户展开过的组」
  const [opened, setOpened] = React.useState<Set<string>>(new Set())
  // 选中变了就把被选对象的祖先组全部展开（视口里点组内的人，大纲里那一行必须看得见）；
  // 挂载时与选中「变化」那一刻都展开，之后用户手动折叠照旧，直到选中别处。
  const selectionKey = [selection.objectId, ...selection.multiObjectIds].join('|')
  const [seenSelectionKey, setSeenSelectionKey] = React.useState('')
  if (seenSelectionKey !== selectionKey) {
    setSeenSelectionKey(selectionKey)
    const parentOf = new Map(scene.objects.map((object) => [object.id, object.parentId]))
    const ancestors = new Set<string>()
    for (const id of [selection.objectId, ...selection.multiObjectIds]) {
      for (let parent = id ? parentOf.get(id) : undefined; parent && !ancestors.has(parent); parent = parentOf.get(parent)) ancestors.add(parent)
    }
    if ([...ancestors].some((id) => !opened.has(id))) setOpened(new Set([...opened, ...ancestors]))
  }
  const folded = React.useMemo(() => new Set(scene.objects.filter((object) => object.type === 'group' && !opened.has(object.id)).map((object) => object.id)), [scene, opened])
  const [layerMenu, setLayerMenu] = React.useState<string | null>(null)
  const [rowMenu, setRowMenu] = React.useState<string | null>(null)
  const [renaming, setRenaming] = React.useState<{ kind: 'layer' | RowKind; id: string; draft: string } | null>(null)
  const lastClickedRef = React.useRef<string | null>(null)

  const rows = React.useMemo(() => flattenScene(scene, folded, query), [scene, folded, query])
  const selectedIds = React.useMemo(() => new Set([selection.objectId, selection.cameraId, selection.lightId, ...selection.multiObjectIds].filter((id): id is string => Boolean(id))), [selection])
  const multiCount = selection.multiObjectIds.length
  const selectedGroups = scene.objects.filter(object => object.type === 'group' && selection.multiObjectIds.includes(object.id))

  const selectRow = (row: FlatRow, event: React.MouseEvent) => {
    const state = store.getState()
    if (row.kind === 'object' && (event.metaKey || event.ctrlKey)) {
      const next = selection.multiObjectIds.includes(row.id) ? selection.multiObjectIds.filter((id) => id !== row.id) : [...selection.multiObjectIds, row.id]
      state.select({ objectId: next[next.length - 1] ?? null, multiObjectIds: next, cameraId: null, lightId: null })
      lastClickedRef.current = row.id
      return
    }
    if (row.kind === 'object' && event.shiftKey && lastClickedRef.current) {
      const objectRows = rows.filter((item) => item.kind === 'object')
      const a = objectRows.findIndex((item) => item.id === lastClickedRef.current)
      const b = objectRows.findIndex((item) => item.id === row.id)
      if (a !== -1 && b !== -1) {
        const range = objectRows.slice(Math.min(a, b), Math.max(a, b) + 1).map((item) => item.id)
        state.select({ objectId: row.id, multiObjectIds: range, cameraId: null, lightId: null })
        return
      }
    }
    lastClickedRef.current = row.id
    if (row.kind === 'object') state.select({ objectId: row.id, multiObjectIds: [row.id], cameraId: null, lightId: null, activeWaypointId: null, selectedWaypointIds: [] })
    else if (row.kind === 'camera') state.select({ cameraId: row.id, objectId: null, lightId: null, multiObjectIds: [], activeWaypointId: null, selectedWaypointIds: [] })
    else state.select({ lightId: row.id, objectId: null, cameraId: null, multiObjectIds: [], activeWaypointId: null, selectedWaypointIds: [] })
  }

  const commitRename = (value: string) => {
    if (!renaming) return
    const state = store.getState()
    const name = value.trim()
    if (name) {
      if (renaming.kind === 'layer') state.renameSceneLayer(renaming.id, name)
      else if (renaming.kind === 'object') state.renameObject(renaming.id, name)
      else state.withHistory(() => {
        if (renaming.kind === 'camera') state.updateCamera(renaming.id, { name })
        else state.updateLight(renaming.id, { name })
      })
    }
    setRenaming(null)
  }

  const deleteRow = async (row: FlatRow) => {
    const state = store.getState()
    if (row.kind === 'object') {
      if (row.hasChildren) {
        const ok = await confirmDialog({ title: t('director.outliner.deleteTitle'), message: t('director.outliner.deleteGroupMessage', { name: row.name }), confirmLabel: t('common.delete'), danger: true })
        if (!ok) return
      }
      state.deleteObject(row.id)
    } else if (row.kind === 'camera') state.deleteCamera(row.id)
    else state.deleteLight(row.id)
  }

  const deleteLayer = async (layer: DirectorScene) => {
    const ok = await confirmDialog({ title: t('director.outliner.deleteLayerTitle'), message: t('director.outliner.deleteLayerMessage', { name: layer.name }), confirmLabel: t('common.delete'), danger: true })
    if (ok) store.getState().deleteSceneLayer(layer.id)
    setLayerMenu(null)
  }

  const otherLayers = project.scenes.filter((layer) => layer.id !== scene.id)
  const menuIds = (row: FlatRow) => row.kind === 'object' && selection.multiObjectIds.includes(row.id) ? selection.multiObjectIds : [row.id]
  const copyToNewLayer = (row: FlatRow) => {
    const state = store.getState(), ids = menuIds(row)
    state.withHistory(() => {
      const targetId = state.createSceneLayer(t('director.outliner.newLayerName', { index: project.scenes.length + 1 }))
      state.setActiveScene(scene.id)
      state.copyEntitiesToScene(ids, targetId, false)
      state.setActiveScene(targetId)
    })
    setRowMenu(null)
  }

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="director-outliner">
      <DesignSearchInput size="xs" className="mx-2 mt-2" value={query} onChange={setQuery}
          placeholder={t('director.outliner.search')} onKeyDown={event => { if (event.key === 'Escape') { setQuery(''); event.currentTarget.blur() } }} />
      <div className={listStyles.drawerBody}>
        {project.scenes.map((layer) => {
          const active = layer.id === scene.id
          return (
            <div key={layer.id} className="mb-1">
              <div
                className={cn('group flex items-center gap-1 rounded-ovia-sm px-1.5 py-1 text-body-sm', active ? 'text-ovia-ink' : 'text-ovia-ink-60 hover:bg-workbench-hover')}
                onClick={() => store.getState().setActiveScene(layer.id)}
                onDoubleClick={() => setRenaming({ kind: 'layer', id: layer.id, draft: layer.name })}
              >
                <IconLayersSubtract size={14} stroke={1.9} className={active ? 'text-ovia-ink' : 'text-ovia-ink-40'} />
                {renaming?.kind === 'layer' && renaming.id === layer.id ? (
                  <InlineRenameInput value={renaming.draft} label={t('director.outliner.rename')} selectOnFocus onCommit={commitRename} onCancel={() => setRenaming(null)} />
                ) : (
                  <span className="truncate font-medium">{layer.name}</span>
                )}
                {!layer.visible ? <span className="text-micro text-ovia-ink-40">{t('director.outliner.hidden')}</span> : null}
                <div className="ml-auto flex items-center gap-0.5 opacity-60 group-hover:opacity-100">
                  <WorkbenchIconButton size="inline" label={layer.visible ? t('director.outliner.hideLayer') : t('director.outliner.showLayer')} icon={layer.visible ? <IconEye /> : <IconEyeOff />} type="button" title={layer.visible ? t('director.outliner.hideLayer') : t('director.outliner.showLayer')} onClick={(event) => { event.stopPropagation(); store.getState().toggleSceneVisible(layer.id) }} />
                  <Popover
                    open={layerMenu === layer.id}
                    onClose={() => setLayerMenu(null)}
                    side="bottom"
                    align="end"
                    trigger={<WorkbenchIconButton size="sm" icon={<IconDotsVertical />} label={t('director.outliner.layerMenu')} type="button" className="p-0.5" title={t('director.outliner.layerMenu')} onClick={(event) => { event.stopPropagation(); setLayerMenu(layerMenu === layer.id ? null : layer.id) }} />}
                  >
                    <PopoverItem onClick={() => { store.getState().createSceneLayer(t('director.outliner.newLayerName', { index: project.scenes.length + 1 })); setLayerMenu(null) }}>{t('director.outliner.newLayer')}</PopoverItem>
                    <PopoverItem onClick={() => { store.getState().duplicateSceneLayer(layer.id, t('director.outliner.copySuffix')); setLayerMenu(null) }}>{t('director.outliner.duplicateLayer')}</PopoverItem>
                    <PopoverItem onClick={() => { setRenaming({ kind: 'layer', id: layer.id, draft: layer.name }); setLayerMenu(null) }}>{t('director.outliner.rename')}</PopoverItem>
                    <PopoverItem onClick={() => void deleteLayer(layer)} disabled={project.scenes.length <= 1} title={project.scenes.length <= 1 ? t('director.outliner.lastLayer') : undefined}>{t('director.outliner.deleteLayer')}</PopoverItem>
                  </Popover>
                </div>
              </div>
              {active ? (
                rows.length === 0 ? (
                  <div className="px-2 py-2 text-caption text-ovia-ink-40">{t('director.regions.placeholderObjects')}</div>
                ) : (
                  rows.map((row) => {
                    const selected = selectedIds.has(row.id)
                    return (
                      <div
                        key={row.id}
                        className={cn('group flex items-center gap-1 rounded-ovia-sm py-1 pr-1 text-caption', selected ? 'bg-ovia-accent-soft text-ovia-ink' : 'text-ovia-ink-80 hover:bg-workbench-hover', !row.visible ? 'line-through opacity-60' : '')}
                        style={{ paddingLeft: 8 + row.depth * 14 }}
                        onClick={(event) => selectRow(row, event)}
                        onDoubleClick={() => setRenaming({ kind: row.kind, id: row.id, draft: row.name })}
                        onContextMenu={(event) => { event.preventDefault(); setRowMenu(row.id) }}
                        data-testid="director-outliner-row"
                      >
                        {row.type === 'group' ? (
                          <button type="button" className="rounded-full p-0.5 hover:bg-workbench-hover" onClick={(event) => { event.stopPropagation(); setOpened((current) => { const next = new Set(current); if (next.has(row.id)) next.delete(row.id); else next.add(row.id); return next }) }}>
                            {folded.has(row.id) ? <IconChevronRight size={12} stroke={2} /> : <IconChevronDown size={12} stroke={2} />}
                          </button>
                        ) : (
                          <span className="w-4" />
                        )}
                        <RowIcon row={row} />
                        {renaming && renaming.kind !== 'layer' && renaming.id === row.id ? (
                          <InlineRenameInput value={renaming.draft} label={t('director.outliner.rename')} selectOnFocus onCommit={commitRename} onCancel={() => setRenaming(null)} />
                        ) : (
                          <span className="truncate">{row.name}</span>
                        )}
                        {row.isAuxiliary ? <DesignBadge size="xs">{t('director.outliner.auxiliary')}</DesignBadge> : null}
                        <div className="ml-auto flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
                          {row.kind !== 'camera' ? (
                            <>
                              <WorkbenchIconButton size="inline" label={row.visible ? t('director.outliner.hide') : t('director.outliner.show')} icon={row.visible ? <IconEye /> : <IconEyeOff />} type="button" title={row.visible ? t('director.outliner.hide') : t('director.outliner.show')} onClick={(event) => { event.stopPropagation(); if (row.kind === 'object') store.getState().toggleObjectVisible(row.id); else store.getState().toggleLightVisible(row.id) }} />
                              <WorkbenchIconButton size="inline" label={row.locked ? t('director.outliner.unlock') : t('director.outliner.lock')} icon={row.locked ? <IconLock /> : <IconLockOpen />} type="button" title={row.locked ? t('director.outliner.unlock') : t('director.outliner.lock')} onClick={(event) => { event.stopPropagation(); if (row.kind === 'object') store.getState().toggleObjectLock(row.id); else store.getState().toggleLightLock(row.id) }} />
                            </>
                          ) : null}
                          <WorkbenchIconButton size="sm" icon={<IconTrash />} label={t('director.outliner.delete')} type="button" className="p-0.5 hover:text-workbench-danger" title={t('director.outliner.delete')} onClick={(event) => { event.stopPropagation(); void deleteRow(row) }} />
                          {(
                            <Popover
                              open={rowMenu === row.id}
                              onClose={() => setRowMenu(null)}
                              side="bottom"
                              align="end"
                              trigger={<WorkbenchIconButton size="sm" icon={<IconDotsVertical />} label={t('director.outliner.crossLayer')} type="button" className="p-0.5" title={t('director.outliner.crossLayer')} onClick={(event) => { event.stopPropagation(); setRowMenu(rowMenu === row.id ? null : row.id) }} />}
                            >
                              <PopoverItem onClick={() => { setRenaming({ kind: row.kind, id: row.id, draft: row.name }); setRowMenu(null) }}>{t('director.outliner.rename')}</PopoverItem>
                              {row.type === 'group' ? <PopoverItem onClick={() => { store.getState().ungroupObjects(row.id); setRowMenu(null) }}>{t('director.help.keys.ungroup')}</PopoverItem> : null}
                              <PopoverItem onClick={() => copyToNewLayer(row)}>{t('director.outliner.copyToNewLayer')}</PopoverItem>
                              {otherLayers.length > 0 ? <div className="px-2 py-1 text-micro text-ovia-ink-40">{t('director.outliner.copyToLayer')}</div> : null}
                              {otherLayers.map((layer) => (
                                <PopoverItem key={`copy-${layer.id}`} onClick={() => { store.getState().copyEntitiesToScene(menuIds(row), layer.id, false); setRowMenu(null) }}>{layer.name}</PopoverItem>
                              ))}
                              {otherLayers.length > 0 ? <div className="px-2 py-1 text-micro text-ovia-ink-40">{t('director.outliner.moveToLayer')}</div> : null}
                              {otherLayers.map((layer) => (
                                <PopoverItem key={`move-${layer.id}`} onClick={() => { store.getState().copyEntitiesToScene(menuIds(row), layer.id, true); setRowMenu(null) }}>{layer.name}</PopoverItem>
                              ))}
                            </Popover>
                          )}
                        </div>
                      </div>
                    )
                  })
                )
              ) : null}
            </div>
          )
        })}
        <WorkbenchButton size="xs" variant="ghost" type="button" className="mt-1 py-1" onClick={() => store.getState().createSceneLayer(t('director.outliner.newLayerName', { index: project.scenes.length + 1 }))}>
          <IconPlus />
          {t('director.outliner.newLayer')}
        </WorkbenchButton>
      </div>
      {multiCount > 1 ? (
        <div className="mx-2 mb-2 flex flex-wrap items-center gap-2 rounded-ovia-sm bg-ovia-ink-05 px-2 py-1.5 text-caption text-ovia-ink-80" data-testid="director-selection-bar">
          <span>{t('director.outliner.selectedCount', { count: multiCount })}</span>
          <div className="flex-1" />
          <WorkbenchButton size="xs" variant="ghost" type="button" className="hover:underline" onClick={() => store.getState().groupObjects(selection.multiObjectIds, t('director.outliner.groupName'))}>{t('director.outliner.group')}</WorkbenchButton>
          {selectedGroups.length > 0 ? <WorkbenchButton size="xs" variant="ghost" type="button" className="hover:underline" onClick={() => store.getState().withHistory(() => { for (const group of selectedGroups) store.getState().ungroupObjects(group.id) })}>{t('director.help.keys.ungroup')}</WorkbenchButton> : null}
          <WorkbenchButton size="xs" variant="ghost" type="button" className="hover:underline" onClick={() => store.getState().bulkToggleObjectVisible(selection.multiObjectIds)}>{t('director.outliner.toggleVisible')}</WorkbenchButton>
          <WorkbenchButton size="xs" variant="ghost" type="button" className="hover:underline" onClick={() => store.getState().bulkToggleObjectLock(selection.multiObjectIds)}>{t('director.outliner.toggleLock')}</WorkbenchButton>
          <WorkbenchButton size="xs" variant="ghost" type="button" className="text-workbench-danger hover:underline" onClick={() => store.getState().withHistory(() => { for (const id of selection.multiObjectIds) store.getState().deleteObject(id) })}>{t('common.delete')}</WorkbenchButton>
          <WorkbenchButton size="xs" variant="ghost" type="button" className="hover:underline" onClick={() => store.getState().clearSelection()}>{t('common.cancel')}</WorkbenchButton>
        </div>
      ) : null}
    </div>
  )
}
