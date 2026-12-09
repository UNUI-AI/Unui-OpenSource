import { currentWorkspaceAccount, localModels, modelRequest, type LocalModel } from "./localModels"
import { desktopT } from "./desktopStrings";
import { allowCodingAssets, clearCodingAssets } from './codingAssets'
import { setCodingDocument, isCodingDocument } from './codingDocument'
import { app, BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent, type IpcMainEvent } from 'electron'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { realpath } from 'node:fs/promises'
import path from 'node:path'
import { chatRequestHint } from './ai/runtimeVendorError'
import { compatibleOutputBudget } from './shared/modelOutputBudget'
import { mcpServerEntry } from './capabilityCore/mcpConfig'
import { CAPABILITY_DIR_ENV, capabilityCoreDir } from './capabilityCore/security'
import { appFetch } from './appFetch'
import { assertTrustedSender } from './ipcSenderGuard'
import { getProjectLocationState, getProjectsRoot } from './runtimePaths'
import { assertUserOwnedLocation } from './workspace/workspaceLocationPolicy'
import { getMainWindow } from './appWindowRegistry'


type Runtime = {
  injections: unknown[]
  modelsChanged(models: readonly LocalModel[]): void
  call(method: string, data: unknown): Promise<unknown>
  drag(address: string, signal: AbortSignal): Promise<unknown>
  close(): Promise<void>
}
type Host = {
  open(
    options: {
      model: string
      models: readonly LocalModel[]
      cwd: string
      home: string
      studioMcp?: Record<string, unknown>
      remoteMcp: Record<string, unknown>[]
      skillRoot: string
      remoteExtensionRoot?: string
      extensions: string[]
      activity: SharedArrayBuffer
    },
    handle: (method: string, data: { before?: number; fileId?: number; model: string; max_tokens?: number }, signal: AbortSignal) => Promise<unknown>,
    crashed: (error: Error) => void,
  ): Promise<Runtime>
}

import { clientResources, onRemotePluginsChanged } from './clientResources/runtime'

const homeFor = (account: string) =>
  path.join(app.getPath('userData'), 'harness', createHash('sha256').update(account).digest('hex'))
function extensions(home: string): string[] {
  const file = path.join(home, 'extensions.json')
  if (!existsSync(file)) return []
  const value: unknown = JSON.parse(readFileSync(file, 'utf8'))
  if (!Array.isArray(value) || !value.every((v) => typeof v === 'string' && path.isAbsolute(v)))
    throw new Error(desktopT("workspace.pluginList"))
  return value
}
function saveExtensions(home: string, files: string[]) {
  mkdirSync(home, { recursive: true })
  const file = path.join(home, 'extensions.json')
  const temp = file + '.' + randomUUID()
  writeFileSync(temp, JSON.stringify(files), { mode: 0o600 })
  renameSync(temp, file)
}

function sharedWorkspaceDirectory() {
  const location = getProjectLocationState()
  if (location.source !== 'environment') assertUserOwnedLocation(location.path)
  const cwd = path.resolve(location.path)
  mkdirSync(cwd, { recursive: true })
  return cwd
}

let activity = new Int32Array(new SharedArrayBuffer(4))
export const hasActiveDailyTasks = () => Atomics.load(activity, 0) > 0

