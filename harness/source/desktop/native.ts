import { app, ipcMain } from 'electron'
import { DesktopBrowserGuests } from './browser-guests'
import { installDesktopShortcuts } from './keyboard'
import { installFileActions } from './file-actions'
import { installDesktopFileDrag } from './file-drag'
import { DESKTOP_IPC } from './ipc'

export function install({ current, authorize, hostOrigin, accountScope, drag }) {
  const browser = new DesktopBrowserGuests(hostOrigin)
  const keyboard = installDesktopShortcuts(
    current,
    app.getPath('userData'),
    process.platform === 'darwin' ? 'macos' : process.platform === 'win32' ? 'windows' : 'linux',
    () => {},
    () => ({ revision: 0, blocked: false }),
  )
  installFileActions(authorize, hostOrigin)
  const disposeDrag = installDesktopFileDrag(authorize, drag)
  ipcMain.on('ovia:coding-browser-inspect', (event, id, operation) => {
    try {
      authorize(event)
      event.returnValue = browser.inspect(event.sender, id, operation) ?? null
    } catch {
      event.returnValue = null
    }
  })
  ipcMain.handle('ovia:coding-browser-navigate', (event, id, url) => {
    authorize(event)
    return browser.navigate(event.sender, id, url)
  })
  ipcMain.handle(DESKTOP_IPC.browserAcquire, (event, workspace) => {
    authorize(event)
    if (typeof workspace !== 'string' || !workspace) throw new Error('无效工作区')
    return browser.acquire(event.sender, accountScope() + '/' + workspace)
  })
  ipcMain.handle(DESKTOP_IPC.browserRelease, (event, lease) => {
    authorize(event)
    return browser.release(event.sender, lease)
  })
  app.once('before-quit', () => {
    keyboard.dispose()
    void disposeDrag()
  })
  const bound = new WeakSet()
  return {
    bind(win) {
      if (bound.has(win)) return
      bound.add(win)
      keyboard.attach(win)
      browser.bind(win, (guest, id) => keyboard.attachGuest(win, guest, id))
    },
  }
}
