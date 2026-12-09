import { desktopT } from "../desktopStrings";
import { contextBridge, ipcRenderer, webFrame } from 'electron'
import path from 'node:path'
import { readFile } from 'node:fs/promises'
import type { HarnessBridge } from '../shared/contracts/harness'

type Row =
  | { kind: 'global'; name: string; value: unknown }
  | { kind: 'script' | 'style'; text: string }
  | { kind: 'script-src' | 'script-preload'; src: string }
  | { kind: 'html'; html: string }
const action = (name: string, input?: string) => ipcRenderer.invoke('ovia:coding', name, input)
const directory = path.join(
  path.basename(path.resolve(__dirname, '../..')) === 'app.asar'
    ? path.resolve(__dirname, '../../..')
    : path.resolve(__dirname, '../..'),
  'harness',
  'generated',
)
export function createCodingBridge(): HarnessBridge {
  const surfaces = new Set<'workspace' | 'settings'>()
  let present: (() => Promise<unknown>) | undefined
  let stale = false
  ipcRenderer.on('ovia:coding-changed', () => { stale = true })
  let sequence = 1006
  let flush: (() => Promise<unknown>) | undefined
  let release: (() => Promise<void>) | undefined
  let queue: Promise<unknown> = Promise.resolve()
  function serialize<T>(fn: () => Promise<T>) {
    const next = queue.then(fn, fn)
    queue = next.catch(() => {})
    return next
  }
  async function unmount() {
    await release?.()
    present = undefined
    release = undefined
    flush = undefined
  }
  async function mount(settingsOnly: boolean) {
    await unmount()
    const { rows, assets, key }: { rows: Row[]; assets: string; key: string } =
      await ipcRenderer.invoke('ovia:harness-open', settingsOnly)
    const world = ++sequence
    let live = true
    const guard = () => {
      if (!live) throw new Error(desktopT("workspace.sessionEnded", {}, document.documentElement.lang.startsWith("en") ? "en" : "zh-CN"))
    }
    const run = (code: string) => webFrame.executeJavaScriptInIsolatedWorld(world, [{ code }])
    const call = (method: string, data: unknown) => {
      guard()
      return ipcRenderer.invoke('ovia:coding-call', key, method, data)
    }
    const loadBundle = async (reference: string) => {
      const result = await call('bundle', reference)
      guard()
      if (!/javascript/.test(result.type)) throw new Error(desktopT("workspace.invalidModule", {}, document.documentElement.lang.startsWith("en") ? "en" : "zh-CN"))
      await run(new TextDecoder().decode(result.bytes) + '\n;void 0')
    }
    const addStyle = (text: string) =>
      run(
        '(()=>{const s=document.createElement("style");s.textContent=' +
          JSON.stringify(text) +
          ';document.head.append(s)})()',
      )
    let releaseNative: undefined | (() => void)
    flush = () => run('globalThis.oviaFlush?.()')
    release = async () => {
      try {
        await run('globalThis.OviaCoding?.unmount()')
      } finally {
        try {
          await run('globalThis.oviaRelease?.()')
        } finally {
          live = false
          releaseNative?.()
          await action('detach', key)
        }
      }
    }
    try {
      webFrame.setIsolatedWorldInfo(world, {
        securityOrigin: 'ovia-coding://local',
        name: 'Unui coding plugins',
        csp: "default-src 'none'; script-src 'unsafe-eval'; style-src 'unsafe-inline'; font-src data: blob: ovia-local:; img-src data: blob: https: ovia-local:; connect-src https: data: blob:; worker-src blob:",
      })
      contextBridge.exposeInIsolatedWorld(world, 'oviaPluginHost', {
        call,
        loadBundle,
        save: (text: string) => live && ipcRenderer.sendSync('ovia:coding-storage', key, text),
      })
      releaseNative = require(path.join(directory, 'preload.cjs')).installCodingPreload(world, guard)
      const [storage, bootstrap, code, css] = await Promise.all([
        action('storage'),
        readFile(path.join(directory, 'scope.js'), 'utf8'),
        readFile(path.join(directory, 'client/workspace.js'), 'utf8'),
        readFile(path.join(directory, 'client/workspace.css'), 'utf8'),
      ])
      await run(
        'globalThis.oviaAssetBase=' +
          JSON.stringify(assets) +
          ';globalThis.oviaSaved=' +
          JSON.stringify(storage) +
          ';' +
          bootstrap,
      )
      for (const row of rows) {
        if (row.kind === 'global')
          await run('globalThis[' + JSON.stringify(row.name) + ']=' + JSON.stringify(row.value) + ';void 0')
        else if (row.kind === 'script') await run(row.text + '\n;void 0')
        else if (row.kind === 'script-src') await loadBundle(row.src)
        else if (row.kind === 'style') await addStyle(row.text)
        else if (row.kind === 'html')
          await run('globalThis.oviaAppendMarkup(' + JSON.stringify(row.html) + ')')
      }
      await addStyle(css)
      await run(code + '\n;void 0')
      await run('OviaCoding.mount()')
      present = () => run('OviaCoding.present(' + surfaces.has('workspace') + ',' + surfaces.has('settings') + ')')
    } catch (error) {
      await unmount()
      throw error
    }
  }
  function setSurface(surface: 'workspace' | 'settings', visible: boolean) {
    return serialize(async () => {
      if (visible) {
        if (!present || stale) {
          stale = false
          await mount(surface === 'settings')
        }
        surfaces.add(surface)
      } else {
        surfaces.delete(surface)
      }
      if (surfaces.size === 0) return unmount()
      if (!stale) await present?.()
    })
  }
  async function change(name: string, input?: string) {
    await flush?.()
    return action(name, input)
  }
  return {
    mount: () => setSurface('workspace', true),
    unmount: () => setSurface('workspace', false),
    mountSettings: () => setSurface('settings', true),
    unmountSettings: () => setSurface('settings', false),
    state: () => action('state'),
    reload: () => change('reload'),
    addExtension: () => change('add-extension'),
    removeExtension: (file) => change('remove-extension', file),
    onRestart: (listener) => {
      const handler = () => listener()
      ipcRenderer.on('ovia:coding-changed', handler)
      return () => {
        ipcRenderer.off('ovia:coding-changed', handler)
      }
    },
  }
}
