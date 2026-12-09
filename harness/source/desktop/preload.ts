import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { createDesktopBrowserBridge } from './preload-browser'
import { DESKTOP_IPC } from './ipc'
function createProductApi(dispose: Set<() => void>) {
  return {
    protocolVersion: 1,
    fileActions: {
      save: request => ipcRenderer.invoke(DESKTOP_IPC.fileSave, request) as Promise<FileSaveResult>,
      readClipboardImage: url => ipcRenderer.invoke(DESKTOP_IPC.clipboardImageRead, url) as
        Promise<{ bytes: Uint8Array; mediaType: string }>,
    },
    browser: createDesktopBrowserBridge(dispose),
    fileDrag: {
      prepare: (source, requestId) => ipcRenderer.invoke(DESKTOP_IPC.fileDragPrepare, source, requestId) as
        Promise<FileDragHandle | undefined>,
      cancel: (requestId) => { void ipcRenderer.invoke(DESKTOP_IPC.fileDragCancel, requestId).catch((_error: unknown) => {
        // Main-process shutdown cancels any remaining preparations.
      }) },
      start: handle => ipcRenderer.invoke(DESKTOP_IPC.fileDragStart, handle) as Promise<boolean>,
      release: (handle) => { void ipcRenderer.invoke(DESKTOP_IPC.fileDragRelease, handle).catch((_error: unknown) => {
        // Main-process shutdown also releases every prepared file.
      }) },
    },
    deviceInfo: () => Promise.resolve('Unui · ' + process.platform),
    keyboard: {
      closeWindow: revision => ipcRenderer.invoke(DESKTOP_IPC.shortcutsCloseWindow, revision) as Promise<void>,
      subscribe: (listener) => {
        const handle = (_event: Electron.IpcRendererEvent, input: DesktopShortcutInput): void => {
          if (input.kind === 'iframe') {
            const element = document.activeElement
            if (!(element instanceof HTMLIFrameElement) || !element.isConnected
              || !element.matches('iframe[data-sidebar-browser-frame], iframe[data-html-preview]')) return
            if (input.frameName === '' || element.name !== input.frameName) return
          }
          if (input.kind === 'webview') {
            const element = document.activeElement
            if (element?.matches('webview[data-sidebar-browser-frame]') !== true || !element.isConnected
              || input.frameName === '' || element.getAttribute('name') !== input.frameName) return
          }
          listener(input)
        }
        ipcRenderer.on(DESKTOP_IPC.shortcutsInput, handle)
        const off = () => {ipcRenderer.off(DESKTOP_IPC.shortcutsInput,handle);dispose.delete(off)}
        dispose.add(off)
        return off
      },
    },
    shortcuts: {
      get: definitions => ipcRenderer.invoke(DESKTOP_IPC.shortcutsGet, definitions) as Promise<ShortcutConfigSnapshot>,
      edit: (edit, revision) => ipcRenderer.invoke(DESKTOP_IPC.shortcutsEdit, edit, revision) as Promise<ShortcutSaveResult>,
      recording: active => ipcRenderer.invoke(DESKTOP_IPC.shortcutsRecording, active) as Promise<void>,
      subscribe(listener) {
        const handle = (_event: Electron.IpcRendererEvent, snapshot: ShortcutConfigSnapshot): void => { listener(snapshot) }
        ipcRenderer.on(DESKTOP_IPC.shortcutsChanged, handle)
        const off = () => {ipcRenderer.off(DESKTOP_IPC.shortcutsChanged,handle);dispose.delete(off)}
        dispose.add(off)
        return off
      },
    },
  }
}
export function installCodingPreload(world: number, guard: () => void) {
  if (!process.isMainFrame) return
  const dispose = new Set<()=>void>()
  function guarded(object) {
    return Object.fromEntries(Object.entries(object).map(([name,value]) => [name,
      typeof value === 'function' ? (...args) => { guard(); return value(...args) } :
      value && typeof value === 'object' ? guarded(value) : value]))
  }
  contextBridge.exposeInIsolatedWorld(world,'oviaBrowserTag',guarded({
    inspect:(id:string,method:string)=>ipcRenderer.sendSync('ovia:coding-browser-inspect',id,method),
    navigate:(id:string,url:string)=>ipcRenderer.invoke('ovia:coding-browser-navigate',id,url),
  }))
  contextBridge.exposeInIsolatedWorld(world, 'dshDesktop', guarded(createProductApi(dispose)))
  contextBridge.exposeInIsolatedWorld(world, '__DSH_DIRECTORY_PICKER__', guarded({pick: () => ipcRenderer.invoke('ovia:coding','pick-directory')}))
  contextBridge.exposeInIsolatedWorld(world, '__DSH_HOST_PATHS__', guarded({pathFor: (file: File) => webUtils.getPathForFile(file)}))
  return () => {for (const off of dispose) off();dispose.clear()}
}