type OpenWorkbenchRpc = typeof import('./capabilityCore/appIntegration').openWorkbenchRpc
export function registerHarnessWorkspace(openWorkbenchRpc: OpenWorkbenchRpc) {
  let revision = 0
  let message = ''
  let owner: BrowserWindow | undefined
  let runtime: Runtime | undefined
  let runtimeModels: readonly LocalModel[] = []
  let capability = ''
  let opening: Promise<void> | undefined
  let drained: Promise<void> = Promise.resolve()
  const dir = () =>
    app.isPackaged ? path.join(process.resourcesPath, 'harness') : path.join(app.getAppPath(), 'harness')
  let native: { bind(win: BrowserWindow): void } | undefined
  function current() {
    return owner &&
      !owner.isDestroyed() &&
      currentWorkspaceAccount() &&
      isCodingDocument(owner.webContents.id, owner.webContents.getURL())
      ? owner
      : undefined
  }
  function authorize(event: IpcMainInvokeEvent | IpcMainEvent): BrowserWindow {
    const win = current()
    if (
      !win ||
      event.sender !== win.webContents ||
      event.senderFrame !== event.sender.mainFrame ||
      !isCodingDocument(event.sender.id, event.senderFrame.url)
    )
      throw new Error(desktopT("workspace.sessionEnded"))
    return win
  }
  ipcMain.on('ovia:coding-storage', (event, key: string, data: unknown) => {
    try {
      if (key !== capability) throw new Error(desktopT("workspace.sessionEnded"))
      authorize(event)
      if (typeof data !== 'string' || data.length > 12 * 1024 * 1024) throw new Error(desktopT("workspace.configLarge"))
      const store = path.join(homeFor(currentWorkspaceAccount()), 'client-storage.json')
      writeFileSync(store + '.tmp', data, { mode: 0o600 })
      renameSync(store + '.tmp', store)
      event.returnValue = true
    } catch {
      event.returnValue = false
    }
  })
  let studioConnection: Awaited<ReturnType<OpenWorkbenchRpc>>
  function reset() {
    revision++
    void studioConnection?.close()
    studioConnection = undefined
    capability = ''
    clearCodingAssets()
    setCodingDocument()
    const pending = opening
    opening = undefined
    const old = runtime
    runtime = undefined
    runtimeModels = []
    const closingActivity = activity
    drained = Promise.allSettled([drained, pending, old?.close()]).then(() => { Atomics.store(closingActivity, 0, 0) })
    message = ''
  }
  onRemotePluginsChanged(() => {
    reset()
    if (owner && !owner.isDestroyed()) owner.webContents.send('ovia:coding-changed')
  })
  function updateRuntimeModels() {
    if (!runtime) return
    runtimeModels = localModels()
    runtime.modelsChanged(runtimeModels)
  }
  app.once('before-quit', reset)

  async function open(win: BrowserWindow, account: string) {
    if (runtime) return
    if (opening) return opening
    const epoch = revision
    const valid = () => epoch === revision && account === currentWorkspaceAccount() && !win.isDestroyed()
    const idle = drained
    const start = async () => {
      await idle
      if (!valid()) return
      const available = localModels()
      const home = homeFor(account)
      const cwd = sharedWorkspaceDirectory()
      if (!native) {
        native = require(path.join(dir(), 'generated/native.cjs')).install({
          current,
          authorize,
          hostOrigin: () => current()?.webContents.getURL(),
          accountScope: () => homeFor(currentWorkspaceAccount()),
          drag: (address: string, signal: AbortSignal) => {
            if (!runtime) throw new Error(desktopT("workspace.sessionEnded"))
            return runtime.drag(address, signal)
          },
        })
      }
      native!.bind(win)
      const host: Host = require(path.join(dir(), 'host.cjs'))
      activity = new Int32Array(new SharedArrayBuffer(4))
      const remote = clientResources().harnessPlugins()
      const connection = await openWorkbenchRpc(valid)
      if (!valid()) { await connection?.close(); return }
      studioConnection = connection
      const studio = connection && mcpServerEntry('ovia-workbench', undefined, true)
      const instance = await host.open(
        {
          model: available[0]?.id ?? '',
          models: available,
          cwd,
          home,
          extensions: [...extensions(home), ...remote.extensions],
          studioMcp: studio && connection ? {
            ...studio, env: { ...studio.env, [CAPABILITY_DIR_ENV]: capabilityCoreDir(),
              OVIA_WORKBENCH_RPC_PORT: String(connection.port), OVIA_WORKBENCH_RPC_TOKEN: connection.token },
            transport: 'stdio', cwd, toolCallTimeoutMs: 600000, failOnStartupError: false,
          } : undefined,
          remoteMcp: remote.mcp,
          skillRoot: remote.skillRoot,
          remoteExtensionRoot: remote.extensionRoot,
          activity: activity.buffer,
        },
        async (method, body, signal) => {
          if (!valid()) throw new Error(desktopT("workspace.sessionEnded"))
          const model = localModels().find(entry => entry.id === body.model)
          if (method !== 'model' || !model)
            throw new Error(desktopT("workspace.accountModelChanged"))
          const requestId = randomUUID().replaceAll('-', '')
          const response = await appFetch(modelRequest.url, {
            method: 'POST',
            redirect: 'error', headers: { ...modelRequest.headers, 'Content-Type': 'application/json', 'X-Request-Id': requestId },
            body: JSON.stringify({ ...body, max_tokens: compatibleOutputBudget(body.max_tokens, model.maxOutputTokens, model.contextWindow) }),
            signal,
          })
          if (!response.ok) {
            const hint = chatRequestHint(await response.text().catch(() => ''))
            const receivedId = response.headers.get('X-Request-Id')
            const traceId = receivedId && /^[A-Za-z0-9._-]{1,64}$/.test(receivedId) ? receivedId : requestId
            const summary = response.status === 504 ? desktopT('workspace.gatewayTimeout') : desktopT('workspace.requestHttp', { status: response.status })
            const message = [summary, hint, desktopT('workspace.requestId', { id: traceId })].filter(Boolean).join(' ')
            return { kind: 'http-error', status: response.status, requestId: traceId, message }
          }
          if (response.headers.get('content-type')?.includes('text/event-stream') && response.body)
            return response.body
          return { kind: 'completion', data: await response.json() }
        },
        (error) => {
          if (valid()) {
            reset()
            message = error.message
            win.webContents.send('ovia:coding-changed')
          }
        },
      )
      if (!valid()) {
        await instance.close()
        return
      }
      runtimeModels = available
      runtime = instance
      if (available !== localModels()) updateRuntimeModels()
    }
    opening = start()
      .catch((error) => {
        if (valid()) reset()
        throw error
      })
      .finally(() => {
        if (valid()) opening = undefined
      })
    return opening
  }

  ipcMain.handle('ovia:harness-open', async (event, settingsOnly: boolean) => {
    assertTrustedSender(event)
    const win = BrowserWindow.fromWebContents(event.sender)
    const account = currentWorkspaceAccount()
    if (!win || win !== getMainWindow() || !account) throw new Error(desktopT("workspace.unavailable"))
    if (owner !== win) {
      reset()
      owner = win
      win.once('closed', () => {
        if (owner === win) {
          reset()
          owner = undefined
        }
      })
    }
    if (message) {
      const error = message
      message = ''
      throw new Error(error)
    }
    const available = localModels()
    if (!settingsOnly && !available.length) throw new Error(desktopT("account.noTextModel"))
    if (runtime && !capability && available !== runtimeModels) reset()
    await open(win, account)
    if (account !== currentWorkspaceAccount() || !runtime) throw new Error(desktopT("workspace.sessionEnded"))
    setCodingDocument(win.webContents.id, event.sender.getURL())
    capability = randomUUID()
    const session = runtime
    return {
      key: capability,
      rows: session.injections,
      assets: allowCodingAssets(
        (file) => session.call('bundle', file) as Promise<{ type: string; bytes: Uint8Array<ArrayBuffer> }>,
      ),
    }
  })

  ipcMain.handle('ovia:coding-call', (event, key, method, data) => {
    if (!capability || key !== capability) throw new Error(desktopT("workspace.sessionEnded"))
    authorize(event)
    if (!runtime) throw new Error(desktopT("workspace.notReady"))
    if (method === 'shared-workspace-directory') return sharedWorkspaceDirectory()
    return runtime.call(method, data)
  })
  ipcMain.handle('ovia:coding', async (event, action, input) => {
    assertTrustedSender(event)
    const win = getMainWindow()
    if (!win || win.webContents !== event.sender || event.senderFrame !== event.sender.mainFrame)
      throw new Error(desktopT("workspace.invalidWindow"))
    const account = currentWorkspaceAccount()
    if (!account) throw new Error(desktopT("account.signInFirst"))
    if (action === 'detach') {
      if (!capability || capability !== input) return
      capability = ''
      clearCodingAssets()
      setCodingDocument()
      await runtime?.call('disconnect', null)
      return
    }
    const home = homeFor(account)
    const epoch = revision
    const valid = () => epoch === revision && account === currentWorkspaceAccount() && !win.isDestroyed()
    if (action === 'pick-directory') {
      const choice = await dialog.showOpenDialog(win, { properties: ['openDirectory'] })
      return valid() && !choice.canceled ? choice.filePaths[0] : null
    }
    if (action === 'storage') {
      const store = path.join(home, 'client-storage.json')
      return existsSync(store) ? readFileSync(store, 'utf8') : '{}'
    }
    if (action === 'state') {
      return { folder: getProjectsRoot(), email: '', avatar: '', extensions: extensions(home) }
    }
    if (action === 'add-extension' || action === 'remove-extension') {
      let file = input
      const add = action === 'add-extension'
      if (add) {
        const result = await dialog.showOpenDialog(win, {
          title: desktopT("workspace.choosePlugin"),
          properties: ['openFile'],
          filters: [{ name: '工作台插件与配置', extensions: ['json', 'js', 'mjs', 'cjs', 'yaml', 'yml'] }],
        })
        if (result.canceled) return
        file = await realpath(result.filePaths[0])
        if (path.extname(file) === '.json' && path.basename(file) !== 'package.json')
          throw new Error(desktopT("workspace.choosePackage"))
      }
      if (!valid()) return
      const files = extensions(home)
      if (add === files.includes(file)) return
      if (add) {
        const result = await dialog.showMessageBox(win, {
          type: 'question',
          message: desktopT("workspace.trustLoad"),
          detail: desktopT("workspace.pluginRunsAsUser") + "\n" + file,
          buttons: [desktopT("common.cancel"), desktopT("workspace.loadPlugin")],
          defaultId: 0,
          cancelId: 0,
        })
        if (!valid() || result.response !== 1) return
      }
      saveExtensions(home, add ? [...files, file] : files.filter((name) => name !== file))
    } else if (action !== 'reload') throw new Error(desktopT("workspace.unknownAction"))
    reset()
    win.webContents.send('ovia:coding-changed')
  })
}
