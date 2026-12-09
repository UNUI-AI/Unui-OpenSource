import React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Context } from '@deepseek-ai/cordis'
import { bootClient } from './boot/boot-client'
import { getStaticModules } from './boot/seed'
import { CodingSurfaces } from './surfaces'
import * as settings from './ui-settings-general'
import * as workspace from '@deepseek-ai/dsh-client-ui-workspace/src/client/index.ts'
import * as chat from '@deepseek-ai/dsh-client-ui-chat/src/client/index.ts'
import * as layout from './ui-layout'
import * as sidebar from './ui-sidebar'
import * as toolsPanel from './ui-sidebar-right'
import * as modelSelection from './ui-model-selection'
import * as conversation from './ui-conversation'
import * as cordisRunner from '@deepseek-ai/dsh-cordis-client-runner/src/client/index.ts'
import * as pluginManager from '@deepseek-ai/dsh-client-ui-plugin-manager/src/client/index.ts'
import * as cordisPanel from '@deepseek-ai/dsh-client-ui-cordis/src/client/index.ts'
import { endSession } from './plugin-lifetime'
import { transport } from './desktop-transport'
import './shell.css'

let root: Root | undefined
let ctx: Context | undefined
export async function mount() {
  const platform = getStaticModules()
  for (const [id, source] of Object.entries({ workspace, chat, layout, sidebar, 'sidebar-right': toolsPanel, 'model-selection': modelSelection, conversation, 'settings-general': settings })) {
    const name = '@deepseek-ai/dsh-client-ui-' + id
    platform[name] = platform[name + '/client'] = source
  }
  for (const [name, source] of Object.entries({
    '@deepseek-ai/dsh-cordis-client-runner': cordisRunner,
    '@deepseek-ai/dsh-client-ui-cordis': cordisPanel,
    '@deepseek-ai/dsh-client-ui-plugin-manager': pluginManager,
  })) {
    platform[name] = platform[name + '/client'] = source
  }
  const modules = window.__ModuleLoader__.create({
    boot: window.__DSH_BOOT__,
    staticModules: platform,
    loadBundle: transport.loadBundle,
    resolveAsset: transport.resolveAsset,
  })
  ctx = new Context()
  await bootClient({ ctx, modules, manifest: modules.manifest })
  root = createRoot(document.createElement('div'))
}
export function present(workspace: boolean, settings: boolean) {
  root?.render(<CodingSurfaces.Provider value={{
    workspace: workspace ? document.getElementById('ovia-coding-panels') : null,
    settings: settings ? document.getElementById('ovia-coding-settings') : null,
  }}>{ctx?.slots.renderSlot('root', {})}</CodingSurfaces.Provider>)
}
export async function unmount() {
  endSession()
  root?.unmount()
  root = undefined
  await ctx?.fiber.dispose()
  ctx = undefined
}
